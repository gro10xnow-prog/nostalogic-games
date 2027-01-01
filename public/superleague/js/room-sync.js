/**
 * The Super League — Host-Authoritative Live Room Sync (Supabase Realtime Broadcast)
 * Zero login required for joining friends. Host runs the single referee engine:
 *   - 6-char room code (compatible with NostalogicBridge & ?room=CODE)
 *   - Club claiming lobby + bot backfill (1–10 humans)
 *   - Atomic bid arbitration (bidSeq, purse guard, anti-snipe, out-of-order seq immunity)
 *   - Reconnect seat reclamation via persistent clientToken
 *   - Late-joiner & ?board=1 seatless read-only spectators
 *   - Presence ping/pong (8s offline auto-pass so dropped phones never stall friends)
 *   - Host pause/resume, progression gating, rematch keeping lobby seats, 12s host-disconnect Continue Solo
 */

import { createRealtimeChannel } from '../../js/realtime-channel.js';
import { cloneInitialClubs, BOT_DIFFICULTIES, PACE_PRESETS } from './config.js';
import { buildTacticalFormation, applySquadSwap } from './formation.js';
import {
  createAuctionState,
  openNextLot,
  placeBid,
  passLot,
  tickClock,
  pickBotBid,
  resolveLot,
  simulateToEnd,
  applyPacePreset,
  applyDifficultyPreset,
  createSnapshot as createAuctionSnapshot
} from './auction-engine.js';
import {
  generateRoundRobinSchedule,
  simulateRound,
  computeStandings,
  getGoldenBootLeaders
} from './season-engine.js';

const ROOM_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const HOST_SILENCE_MS = 12000;
const GUEST_OFFLINE_MS = 8000;

export function generateRoomCode(rng = Math.random) {
  let out = '';
  for (let i = 0; i < 6; i++) {
    out += ROOM_ALPHABET[Math.floor(rng() * ROOM_ALPHABET.length) % ROOM_ALPHABET.length];
  }
  return out;
}

export function normalizeRoomCode(raw) {
  return String(raw || '').trim().toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6);
}

export function buildRoomJoinUrl(roomCode, origin = (typeof window !== 'undefined' && window.location ? window.location.origin : 'https://nostalogic.games'), { board = false } = {}) {
  const qs = new URLSearchParams({ room: normalizeRoomCode(roomCode) });
  if (board) qs.set('board', '1');
  return `${origin}/superleague/?${qs.toString()}`;
}

export function createRoomController({
  role = 'host', // 'host' | 'guest'
  roomCode,
  clientToken,
  displayName = 'Gaffer',
  isBoardSpectator = false,
  players = [],
  pace = 'standard',
  botDifficulty = 'rival',
  rng = Math.random,
  channelFactory = createRealtimeChannel,
  nowFn = () => Date.now(),
  onState = () => {},
  onEvent = () => {},
  onStatus = () => {}
} = {}) {
  const code = normalizeRoomCode(roomCode) || generateRoomCode(rng);
  const topic = `realtime:sl:${code}`;
  let channel = null;
  let wsStatus = 'idle';
  let seq = 0;
  let lastAcceptedSeq = -1;
  let lastHostHeardAt = nowFn();
  let hostDisconnected = false;

  // Shared phase: 'lobby' | 'auction' | 'ledger' | 'season' | 'champion'
  let phase = 'lobby';
  let roomPace = PACE_PRESETS[pace] ? pace : 'standard';
  let roomDiff = BOT_DIFFICULTIES[botDifficulty] ? botDifficulty : 'rival';
  let paused = false;

  // Host lobby seats: token -> { token, name, clubId, stadium, ready, lastSeenAt, isHost, isSpectator }
  const seats = new Map();
  let clubs = cloneInitialClubs();
  let auction = null;
  let season = null;
  let latestSnapshot = null;

  if (role === 'host') {
    seats.set(clientToken, {
      token: clientToken,
      name: String(displayName || 'Host Gaffer').slice(0, 24),
      clubId: isBoardSpectator ? null : 'c1',
      stadium: 'Hostel Nou Camp',
      ready: true,
      lastSeenAt: nowFn(),
      isHost: true,
      isSpectator: Boolean(isBoardSpectator)
    });
  }

  function makeLobbyPayload() {
    const members = [...seats.values()].map((s) => ({
      token: s.token,
      name: s.name,
      clubId: s.clubId,
      stadium: s.stadium,
      ready: s.ready,
      isHost: s.isHost,
      isSpectator: s.isSpectator,
      online: (nowFn() - s.lastSeenAt) < GUEST_OFFLINE_MS
    }));
    return {
      roomCode: code,
      phase,
      pace: roomPace,
      botDifficulty: roomDiff,
      paused,
      members,
      clubs: clubs.map((c) => {
        const owner = members.find((m) => !m.isSpectator && m.clubId === c.id);
        return {
          ...c,
          manager: owner ? owner.name : c.manager,
          isHuman: Boolean(owner),
          humanOnline: owner ? owner.online : false,
          squad: c.squad ? c.squad.map((p) => ({ ...p })) : []
        };
      })
    };
  }

  function makeFullSnapshot() {
    const base = makeLobbyPayload();
    const mySeat = seats.get(clientToken);
    if (auction) {
      base.clubs = auction.clubs.map((c) => {
        const owner = base.members.find((m) => !m.isSpectator && m.clubId === c.id);
        return {
          ...c,
          manager: owner ? owner.name : c.manager,
          isHuman: Boolean(owner),
          humanOnline: owner ? owner.online : false,
          tactical: c.tactical || (phase !== 'auction' ? buildTacticalFormation(c.squad, c.preferredFormation || null) : undefined),
          squad: c.squad.map((p) => ({ ...p }))
        };
      });
      base.auction = createAuctionSnapshot(auction);
    }
    if (season) {
      base.season = {
        rounds: season.rounds,
        currentRoundIdx: season.currentRoundIdx,
        standings: season.standings,
        goldenBoot: season.goldenBoot,
        goldenBootLeaders: getGoldenBootLeaders(season.goldenBoot, 5),
        completed: season.completed
      };
    }
    base.myToken = clientToken;
    base.myClubId = mySeat?.clubId || null;
    base.seq = seq;
    base.hostDisconnected = hostDisconnected;
    return base;
  }

  function nextEnvelope(type, payload) {
    seq++;
    return { type, roomCode: code, seq, ts: nowFn(), payload };
  }

  function hostBroadcast(type, payload = {}) {
    if (role !== 'host') return;
    const env = nextEnvelope(type, payload);
    latestSnapshot = makeFullSnapshot();
    if (channel && channel.getStatus() === 'joined') {
      channel.sendBroadcast('sl_msg', env);
    }
    onState(latestSnapshot);
  }

  function hostSendSnapshot(targetToken = null) {
    if (role !== 'host') return;
    const snap = makeFullSnapshot();
    hostBroadcast('state_snapshot', { targetToken, snapshot: snap });
  }

  function guestSend(type, payload = {}) {
    const env = nextEnvelope(type, payload);
    if (channel && channel.getStatus() === 'joined') {
      return channel.sendBroadcast('sl_msg', env);
    }
    return false;
  }

  function syncClubManagersFromSeats() {
    const base = cloneInitialClubs();
    const list = auction ? auction.clubs : clubs;
    list.forEach((c, idx) => {
      const owner = [...seats.values()].find((s) => !s.isSpectator && s.clubId === c.id);
      if (owner) {
        c.manager = owner.name;
        c.stadium = owner.stadium || c.stadium;
      } else {
        c.manager = base[idx].manager;
      }
    });
  }

  function applyGuestSnapshot(snap, incomingSeq) {
    if (!snap) return;
    if (typeof incomingSeq === 'number' && incomingSeq < lastAcceptedSeq) return;
    if (typeof incomingSeq === 'number') lastAcceptedSeq = incomingSeq;
    lastHostHeardAt = nowFn();
    hostDisconnected = false;
    phase = snap.phase || phase;
    roomPace = snap.pace || roomPace;
    roomDiff = snap.botDifficulty || roomDiff;
    paused = Boolean(snap.paused);
    const myMember = Array.isArray(snap.members)
      ? snap.members.find((m) => m.token === clientToken)
      : null;
    latestSnapshot = {
      ...snap,
      myToken: clientToken,
      myClubId: isBoardSpectator ? null : (myMember?.clubId || null),
      isSpectator: isBoardSpectator ? true : Boolean(myMember?.isSpectator),
      hostDisconnected: false
    };
    onState(latestSnapshot);
  }

  function handleHostIncoming(type, payload) {
    if (role !== 'host') return;
    const tok = payload?.clientToken;

    if (type === 'join_request' && tok) {
      const existing = seats.get(tok);
      if (existing) {
        existing.lastSeenAt = nowFn();
        if (payload.name) existing.name = String(payload.name).slice(0, 24);
        hostBroadcast('welcome_snapshot', { targetToken: tok, snapshot: makeFullSnapshot() });
        return;
      }
      const forceSpec = Boolean(payload.isBoardSpectator) || phase !== 'lobby';
      const usedClubs = new Set([...seats.values()].filter((s) => !s.isSpectator && s.clubId).map((s) => s.clubId));
      const freeClub = forceSpec ? null : clubs.find((c) => !usedClubs.has(c.id))?.id || null;
      seats.set(tok, {
        token: tok,
        name: String(payload.name || 'Friend').slice(0, 24),
        clubId: freeClub,
        stadium: 'Hostel Nou Camp',
        ready: false,
        lastSeenAt: nowFn(),
        isHost: false,
        isSpectator: forceSpec || !freeClub
      });
      syncClubManagersFromSeats();
      hostBroadcast('welcome_snapshot', { targetToken: tok, snapshot: makeFullSnapshot() });
      return;
    }

    const seat = tok ? seats.get(tok) : null;
    if (!seat) return;
    seat.lastSeenAt = nowFn();

    if (type === 'presence_ping') {
      if (channel && channel.getStatus() === 'joined') {
        channel.sendBroadcast('sl_msg', nextEnvelope('presence_pong', { clientToken: tok, hostTs: nowFn() }));
      }
      return;
    }

    if (type === 'claim_club' && phase === 'lobby' && !seat.isSpectator) {
      const wantId = payload.clubId;
      const takenByOther = [...seats.values()].some((s) => s.token !== tok && !s.isSpectator && s.clubId === wantId);
      if (!takenByOther && clubs.some((c) => c.id === wantId)) {
        seat.clubId = wantId;
        if (payload.stadium) seat.stadium = String(payload.stadium).slice(0, 40);
        syncClubManagersFromSeats();
        hostBroadcast('lobby_state', { snapshot: makeFullSnapshot() });
      } else {
        hostBroadcast('action_rejected', { targetToken: tok, reason: 'That club is already claimed.' });
      }
      return;
    }

    if (type === 'toggle_ready' && phase === 'lobby' && !seat.isSpectator) {
      seat.ready = Boolean(payload.ready);
      hostBroadcast('lobby_state', { snapshot: makeFullSnapshot() });
      return;
    }

    if (type === 'place_bid' && phase === 'auction' && auction && !seat.isSpectator) {
      if (payload.clubId && payload.clubId !== seat.clubId) {
        hostBroadcast('bid_rejected', { targetToken: tok, reason: 'You can only bid for your own club.' });
        return;
      }
      const res = placeBid(auction, {
        clubId: seat.clubId,
        amount: payload.amount,
        lotIndex: payload.lotIndex,
        isHuman: true,
        nowMs: nowFn()
      });
      if (!res.ok) {
        hostBroadcast('bid_rejected', { targetToken: tok, reason: res.reason });
        return;
      }
      onEvent({ type: res.antiSnipe ? 'anti_snipe' : 'bid_raise', bidsCount: auction.lotBidsCount });
      hostBroadcast('bid_accepted', {
        bidSeq: res.bidSeq,
        currentBid: res.currentBid,
        bidderId: res.bidderId,
        timer: res.timer,
        antiSnipe: res.antiSnipe,
        logEntry: res.logEntry,
        snapshot: makeFullSnapshot()
      });
      return;
    }

    if (type === 'pass_lot' && phase === 'auction' && auction && !seat.isSpectator) {
      const res = passLot(auction, { clubId: seat.clubId });
      if (res.ok && res.resolution) {
        onEvent({ type: res.resolution.sold ? 'sold' : 'unsold', big: (res.resolution.lot?.ovr || 0) >= 90 });
        finishLotOrAdvance(res.resolution);
        return;
      }
      hostBroadcast('lot_update', { snapshot: makeFullSnapshot() });
      return;
    }

    if (type === 'request_swap' && phase === 'ledger' && auction && !seat.isSpectator) {
      if (payload.clubId && payload.clubId !== seat.clubId) {
        hostBroadcast('action_rejected', { targetToken: tok, reason: 'You can only edit your own club.' });
        return;
      }
      const club = auction.clubs.find((c) => c.id === seat.clubId);
      const res = applySquadSwap(club, payload.starterName, payload.benchName);
      if (!res.ok) {
        hostBroadcast('action_rejected', { targetToken: tok, reason: res.reason });
        return;
      }
      hostBroadcast('ledger_state', { snapshot: makeFullSnapshot() });
      return;
    }

    if (type === 'request_formation' && phase === 'ledger' && auction && !seat.isSpectator) {
      if (payload.clubId && payload.clubId !== seat.clubId) {
        hostBroadcast('action_rejected', { targetToken: tok, reason: 'You can only edit your own club.' });
        return;
      }
      const club = auction.clubs.find((c) => c.id === seat.clubId);
      if (club) {
        club.preferredFormation = payload.formation;
        club.tactical = buildTacticalFormation(club.squad, payload.formation);
        hostBroadcast('ledger_state', { snapshot: makeFullSnapshot() });
      }
      return;
    }
  }

  function handleGuestIncoming(env) {
    if (!env || typeof env !== 'object') return;
    const { type, seq: incomingSeq, payload } = env;
    if (type === 'presence_pong') {
      if (payload?.clientToken === clientToken) lastHostHeardAt = nowFn();
      return;
    }
    if (typeof incomingSeq === 'number' && incomingSeq < lastAcceptedSeq) {
      return; // Ignore stale out-of-order packets
    }
    if (type === 'welcome_snapshot' || type === 'state_snapshot') {
      if (payload?.targetToken && payload.targetToken !== clientToken) return;
      applyGuestSnapshot(payload?.snapshot, incomingSeq);
      return;
    }
    if (type === 'bid_rejected' || type === 'action_rejected') {
      if (payload?.targetToken && payload.targetToken !== clientToken) return;
      onEvent({ type: 'rejected', reason: payload.reason });
      return;
    }
    if (type === 'bid_accepted') {
      applyGuestSnapshot(payload?.snapshot, incomingSeq);
      onEvent({
        type: payload?.antiSnipe ? 'anti_snipe' : 'bid_raise',
        bidsCount: payload?.snapshot?.auction?.lotBidsCount || 1
      });
      return;
    }
    if (payload?.snapshot) {
      applyGuestSnapshot(payload.snapshot, incomingSeq);
      if (type === 'lot_sold') onEvent({ type: payload.sold ? 'sold' : 'unsold', big: payload.big });
      if (type === 'season_round') onEvent({ type: 'goal' });
      if (type === 'season_complete') onEvent({ type: 'champion' });
      if (type === 'auction_state') onEvent({ type: 'gavel_tap' });
    }
  }

  function finishLotOrAdvance(resolution) {
    if (!auction) return;
    if (resolution?.finished || auction.finished) {
      auction.clubs.forEach((c) => {
        c.tactical = buildTacticalFormation(c.squad, c.preferredFormation || null);
      });
      phase = 'ledger';
      hostBroadcast('ledger_state', { snapshot: makeFullSnapshot() });
      return;
    }
    const next = openNextLot(auction);
    if (next.finished) {
      auction.clubs.forEach((c) => {
        c.tactical = buildTacticalFormation(c.squad, c.preferredFormation || null);
      });
      phase = 'ledger';
      hostBroadcast('ledger_state', { snapshot: makeFullSnapshot() });
    } else {
      onEvent({ type: 'gavel_tap' });
      hostBroadcast('lot_sold', {
        sold: Boolean(resolution?.sold),
        big: (resolution?.lot?.ovr || 0) >= 90,
        winnerId: resolution?.winnerId || null,
        price: resolution?.price || 0,
        snapshot: makeFullSnapshot()
      });
    }
  }

  function connect() {
    channel = channelFactory({
      topic,
      onStatus: (st) => {
        wsStatus = st;
        onStatus(st);
        if (st === 'joined') {
          if (role === 'guest') {
            guestSend('join_request', { clientToken, name: displayName, isBoardSpectator });
          } else {
            hostSendSnapshot();
          }
        }
      },
      onEvent: (ev, data) => {
        if (ev !== 'sl_msg' || !data) return;
        if (role === 'host') handleHostIncoming(data.type, data.payload);
        else handleGuestIncoming(data);
      }
    });
    channel.connect();
    if (role === 'host') {
      latestSnapshot = makeFullSnapshot();
      onState(latestSnapshot);
    }
  }

  return {
    connect,
    close: () => { if (channel) channel.close(); },
    getRoomCode: () => code,
    getStatus: () => wsStatus,
    getSnapshot: () => latestSnapshot,
    getPhase: () => phase,

    // Host actions (ignored if called by guest)
    claimClub: (clubId, stadium) => {
      if (role === 'host') {
        handleHostIncoming('claim_club', { clientToken, clubId, stadium });
      } else {
        guestSend('claim_club', { clientToken, clubId, stadium });
      }
    },
    toggleReady: (ready) => {
      if (role === 'host') handleHostIncoming('toggle_ready', { clientToken, ready });
      else guestSend('toggle_ready', { clientToken, ready });
    },
    setRoomOptions: ({ pace: nextPace, botDifficulty: nextDiff }) => {
      if (role !== 'host') return false;
      if (nextPace && PACE_PRESETS[nextPace]) {
        roomPace = nextPace;
        if (auction) applyPacePreset(auction, nextPace);
      }
      if (nextDiff && BOT_DIFFICULTIES[nextDiff]) {
        roomDiff = nextDiff;
        if (auction) applyDifficultyPreset(auction, nextDiff);
      }
      hostBroadcast('lobby_state', { snapshot: makeFullSnapshot() });
      return true;
    },
    startAuction: () => {
      if (role !== 'host') return false;
      clubs = cloneInitialClubs();
      syncClubManagersFromSeats();
      const humanClubIds = [...seats.values()].filter((s) => !s.isSpectator && s.clubId).map((s) => s.clubId);
      auction = createAuctionState({
        clubs,
        players,
        pace: roomPace,
        botDifficulty: roomDiff,
        rng,
        humanClubIds
      });
      season = null;
      phase = 'auction';
      paused = false;
      openNextLot(auction);
      onEvent({ type: 'gavel_tap' });
      hostBroadcast('auction_state', { snapshot: makeFullSnapshot() });
      return true;
    },
    setPaused: (flag) => {
      if (role !== 'host') return false;
      paused = Boolean(flag);
      if (auction) auction.paused = paused;
      hostBroadcast('host_pause', { paused, snapshot: makeFullSnapshot() });
      return true;
    },
    tickHostSecond: () => {
      if (role !== 'host' || phase !== 'auction' || !auction || paused) return;
      // Offline human auto-pass after 8s silence so nobody stalls the room
      for (const s of seats.values()) {
        if (!s.isHost && !s.isSpectator && s.clubId && (nowFn() - s.lastSeenAt) > GUEST_OFFLINE_MS && !auction.passedClubIds.has(s.clubId) && auction.currentBidderId !== s.clubId) {
          passLot(auction, { clubId: s.clubId });
        }
      }
      const res = tickClock(auction);
      if (res.resolved) {
        onEvent({ type: res.resolved.sold ? 'sold' : 'unsold', big: (res.resolved.lot?.ovr || 0) >= 90 });
        finishLotOrAdvance(res.resolved);
        return;
      }
      if (res.goingOnce) onEvent({ type: 'going_once' });
      hostBroadcast('lot_update', { snapshot: makeFullSnapshot() });
    },
    tryHostBotBid: () => {
      if (role !== 'host' || phase !== 'auction' || !auction || paused) return null;
      const pick = pickBotBid(auction, { nowMs: nowFn() });
      if (!pick) return null;
      const res = placeBid(auction, { clubId: pick.clubId, amount: pick.amount, isHuman: false, nowMs: nowFn() });
      if (!res.ok) return null;
      onEvent({ type: res.antiSnipe ? 'anti_snipe' : 'bid_raise', bidsCount: auction.lotBidsCount });
      hostBroadcast('bid_accepted', {
        bidSeq: res.bidSeq,
        currentBid: res.currentBid,
        bidderId: res.bidderId,
        timer: res.timer,
        antiSnipe: res.antiSnipe,
        logEntry: res.logEntry,
        snapshot: makeFullSnapshot()
      });
      return res;
    },
    simCurrentLot: () => {
      if (role !== 'host' || phase !== 'auction' || !auction) return false;
      const res = resolveLot(auction);
      onEvent({ type: res.sold ? 'sold' : 'unsold', big: (res.lot?.ovr || 0) >= 90 });
      finishLotOrAdvance(res);
      return true;
    },
    simDraftToEnd: () => {
      if (role !== 'host' || phase !== 'auction' || !auction) return false;
      simulateToEnd(auction);
      auction.clubs.forEach((c) => {
        c.tactical = buildTacticalFormation(c.squad, c.preferredFormation || null);
      });
      phase = 'ledger';
      hostBroadcast('ledger_state', { snapshot: makeFullSnapshot() });
      return true;
    },
    kickoffSeason: () => {
      if (role !== 'host' || !auction) return false;
      auction.clubs.forEach((c) => {
        c.tactical = buildTacticalFormation(c.squad, c.preferredFormation || null);
      });
      const rounds = generateRoundRobinSchedule(auction.clubs, rng);
      season = {
        rounds,
        currentRoundIdx: 0,
        standings: computeStandings(auction.clubs, rounds),
        goldenBoot: {},
        completed: false
      };
      phase = 'season';
      onEvent({ type: 'whistle' });
      hostBroadcast('season_round', { snapshot: makeFullSnapshot() });
      return true;
    },
    simNextRound: () => {
      if (role !== 'host' || phase !== 'season' || !season || !auction) return false;
      const myClubId = seats.get(clientToken)?.clubId || null;
      simulateRound(season, auction.clubs, rng, myClubId);
      if (season.completed) {
        phase = 'champion';
        onEvent({ type: 'champion' });
        hostBroadcast('season_complete', { snapshot: makeFullSnapshot() });
      } else {
        onEvent({ type: 'goal' });
        hostBroadcast('season_round', { snapshot: makeFullSnapshot() });
      }
      return true;
    },
    autoSimSeason: () => {
      if (role !== 'host' || phase !== 'season' || !season || !auction) return false;
      const myClubId = seats.get(clientToken)?.clubId || null;
      while (!season.completed) {
        simulateRound(season, auction.clubs, rng, myClubId);
      }
      phase = 'champion';
      onEvent({ type: 'champion' });
      hostBroadcast('season_complete', { snapshot: makeFullSnapshot() });
      return true;
    },
    triggerRematch: () => {
      if (role !== 'host') return false;
      clubs = cloneInitialClubs();
      syncClubManagersFromSeats();
      auction = null;
      season = null;
      phase = 'lobby';
      paused = false;
      hostBroadcast('lobby_state', { snapshot: makeFullSnapshot() });
      return true;
    },

    // Bidding & squad actions (work cleanly for both host & guest)
    sendBid: (lotIndex, amount) => {
      const mySeat = role === 'host' ? seats.get(clientToken) : null;
      const clubId = role === 'host' ? mySeat?.clubId : latestSnapshot?.myClubId;
      if (role === 'host') {
        handleHostIncoming('place_bid', { clientToken, clubId, lotIndex, amount });
      } else {
        guestSend('place_bid', { clientToken, clubId, lotIndex, amount });
      }
    },
    sendPass: (lotIndex) => {
      if (role === 'host') handleHostIncoming('pass_lot', { clientToken, lotIndex });
      else guestSend('pass_lot', { clientToken, lotIndex });
    },
    requestSwap: (starterName, benchName) => {
      const clubId = role === 'host' ? seats.get(clientToken)?.clubId : latestSnapshot?.myClubId;
      if (role === 'host') handleHostIncoming('request_swap', { clientToken, clubId, starterName, benchName });
      else guestSend('request_swap', { clientToken, clubId, starterName, benchName });
    },
    requestFormation: (formation) => {
      const clubId = role === 'host' ? seats.get(clientToken)?.clubId : latestSnapshot?.myClubId;
      if (role === 'host') handleHostIncoming('request_formation', { clientToken, clubId, formation });
      else guestSend('request_formation', { clientToken, clubId, formation });
    },
    sendPing: () => {
      if (role === 'guest') guestSend('presence_ping', { clientToken, ts: nowFn() });
    },
    checkHostHeartbeat: () => {
      if (role !== 'guest') return false;
      if (nowFn() - lastHostHeardAt > HOST_SILENCE_MS) {
        hostDisconnected = true;
        if (latestSnapshot) {
          latestSnapshot = { ...latestSnapshot, hostDisconnected: true };
          onState(latestSnapshot);
        }
        return true;
      }
      return false;
    },
    continueSoloFromSnapshot: () => {
      if (!latestSnapshot) return null;
      return {
        ...latestSnapshot,
        clubs: (latestSnapshot.clubs || []).map((c) => ({ ...c, squad: [...(c.squad || [])] })),
        myClubId: latestSnapshot.myClubId || 'c1',
        hostDisconnected: false
      };
    }
  };
}

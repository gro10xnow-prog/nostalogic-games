/**
 * Global Cricket Champions League — Host-Authoritative Live Room Sync
 * Reuses canonical public/js/realtime-channel.js on topic realtime:ccl:<CODE>.
 */

import { createRealtimeChannel } from '../../js/realtime-channel.js';
import { cloneInitialFranchises, BOT_DIFFICULTIES, PACE_PRESETS } from './config.js';
import { buildT20XI, applyCricketSwap } from './formation.js';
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
  getTopCaps
} from './season-engine.js';

const ROOM_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const HOST_SILENCE_MS = 12000;
const GUEST_OFFLINE_MS = 8000;
const JOIN_TIMEOUT_MS = 6000;

export function generateRoomCode(rng = Math.random) {
  let out = '';
  for (let i = 0; i < 6; i++) out += ROOM_ALPHABET[Math.floor(rng() * ROOM_ALPHABET.length) % ROOM_ALPHABET.length];
  return out;
}

export function normalizeRoomCode(raw) {
  return String(raw || '').trim().toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6);
}

export function buildRoomJoinUrl(roomCode, origin = (typeof window !== 'undefined' && window.location ? window.location.origin : 'https://nostalogic.games'), { board = false } = {}) {
  const qs = new URLSearchParams({ room: normalizeRoomCode(roomCode) });
  if (board) qs.set('board', '1');
  return `${origin}/cricket-auction/?${qs.toString()}`;
}

export function createRoomController({
  role = 'host',
  roomCode,
  clientToken,
  displayName = 'Coach',
  isBoardSpectator = false,
  players = [],
  pace = 'standard',
  botDifficulty = 'rival',
  initialState = null,
  rng = Math.random,
  channelFactory = createRealtimeChannel,
  nowFn = () => Date.now(),
  onState = () => {},
  onEvent = () => {},
  onStatus = () => {}
} = {}) {
  const code = normalizeRoomCode(roomCode) || generateRoomCode(rng);
  const topic = `realtime:ccl:${code}`;
  let channel = null;
  let wsStatus = 'idle';
  let seq = initialState?.seq || 0;
  let lastAcceptedSeq = -1;
  let lastHostHeardAt = nowFn();
  let hasHeardHost = false;
  let joinAttemptedAt = 0;
  let joinTimeoutFired = false;
  let hostDisconnected = false;

  let phase = initialState?.phase || 'lobby';
  let roomPace = PACE_PRESETS[initialState?.pace || pace] ? (initialState?.pace || pace) : 'standard';
  let roomDiff = BOT_DIFFICULTIES[initialState?.botDifficulty || botDifficulty] ? (initialState?.botDifficulty || botDifficulty) : 'rival';
  let paused = Boolean(initialState?.paused);

  const seats = new Map();
  let clubs = initialState?.clubs ? initialState.clubs.map((c) => ({ ...c, squad: [...(c.squad || [])] })) : cloneInitialFranchises();
  let auction = initialState?.auction
    ? {
      ...initialState.auction,
      clubs: (initialState.auction.clubs || []).map((c) => ({ ...c, squad: [...(c.squad || [])] })),
      passedClubIds: new Set(Array.isArray(initialState.auction.passedClubIds) ? initialState.auction.passedClubIds : []),
      humanClubIds: new Set(Array.isArray(initialState.auction.humanClubIds) ? initialState.auction.humanClubIds : []),
      rng
    }
    : null;
  let season = initialState?.season || null;
  let latestSnapshot = null;

  if (role === 'host') {
    if (Array.isArray(initialState?.members) && initialState.members.length > 0) {
      initialState.members.forEach((m) => {
        if (!m?.token) return;
        seats.set(m.token, {
          token: m.token,
          name: String(m.name || 'Coach').slice(0, 24),
          clubId: m.clubId || null,
          stadium: m.stadium || 'Mirpur Thunderdome',
          ready: Boolean(m.ready),
          lastSeenAt: nowFn(),
          isHost: m.token === clientToken || Boolean(m.isHost),
          isSpectator: Boolean(m.isSpectator)
        });
      });
    }
    if (!seats.has(clientToken)) {
      seats.set(clientToken, {
        token: clientToken,
        name: String(displayName || 'Host Coach').slice(0, 24),
        clubId: isBoardSpectator ? null : 'f1',
        stadium: 'Mirpur Thunderdome',
        ready: true,
        lastSeenAt: nowFn(),
        isHost: true,
        isSpectator: Boolean(isBoardSpectator)
      });
    }
  }

  function makeFullSnapshot() {
    const members = [...seats.values()].map((s) => ({
      token: s.token, name: s.name, clubId: s.clubId, stadium: s.stadium, ready: s.ready,
      isHost: s.isHost, isSpectator: s.isSpectator, online: (nowFn() - s.lastSeenAt) < GUEST_OFFLINE_MS
    }));
    const srcClubs = auction ? auction.clubs : clubs;
    const out = {
      roomCode: code,
      phase,
      pace: roomPace,
      botDifficulty: roomDiff,
      paused,
      members,
      clubs: srcClubs.map((c) => {
        const owner = members.find((m) => !m.isSpectator && m.clubId === c.id);
        return {
          ...c,
          manager: owner ? owner.name : c.coachName,
          isHuman: Boolean(owner),
          humanOnline: owner ? owner.online : false,
          tactical: c.tactical || (phase !== 'auction' && c.squad?.length ? buildT20XI(c.squad, c.preferredBalance || null) : undefined),
          squad: (c.squad || []).map((p) => ({ ...p }))
        };
      }),
      myToken: clientToken,
      myClubId: seats.get(clientToken)?.clubId || null,
      seq,
      hostDisconnected
    };
    if (auction) out.auction = createAuctionSnapshot(auction);
    if (season) {
      out.season = {
        rounds: season.rounds,
        currentRoundIdx: season.currentRoundIdx,
        standings: season.standings,
        caps: season.caps,
        topCaps: getTopCaps(season.caps, 5),
        completed: season.completed
      };
    }
    return out;
  }

  const nextEnv = (type, payload) => { seq++; return { type, roomCode: code, seq, ts: nowFn(), payload }; };

  function hostBroadcast(type, payload = {}) {
    if (role !== 'host') return;
    const env = nextEnv(type, payload);
    latestSnapshot = makeFullSnapshot();
    if (channel && channel.getStatus() === 'joined') channel.sendBroadcast('ccl_msg', env);
    onState(latestSnapshot);
  }

  function guestSend(type, payload = {}) {
    if (channel && channel.getStatus() === 'joined') {
      return channel.sendBroadcast('ccl_msg', nextEnv(type, payload));
    }
    return false;
  }

  function syncManagers() {
    const base = cloneInitialFranchises();
    const list = auction ? auction.clubs : clubs;
    list.forEach((c, idx) => {
      const owner = [...seats.values()].find((s) => !s.isSpectator && s.clubId === c.id);
      if (owner) { c.manager = owner.name; c.stadium = owner.stadium || c.stadium; }
      else c.manager = base[idx].coachName;
    });
  }

  function applyGuestSnap(snap, incomingSeq) {
    if (!snap) return;
    if (typeof incomingSeq === 'number' && incomingSeq < lastAcceptedSeq) return;
    if (typeof incomingSeq === 'number') lastAcceptedSeq = incomingSeq;
    lastHostHeardAt = nowFn();
    hasHeardHost = true;
    joinTimeoutFired = false;
    hostDisconnected = false;
    phase = snap.phase || phase;
    roomPace = snap.pace || roomPace;
    roomDiff = snap.botDifficulty || roomDiff;
    paused = Boolean(snap.paused);
    const me = Array.isArray(snap.members) ? snap.members.find((m) => m.token === clientToken) : null;
    latestSnapshot = {
      ...snap,
      myToken: clientToken,
      myClubId: isBoardSpectator ? null : (me?.clubId || null),
      isSpectator: isBoardSpectator ? true : Boolean(me?.isSpectator),
      hostDisconnected: false
    };
    onState(latestSnapshot);
  }

  function finishLotOrAdvance(res) {
    if (!auction) return;
    if (res?.finished || auction.finished) {
      auction.clubs.forEach((c) => { c.tactical = buildT20XI(c.squad, c.preferredBalance || null); });
      phase = 'ledger';
      hostBroadcast('ledger_state', { snapshot: makeFullSnapshot() });
      return;
    }
    const next = openNextLot(auction);
    if (next.finished) {
      auction.clubs.forEach((c) => { c.tactical = buildT20XI(c.squad, c.preferredBalance || null); });
      phase = 'ledger';
      hostBroadcast('ledger_state', { snapshot: makeFullSnapshot() });
    } else {
      onEvent({ type: 'gavel_tap' });
      hostBroadcast('lot_sold', { sold: Boolean(res?.sold), big: (res?.lot?.ovr || 0) >= 92, snapshot: makeFullSnapshot() });
    }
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
      const used = new Set([...seats.values()].filter((s) => !s.isSpectator && s.clubId).map((s) => s.clubId));
      const free = forceSpec ? null : clubs.find((c) => !used.has(c.id))?.id || null;
      seats.set(tok, {
        token: tok, name: String(payload.name || 'Friend').slice(0, 24),
        clubId: free, stadium: clubs.find((c) => c.id === free)?.stadium || 'Mirpur Thunderdome',
        ready: false, lastSeenAt: nowFn(), isHost: false, isSpectator: forceSpec || !free
      });
      syncManagers();
      hostBroadcast('welcome_snapshot', { targetToken: tok, snapshot: makeFullSnapshot() });
      return;
    }
    const seat = tok ? seats.get(tok) : null;
    if (!seat) return;
    seat.lastSeenAt = nowFn();

    if (type === 'presence_ping') {
      if (channel && channel.getStatus() === 'joined') channel.sendBroadcast('ccl_msg', nextEnv('presence_pong', { clientToken: tok }));
      return;
    }
    if (type === 'rename_coach') {
      const clean = String(payload?.name || '').trim().slice(0, 24);
      if (clean) {
        seat.name = clean;
        syncManagers();
        hostBroadcast(phase === 'lobby' ? 'lobby_state' : 'state_snapshot', { snapshot: makeFullSnapshot() });
      }
      return;
    }
    if (type === 'claim_club' && phase === 'lobby' && !seat.isSpectator) {
      const taken = [...seats.values()].some((s) => s.token !== tok && !s.isSpectator && s.clubId === payload.clubId);
      if (!taken && clubs.some((c) => c.id === payload.clubId)) {
        seat.clubId = payload.clubId;
        if (payload.stadium) seat.stadium = String(payload.stadium).slice(0, 40);
        syncManagers();
        hostBroadcast('lobby_state', { snapshot: makeFullSnapshot() });
      } else {
        hostBroadcast('action_rejected', { targetToken: tok, reason: 'Franchise already claimed.' });
      }
      return;
    }
    if (type === 'place_bid' && phase === 'auction' && auction && !seat.isSpectator) {
      if (payload.clubId && payload.clubId !== seat.clubId) {
        hostBroadcast('bid_rejected', { targetToken: tok, reason: 'You can only bid for your franchise.' });
        return;
      }
      const res = placeBid(auction, { clubId: seat.clubId, amount: payload.amount, lotIndex: payload.lotIndex, isHuman: true, nowMs: nowFn() });
      if (!res.ok) { hostBroadcast('bid_rejected', { targetToken: tok, reason: res.reason }); return; }
      onEvent({ type: res.antiSnipe ? 'anti_snipe' : 'bid_raise', bidsCount: auction.lotBidsCount });
      hostBroadcast('bid_accepted', { antiSnipe: res.antiSnipe, bidSeq: res.bidSeq, snapshot: makeFullSnapshot() });
      return;
    }
    if (type === 'pass_lot' && phase === 'auction' && auction && !seat.isSpectator) {
      const res = passLot(auction, { clubId: seat.clubId });
      if (res.ok && res.resolution) {
        onEvent({ type: res.resolution.sold ? 'sold' : 'unsold', big: (res.resolution.lot?.ovr || 0) >= 92 });
        finishLotOrAdvance(res.resolution);
        return;
      }
      hostBroadcast('lot_update', { snapshot: makeFullSnapshot() });
      return;
    }
    if (type === 'request_swap' && phase === 'ledger' && auction && !seat.isSpectator) {
      const club = auction.clubs.find((c) => c.id === seat.clubId);
      const res = applyCricketSwap(club, payload.starterName, payload.benchName);
      if (!res.ok) { hostBroadcast('action_rejected', { targetToken: tok, reason: res.reason }); return; }
      hostBroadcast('ledger_state', { snapshot: makeFullSnapshot() });
      return;
    }
    if (type === 'request_balance' && phase === 'ledger' && auction && !seat.isSpectator) {
      const club = auction.clubs.find((c) => c.id === seat.clubId);
      if (club) {
        club.preferredBalance = payload.balance;
        club.tactical = buildT20XI(club.squad, payload.balance);
        hostBroadcast('ledger_state', { snapshot: makeFullSnapshot() });
      }
    }
  }

  function handleGuestIncoming(env) {
    if (!env || typeof env !== 'object') return;
    const { type, seq: incomingSeq, payload } = env;
    if (type === 'presence_pong') { if (payload?.clientToken === clientToken) { lastHostHeardAt = nowFn(); hasHeardHost = true; } return; }
    if (typeof incomingSeq === 'number' && incomingSeq < lastAcceptedSeq) return;
    if (type === 'welcome_snapshot' || type === 'state_snapshot') {
      if (payload?.targetToken && payload.targetToken !== clientToken) return;
      applyGuestSnap(payload?.snapshot, incomingSeq);
      return;
    }
    if (type === 'bid_rejected' || type === 'action_rejected') {
      if (payload?.targetToken && payload.targetToken !== clientToken) return;
      onEvent({ type: 'rejected', reason: payload.reason });
      return;
    }
    if (type === 'bid_accepted') {
      applyGuestSnap(payload?.snapshot, incomingSeq);
      onEvent({ type: payload?.antiSnipe ? 'anti_snipe' : 'bid_raise', bidsCount: payload?.snapshot?.auction?.lotBidsCount || 1 });
      return;
    }
    if (payload?.snapshot) {
      applyGuestSnap(payload.snapshot, incomingSeq);
      if (type === 'lot_sold') onEvent({ type: payload.sold ? 'sold' : 'unsold', big: payload.big });
      if (type === 'season_round') onEvent({ type: 'bat_crack' });
      if (type === 'season_complete') onEvent({ type: 'champion' });
      if (type === 'auction_state') onEvent({ type: 'gavel_tap' });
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
            if (!joinAttemptedAt) joinAttemptedAt = nowFn();
            guestSend('join_request', { clientToken, name: displayName, isBoardSpectator });
          } else hostBroadcast('state_snapshot', { targetToken: null, snapshot: makeFullSnapshot() });
        }
      },
      onEvent: (ev, data) => {
        if (ev !== 'ccl_msg' || !data) return;
        if (role === 'host') handleHostIncoming(data.type, data.payload);
        else handleGuestIncoming(data);
      }
    });
    channel.connect();
    if (role === 'host') { latestSnapshot = makeFullSnapshot(); onState(latestSnapshot); }
  }

  return {
    connect,
    close: () => { if (channel) channel.close(); },
    getRoomCode: () => code,
    getStatus: () => wsStatus,
    getSnapshot: () => latestSnapshot,
    getPhase: () => phase,
    claimClub: (clubId, stadium) => role === 'host' ? handleHostIncoming('claim_club', { clientToken, clubId, stadium }) : guestSend('claim_club', { clientToken, clubId, stadium }),
    setRoomOptions: ({ pace: np, botDifficulty: nd }) => {
      if (role !== 'host') return false;
      if (np && PACE_PRESETS[np]) { roomPace = np; if (auction) applyPacePreset(auction, np); }
      if (nd && BOT_DIFFICULTIES[nd]) { roomDiff = nd; if (auction) applyDifficultyPreset(auction, nd); }
      hostBroadcast('lobby_state', { snapshot: makeFullSnapshot() });
      return true;
    },
    startAuction: () => {
      if (role !== 'host') return false;
      clubs = cloneInitialFranchises();
      syncManagers();
      const humanIds = [...seats.values()].filter((s) => !s.isSpectator && s.clubId).map((s) => s.clubId);
      auction = createAuctionState({ franchises: clubs, players, pace: roomPace, botDifficulty: roomDiff, rng, humanIds });
      season = null; phase = 'auction'; paused = false;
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
      for (const s of seats.values()) {
        if (!s.isHost && !s.isSpectator && s.clubId && (nowFn() - s.lastSeenAt) > GUEST_OFFLINE_MS && !auction.passedClubIds.has(s.clubId) && auction.currentBidderId !== s.clubId) {
          passLot(auction, { clubId: s.clubId });
        }
      }
      const res = tickClock(auction);
      if (res.resolved) {
        onEvent({ type: res.resolved.sold ? 'sold' : 'unsold', big: (res.resolved.lot?.ovr || 0) >= 92 });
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
      hostBroadcast('bid_accepted', { antiSnipe: res.antiSnipe, bidSeq: res.bidSeq, snapshot: makeFullSnapshot() });
      return res;
    },
    simCurrentLot: () => {
      if (role !== 'host' || phase !== 'auction' || !auction) return false;
      const res = resolveLot(auction);
      onEvent({ type: res.sold ? 'sold' : 'unsold', big: (res.lot?.ovr || 0) >= 92 });
      finishLotOrAdvance(res);
      return true;
    },
    simDraftToEnd: () => {
      if (role !== 'host' || phase !== 'auction' || !auction) return false;
      simulateToEnd(auction);
      auction.clubs.forEach((c) => { c.tactical = buildT20XI(c.squad, c.preferredBalance || null); });
      phase = 'ledger';
      hostBroadcast('ledger_state', { snapshot: makeFullSnapshot() });
      return true;
    },
    kickoffSeason: () => {
      if (role !== 'host' || !auction) return false;
      auction.clubs.forEach((c) => { c.tactical = buildT20XI(c.squad, c.preferredBalance || null); });
      const rounds = generateRoundRobinSchedule(auction.clubs, rng);
      season = { rounds, currentRoundIdx: 0, standings: computeStandings(auction.clubs, rounds), caps: { runs: {}, wkts: {} }, completed: false };
      phase = 'season';
      onEvent({ type: 'bat_crack' });
      hostBroadcast('season_round', { snapshot: makeFullSnapshot() });
      return true;
    },
    simNextRound: () => {
      if (role !== 'host' || phase !== 'season' || !season || !auction) return false;
      simulateRound(season, auction.clubs, rng, seats.get(clientToken)?.clubId || null);
      if (season.completed) { phase = 'champion'; onEvent({ type: 'champion' }); hostBroadcast('season_complete', { snapshot: makeFullSnapshot() }); }
      else { onEvent({ type: 'wicket_roar' }); hostBroadcast('season_round', { snapshot: makeFullSnapshot() }); }
      return true;
    },
    autoSimSeason: () => {
      if (role !== 'host' || phase !== 'season' || !season || !auction) return false;
      while (!season.completed) simulateRound(season, auction.clubs, rng, seats.get(clientToken)?.clubId || null);
      phase = 'champion';
      onEvent({ type: 'champion' });
      hostBroadcast('season_complete', { snapshot: makeFullSnapshot() });
      return true;
    },
    triggerRematch: () => {
      if (role !== 'host') return false;
      clubs = cloneInitialFranchises();
      syncManagers();
      auction = null; season = null; phase = 'lobby'; paused = false;
      hostBroadcast('lobby_state', { snapshot: makeFullSnapshot() });
      return true;
    },
    sendBid: (lotIndex, amount) => {
      const cid = role === 'host' ? seats.get(clientToken)?.clubId : latestSnapshot?.myClubId;
      if (role === 'host') handleHostIncoming('place_bid', { clientToken, clubId: cid, lotIndex, amount });
      else guestSend('place_bid', { clientToken, clubId: cid, lotIndex, amount });
    },
    sendPass: (lotIndex) => role === 'host' ? handleHostIncoming('pass_lot', { clientToken, lotIndex }) : guestSend('pass_lot', { clientToken, lotIndex }),
    requestSwap: (starterName, benchName) => role === 'host' ? handleHostIncoming('request_swap', { clientToken, starterName, benchName }) : guestSend('request_swap', { clientToken, starterName, benchName }),
    requestBalance: (balance) => role === 'host' ? handleHostIncoming('request_balance', { clientToken, balance }) : guestSend('request_balance', { clientToken, balance }),
    sendPing: () => { if (role === 'guest') guestSend('presence_ping', { clientToken }); },
    renameCoach: (newName) => {
      const clean = String(newName || '').trim().slice(0, 24);
      if (!clean) return;
      if (role === 'host') handleHostIncoming('rename_coach', { clientToken, name: clean });
      else guestSend('rename_coach', { clientToken, name: clean });
    },
    exportRoomState: () => {
      if (role !== 'host') return null;
      return {
        roomCode: code,
        seq,
        phase,
        pace: roomPace,
        botDifficulty: roomDiff,
        paused,
        members: [...seats.values()].map((s) => ({ ...s })),
        clubs: (auction ? auction.clubs : clubs).map((c) => ({ ...c, squad: [...(c.squad || [])] })),
        auction: auction
          ? {
            ...auction,
            clubs: auction.clubs.map((c) => ({ ...c, squad: [...(c.squad || [])] })),
            passedClubIds: [...(auction.passedClubIds || [])],
            humanClubIds: [...(auction.humanClubIds || [])],
            rng: undefined
          }
          : null,
        season: season ? { ...season, rounds: season.rounds.map((rd) => ({ ...rd, matches: rd.matches.map((m) => ({ ...m })) })) } : null
      };
    },
    checkHostHeartbeat: () => {
      if (role !== 'guest') return false;
      const now = nowFn();
      if (!hasHeardHost && joinAttemptedAt > 0 && !joinTimeoutFired && (now - joinAttemptedAt) > JOIN_TIMEOUT_MS) {
        joinTimeoutFired = true;
        onEvent({ type: 'room_not_found', roomCode: code });
        return true;
      }
      if (hasHeardHost && (now - lastHostHeardAt) > HOST_SILENCE_MS) {
        hostDisconnected = true;
        if (latestSnapshot) { latestSnapshot = { ...latestSnapshot, hostDisconnected: true }; onState(latestSnapshot); }
        return true;
      }
      return false;
    },
    continueSoloFromSnapshot: () => latestSnapshot ? { ...latestSnapshot, hostDisconnected: false, clubs: (latestSnapshot.clubs || []).map((c) => ({ ...c, squad: [...(c.squad || [])] })) } : null
  };
}

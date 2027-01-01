/**
 * The Super League V2 — Modular Entry Point
 * Unifies Solo Quick Draft & Host-Authoritative Live Rooms (Phones + Big Screen Board).
 */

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
import {
  createRoomController,
  generateRoomCode,
  normalizeRoomCode,
  buildRoomJoinUrl
} from './room-sync.js';
import { sfx } from './sound.js';
import { bindDoorsAndLobby, renderLobbyView } from './ui/doors-lobby.js';
import { bindAuctionView, renderAuctionView, openSquadModal } from './ui/auction-view.js';
import { bindBoardView, renderBoardView } from './ui/board-view.js';
import { bindLedgerView, renderLedgerView } from './ui/ledger-view.js';
import { bindSeasonView, renderSeasonView } from './ui/season-view.js';
import { bindChampionView, renderChampionView } from './ui/champion-view.js';

const STORAGE_DIFF = 'sl_bot_difficulty_v1';
const STORAGE_PACE = 'sl_pace_v1';
const STORAGE_NAME = 'sl_manager_name_v1';
const SESSION_TOKEN = 'sl_client_token_v1';

function getOrCreateToken() {
  try {
    let tok = sessionStorage.getItem(SESSION_TOKEN);
    if (!tok) {
      tok = 'sl_' + Math.random().toString(36).slice(2, 10) + Date.now().toString(36);
      sessionStorage.setItem(SESSION_TOKEN, tok);
    }
    return tok;
  } catch {
    return 'sl_' + Math.random().toString(36).slice(2, 10);
  }
}

function readPref(key, allowed, fallback) {
  try {
    const v = localStorage.getItem(key);
    return allowed.includes(v) ? v : fallback;
  } catch {
    return fallback;
  }
}

function savePref(key, val) {
  try { localStorage.setItem(key, val); } catch {}
}

function getPlayers() {
  /* global SUPERLEAGUE_PLAYERS */
  if (typeof SUPERLEAGUE_PLAYERS !== 'undefined' && Array.isArray(SUPERLEAGUE_PLAYERS)) {
    return SUPERLEAGUE_PLAYERS;
  }
  return typeof window !== 'undefined' && Array.isArray(window.SUPERLEAGUE_PLAYERS)
    ? window.SUPERLEAGUE_PLAYERS
    : [];
}

let toastTimer = null;
function showToast(msg) {
  const el = document.getElementById('superleague-toast');
  if (!el) return;
  el.textContent = msg;
  el.style.display = 'block';
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { el.style.display = 'none'; }, 2800);
}

const app = {
  mode: 'solo', // 'solo' | 'room'
  isHost: true,
  isBoardSpectator: false,
  boardOpen: false,
  screen: 'doors',
  clientToken: getOrCreateToken(),
  managerName: (() => {
    try { return localStorage.getItem(STORAGE_NAME) || 'Gaffer Firoz'; } catch { return 'Gaffer Firoz'; }
  })(),
  botDifficulty: readPref(STORAGE_DIFF, Object.keys(BOT_DIFFICULTIES), 'rival'),
  pace: readPref(STORAGE_PACE, Object.keys(PACE_PRESETS), 'standard'),
  myClubId: 'c1',
  myStadium: 'Hostel Nou Camp',
  expectedPlayers: '50 - 200',

  // Solo state
  soloClubs: cloneInitialClubs(),
  soloAuction: null,
  soloSeason: null,
  soloTickTimer: null,
  soloBotTimer: null,

  // Room state
  room: null,
  roomSnap: null,
  hostTickTimer: null,
  hostBotTimer: null,
  guestPingTimer: null,

  // Ledger UI state
  activeLedgerClubId: 'c1',
  selectedStarter: null,
  swapMsg: '',
  swapType: 'success',
  championHandle: null,
  rewardClaimed: false
};

function setScreen(name) {
  app.screen = name;
  document.querySelectorAll('.screen').forEach((s) => s.classList.remove('active'));
  const target = document.getElementById(`screen-${name}`);
  if (target) target.classList.add('active');
  document.body.classList.toggle('sl-board-mode', name === 'board');
  app.boardOpen = name === 'board';
  if (typeof window !== 'undefined' && typeof window.scrollTo === 'function') {
    window.scrollTo({ top: 0, behavior: 'instant' });
  }
}

function updateSfxButton() {
  const btn = document.getElementById('btn-toggle-sfx');
  if (!btn) return;
  const muted = sfx.isMuted();
  btn.textContent = muted ? '🔇 MUTED' : '🔊 SFX';
  btn.setAttribute('aria-pressed', muted ? 'true' : 'false');
}

function clearTimers() {
  clearInterval(app.soloTickTimer);
  clearInterval(app.soloBotTimer);
  clearInterval(app.hostTickTimer);
  clearInterval(app.hostBotTimer);
  clearInterval(app.guestPingTimer);
  app.soloTickTimer = null;
  app.soloBotTimer = null;
  app.hostTickTimer = null;
  app.hostBotTimer = null;
  app.guestPingTimer = null;
}

function getCurrentClubs() {
  if (app.mode === 'room' && app.roomSnap?.clubs) return app.roomSnap.clubs;
  if (app.soloAuction) return app.soloAuction.clubs;
  return app.soloClubs;
}

function getCurrentAuctionSnap() {
  if (app.mode === 'room') return app.roomSnap?.auction || null;
  return app.soloAuction ? createAuctionSnapshot(app.soloAuction) : null;
}

function getCurrentSeasonSnap() {
  if (app.mode === 'room') return app.roomSnap?.season || null;
  if (!app.soloSeason) return null;
  return {
    ...app.soloSeason,
    goldenBootLeaders: getGoldenBootLeaders(app.soloSeason.goldenBoot, 5)
  };
}

function getEffectiveMyClubId() {
  if (app.mode === 'room') return app.roomSnap?.myClubId || null;
  return app.myClubId;
}

function renderActive() {
  if (app.screen === 'lobby') {
    const clubs = getCurrentClubs().map((c) => {
      if (app.mode === 'room') return c;
      return { ...c, manager: c.id === app.myClubId ? app.managerName : c.manager, isHuman: c.id === app.myClubId };
    });
    renderLobbyView({
      mode: app.mode,
      isHost: app.isHost,
      roomCode: app.room ? app.room.getRoomCode() : '',
      wsStatus: app.room ? app.room.getStatus() : 'idle',
      clubs,
      myClubId: getEffectiveMyClubId(),
      myStadium: app.myStadium,
      members: app.roomSnap?.members || [],
      pace: app.mode === 'room' ? (app.roomSnap?.pace || app.pace) : app.pace,
      botDifficulty: app.mode === 'room' ? (app.roomSnap?.botDifficulty || app.botDifficulty) : app.botDifficulty,
      onSelectClub: (clubId) => {
        if (app.mode === 'room' && app.room) app.room.claimClub(clubId, app.myStadium);
        else { app.myClubId = clubId; renderActive(); }
      },
      onSelectStadium: (st) => {
        app.myStadium = st;
        if (app.mode === 'room' && app.room) app.room.claimClub(getEffectiveMyClubId() || 'c1', st);
        else renderActive();
      }
    });
  } else if (app.screen === 'auction') {
    const auctionSnap = getCurrentAuctionSnap();
    if (auctionSnap) {
      renderAuctionView({
        auction: auctionSnap,
        myClubId: getEffectiveMyClubId(),
        isHost: app.isHost,
        isRoomMode: app.mode === 'room',
        isSpectator: app.mode === 'room' && Boolean(app.roomSnap?.isSpectator || app.isBoardSpectator)
      });
    }
  } else if (app.screen === 'board') {
    const auctionSnap = getCurrentAuctionSnap();
    if (auctionSnap) {
      renderBoardView({
        auction: auctionSnap,
        roomCode: app.room ? app.room.getRoomCode() : '',
        isHost: app.isHost,
        isRoomMode: app.mode === 'room',
        stadiumName: app.myStadium
      });
    }
  } else if (app.screen === 'ledger') {
    const clubs = getCurrentClubs();
    if (!clubs.some((c) => c.id === app.activeLedgerClubId)) {
      app.activeLedgerClubId = getEffectiveMyClubId() || clubs[0]?.id || 'c1';
    }
    renderLedgerView({
      clubs,
      activeClubId: app.activeLedgerClubId,
      myClubId: getEffectiveMyClubId(),
      isHost: app.isHost,
      isRoomMode: app.mode === 'room',
      selectedStarter: app.selectedStarter,
      swapMsg: app.swapMsg,
      swapType: app.swapType,
      onSelectClubTab: (id) => { app.activeLedgerClubId = id; app.selectedStarter = null; app.swapMsg = ''; renderActive(); },
      onSelectFormation: (f) => {
        if (app.mode === 'room' && app.room) {
          app.room.requestFormation(f);
        } else {
          const c = clubs.find((x) => x.id === app.myClubId);
          if (c) {
            c.preferredFormation = f;
            c.tactical = buildTacticalFormation(c.squad, f);
            app.swapMsg = `Formation switched to ${c.tactical.formation}.`;
            app.swapType = 'success';
            renderActive();
          }
        }
      },
      onPickStarter: (name) => {
        app.selectedStarter = app.selectedStarter === name ? null : name;
        app.swapMsg = app.selectedStarter ? `Selected ${name} — tap a bench player to swap.` : '';
        app.swapType = 'success';
        renderActive();
      },
      onPickBench: (benchName) => {
        if (!app.selectedStarter) {
          app.swapMsg = 'Tap a Starting XI player first, then choose a substitute.';
          app.swapType = 'error';
          renderActive();
          return;
        }
        const starterName = app.selectedStarter;
        app.selectedStarter = null;
        if (app.mode === 'room' && app.room) {
          app.room.requestSwap(starterName, benchName);
        } else {
          const c = clubs.find((x) => x.id === app.myClubId);
          const res = applySquadSwap(c, starterName, benchName);
          app.swapMsg = res.ok ? `Swapped ${starterName} ⇄ ${benchName} (${c.tactical.formation})` : res.reason;
          app.swapType = res.ok ? 'success' : 'error';
          renderActive();
        }
      }
    });
  } else if (app.screen === 'season') {
    renderSeasonView({
      season: getCurrentSeasonSnap(),
      clubs: getCurrentClubs(),
      myClubId: getEffectiveMyClubId(),
      isHost: app.isHost,
      isRoomMode: app.mode === 'room'
    });
  } else if (app.screen === 'champion') {
    app.championHandle = renderChampionView({
      season: getCurrentSeasonSnap(),
      clubs: getCurrentClubs(),
      myClubId: getEffectiveMyClubId(),
      managerName: app.managerName,
      isHost: app.isHost,
      isRoomMode: app.mode === 'room',
      onToast: showToast
    });
  }
}

function maybeClaimSeasonReward() {
  if (app.rewardClaimed) return;
  const season = getCurrentSeasonSnap();
  const myId = getEffectiveMyClubId();
  if (!season?.standings?.length || !myId || !window.NostalogicBridge) return;
  app.rewardClaimed = true;
  const pos = season.standings.findIndex((r) => r.clubId === myId) + 1;
  const credits = pos === 1 ? 40 : (pos <= 3 ? 25 : 10);
  const rc = app.mode === 'room' && app.room ? app.room.getRoomCode() : null;
  window.NostalogicBridge.claimReward(
    'superleague',
    credits,
    `sl_${rc || 'solo'}_${Date.now()}`,
    rc,
    { position: pos, pts: season.standings[pos - 1]?.pts || 0 }
  ).then((res) => {
    if (res?.awarded > 0) showToast(`🏆 +${res.awarded} Won Credits added to your wallet!`);
  }).catch(() => {});
}

// --- SOLO LOOP ---
function startSoloAuction() {
  clearTimers();
  app.rewardClaimed = false;
  app.soloClubs = cloneInitialClubs();
  const userClub = app.soloClubs.find((c) => c.id === app.myClubId) || app.soloClubs[0];
  userClub.manager = app.managerName;
  userClub.stadium = app.myStadium;
  app.soloAuction = createAuctionState({
    clubs: app.soloClubs,
    players: getPlayers(),
    pace: app.pace,
    botDifficulty: app.botDifficulty,
    humanClubIds: [userClub.id]
  });
  app.soloSeason = null;
  openNextLot(app.soloAuction);
  sfx.play('gavel_tap');
  setScreen('auction');
  renderActive();

  app.soloTickTimer = setInterval(() => {
    if (!app.soloAuction || app.soloAuction.paused || app.soloAuction.finished) return;
    const res = tickClock(app.soloAuction);
    if (res.resolved) {
      sfx.play(res.resolved.sold ? 'sold' : 'unsold', { big: (res.resolved.lot?.ovr || 0) >= 90 });
      advanceSoloOrFinish();
    } else if (res.goingOnce) {
      sfx.play('going_once');
    }
    renderActive();
  }, 1000);

  app.soloBotTimer = setInterval(() => {
    if (!app.soloAuction || app.soloAuction.paused || app.soloAuction.finished) return;
    const pick = pickBotBid(app.soloAuction, { nowMs: Date.now() });
    if (pick) {
      const bidRes = placeBid(app.soloAuction, { clubId: pick.clubId, amount: pick.amount, nowMs: Date.now() });
      if (bidRes.ok) {
        sfx.play(bidRes.antiSnipe ? 'anti_snipe' : 'bid_raise', { bidsCount: app.soloAuction.lotBidsCount });
        renderActive();
      }
    }
  }, 1300);
}

function advanceSoloOrFinish() {
  if (!app.soloAuction) return;
  if (app.soloAuction.finished) {
    finishSoloDraft();
    return;
  }
  const next = openNextLot(app.soloAuction);
  if (next.finished) finishSoloDraft();
  else sfx.play('gavel_tap');
}

function finishSoloDraft() {
  clearTimers();
  app.soloAuction.clubs.forEach((c) => {
    c.tactical = buildTacticalFormation(c.squad, c.preferredFormation || null);
  });
  app.activeLedgerClubId = app.myClubId;
  app.selectedStarter = null;
  app.swapMsg = '';
  setScreen('ledger');
  renderActive();
}

function handleSoloBid(inc) {
  const st = app.soloAuction;
  if (!st || !st.currentLot) return;
  const amt = st.lotBidsCount === 0
    ? st.currentLot.basePrice + (inc > 20 ? inc - 20 : 0)
    : st.currentBid + inc;
  const res = placeBid(st, { clubId: app.myClubId, amount: amt, isHuman: true, nowMs: Date.now() });
  if (!res.ok) { showToast(res.reason || 'Bid rejected'); return; }
  sfx.play(res.antiSnipe ? 'anti_snipe' : 'bid_raise', { bidsCount: st.lotBidsCount });
  renderActive();
}

function handleSoloPass() {
  const st = app.soloAuction;
  if (!st || !st.currentLot) return;
  const res = passLot(st, { clubId: app.myClubId });
  if (res.ok && res.resolution) {
    sfx.play(res.resolution.sold ? 'sold' : 'unsold', { big: (res.resolution.lot?.ovr || 0) >= 90 });
    advanceSoloOrFinish();
  }
  renderActive();
}

// --- ROOM MODE ---
function teardownRoom() {
  clearTimers();
  if (app.room) { app.room.close(); app.room = null; }
  app.roomSnap = null;
  app.isBoardSpectator = false;
  document.getElementById('hostDisconnectOverlay')?.setAttribute('hidden', '');
}

function startRoomTimers() {
  clearTimers();
  if (app.isHost) {
    app.hostTickTimer = setInterval(() => { app.room?.tickHostSecond(); }, 1000);
    app.hostBotTimer = setInterval(() => { app.room?.tryHostBotBid(); }, 1400);
  } else {
    app.guestPingTimer = setInterval(() => {
      app.room?.sendPing();
      app.room?.checkHostHeartbeat();
    }, 3000);
  }
}

function onRoomSnapshot(snap) {
  app.roomSnap = snap;
  if (snap.myClubId) app.myClubId = snap.myClubId;
  document.getElementById('hostDisconnectOverlay')?.toggleAttribute('hidden', !snap.hostDisconnected);
  document.getElementById('pauseOverlay')?.toggleAttribute('hidden', !snap.paused || app.screen === 'doors');

  const wantScreen = (() => {
    if (app.isBoardSpectator && snap.phase === 'auction') return 'board';
    if (app.boardOpen && snap.phase === 'auction') return 'board';
    if (snap.phase === 'auction') return 'auction';
    if (snap.phase === 'ledger') return 'ledger';
    if (snap.phase === 'season') return 'season';
    if (snap.phase === 'champion') return 'champion';
    return 'lobby';
  })();

  if (wantScreen !== app.screen) {
    if (wantScreen === 'ledger') { app.activeLedgerClubId = app.myClubId || 'c1'; app.selectedStarter = null; }
    if (wantScreen === 'champion') maybeClaimSeasonReward();
    setScreen(wantScreen);
  }
  renderActive();
}

function onRoomEvent(ev) {
  if (ev.type === 'rejected') { showToast(ev.reason || 'Action rejected'); return; }
  if (['gavel_tap', 'bid_raise', 'anti_snipe', 'going_once', 'sold', 'unsold', 'whistle', 'goal', 'champion'].includes(ev.type)) {
    sfx.play(ev.type, ev);
  }
}

function openLiveRoom({ role, roomCode, boardOnly = false }) {
  teardownRoom();
  app.mode = 'room';
  app.isHost = role === 'host';
  app.isBoardSpectator = role === 'guest' && boardOnly;
  app.rewardClaimed = false;

  app.room = createRoomController({
    role,
    roomCode,
    clientToken: app.clientToken,
    displayName: app.managerName,
    isBoardSpectator: app.isBoardSpectator,
    players: getPlayers(),
    pace: app.pace,
    botDifficulty: app.botDifficulty,
    onState: onRoomSnapshot,
    onEvent: onRoomEvent,
    onStatus: () => { if (app.screen === 'lobby') renderActive(); }
  });
  app.room.connect();
  startRoomTimers();
  setScreen(boardOnly ? 'board' : 'lobby');
  renderActive();
}

function togglePause(force) {
  const next = typeof force === 'boolean' ? force : !(app.mode === 'room' ? app.roomSnap?.paused : app.soloAuction?.paused);
  if (app.mode === 'room' && app.room) {
    if (app.isHost) app.room.setPaused(next);
    else document.getElementById('pauseOverlay')?.toggleAttribute('hidden', !next);
    return;
  }
  if (app.soloAuction) app.soloAuction.paused = next;
  document.getElementById('pauseOverlay')?.toggleAttribute('hidden', !next);
}

// --- BIND ALL VIEWS ---
function boot() {
  const nameInput = document.getElementById('manager-name-input');
  if (nameInput) nameInput.value = app.managerName;
  updateSfxButton();

  document.addEventListener('pointerdown', () => sfx.unlock(), { once: true });
  document.addEventListener('keydown', () => sfx.unlock(), { once: true });

  document.getElementById('app-brand-btn')?.addEventListener('click', () => { window.location.href = '/'; });
  document.getElementById('btn-toggle-sfx')?.addEventListener('click', () => {
    sfx.toggleMute();
    updateSfxButton();
  });
  document.getElementById('btn-open-pause')?.addEventListener('click', () => togglePause(true));
  document.getElementById('btn-pause-resume')?.addEventListener('click', () => togglePause(false));
  document.getElementById('btn-pause-home')?.addEventListener('click', () => {
    togglePause(false);
    teardownRoom();
    app.mode = 'solo';
    app.isHost = true;
    setScreen('doors');
  });

  document.getElementById('btn-continue-solo')?.addEventListener('click', () => {
    const fork = app.room?.continueSoloFromSnapshot();
    teardownRoom();
    app.mode = 'solo';
    app.isHost = true;
    if (fork?.clubs?.length) {
      app.soloClubs = fork.clubs;
      app.myClubId = fork.myClubId || 'c1';
      if (fork.auction?.currentLot) {
        app.soloAuction = createAuctionState({
          clubs: fork.clubs,
          players: getPlayers(),
          pace: fork.pace || app.pace,
          botDifficulty: fork.botDifficulty || app.botDifficulty,
          humanClubIds: [app.myClubId]
        });
        openNextLot(app.soloAuction);
        setScreen('auction');
      } else {
        setScreen('lobby');
      }
      renderActive();
    } else {
      setScreen('doors');
    }
  });
  document.getElementById('btn-disconnect-home')?.addEventListener('click', () => {
    teardownRoom();
    app.mode = 'solo';
    app.isHost = true;
    setScreen('doors');
  });

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && app.screen !== 'doors') {
      togglePause();
    } else if ((e.key === 'Enter' || e.key === ' ') && app.screen === 'champion' && !['INPUT', 'TEXTAREA'].includes(document.activeElement?.tagName)) {
      e.preventDefault();
      document.getElementById('btn-rematch')?.click();
    }
  });

  bindDoorsAndLobby({
    onCreateRoom: async () => {
      let code = generateRoomCode();
      try {
        if (window.NostalogicBridge?.createRoom) {
          const r = await window.NostalogicBridge.createRoom('superleague', 10);
          if (r?.code) code = normalizeRoomCode(r.code);
        }
      } catch {}
      openLiveRoom({ role: 'host', roomCode: code });
      showToast(`Live Room ${code} opened — share QR!`);
    },
    onJoinRoom: async (rawCode) => {
      const code = normalizeRoomCode(rawCode);
      if (code.length !== 6) { showToast('Enter a valid 6-character room code.'); return; }
      try {
        if (window.NostalogicBridge?.joinRoom) {
          window.NostalogicBridge.joinRoom(code, app.managerName).catch(() => {});
        }
      } catch {}
      openLiveRoom({ role: 'guest', roomCode: code });
    },
    onPlaySolo: () => {
      teardownRoom();
      app.mode = 'solo';
      app.isHost = true;
      setScreen('lobby');
      renderActive();
    },
    onChangeName: (val) => {
      app.managerName = String(val || 'Gaffer').trim().slice(0, 24) || 'Gaffer';
      savePref(STORAGE_NAME, app.managerName);
    },
    onSetDifficulty: (d) => {
      app.botDifficulty = d;
      savePref(STORAGE_DIFF, d);
      if (app.mode === 'room' && app.room) app.room.setRoomOptions({ botDifficulty: d });
      else if (app.soloAuction) applyDifficultyPreset(app.soloAuction, d);
      renderActive();
    },
    onSetPace: (p) => {
      app.pace = p;
      savePref(STORAGE_PACE, p);
      if (app.mode === 'room' && app.room) app.room.setRoomOptions({ pace: p });
      else if (app.soloAuction) applyPacePreset(app.soloAuction, p);
      renderActive();
    },
    onCopyRoomLink: async () => {
      if (!app.room) return;
      const url = buildRoomJoinUrl(app.room.getRoomCode());
      try { await navigator.clipboard.writeText(url); showToast('✓ Invite link copied!'); }
      catch { showToast(`Room Code: ${app.room.getRoomCode()}`); }
    },
    onOpenBoard: () => {
      if (app.mode === 'room' && app.room) {
        if (app.screen === 'lobby') {
          app.room.startAuction();
          setScreen('board');
        } else {
          setScreen('board');
        }
      } else {
        if (!app.soloAuction) startSoloAuction();
        setScreen('board');
      }
      renderActive();
    },
    onBackToDoors: () => {
      teardownRoom();
      app.mode = 'solo';
      app.isHost = true;
      setScreen('doors');
    },
    onStartAuction: () => {
      if (app.mode === 'room' && app.room) app.room.startAuction();
      else startSoloAuction();
    }
  });

  bindAuctionView({
    onBid: (inc) => {
      if (app.mode === 'room' && app.room) {
        const snap = getCurrentAuctionSnap();
        if (!snap?.currentLot) return;
        const amt = snap.lotBidsCount === 0
          ? snap.currentLot.basePrice + (inc > 20 ? inc - 20 : 0)
          : snap.currentBid + inc;
        app.room.sendBid(snap.currentLotIdx - 1, amt);
      } else {
        handleSoloBid(inc);
      }
    },
    onPass: () => {
      if (app.mode === 'room' && app.room) {
        const snap = getCurrentAuctionSnap();
        app.room.sendPass(snap ? snap.currentLotIdx - 1 : 0);
      } else {
        handleSoloPass();
      }
    },
    onOpenSquad: () => {
      const myClub = getCurrentClubs().find((c) => c.id === getEffectiveMyClubId());
      if (myClub) openSquadModal(myClub);
    },
    onSimLot: () => {
      if (app.mode === 'room' && app.room) app.room.simCurrentLot();
      else if (app.soloAuction) {
        const res = resolveLot(app.soloAuction);
        sfx.play(res.sold ? 'sold' : 'unsold', { big: (res.lot?.ovr || 0) >= 90 });
        advanceSoloOrFinish();
        renderActive();
      }
    },
    onSimToEnd: () => {
      if (app.mode === 'room' && app.room) app.room.simDraftToEnd();
      else if (app.soloAuction) {
        simulateToEnd(app.soloAuction);
        finishSoloDraft();
      }
    },
    onOpenBoard: () => { setScreen('board'); renderActive(); }
  });

  bindBoardView({
    onExitBoard: () => { setScreen(getCurrentAuctionSnap() ? 'auction' : 'lobby'); renderActive(); },
    onTogglePause: () => togglePause(),
    onTogglePace: () => {
      const cur = app.mode === 'room' ? (app.roomSnap?.pace || app.pace) : app.pace;
      const next = cur === 'turbo' ? 'standard' : 'turbo';
      app.pace = next;
      savePref(STORAGE_PACE, next);
      if (app.mode === 'room' && app.room) app.room.setRoomOptions({ pace: next });
      else if (app.soloAuction) applyPacePreset(app.soloAuction, next);
      renderActive();
    },
    onSimLot: () => {
      if (app.mode === 'room' && app.room) app.room.simCurrentLot();
      else if (app.soloAuction) {
        resolveLot(app.soloAuction);
        advanceSoloOrFinish();
        renderActive();
      }
    },
    onSimToEnd: () => {
      if (app.mode === 'room' && app.room) app.room.simDraftToEnd();
      else if (app.soloAuction) { simulateToEnd(app.soloAuction); finishSoloDraft(); }
    }
  });

  bindLedgerView({
    onKickoff: () => {
      if (app.mode === 'room' && app.room) { app.room.kickoffSeason(); return; }
      const clubs = getCurrentClubs();
      const rounds = generateRoundRobinSchedule(clubs);
      app.soloSeason = {
        rounds,
        currentRoundIdx: 0,
        standings: computeStandings(clubs, rounds),
        goldenBoot: {},
        completed: false
      };
      sfx.play('whistle');
      setScreen('season');
      renderActive();
    }
  });

  bindSeasonView({
    onSimRound: () => {
      if (app.mode === 'room' && app.room) { app.room.simNextRound(); return; }
      if (!app.soloSeason) return;
      simulateRound(app.soloSeason, getCurrentClubs(), Math.random, app.myClubId);
      sfx.play(app.soloSeason.completed ? 'champion' : 'goal');
      renderActive();
    },
    onAutoSim: () => {
      if (app.mode === 'room' && app.room) { app.room.autoSimSeason(); return; }
      if (!app.soloSeason) return;
      while (!app.soloSeason.completed) {
        simulateRound(app.soloSeason, getCurrentClubs(), Math.random, app.myClubId);
      }
      sfx.play('champion');
      renderActive();
    },
    onViewChampion: () => {
      maybeClaimSeasonReward();
      setScreen('champion');
      renderActive();
    }
  });

  bindChampionView({
    onExport: (type) => { app.championHandle?.exportCard(type); },
    onShare: async () => {
      const verdict = app.championHandle?.verdict;
      const text = verdict
        ? `I finished #${verdict.position} in The Super League! "${verdict.humour}" — Play live: ${window.location.origin}/superleague/`
        : `Join my Super League auction on Nostalogic Games!`;
      try {
        if (navigator.share) await navigator.share({ title: 'The Super League', text });
        else { await navigator.clipboard.writeText(text); showToast('✓ Share text copied!'); }
      } catch {
        try { await navigator.clipboard.writeText(text); showToast('✓ Share text copied!'); } catch {}
      }
    },
    onRematch: () => {
      if (app.mode === 'room' && app.room) { app.room.triggerRematch(); return; }
      startSoloAuction();
    },
    onSelectExpectedPlayers: (val) => { app.expectedPlayers = val; },
    getExpectedPlayers: () => app.expectedPlayers,
    getManagerName: () => app.managerName,
    onToast: showToast
  });

  // Check URL deep link (?room=XXXXXX & ?board=1)
  const params = new URLSearchParams(window.location.search);
  const urlRoom = normalizeRoomCode(params.get('room'));
  const urlBoard = params.get('board') === '1';
  if (urlRoom.length === 6) {
    openLiveRoom({ role: 'guest', roomCode: urlRoom, boardOnly: urlBoard });
  } else {
    setScreen('doors');
  }
}

if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
else boot();

/**
 * Global Cricket Champions League (Super Cup) — Main Entry Point
 */

import { CRICKET_PLAYERS } from '../data/players.js';
import { cloneInitialFranchises, BOT_DIFFICULTIES, PACE_PRESETS } from './config.js';
import { loadDropInPlayerManifest } from './card-art.js';
import { buildT20XI, applyCricketSwap } from './formation.js';
import {
  createAuctionState, openNextLot, placeBid, passLot, tickClock,
  pickBotBid, resolveLot, simulateToEnd, applyPacePreset, applyDifficultyPreset,
  createSnapshot as createAuctionSnapshot
} from './auction-engine.js';
import { generateRoundRobinSchedule, simulateRound, computeStandings, getTopCaps } from './season-engine.js';
import { createRoomController, generateRoomCode, normalizeRoomCode, buildRoomJoinUrl } from './room-sync.js';
import { sfx } from './sound.js';
import { renderDoorsParade, bindDoorsLobby, renderLobby } from './ui/doors-lobby.js';
import { bindAuctionView, renderAuctionView, openSquadModal, bindBoardView, renderBoardView } from './ui/auction-view.js';
import { bindLedgerSeasonChamp, renderLedger, renderSeason, renderChampion } from './ui/ledger-season-champ.js';

const TOK_KEY = 'ccl_client_token_v1';
const HOST_STATE_PREFIX = 'ccl_host_room_';
const DIFF_KEY = 'ccl_bot_diff_v1';
const PACE_KEY = 'ccl_pace_v1';
const NAME_KEY = 'ccl_coach_name_v1';

const getToken = () => {
  try {
    let t = localStorage.getItem(TOK_KEY) || sessionStorage.getItem(TOK_KEY);
    if (!t) { t = 'ccl_' + Math.random().toString(36).slice(2, 10) + Date.now().toString(36); }
    localStorage.setItem(TOK_KEY, t);
    sessionStorage.setItem(TOK_KEY, t);
    return t;
  } catch { return 'ccl_' + Math.random().toString(36).slice(2, 10); }
};
const saveHostRoomState = (code, data) => {
  try { if (code && data) localStorage.setItem(HOST_STATE_PREFIX + code, JSON.stringify(data)); } catch {}
};
const loadHostRoomState = (code) => {
  try { const raw = code ? localStorage.getItem(HOST_STATE_PREFIX + code) : null; return raw ? JSON.parse(raw) : null; } catch { return null; }
};
const clearHostRoomState = (code) => {
  try { if (code) localStorage.removeItem(HOST_STATE_PREFIX + code); } catch {}
};
const readPref = (k, ok, fb) => { try { const v = localStorage.getItem(k); return ok.includes(v) ? v : fb; } catch { return fb; } };
const savePref = (k, v) => { try { localStorage.setItem(k, v); } catch {} };

let toastTimer = null;
function toast(msg) {
  const el = document.getElementById('ccl-toast');
  if (!el) return;
  el.textContent = msg;
  el.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { el.hidden = true; }, 2800);
}

const app = {
  mode: 'solo', isHost: true, isBoardSpec: false, boardOpen: false, screen: 'doors',
  token: getToken(),
  name: (() => { try { return localStorage.getItem(NAME_KEY) || 'Coach Firoz'; } catch { return 'Coach Firoz'; } })(),
  diff: readPref(DIFF_KEY, Object.keys(BOT_DIFFICULTIES), 'rival'),
  pace: readPref(PACE_KEY, Object.keys(PACE_PRESETS), 'standard'),
  myClubId: 'f1',
  myStadium: 'Mirpur Thunderdome',
  soloClubs: cloneInitialFranchises(),
  soloAuction: null,
  soloSeason: null,
  room: null, roomSnap: null,
  timers: [],
  activeLedgerId: 'f1',
  selectedStarter: null, swapMsg: '', swapErr: false,
  champHandle: null, rewardClaimed: false
};

const clearAllTimers = () => { app.timers.forEach(clearInterval); app.timers = []; };
const getClubs = () => app.mode === 'room' && app.roomSnap?.clubs ? app.roomSnap.clubs : (app.soloAuction ? app.soloAuction.clubs : app.soloClubs);
const getAuctionSnap = () => app.mode === 'room' ? app.roomSnap?.auction || null : (app.soloAuction ? createAuctionSnapshot(app.soloAuction) : null);
const getSeasonSnap = () => app.mode === 'room' ? app.roomSnap?.season || null : (app.soloSeason ? { ...app.soloSeason, topCaps: getTopCaps(app.soloSeason.caps, 5) } : null);
const getMyClubId = () => app.mode === 'room' ? (app.roomSnap?.myClubId || null) : app.myClubId;

function setScreen(name) {
  app.screen = name;
  document.querySelectorAll('.screen').forEach((s) => s.classList.remove('active'));
  document.getElementById(`screen-${name}`)?.classList.add('active');
  document.body.classList.toggle('ccl-board-mode', name === 'board');
  app.boardOpen = name === 'board';
  window.scrollTo?.({ top: 0, behavior: 'instant' });
}

function updateSfxBtn() {
  const b = document.getElementById('btn-toggle-sfx');
  if (b) b.textContent = sfx.isMuted() ? '🔇 MUTED' : '🔊 SFX';
}

function renderActive() {
  if (app.screen === 'lobby') {
    const clubs = getClubs().map((c) => app.mode === 'room' ? c : { ...c, manager: c.id === app.myClubId ? app.name : c.coachName, isHuman: c.id === app.myClubId });
    renderLobby({
      mode: app.mode, isHost: app.isHost, roomCode: app.room?.getRoomCode() || '',
      wsStatus: app.room?.getStatus() || 'idle', clubs, myClubId: getMyClubId(),
      members: app.roomSnap?.members || [],
      pace: app.mode === 'room' ? (app.roomSnap?.pace || app.pace) : app.pace,
      botDifficulty: app.mode === 'room' ? (app.roomSnap?.botDifficulty || app.diff) : app.diff,
      onSelectClub: (id, st) => {
        app.myStadium = st || app.myStadium;
        if (app.mode === 'room' && app.room) app.room.claimClub(id, st);
        else { app.myClubId = id; renderActive(); }
      }
    });
  } else if (app.screen === 'auction') {
    const snap = getAuctionSnap();
    if (snap) renderAuctionView({ auction: snap, myClubId: getMyClubId(), isHost: app.isHost, isRoomMode: app.mode === 'room', isSpectator: app.mode === 'room' && Boolean(app.roomSnap?.isSpectator || app.isBoardSpec) });
  } else if (app.screen === 'board') {
    const snap = getAuctionSnap();
    if (snap) renderBoardView({ auction: snap, roomCode: app.room?.getRoomCode() || '', isHost: app.isHost, isRoomMode: app.mode === 'room', stadiumName: app.myStadium });
  } else if (app.screen === 'ledger') {
    const clubs = getClubs();
    if (!clubs.some((c) => c.id === app.activeLedgerId)) app.activeLedgerId = getMyClubId() || clubs[0]?.id || 'f1';
    renderLedger({
      clubs, activeId: app.activeLedgerId, myClubId: getMyClubId(),
      isHost: app.isHost, isRoomMode: app.mode === 'room',
      selectedStarter: app.selectedStarter, swapMsg: app.swapMsg, swapErr: app.swapErr,
      onTab: (id) => { app.activeLedgerId = id; app.selectedStarter = null; app.swapMsg = ''; renderActive(); },
      onBalance: (bal) => {
        if (app.mode === 'room' && app.room) app.room.requestBalance(bal);
        else {
          const c = clubs.find((x) => x.id === app.myClubId);
          if (c) { c.preferredBalance = bal; c.tactical = buildT20XI(c.squad, bal); app.swapMsg = `Balance set to ${bal}.`; app.swapErr = false; renderActive(); }
        }
      },
      onStarter: (n) => { app.selectedStarter = app.selectedStarter === n ? null : n; app.swapMsg = app.selectedStarter ? `Selected ${n} — tap an Impact Sub.` : ''; app.swapErr = false; renderActive(); },
      onBench: (sub) => {
        if (!app.selectedStarter) { app.swapMsg = 'Pick a Starting XI player first.'; app.swapErr = true; renderActive(); return; }
        const st = app.selectedStarter; app.selectedStarter = null;
        if (app.mode === 'room' && app.room) app.room.requestSwap(st, sub);
        else {
          const c = clubs.find((x) => x.id === app.myClubId);
          const res = applyCricketSwap(c, st, sub);
          app.swapMsg = res.ok ? `Swapped ${st} ⇄ ${sub}` : res.reason; app.swapErr = !res.ok; renderActive();
        }
      }
    });
  } else if (app.screen === 'season') {
    renderSeason({ season: getSeasonSnap(), clubs: getClubs(), myClubId: getMyClubId(), isHost: app.isHost, isRoomMode: app.mode === 'room' });
  } else if (app.screen === 'champion') {
    app.champHandle = renderChampion({ season: getSeasonSnap(), clubs: getClubs(), myClubId: getMyClubId(), managerName: app.name, isHost: app.isHost, isRoomMode: app.mode === 'room', onToast: toast });
  }
}

function maybeClaimReward() {
  if (app.rewardClaimed) return;
  const s = getSeasonSnap(), me = getMyClubId();
  if (!s?.standings?.length || !me || !window.NostalogicBridge) return;
  const pos = s.standings.findIndex((r) => r.clubId === me) + 1;
  if (pos !== 1) return; // Preserves existing cricket-auction 20 Won Credits 1st-place-only policy
  app.rewardClaimed = true;
  const rc = app.mode === 'room' && app.room ? app.room.getRoomCode() : null;
  window.NostalogicBridge.claimReward('cricket-auction', 20, `ccl_${rc || 'solo'}_${Date.now()}`, rc, { position: 1, pts: s.standings[0]?.pts || 0 })
    .then((res) => { if (res?.awarded > 0) toast(`🏆 +${res.awarded} Won Credits awarded!`); })
    .catch(() => {});
}

function startSoloAuction() {
  clearAllTimers();
  app.rewardClaimed = false;
  app.soloClubs = cloneInitialFranchises();
  const me = app.soloClubs.find((c) => c.id === app.myClubId) || app.soloClubs[0];
  me.manager = app.name;
  app.soloAuction = createAuctionState({ franchises: app.soloClubs, players: CRICKET_PLAYERS, pace: app.pace, botDifficulty: app.diff, humanIds: [me.id] });
  app.soloSeason = null;
  openNextLot(app.soloAuction);
  sfx.play('gavel_tap');
  setScreen('auction');
  renderActive();

  app.timers.push(setInterval(() => {
    if (!app.soloAuction || app.soloAuction.paused || app.soloAuction.finished) return;
    const res = tickClock(app.soloAuction);
    if (res.resolved) { sfx.play(res.resolved.sold ? 'sold' : 'unsold', { big: (res.resolved.lot?.ovr || 0) >= 92 }); advanceSolo(); }
    else if (res.goingOnce) sfx.play('going_once');
    renderActive();
  }, 1000));
  app.timers.push(setInterval(() => {
    if (!app.soloAuction || app.soloAuction.paused || app.soloAuction.finished) return;
    const pick = pickBotBid(app.soloAuction, { nowMs: Date.now() });
    if (pick) {
      const br = placeBid(app.soloAuction, { clubId: pick.clubId, amount: pick.amount, nowMs: Date.now() });
      if (br.ok) { sfx.play(br.antiSnipe ? 'anti_snipe' : 'bid_raise', { bidsCount: app.soloAuction.lotBidsCount }); renderActive(); }
    }
  }, 1300));
}

function advanceSolo() {
  if (!app.soloAuction) return;
  if (app.soloAuction.finished) { finishSolo(); return; }
  const next = openNextLot(app.soloAuction);
  if (next.finished) finishSolo();
  else sfx.play('gavel_tap');
}

function finishSolo() {
  clearAllTimers();
  app.soloAuction.clubs.forEach((c) => { c.tactical = buildT20XI(c.squad, c.preferredBalance || null); });
  app.activeLedgerId = app.myClubId; app.selectedStarter = null; app.swapMsg = '';
  setScreen('ledger'); renderActive();
}

function teardownRoom({ clearSaved = false } = {}) {
  clearAllTimers();
  if (clearSaved && app.room && app.isHost) clearHostRoomState(app.room.getRoomCode());
  if (app.room) { app.room.close(); app.room = null; }
  app.roomSnap = null; app.isBoardSpec = false;
  document.getElementById('hostDisconnectOverlay').hidden = true;
  if (clearSaved && window.history?.replaceState) {
    window.history.replaceState(null, '', window.location.pathname);
  }
}

function openRoom({ role, roomCode, boardOnly = false, initialState = null }) {
  teardownRoom();
  app.mode = 'room'; app.isHost = role === 'host'; app.isBoardSpec = role === 'guest' && boardOnly; app.rewardClaimed = false;
  app.room = createRoomController({
    role, roomCode, clientToken: app.token, displayName: app.name, isBoardSpectator: app.isBoardSpec,
    players: CRICKET_PLAYERS, pace: app.pace, botDifficulty: app.diff, initialState,
    onState: (snap) => {
      app.roomSnap = snap;
      if (snap.myClubId) app.myClubId = snap.myClubId;
      if (app.isHost && app.room) {
        const exported = app.room.exportRoomState();
        if (exported) saveHostRoomState(app.room.getRoomCode(), exported);
      }
      document.getElementById('hostDisconnectOverlay').hidden = !snap.hostDisconnected;
      document.getElementById('pauseOverlay').hidden = !snap.paused || app.screen === 'doors';
      const target = (app.isBoardSpec && snap.phase === 'auction') || (app.boardOpen && snap.phase === 'auction') ? 'board' : snap.phase;
      if (target && target !== app.screen) {
        if (target === 'ledger') { app.activeLedgerId = app.myClubId || 'f1'; app.selectedStarter = null; }
        if (target === 'champion') maybeClaimReward();
        setScreen(target);
      }
      renderActive();
    },
    onEvent: (ev) => {
      if (ev.type === 'room_not_found') {
        toast(`No live host found for room ${ev.roomCode} — check the code or ask the host to reopen.`);
        teardownRoom({ clearSaved: true }); app.mode = 'solo'; app.isHost = true; setScreen('doors');
        return;
      }
      if (ev.type === 'rejected') { toast(ev.reason || 'Action rejected'); return; }
      sfx.play(ev.type, ev);
    },
    onStatus: () => { if (app.screen === 'lobby') renderActive(); }
  });
  app.room.connect();
  if (app.isHost && window.history?.replaceState) {
    window.history.replaceState(null, '', `${window.location.pathname}?room=${app.room.getRoomCode()}&host=1`);
  }
  if (app.isHost) {
    app.timers.push(setInterval(() => app.room?.tickHostSecond(), 1000));
    app.timers.push(setInterval(() => app.room?.tryHostBotBid(), 1400));
  } else {
    app.timers.push(setInterval(() => { app.room?.sendPing(); app.room?.checkHostHeartbeat(); }, 2000));
  }
  const startScreen = boardOnly ? 'board' : (initialState?.phase || 'lobby');
  setScreen(startScreen);
  renderActive();
}

function togglePause(force) {
  const next = typeof force === 'boolean' ? force : !(app.mode === 'room' ? app.roomSnap?.paused : app.soloAuction?.paused);
  if (app.mode === 'room' && app.room && app.isHost) { app.room.setPaused(next); return; }
  if (app.soloAuction) app.soloAuction.paused = next;
  document.getElementById('pauseOverlay').hidden = !next;
}

function boot() {
  loadDropInPlayerManifest();
  renderDoorsParade();
  document.getElementById('manager-name-input').value = app.name;
  updateSfxBtn();

  document.addEventListener('pointerdown', () => sfx.unlock(), { once: true });
  document.addEventListener('keydown', () => sfx.unlock(), { once: true });
  document.getElementById('btn-toggle-sfx')?.addEventListener('click', () => { sfx.toggleMute(); updateSfxBtn(); });
  document.getElementById('btn-open-pause')?.addEventListener('click', () => togglePause(true));
  document.getElementById('btn-pause-resume')?.addEventListener('click', () => togglePause(false));
  document.getElementById('btn-pause-home')?.addEventListener('click', () => { togglePause(false); teardownRoom({ clearSaved: true }); app.mode = 'solo'; app.isHost = true; setScreen('doors'); });
  document.getElementById('btn-disconnect-home')?.addEventListener('click', () => { teardownRoom({ clearSaved: true }); app.mode = 'solo'; app.isHost = true; setScreen('doors'); });
  document.getElementById('btn-continue-solo')?.addEventListener('click', () => {
    const fork = app.room?.continueSoloFromSnapshot();
    teardownRoom(); app.mode = 'solo'; app.isHost = true;
    if (fork?.clubs?.length) {
      app.soloClubs = fork.clubs; app.myClubId = fork.myClubId || 'f1';
      app.soloAuction = createAuctionState({ franchises: fork.clubs, players: CRICKET_PLAYERS, pace: fork.pace || app.pace, botDifficulty: fork.botDifficulty || app.diff, humanIds: [app.myClubId] });
      openNextLot(app.soloAuction); setScreen('auction'); renderActive();
    } else setScreen('doors');
  });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && app.screen !== 'doors') togglePause();
    else if ((e.key === 'Enter' || e.key === ' ') && app.screen === 'champion') { e.preventDefault(); document.getElementById('btn-rematch')?.click(); }
  });

  bindDoorsLobby({
    onCreateRoom: async () => {
      let code = generateRoomCode();
      try { const r = await window.NostalogicBridge?.createRoom?.('cricket-auction', 10); if (r?.code) code = normalizeRoomCode(r.code); } catch {}
      openRoom({ role: 'host', roomCode: code });
      toast(`Live Room ${code} ready — share QR!`);
    },
    onJoinRoom: (raw) => {
      const code = normalizeRoomCode(raw);
      if (code.length !== 6) { toast('Enter a 6-character room code.'); return; }
      window.NostalogicBridge?.joinRoom?.(code, app.name)?.catch?.(() => {});
      openRoom({ role: 'guest', roomCode: code });
    },
    onPlaySolo: () => { teardownRoom(); app.mode = 'solo'; app.isHost = true; setScreen('lobby'); renderActive(); },
    onChangeName: (v) => {
      app.name = String(v || 'Coach').trim().slice(0, 24) || 'Coach';
      savePref(NAME_KEY, app.name);
      if (app.mode === 'room' && app.room) app.room.renameCoach(app.name);
      else renderActive();
    },
    onSetDiff: (d) => { app.diff = d; savePref(DIFF_KEY, d); if (app.mode === 'room') app.room?.setRoomOptions({ botDifficulty: d }); else if (app.soloAuction) applyDifficultyPreset(app.soloAuction, d); renderActive(); },
    onSetPace: (p) => { app.pace = p; savePref(PACE_KEY, p); if (app.mode === 'room') app.room?.setRoomOptions({ pace: p }); else if (app.soloAuction) applyPacePreset(app.soloAuction, p); renderActive(); },
    onCopyLink: async () => {
      if (!app.room) return;
      try { await navigator.clipboard.writeText(buildRoomJoinUrl(app.room.getRoomCode())); toast('✓ Invite link copied!'); }
      catch { toast(`Code: ${app.room.getRoomCode()}`); }
    },
    onOpenBoard: () => {
      if (app.mode === 'room' && app.room) { if (app.screen === 'lobby') app.room.startAuction(); setScreen('board'); }
      else { if (!app.soloAuction) startSoloAuction(); setScreen('board'); }
      renderActive();
    },
    onBack: () => { teardownRoom({ clearSaved: true }); app.mode = 'solo'; app.isHost = true; setScreen('doors'); },
    onStart: () => { if (app.mode === 'room' && app.room) app.room.startAuction(); else startSoloAuction(); }
  });

  bindAuctionView({
    onBid: (inc) => {
      if (app.mode === 'room' && app.room) {
        const s = getAuctionSnap(); if (!s?.currentLot) return;
        const amt = s.lotBidsCount === 0 ? s.currentLot.basePrice + (inc > 20 ? inc - 20 : 0) : s.currentBid + inc;
        app.room.sendBid(s.currentLotIdx - 1, amt);
      } else if (app.soloAuction?.currentLot) {
        const st = app.soloAuction;
        const amt = st.lotBidsCount === 0 ? st.currentLot.basePrice + (inc > 20 ? inc - 20 : 0) : st.currentBid + inc;
        const res = placeBid(st, { clubId: app.myClubId, amount: amt, isHuman: true, nowMs: Date.now() });
        if (!res.ok) { toast(res.reason); return; }
        sfx.play(res.antiSnipe ? 'anti_snipe' : 'bid_raise', { bidsCount: st.lotBidsCount });
        renderActive();
      }
    },
    onPass: () => {
      if (app.mode === 'room' && app.room) app.room.sendPass((getAuctionSnap()?.currentLotIdx || 1) - 1);
      else if (app.soloAuction?.currentLot) {
        const r = passLot(app.soloAuction, { clubId: app.myClubId });
        if (r.ok && r.resolution) { sfx.play(r.resolution.sold ? 'sold' : 'unsold', { big: (r.resolution.lot?.ovr || 0) >= 92 }); advanceSolo(); }
        renderActive();
      }
    },
    onOpenSquad: () => openSquadModal(getClubs().find((c) => c.id === getMyClubId())),
    onSimLot: () => {
      if (app.mode === 'room' && app.room) app.room.simCurrentLot();
      else if (app.soloAuction) { const r = resolveLot(app.soloAuction); sfx.play(r.sold ? 'sold' : 'unsold'); advanceSolo(); renderActive(); }
    },
    onSimToEnd: () => {
      if (app.mode === 'room' && app.room) app.room.simDraftToEnd();
      else if (app.soloAuction) { simulateToEnd(app.soloAuction); finishSolo(); }
    },
    onOpenBoard: () => { setScreen('board'); renderActive(); }
  });

  bindBoardView({
    onExit: () => { setScreen(getAuctionSnap() ? 'auction' : 'lobby'); renderActive(); },
    onPause: () => togglePause(),
    onTogglePace: () => {
      const cur = app.mode === 'room' ? (app.roomSnap?.pace || app.pace) : app.pace;
      const nxt = cur === 'turbo' ? 'standard' : 'turbo';
      app.pace = nxt; savePref(PACE_KEY, nxt);
      if (app.mode === 'room') app.room?.setRoomOptions({ pace: nxt });
      else if (app.soloAuction) applyPacePreset(app.soloAuction, nxt);
      renderActive();
    },
    onSimLot: () => {
      if (app.mode === 'room') app.room?.simCurrentLot();
      else if (app.soloAuction) { resolveLot(app.soloAuction); advanceSolo(); renderActive(); }
    },
    onSimEnd: () => {
      if (app.mode === 'room') app.room?.simDraftToEnd();
      else if (app.soloAuction) { simulateToEnd(app.soloAuction); finishSolo(); }
    }
  });

  bindLedgerSeasonChamp({
    onKickoff: () => {
      if (app.mode === 'room') { app.room?.kickoffSeason(); return; }
      const clubs = getClubs();
      const rounds = generateRoundRobinSchedule(clubs);
      app.soloSeason = { rounds, currentRoundIdx: 0, standings: computeStandings(clubs, rounds), caps: { runs: {}, wkts: {} }, completed: false };
      sfx.play('bat_crack'); setScreen('season'); renderActive();
    },
    onSimRound: () => {
      if (app.mode === 'room') { app.room?.simNextRound(); return; }
      if (!app.soloSeason) return;
      simulateRound(app.soloSeason, getClubs(), Math.random, app.myClubId);
      sfx.play(app.soloSeason.completed ? 'champion' : 'wicket_roar');
      renderActive();
    },
    onAutoSim: () => {
      if (app.mode === 'room') { app.room?.autoSimSeason(); return; }
      if (!app.soloSeason) return;
      while (!app.soloSeason.completed) simulateRound(app.soloSeason, getClubs(), Math.random, app.myClubId);
      sfx.play('champion'); renderActive();
    },
    onViewChampion: () => { maybeClaimReward(); setScreen('champion'); renderActive(); },
    onExport: (t) => app.champHandle?.exportCard(t),
    onShare: async () => {
      const v = app.champHandle?.verdict;
      const text = v ? `I finished #${v.position} in Global Cricket Champions League! "${v.humour}" — ${window.location.origin}/cricket-auction/` : `Join my Super Cup live T20 auction!`;
      try { if (navigator.share) await navigator.share({ title: 'Super Cup', text }); else { await navigator.clipboard.writeText(text); toast('✓ Share text copied!'); } }
      catch { try { await navigator.clipboard.writeText(text); toast('✓ Share text copied!'); } catch {} }
    },
    onRematch: () => { if (app.mode === 'room') app.room?.triggerRematch(); else startSoloAuction(); }
  });

  const params = new URLSearchParams(window.location.search);
  const rc = normalizeRoomCode(params.get('room'));
  if (rc.length === 6) {
    const savedHost = params.get('host') === '1' ? loadHostRoomState(rc) : null;
    if (savedHost && savedHost.roomCode === rc) {
      openRoom({ role: 'host', roomCode: rc, initialState: savedHost });
      toast(`Restored live room ${rc} after reload!`);
    } else {
      openRoom({ role: 'guest', roomCode: rc, boardOnly: params.get('board') === '1' });
    }
  } else setScreen('doors');
}

if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
else boot();

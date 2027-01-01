/**
 * Global Cricket Champions League — Pure Auction Engine
 * Supports 10 global franchises, 180 players, 2,000 Cr purse,
 * pace presets, anti-snipe, hard cap, difficulty bots & role-legal backfill.
 */

import { BOT_DIFFICULTIES, PACE_PRESETS, SQUAD_SIZE } from './config.js';
import { getPurseGuardInfo } from './purse-guard.js';

function shuffle(items, rng) {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

export function getPaceConfig(pace = 'standard') {
  return PACE_PRESETS[pace] || PACE_PRESETS.standard;
}

export function getDifficultyConfig(diff = 'rival') {
  return BOT_DIFFICULTIES[diff] || BOT_DIFFICULTIES.rival;
}

export function buildAuctionQueue(players, rng = Math.random) {
  const marquees = shuffle(players.filter((p) => p.ovr >= 92), rng);
  const elite = shuffle(players.filter((p) => p.ovr >= 88 && p.ovr < 92), rng);
  const rest = shuffle(players.filter((p) => p.ovr < 88), rng);
  return [...marquees, ...elite, ...rest];
}

export function createAuctionState({
  franchises,
  players,
  pace = 'standard',
  botDifficulty = 'rival',
  rng = Math.random,
  humanIds = [],
  queue = null
}) {
  const normPace = PACE_PRESETS[pace] ? pace : 'standard';
  const normDiff = BOT_DIFFICULTIES[botDifficulty] ? botDifficulty : 'rival';
  return {
    clubs: franchises.map((f) => ({ ...f, squad: Array.isArray(f.squad) ? [...f.squad] : [] })),
    auctionQueue: Array.isArray(queue) ? [...queue] : buildAuctionQueue(players, rng),
    currentLotIdx: 0,
    currentLot: null,
    currentBid: 0,
    currentBidderId: null,
    bidSeq: 0,
    timer: getPaceConfig(normPace).openSec,
    lotBidsCount: 0,
    lotSecondsElapsed: 0,
    lotClockResets: 0,
    antiSnipeActive: false,
    goingOnceActive: false,
    quickCloseActive: false,
    benchPhaseActive: false,
    passedClubIds: new Set(),
    humanClubIds: new Set(humanIds),
    pace: normPace,
    botDifficulty: normDiff,
    lastBotBidMs: 0,
    auctionHistory: [],
    bidLogs: [],
    finished: false,
    paused: false,
    rng
  };
}

function appendLog(state, text, club = null) {
  const entry = { text, clubId: club?.id || null, color: club?.accent || null, ts: Date.now() };
  state.bidLogs.unshift(entry);
  if (state.bidLogs.length > 40) state.bidLogs.length = 40;
  return entry;
}

export function applyPacePreset(state, pace) {
  if (!PACE_PRESETS[pace]) return false;
  state.pace = pace;
  return true;
}

export function applyDifficultyPreset(state, diff) {
  if (!BOT_DIFFICULTIES[diff]) return false;
  state.botDifficulty = diff;
  return true;
}

export function openNextLot(state) {
  while (state.currentLotIdx < state.auctionQueue.length) {
    if (state.clubs.every((c) => c.squad.length >= SQUAD_SIZE)) {
      state.finished = true;
      state.currentLot = null;
      return { state, finished: true, lot: null };
    }
    const lot = state.auctionQueue[state.currentLotIdx++];
    const anyCanBid = state.clubs.some((c) => {
      const g = getPurseGuardInfo(c, lot);
      return g.allowed && g.maxBid >= lot.basePrice;
    });
    if (!anyCanBid) continue;

    if (!state.benchPhaseActive && state.clubs.every((c) => c.squad.length >= 11)) {
      state.benchPhaseActive = true;
    }

    const paceCfg = getPaceConfig(state.pace);
    state.currentLot = lot;
    state.currentBid = lot.basePrice;
    state.currentBidderId = null;
    state.timer = state.benchPhaseActive
      ? paceCfg.benchOpenSec
      : (lot.ovr >= 92 ? paceCfg.marqueeOpenSec : paceCfg.openSec);
    state.lotBidsCount = 0;
    state.lotSecondsElapsed = 0;
    state.lotClockResets = 0;
    state.antiSnipeActive = false;
    state.goingOnceActive = false;
    state.quickCloseActive = false;
    state.passedClubIds = new Set();

    appendLog(state, `LOT #${state.currentLotIdx}: ${lot.name} (${lot.role} · ${lot.ovr}) opens at ${lot.basePrice} Cr`);
    return { state, finished: false, lot };
  }

  backfillIncompleteSquads(state);
  state.currentLot = null;
  state.finished = true;
  return { state, finished: true, lot: null };
}

export function placeBid(state, { clubId, amount, lotIndex = null, isHuman = false, nowMs = 0 }) {
  if (state.finished || !state.currentLot) return { ok: false, reason: 'No active lot.' };
  if (lotIndex !== null && lotIndex !== state.currentLotIdx - 1) return { ok: false, reason: 'Lot moved on — refresh.' };
  if (state.paused) return { ok: false, reason: 'Auction is paused.' };
  const club = state.clubs.find((c) => c.id === clubId);
  if (!club) return { ok: false, reason: 'Invalid franchise.' };
  if (state.passedClubIds.has(clubId)) return { ok: false, reason: 'You already passed on this lot.' };
  if (state.currentBidderId === clubId) return { ok: false, reason: 'You already hold the paddle!' };

  const lot = state.currentLot;
  const minNext = state.lotBidsCount === 0 ? lot.basePrice : state.currentBid + 20;
  const numAmt = Math.round(Number(amount));
  if (!Number.isFinite(numAmt) || numAmt < minNext) {
    return { ok: false, reason: `Outbid — minimum next bid is ${minNext} Cr.` };
  }
  const guard = getPurseGuardInfo(club, lot);
  if (!guard.allowed || numAmt > guard.maxBid) {
    return { ok: false, reason: guard.reason };
  }

  const paceCfg = getPaceConfig(state.pace);
  const wasTimer = state.timer;
  const maxResets = lot.ovr >= 92 ? 8 : 4;
  let antiSnipe = false;

  state.currentBid = numAmt;
  state.currentBidderId = clubId;
  state.lotBidsCount++;
  state.bidSeq++;
  if (!isHuman && nowMs > 0) state.lastBotBidMs = nowMs;

  if (state.lotSecondsElapsed >= paceCfg.hardCapSec || state.lotClockResets >= maxResets) {
    state.goingOnceActive = true;
    state.antiSnipeActive = false;
    state.timer = Math.min(state.timer, 3);
  } else {
    state.lotClockResets++;
    state.quickCloseActive = false;
    state.goingOnceActive = false;
    antiSnipe = wasTimer <= paceCfg.antiSnipeThresholdSec;
    state.antiSnipeActive = antiSnipe;
    state.timer = Math.max(state.timer, paceCfg.resetSec);
  }

  const logEntry = appendLog(state, `${isHuman ? '⚡' : '🤖'} ${club.short} raised to ${numAmt} Cr`, club);
  return { ok: true, antiSnipe, bidSeq: state.bidSeq, currentBid: numAmt, bidderId: clubId, timer: state.timer, goingOnce: state.goingOnceActive, logEntry };
}

export function passLot(state, { clubId }) {
  if (state.finished || !state.currentLot) return { ok: false, reason: 'No active lot.' };
  if (state.currentBidderId === clubId) return { ok: false, reason: 'Leading bidder cannot pass.' };
  const club = state.clubs.find((c) => c.id === clubId);
  if (!club) return { ok: false, reason: 'Invalid franchise.' };

  if (!state.passedClubIds.has(clubId)) {
    state.passedClubIds.add(clubId);
    appendLog(state, `👋 ${club.short} passed on ${state.currentLot.name}`, club);
  }

  const humansDone = state.humanClubIds.size > 0 &&
    [...state.humanClubIds].every((id) => state.passedClubIds.has(id) || state.clubs.find((c) => c.id === id)?.squad.length >= SQUAD_SIZE);

  if (humansDone && state.currentLot) {
    const fast = resolveExpressLane(state);
    if (fast) return { ok: true, expressLane: true, ...fast };
  }

  const remaining = state.clubs.filter((c) => c.squad.length < SQUAD_SIZE && !state.passedClubIds.has(c.id));
  const allPassed = remaining.length === 0 || (remaining.length === 1 && remaining[0].id === state.currentBidderId);
  if (allPassed) state.timer = 0;
  else if (state.lotBidsCount === 0 && state.lotSecondsElapsed >= 5 && humansDone) {
    state.quickCloseActive = true;
    state.timer = Math.min(state.timer, 2);
  }
  return { ok: true, allPassed, expressLane: false };
}

function getBotMaxWilling(lot, diffCfg) {
  const premium = lot.ovr >= 93 ? 150 : (lot.ovr >= 88 ? 75 : 35);
  return Math.round(lot.basePrice + premium * diffCfg.ceilingMult);
}

export function pickBotBid(state, { minIntervalMs = 1200, nowMs = 0 } = {}) {
  if (state.finished || state.paused || !state.currentLot || state.timer <= 0) return null;
  if (nowMs > 0 && state.lastBotBidMs > 0 && nowMs - state.lastBotBidMs < minIntervalMs) return null;

  const lot = state.currentLot;
  const maxWilling = getBotMaxWilling(lot, getDifficultyConfig(state.botDifficulty));
  const activeBase = state.lotBidsCount === 0 ? lot.basePrice : state.currentBid;
  const nextMin = state.lotBidsCount === 0 ? lot.basePrice : activeBase + 20;

  const eligible = state.clubs.filter((c) => {
    if (state.humanClubIds.has(c.id)) return false;
    if (c.id === state.currentBidderId) return false;
    if (state.passedClubIds.has(c.id)) return false;
    const g = getPurseGuardInfo(c, lot);
    return g.allowed && nextMin <= Math.min(g.maxBid, maxWilling);
  });
  if (eligible.length === 0) return null;

  const bot = eligible[Math.floor(state.rng() * eligible.length)];
  const g = getPurseGuardInfo(bot, lot);
  const incs = state.lotBidsCount === 0 ? [0, 0, 20] : [20, 20, 20, 50, 50, 100];
  const valid = incs.filter((i) => activeBase + i <= Math.min(g.maxBid, maxWilling));
  const inc = valid.length ? valid[Math.floor(state.rng() * valid.length)] : (state.lotBidsCount === 0 ? 0 : 20);
  return { clubId: bot.id, amount: activeBase + inc };
}

function resolveExpressLane(state) {
  const lot = state.currentLot;
  const maxWilling = getBotMaxWilling(lot, getDifficultyConfig(state.botDifficulty));
  const startBid = state.lotBidsCount === 0 ? lot.basePrice : state.currentBid + 20;

  const inFit = state.clubs.filter((c) => {
    if (state.humanClubIds.has(c.id) || c.id === state.currentBidderId || state.passedClubIds.has(c.id)) return false;
    const g = getPurseGuardInfo(c, lot);
    return g.allowed && startBid <= Math.min(g.maxBid, maxWilling);
  });
  if (inFit.length === 0) return null;
  inFit.sort((a, b) => {
    const ar = a.squad.filter((p) => p.role === lot.role).length;
    const br = b.squad.filter((p) => p.role === lot.role).length;
    return ar !== br ? ar - br : b.purse - a.purse;
  });
  const winner = inFit[0];
  const g = getPurseGuardInfo(winner, lot);
  const price = Math.min(g.maxBid, Math.max(startBid, Math.min(maxWilling, startBid + (inFit.length > 1 ? 20 : 0))));
  state.currentBidderId = winner.id;
  state.currentBid = price;
  state.lotBidsCount++;
  state.bidSeq++;
  return { resolution: resolveLot(state) };
}

export function tickClock(state) {
  if (state.finished || state.paused || !state.currentLot) return {};
  const paceCfg = getPaceConfig(state.pace);
  state.lotSecondsElapsed++;
  state.timer = Math.max(0, state.timer - 1);

  if (state.lotSecondsElapsed >= paceCfg.hardCapSec && state.timer > 3) {
    state.timer = 3;
    state.goingOnceActive = true;
    return { goingOnce: true };
  }
  if (state.timer === 0) return { resolved: resolveLot(state) };
  if (state.timer <= 3 && state.lotBidsCount > 0) {
    state.goingOnceActive = true;
    return { goingOnce: true };
  }
  return {};
}

export function resolveLot(state) {
  const lot = state.currentLot;
  if (!lot) return { sold: false, lot: null, finished: state.finished };

  let result;
  if (state.currentBidderId && state.lotBidsCount > 0) {
    const winner = state.clubs.find((c) => c.id === state.currentBidderId);
    if (winner) {
      winner.purse -= state.currentBid;
      winner.squad.push({ ...lot, boughtPrice: state.currentBid });
      state.auctionHistory.push({ lot, winnerId: winner.id, price: state.currentBid });
      appendLog(state, `🔨 SOLD! ${lot.name} → ${winner.short} (${state.currentBid} Cr)`, winner);
      result = { sold: true, winnerId: winner.id, winnerName: winner.name, price: state.currentBid, lot };
    }
  }
  if (!result) {
    state.auctionHistory.push({ lot, winnerId: null, price: 0 });
    appendLog(state, `⏭ UNSOLD: ${lot.name}`);
    result = { sold: false, winnerId: null, price: 0, lot };
  }

  state.currentLot = null;
  state.antiSnipeActive = false;
  state.goingOnceActive = false;
  state.quickCloseActive = false;
  state.bidSeq++;
  if (state.clubs.every((c) => c.squad.length >= SQUAD_SIZE)) state.finished = true;
  result.finished = state.finished;
  return result;
}

export function backfillIncompleteSquads(state) {
  const used = new Set();
  state.clubs.forEach((c) => c.squad.forEach((p) => used.add(p.id)));
  const pool = state.auctionQueue.filter((p) => !used.has(p.id));

  for (const club of state.clubs) {
    while (club.squad.length < SQUAD_SIZE) {
      const cnt = (r) => club.squad.filter((p) => p.role === r).length;
      let targetRole = null;
      if (cnt('WK') === 0) targetRole = 'WK';
      else if (cnt('BOWL') < 3) targetRole = 'BOWL';
      else if (cnt('ALL') < 1) targetRole = 'ALL';
      else if (cnt('BAT') < 3) targetRole = 'BAT';
      else if (cnt('BOWL') + cnt('ALL') < 5) targetRole = 'BOWL';

      let idx = targetRole ? pool.findIndex((p) => p.role === targetRole) : -1;
      if (idx < 0) idx = pool.findIndex((p) => getPurseGuardInfo(club, p).allowed && p.basePrice <= club.purse);
      if (idx < 0) idx = pool.findIndex((p) => p.basePrice <= club.purse);
      if (idx < 0) idx = pool.length > 0 ? 0 : -1;
      if (idx < 0) break;

      const pick = pool.splice(idx, 1)[0];
      const price = Math.min(pick.basePrice, Math.max(0, club.purse));
      club.purse -= price;
      club.squad.push({ ...pick, boughtPrice: price });
    }
  }
}

export function simulateToEnd(state) {
  if (!state.currentLot && !state.finished) openNextLot(state);
  let guard = 0;
  while (!state.finished && guard < 240) {
    guard++;
    const lot = state.currentLot;
    if (!lot) { openNextLot(state); continue; }

    const eligible = state.clubs.filter((c) => {
      if (c.id === state.currentBidderId) return false;
      const g = getPurseGuardInfo(c, lot);
      return g.allowed && g.maxBid >= lot.basePrice;
    });
    if (eligible.length > 0) {
      eligible.sort((a, b) => {
        const ar = a.squad.filter((p) => p.role === lot.role).length;
        const br = b.squad.filter((p) => p.role === lot.role).length;
        if (ar !== br) return ar - br;
        if (a.squad.length !== b.squad.length) return a.squad.length - b.squad.length;
        return b.purse - a.purse;
      });
      const buyer = eligible[0];
      const g = getPurseGuardInfo(buyer, lot);
      const price = state.lotBidsCount > 0 ? Math.min(g.maxBid, state.currentBid + 20) : lot.basePrice;
      if (price <= g.maxBid) {
        state.currentBidderId = buyer.id;
        state.currentBid = price;
        state.lotBidsCount++;
      }
    }
    resolveLot(state);
    if (!state.finished) openNextLot(state);
  }
  backfillIncompleteSquads(state);
  state.currentLot = null;
  state.finished = true;
  return state;
}

export function createSnapshot(state) {
  return {
    clubs: state.clubs.map((c) => ({ ...c, squad: c.squad.map((p) => ({ ...p })) })),
    currentLotIdx: state.currentLotIdx,
    queueRemaining: Math.max(0, state.auctionQueue.length - state.currentLotIdx),
    nextLots: state.auctionQueue.slice(state.currentLotIdx, state.currentLotIdx + 4),
    currentLot: state.currentLot ? { ...state.currentLot } : null,
    currentBid: state.currentBid,
    currentBidderId: state.currentBidderId,
    bidSeq: state.bidSeq,
    timer: state.timer,
    lotBidsCount: state.lotBidsCount,
    antiSnipeActive: state.antiSnipeActive,
    goingOnceActive: state.goingOnceActive,
    quickCloseActive: state.quickCloseActive,
    benchPhaseActive: state.benchPhaseActive,
    passedClubIds: [...state.passedClubIds],
    humanClubIds: [...state.humanClubIds],
    pace: state.pace,
    botDifficulty: state.botDifficulty,
    bidLogs: state.bidLogs.slice(0, 15),
    finished: state.finished,
    paused: state.paused
  };
}

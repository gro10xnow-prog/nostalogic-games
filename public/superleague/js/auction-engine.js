/**
 * The Super League — Pure Auction Engine (DOM-free, deterministic with rng)
 * Preserves canonical rules: 10 clubs, 2,000 pts purse, 15-man squads,
 * strict +20/+50/+100 increments, pace presets, anti-snipe trigger, hard cap,
 * Express Lane, difficulty-scaled bots, and end-of-draft safety backfill.
 */

import { BOT_DIFFICULTIES, PACE_PRESETS, SQUAD_SIZE } from './config.js';
import { getPurseGuardInfo } from './purse-guard.js';

function shuffleWithRng(items, rng) {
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

export function getDifficultyConfig(botDifficulty = 'rival') {
  return BOT_DIFFICULTIES[botDifficulty] || BOT_DIFFICULTIES.rival;
}

export function buildAuctionQueue(players, rng = Math.random) {
  const marquees = shuffleWithRng(players.filter((p) => p.ovr >= 91), rng);
  const elite = shuffleWithRng(players.filter((p) => p.ovr >= 88 && p.ovr < 91), rng);
  const rest = shuffleWithRng(players.filter((p) => p.ovr < 88), rng);
  return [...marquees, ...elite, ...rest];
}

export function createAuctionState({
  clubs,
  players,
  pace = 'standard',
  botDifficulty = 'rival',
  rng = Math.random,
  humanClubIds = [],
  queue = null
}) {
  const normPace = PACE_PRESETS[pace] ? pace : 'standard';
  const normDiff = BOT_DIFFICULTIES[botDifficulty] ? botDifficulty : 'rival';
  const clonedClubs = clubs.map((c) => ({ ...c, squad: Array.isArray(c.squad) ? [...c.squad] : [] }));
  return {
    clubs: clonedClubs,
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
    humanClubIds: new Set(humanClubIds),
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

function appendLog(state, text, club = null) {
  const entry = {
    text,
    clubId: club ? club.id : null,
    clubName: club ? club.name : null,
    color: club ? club.color : null,
    ts: Date.now()
  };
  state.bidLogs.unshift(entry);
  if (state.bidLogs.length > 40) state.bidLogs.length = 40;
  return entry;
}

function allClubsHaveStartingXI(state) {
  return state.clubs.every((c) => c.squad.length >= 11);
}

export function openNextLot(state) {
  while (state.currentLotIdx < state.auctionQueue.length) {
    if (state.clubs.every((c) => c.squad.length >= SQUAD_SIZE)) {
      state.finished = true;
      state.currentLot = null;
      return { state, finished: true, lot: null };
    }

    const lot = state.auctionQueue[state.currentLotIdx++];
    const anyEligible = state.clubs.some((c) => canClubEverBid(c, lot));
    if (!anyEligible) continue;

    if (!state.benchPhaseActive && allClubsHaveStartingXI(state)) {
      state.benchPhaseActive = true;
    }

    const paceCfg = getPaceConfig(state.pace);
    const openSec = state.benchPhaseActive
      ? paceCfg.benchOpenSec
      : (lot.ovr >= 90 ? paceCfg.marqueeOpenSec : paceCfg.openSec);

    state.currentLot = lot;
    state.currentBid = lot.basePrice;
    state.currentBidderId = null;
    state.timer = openSec;
    state.lotBidsCount = 0;
    state.lotSecondsElapsed = 0;
    state.lotClockResets = 0;
    state.antiSnipeActive = false;
    state.goingOnceActive = false;
    state.quickCloseActive = false;
    state.passedClubIds = new Set();

    appendLog(state, `LOT #${state.currentLotIdx}: ${lot.name} (${lot.pos} · ${lot.ovr} OVR) opens at ${lot.basePrice} pts`);
    return { state, finished: false, lot };
  }

  // Queue exhausted: guarantee 15-man squads via safety backfill pass
  backfillIncompleteSquads(state);
  state.currentLot = null;
  state.finished = true;
  return { state, finished: true, lot: null };
}

function canClubEverBid(club, lot) {
  if (club.squad.length >= SQUAD_SIZE) return false;
  const guard = getPurseGuardInfo(club, lot);
  if (!guard.allowed) return false;
  return guard.maxBid >= lot.basePrice;
}

function isPosCapReached(club, pos) {
  const posCount = club.squad.filter((p) => p.pos === pos).length;
  if (pos === 'GK' && posCount >= 2) return true;
  if (pos === 'DEF' && posCount >= 6) return true;
  if (pos === 'MID' && posCount >= 6) return true;
  if (pos === 'FWD' && posCount >= 4) return true;
  return false;
}

export function placeBid(state, { clubId, amount, lotIndex = null, isHuman = false, nowMs = 0 }) {
  if (state.finished || !state.currentLot) {
    return { ok: false, reason: 'No active lot.' };
  }
  if (lotIndex !== null && lotIndex !== state.currentLotIdx - 1) {
    return { ok: false, reason: 'Lot has moved on — refresh amount.' };
  }
  if (state.paused) {
    return { ok: false, reason: 'Auction is paused.' };
  }
  const club = state.clubs.find((c) => c.id === clubId);
  if (!club) return { ok: false, reason: 'Invalid club.' };
  if (state.passedClubIds.has(clubId)) {
    return { ok: false, reason: 'You already passed on this lot.' };
  }
  if (state.currentBidderId === clubId) {
    return { ok: false, reason: 'You already hold the highest bid.' };
  }

  const lot = state.currentLot;
  const minNextBid = state.lotBidsCount === 0 ? lot.basePrice : state.currentBid + 20;
  const numAmount = Math.round(Number(amount));
  if (!Number.isFinite(numAmount) || numAmount < minNextBid) {
    return { ok: false, reason: `Outbid — minimum next bid is ${minNextBid} pts.` };
  }
  if (numAmount <= state.currentBid && state.lotBidsCount > 0) {
    return { ok: false, reason: 'Outbid — refresh amount.' };
  }

  const guard = getPurseGuardInfo(club, lot);
  if (!guard.allowed || numAmount > guard.maxBid) {
    return { ok: false, reason: guard.reason || `Bid exceeds purse guard (${guard.maxBid} pts).` };
  }

  const paceCfg = getPaceConfig(state.pace);
  const wasTimer = state.timer;
  const maxResets = lot.ovr >= 90 ? 8 : 4;
  let antiSnipe = false;

  state.currentBid = numAmount;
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
    if (wasTimer <= paceCfg.antiSnipeThresholdSec) {
      antiSnipe = true;
      state.antiSnipeActive = true;
    } else {
      state.antiSnipeActive = false;
    }
    state.timer = Math.max(state.timer, paceCfg.resetSec);
  }

  const prefix = isHuman ? '⚡' : '🤖';
  const logEntry = appendLog(state, `${prefix} ${club.manager} (${club.name}) bid ${numAmount} pts`, club);

  return {
    ok: true,
    antiSnipe,
    bidSeq: state.bidSeq,
    currentBid: state.currentBid,
    bidderId: clubId,
    timer: state.timer,
    goingOnce: state.goingOnceActive,
    logEntry
  };
}

export function passLot(state, { clubId }) {
  if (state.finished || !state.currentLot) {
    return { ok: false, reason: 'No active lot.' };
  }
  if (state.currentBidderId === clubId) {
    return { ok: false, reason: 'Leading bidder cannot pass.' };
  }
  const club = state.clubs.find((c) => c.id === clubId);
  if (!club) return { ok: false, reason: 'Invalid club.' };

  if (!state.passedClubIds.has(clubId)) {
    state.passedClubIds.add(clubId);
    appendLog(state, `👋 ${club.manager} passed on ${state.currentLot.name}`, club);
  }

  const humansAllPassed =
    state.humanClubIds.size > 0 &&
    [...state.humanClubIds].every((id) => state.passedClubIds.has(id) || state.clubs.find((c) => c.id === id)?.squad.length >= SQUAD_SIZE);

  // Express Lane in solo mode (or when all humans passed): fast-resolve remaining bots!
  if (humansAllPassed && state.currentLot) {
    const expressResult = resolveExpressLane(state);
    if (expressResult) {
      return { ok: true, expressLane: true, ...expressResult };
    }
  }

  const activeBidders = state.clubs.filter((c) => c.squad.length < SQUAD_SIZE && !state.passedClubIds.has(c.id));
  const allPassed = activeBidders.length === 0 || (activeBidders.length === 1 && activeBidders[0].id === state.currentBidderId);
  if (allPassed) {
    state.timer = 0;
  } else if (state.lotBidsCount === 0 && state.lotSecondsElapsed >= 5 && humansAllPassed && !state.quickCloseActive) {
    state.quickCloseActive = true;
    state.timer = Math.min(state.timer, 2);
  }

  return { ok: true, allPassed, expressLane: false };
}

function getBotMaxWilling(lot, diffCfg) {
  const premium = lot.ovr >= 92 ? 140 : (lot.ovr >= 88 ? 70 : 30);
  return Math.round(lot.basePrice + premium * diffCfg.ceilingMult);
}

export function pickBotBid(state, { minIntervalMs = 1200, nowMs = 0 } = {}) {
  if (state.finished || state.paused || !state.currentLot || state.timer <= 0) return null;
  if (nowMs > 0 && state.lastBotBidMs > 0 && nowMs - state.lastBotBidMs < minIntervalMs) return null;

  const lot = state.currentLot;
  const diffCfg = getDifficultyConfig(state.botDifficulty);
  const maxWilling = getBotMaxWilling(lot, diffCfg);
  const activeBase = state.lotBidsCount === 0 ? lot.basePrice : state.currentBid;
  const nextMinBid = state.lotBidsCount === 0 ? lot.basePrice : activeBase + 20;

  const eligible = state.clubs.filter((c) => {
    if (state.humanClubIds.has(c.id)) return false;
    if (c.id === state.currentBidderId) return false;
    if (state.passedClubIds.has(c.id)) return false;
    if (c.squad.length >= SQUAD_SIZE) return false;
    if (isPosCapReached(c, lot.pos)) return false;
    const guard = getPurseGuardInfo(c, lot);
    if (!guard.allowed || nextMinBid > guard.maxBid) return false;
    return nextMinBid <= maxWilling;
  });

  if (eligible.length === 0) return null;
  const bot = eligible[Math.floor(state.rng() * eligible.length)];
  const guard = getPurseGuardInfo(bot, lot);
  const increments = state.lotBidsCount === 0 ? [0, 0, 20] : [20, 20, 20, 50, 50, 100];
  const validIncs = increments.filter((inc) => activeBase + inc <= Math.min(guard.maxBid, maxWilling));
  const chosenInc = validIncs.length > 0 ? validIncs[Math.floor(state.rng() * validIncs.length)] : (state.lotBidsCount === 0 ? 0 : 20);
  const amount = activeBase + chosenInc;
  if (amount > guard.maxBid) return null;
  return { clubId: bot.id, amount };
}

function resolveExpressLane(state) {
  const lot = state.currentLot;
  if (!lot) return null;
  const diffCfg = getDifficultyConfig(state.botDifficulty);
  const maxWilling = getBotMaxWilling(lot, diffCfg);
  const startBid = state.lotBidsCount === 0 ? lot.basePrice : state.currentBid + 20;

  const inFit = state.clubs.filter((c) => {
    if (state.humanClubIds.has(c.id)) return false;
    if (c.id === state.currentBidderId) return false;
    if (state.passedClubIds.has(c.id)) return false;
    if (c.squad.length >= SQUAD_SIZE) return false;
    if (isPosCapReached(c, lot.pos)) return false;
    const guard = getPurseGuardInfo(c, lot);
    return guard.allowed && startBid <= Math.min(guard.maxBid, maxWilling);
  });

  if (inFit.length === 0) return null;
  // Quick bot battle settles on highest-need eligible club inside willingness cap
  inFit.sort((a, b) => {
    const aPos = a.squad.filter((p) => p.pos === lot.pos).length;
    const bPos = b.squad.filter((p) => p.pos === lot.pos).length;
    if (aPos !== bPos) return aPos - bPos;
    return b.purse - a.purse;
  });

  const winner = inFit[0];
  const guard = getPurseGuardInfo(winner, lot);
  const price = Math.min(guard.maxBid, Math.max(startBid, Math.min(maxWilling, startBid + (inFit.length > 1 ? 20 : 0))));
  state.currentBidderId = winner.id;
  state.currentBid = price;
  state.lotBidsCount++;
  state.bidSeq++;
  const res = resolveLot(state);
  return { resolution: res };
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

  if (state.timer === 0) {
    return { resolved: resolveLot(state) };
  }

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
      appendLog(state, `🔨 SOLD! ${lot.name} → ${winner.name} for ${state.currentBid} pts`, winner);
      result = { sold: true, winnerId: winner.id, winnerName: winner.name, price: state.currentBid, lot };
    }
  }
  if (!result) {
    state.auctionHistory.push({ lot, winnerId: null, price: 0 });
    appendLog(state, `⏭ UNSOLD: ${lot.name} passed by all clubs`);
    result = { sold: false, winnerId: null, price: 0, lot };
  }

  state.currentLot = null;
  state.quickCloseActive = false;
  state.antiSnipeActive = false;
  state.goingOnceActive = false;
  state.bidSeq++;

  if (state.clubs.every((c) => c.squad.length >= SQUAD_SIZE)) {
    state.finished = true;
  }
  result.finished = state.finished;
  return result;
}

export function backfillIncompleteSquads(state) {
  const usedIds = new Set();
  state.clubs.forEach((c) => c.squad.forEach((p) => usedIds.add(p.id || p.name)));

  const unused = state.auctionQueue.filter((p) => !usedIds.has(p.id || p.name));
  // Ensure every club gets at least 1 GK first if missing
  for (const club of state.clubs) {
    while (club.squad.length < SQUAD_SIZE) {
      const needsGk = club.squad.filter((p) => p.pos === 'GK').length === 0;
      let idx = needsGk ? unused.findIndex((p) => p.pos === 'GK') : -1;
      if (idx < 0) idx = unused.findIndex((p) => p.basePrice <= club.purse);
      if (idx < 0 && unused.length > 0) idx = 0;
      if (idx < 0) break;

      const pick = unused.splice(idx, 1)[0];
      const maxAffordable = Math.max(0, club.purse);
      const price = Math.min(pick.basePrice, maxAffordable);
      club.purse -= price;
      club.squad.push({ ...pick, boughtPrice: price });
    }
  }
}

export function simulateToEnd(state) {
  if (!state.currentLot && !state.finished) {
    openNextLot(state);
  }
  let guardCounter = 0;
  while (!state.finished && guardCounter < 220) {
    guardCounter++;
    const lot = state.currentLot;
    if (!lot) {
      openNextLot(state);
      continue;
    }

    const eligible = state.clubs.filter((c) => {
      if (c.squad.length >= SQUAD_SIZE) return false;
      if (c.id === state.currentBidderId) return false;
      const g = getPurseGuardInfo(c, lot);
      if (!g.allowed || g.maxBid < lot.basePrice) return false;
      if (isPosCapReached(c, lot.pos) && c.squad.length < 11) return false;
      return true;
    });

    if (eligible.length > 0) {
      eligible.sort((a, b) => {
        const aNeed = a.squad.filter((p) => p.pos === lot.pos).length;
        const bNeed = b.squad.filter((p) => p.pos === lot.pos).length;
        if (aNeed !== bNeed) return aNeed - bNeed;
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
    lotSecondsElapsed: state.lotSecondsElapsed,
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

/**
 * Global Cricket Champions League — Pure 9-Round T20 Season Engine
 * Realistic 20-over totals, Super Over tiebreak, NRR math, Orange Cap, Purple Cap & POTM.
 */

import { FINISH_HUMOUR } from './config.js';
import { buildT20XI } from './formation.js';

export function generateRoundRobinSchedule(clubs, rng = Math.random) {
  const ids = clubs.map((c) => c.id);
  const n = ids.length;
  const rotating = [...ids];
  const rounds = [];
  for (let r = 0; r < n - 1; r++) {
    const matches = [];
    for (let i = 0; i < n / 2; i++) {
      const a = rotating[i];
      const b = rotating[n - 1 - i];
      const flip = (r + i) % 2 === 1;
      const homeId = flip ? b : a;
      const awayId = flip ? a : b;
      const home = clubs.find((c) => c.id === homeId);
      matches.push({
        id: `r${r + 1}_m${i + 1}`,
        round: r + 1,
        homeId,
        awayId,
        stadium: home?.stadium || 'Mirpur Thunderdome',
        played: false,
        homeRuns: 0, homeWkts: 0, homeOvers: 20,
        awayRuns: 0, awayWkts: 0, awayOvers: 20,
        winnerId: null,
        margin: '',
        potm: null,
        reasonChip: '',
        superOver: false
      });
    }
    rounds.push({ round: r + 1, matches });
    const last = rotating.pop();
    rotating.splice(1, 0, last);
  }
  if (typeof rng === 'function') {
    rounds.forEach((rd) => {
      for (let i = rd.matches.length - 1; i > 0; i--) {
        const j = Math.floor(rng() * (i + 1));
        [rd.matches[i], rd.matches[j]] = [rd.matches[j], rd.matches[i]];
      }
    });
  }
  return rounds;
}

function getTeamStrength(club, isHome) {
  const tac = club.tactical || buildT20XI(club.squad, club.preferredBalance || null);
  return {
    tac,
    bat: (tac.avgBat || 82) + (isHome ? 2 : 0),
    bowl: (tac.avgBowl || 82) + (isHome ? 1 : 0)
  };
}

function oversToDecimal(overs) {
  return Number(overs.toFixed(1));
}

function oversToBalls(overs) {
  const full = Math.floor(overs);
  const balls = Math.round((overs - full) * 10);
  return full * 6 + balls;
}

function ballsToOvers(balls) {
  const full = Math.floor(balls / 6);
  const rem = balls % 6;
  return Number(`${full}.${rem}`);
}

export function simulateMatch(match, clubs, caps = { runs: {}, wkts: {} }, rng = Math.random, focusClubId = null) {
  const home = clubs.find((c) => c.id === match.homeId);
  const away = clubs.find((c) => c.id === match.awayId);
  if (!home || !away) return match;

  const hStr = getTeamStrength(home, true);
  const aStr = getTeamStrength(away, false);
  const batFirstIsHome = rng() < 0.5;
  const firstClub = batFirstIsHome ? home : away;
  const secondClub = batFirstIsHome ? away : home;
  const firstStr = batFirstIsHome ? hStr : aStr;
  const secondStr = batFirstIsHome ? aStr : hStr;

  const diff1 = firstStr.bat - secondStr.bowl;
  const firstRuns = Math.min(232, Math.max(115, Math.round(168 + diff1 * 2.1 + (rng() * 34 - 17))));
  const firstWkts = Math.min(10, Math.max(2, Math.round(6.5 - diff1 * 0.22 + (rng() * 3 - 1.5))));
  const firstOvers = firstWkts === 10 ? ballsToOvers(Math.floor(rng() * 16) + 104) : 20;

  const diff2 = secondStr.bat - firstStr.bowl;
  const chaseRaw = Math.round(firstRuns - 4 + diff2 * 2.0 + (rng() * 36 - 18));
  let secondRuns, secondWkts, secondOvers, winnerId, margin, superOver = false;

  if (chaseRaw > firstRuns) {
    secondRuns = Math.min(firstRuns + 6, chaseRaw);
    secondWkts = Math.min(9, Math.max(1, Math.round(5.2 - diff2 * 0.2 + (rng() * 3 - 1.5))));
    secondOvers = ballsToOvers(Math.min(120, Math.max(92, Math.round(118 - (secondRuns - firstRuns) * 1.4 - rng() * 10))));
    winnerId = secondClub.id;
    margin = `${secondClub.short} won by ${10 - secondWkts} wkts`;
  } else if (chaseRaw === firstRuns) {
    superOver = true;
    secondRuns = firstRuns;
    secondWkts = Math.min(9, Math.max(4, Math.round(7 + rng() * 2)));
    secondOvers = 20;
    const hSo = hStr.bat + rng() * 12;
    const aSo = aStr.bat + rng() * 12;
    winnerId = hSo >= aSo ? home.id : away.id;
    const winClub = winnerId === home.id ? home : away;
    margin = `${winClub.short} won Super Over!`;
  } else {
    secondRuns = Math.max(102, chaseRaw);
    secondWkts = Math.min(10, Math.max(4, Math.round(7.4 - diff2 * 0.18 + (rng() * 3 - 1.5))));
    secondOvers = secondWkts === 10 ? ballsToOvers(Math.floor(rng() * 16) + 104) : 20;
    winnerId = firstClub.id;
    margin = `${firstClub.short} won by ${firstRuns - secondRuns} runs`;
  }

  // Assign Orange Cap runs & Purple Cap wickets across XIs
  const distributeRuns = (club, total) => {
    const batters = [...(club.tactical?.startingXI || club.squad)].sort((a, b) => (b.bat || 50) - (a.bat || 50)).slice(0, 5);
    let left = total;
    let best = { name: batters[0]?.name || 'Batter', runs: 0 };
    batters.forEach((p, idx) => {
      const share = idx === batters.length - 1 ? left : Math.min(left, Math.max(6, Math.round(total * (0.30 - idx * 0.045) + (rng() * 18 - 8))));
      left = Math.max(0, left - share);
      caps.runs[p.name] = (caps.runs[p.name] || 0) + share;
      if (share > best.runs) best = { name: p.name, runs: share };
    });
    return best;
  };
  const distributeWkts = (club, totalWkts) => {
    const bowlers = [...(club.tactical?.startingXI || club.squad)].sort((a, b) => (b.bowl || 20) - (a.bowl || 20)).slice(0, 4);
    let best = { name: bowlers[0]?.name || 'Bowler', wkts: 0 };
    const counts = new Map();
    for (let w = 0; w < totalWkts; w++) {
      const pick = bowlers[Math.floor(rng() * bowlers.length)];
      if (!pick) break;
      const n = (counts.get(pick.name) || 0) + 1;
      counts.set(pick.name, n);
      caps.wkts[pick.name] = (caps.wkts[pick.name] || 0) + 1;
      if (n > best.wkts) best = { name: pick.name, wkts: n };
    }
    return best;
  };

  const b1 = distributeRuns(firstClub, firstRuns);
  const b2 = distributeRuns(secondClub, secondRuns);
  const w1 = distributeWkts(secondClub, firstWkts);
  const w2 = distributeWkts(firstClub, secondWkts);

  const winTopBat = winnerId === firstClub.id ? b1 : b2;
  const winTopBowl = winnerId === firstClub.id ? w2 : w1;
  const potm = winTopBowl.wkts >= 3 ? `${winTopBowl.name} (${winTopBowl.wkts} wkts)` : `${winTopBat.name} (${winTopBat.runs} runs)`;

  match.played = true;
  match.homeRuns = batFirstIsHome ? firstRuns : secondRuns;
  match.homeWkts = batFirstIsHome ? firstWkts : secondWkts;
  match.homeOvers = oversToDecimal(batFirstIsHome ? firstOvers : secondOvers);
  match.awayRuns = batFirstIsHome ? secondRuns : firstRuns;
  match.awayWkts = batFirstIsHome ? secondWkts : firstWkts;
  match.awayOvers = oversToDecimal(batFirstIsHome ? secondOvers : firstOvers);
  match.winnerId = winnerId;
  match.margin = margin;
  match.superOver = superOver;
  match.potm = potm;

  if (!focusClubId || match.homeId === focusClubId || match.awayId === focusClubId) {
    match.reasonChip = superOver
      ? `Thriller! ${potm} iced the Super Over`
      : `POTM: ${potm} · ${margin}`;
  }

  return match;
}

export function computeStandings(clubs, rounds) {
  const rows = clubs.map((c) => ({
    clubId: c.id,
    short: c.short,
    name: c.name,
    manager: c.manager,
    crest: c.crest,
    p: 0, w: 0, l: 0, pts: 0,
    runsFor: 0, ballsFaced: 0,
    runsAgainst: 0, ballsBowled: 0,
    nrr: 0
  }));
  const map = new Map(rows.map((r) => [r.clubId, r]));

  for (const rd of rounds || []) {
    for (const m of rd.matches || []) {
      if (!m.played) continue;
      const h = map.get(m.homeId);
      const a = map.get(m.awayId);
      if (!h || !a) continue;
      h.p++; a.p++;
      if (m.winnerId === h.clubId) { h.w++; h.pts += 2; a.l++; }
      else { a.w++; a.pts += 2; h.l++; }

      const hBalls = m.homeWkts === 10 ? 120 : oversToBalls(m.homeOvers);
      const aBalls = m.awayWkts === 10 ? 120 : oversToBalls(m.awayOvers);
      h.runsFor += m.homeRuns; h.ballsFaced += hBalls;
      h.runsAgainst += m.awayRuns; h.ballsBowled += aBalls;
      a.runsFor += m.awayRuns; a.ballsFaced += aBalls;
      a.runsAgainst += m.homeRuns; a.ballsBowled += hBalls;
    }
  }

  rows.forEach((r) => {
    const rrFor = r.ballsFaced > 0 ? r.runsFor / (r.ballsFaced / 6) : 0;
    const rrAgainst = r.ballsBowled > 0 ? r.runsAgainst / (r.ballsBowled / 6) : 0;
    r.nrr = Number((rrFor - rrAgainst).toFixed(3));
  });

  rows.sort((a, b) => {
    if (b.pts !== a.pts) return b.pts - a.pts;
    if (b.nrr !== a.nrr) return b.nrr - a.nrr;
    if (b.w !== a.w) return b.w - a.w;
    return String(a.clubId).localeCompare(String(b.clubId));
  });
  return rows;
}

export function simulateRound(season, clubs, rng = Math.random, focusClubId = null) {
  if (season.currentRoundIdx >= season.rounds.length) {
    season.completed = true;
    return null;
  }
  const rd = season.rounds[season.currentRoundIdx];
  rd.matches.forEach((m) => simulateMatch(m, clubs, season.caps, rng, focusClubId));
  season.currentRoundIdx++;
  season.standings = computeStandings(clubs, season.rounds);
  if (season.currentRoundIdx >= season.rounds.length) season.completed = true;
  return rd;
}

export function getTopCaps(caps, limit = 5) {
  const orange = Object.entries(caps?.runs || {})
    .map(([name, runs]) => ({ name, val: runs }))
    .sort((a, b) => b.val - a.val || a.name.localeCompare(b.name))
    .slice(0, limit);
  const purple = Object.entries(caps?.wkts || {})
    .map(([name, wkts]) => ({ name, val: wkts }))
    .sort((a, b) => b.val - a.val || a.name.localeCompare(b.name))
    .slice(0, limit);
  return { orange, purple };
}

export function ordinal(n) {
  const s = ['TH', 'ST', 'ND', 'RD'];
  const v = n % 100;
  return n + (s[(v - 20) % 10] || s[v] || s[0]);
}

export function getFinishVerdict(position, row, managerName = 'Coach') {
  const pos = Math.max(1, Math.min(10, Number(position) || 10));
  const badges = { 1: '🏆', 2: '🥈', 3: '🥉', 4: '🔥', 5: '🏏', 6: '📊', 7: '😐', 8: '😅', 9: '⚠️', 10: '🥄' };
  const headlines = {
    1: 'GLOBAL CHAMPIONS — SUPER CUP WINNERS!',
    2: 'RUNNERS-UP — FINAL-OVER HEARTBREAK',
    3: '3RD PLACE — PODIUM FINISH',
    10: '10TH PLACE — WOODEN SPOON'
  };
  const nrrStr = row ? (row.nrr >= 0 ? `+${row.nrr.toFixed(3)}` : row.nrr.toFixed(3)) : '0.000';
  return {
    position: pos,
    badge: badges[pos] || '🏏',
    headline: headlines[pos] || `FINISHED ${ordinal(pos)}`,
    subline: row ? `${managerName} · P${row.p} W${row.w} L${row.l} · ${row.pts} PTS (NRR ${nrrStr})` : managerName,
    humour: FINISH_HUMOUR[pos] || FINISH_HUMOUR[7]
  };
}

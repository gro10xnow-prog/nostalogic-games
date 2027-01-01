/**
 * The Super League — Pure 9-Round Season Simulation Engine
 */

import { FINISH_HUMOUR } from './config.js';
import { buildTacticalFormation } from './formation.js';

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
      const homeClub = clubs.find((c) => c.id === homeId);
      matches.push({
        id: `r${r + 1}_m${i + 1}`,
        round: r + 1,
        homeId,
        awayId,
        stadium: homeClub?.stadium || 'Hostel Nou Camp',
        played: false,
        homeScore: 0,
        awayScore: 0,
        scorers: [],
        reasonChip: ''
      });
    }
    rounds.push({ round: r + 1, matches });
    // Circle method rotation keeping index 0 fixed
    const last = rotating.pop();
    rotating.splice(1, 0, last);
  }

  // Slight deterministic shuffle of match order inside each round while preserving fixtures
  if (typeof rng === 'function') {
    rounds.forEach((round) => {
      for (let i = round.matches.length - 1; i > 0; i--) {
        const j = Math.floor(rng() * (i + 1));
        [round.matches[i], round.matches[j]] = [round.matches[j], round.matches[i]];
      }
    });
  }
  return rounds;
}

function getClubRating(club, isHome) {
  const tactical = club.tactical || buildTacticalFormation(club.squad, club.preferredFormation || null);
  const avgOvr = tactical.avgXIOvr || 85;
  const gk = tactical.startingGK || { ovr: 85 };
  return (avgOvr * 0.75) + (gk.ovr * 0.25) + (isHome ? 2 : 0);
}

function avgPos(list) {
  if (!list || list.length === 0) return 85;
  return Math.round(list.reduce((s, p) => s + p.ovr, 0) / list.length);
}

export function simulateMatch(match, clubs, goldenBoot = {}, rng = Math.random, focusClubId = null) {
  const homeClub = clubs.find((c) => c.id === match.homeId);
  const awayClub = clubs.find((c) => c.id === match.awayId);
  if (!homeClub || !awayClub) return match;

  const ratingH = getClubRating(homeClub, true);
  const ratingA = getClubRating(awayClub, false);
  const diff = ratingH - ratingA;

  const goalsH = Math.min(5, Math.max(0, Math.round(1.5 + (diff / 5) + (rng() * 2 - 1))));
  const goalsA = Math.min(5, Math.max(0, Math.round(1.2 - (diff / 5) + (rng() * 2 - 1))));

  match.played = true;
  match.homeScore = goalsH;
  match.awayScore = goalsA;
  match.scorers = [];

  const assignScorers = (club, count) => {
    const tactical = club.tactical || buildTacticalFormation(club.squad, club.preferredFormation || null);
    const xiAtk = tactical.startingXI.filter((p) => p.pos === 'FWD' || p.pos === 'MID');
    const benchAtk = tactical.bench.filter((p) => p.pos === 'FWD' || p.pos === 'MID');

    for (let i = 0; i < count; i++) {
      const isSub = benchAtk.length > 0 && rng() < 0.22;
      const scorer = isSub
        ? benchAtk[Math.floor(rng() * benchAtk.length)]
        : ((xiAtk.length > 0 ? xiAtk[Math.floor(rng() * xiAtk.length)] : null) || club.squad[0] || { name: 'Player' });
      const minute = isSub ? (Math.floor(rng() * 26) + 65) : (Math.floor(rng() * 88) + 2);
      match.scorers.push({
        player: isSub ? `${scorer.name} (sub)` : scorer.name,
        rawName: scorer.name,
        minute,
        clubId: club.id,
        clubName: club.name,
        isSub
      });
      goldenBoot[scorer.name] = (goldenBoot[scorer.name] || 0) + 1;
    }
  };

  assignScorers(homeClub, goalsH);
  assignScorers(awayClub, goalsA);
  match.scorers.sort((a, b) => a.minute - b.minute);

  if (focusClubId && (match.homeId === focusClubId || match.awayId === focusClubId)) {
    const isHome = match.homeId === focusClubId;
    const u = isHome ? homeClub : awayClub;
    const o = isHome ? awayClub : homeClub;
    const ut = u.tactical || buildTacticalFormation(u.squad, u.preferredFormation || null);
    const ot = o.tactical || buildTacticalFormation(o.squad, o.preferredFormation || null);
    const uScore = isHome ? goalsH : goalsA;
    const oScore = isHome ? goalsA : goalsH;
    const uAtk = avgPos(ut.startingFwds);
    const oAtk = avgPos(ot.startingFwds);
    const uDef = avgPos(ut.startingDefs);
    const oDef = avgPos(ot.startingDefs);
    const uMid = avgPos(ut.startingMids);
    const oMid = avgPos(ot.startingMids);
    const uGk = ut.startingGK || { name: 'GK', ovr: 85 };
    const oGk = ot.startingGK || { name: 'GK', ovr: 85 };

    if (uScore < oScore) {
      if (oGk.ovr >= 91 && oGk.ovr > uAtk) match.reasonChip = `Their GK (${oGk.name} ${oGk.ovr}) out-rated your attack (${uAtk} avg)`;
      else if (oAtk > uDef + 2) match.reasonChip = `Opponent attack (${oAtk} avg) overwhelmed your defense (${uDef} avg)`;
      else if (oMid > uMid + 2) match.reasonChip = `Opponent midfield (${oMid} avg) controlled tempo (${uMid} avg)`;
      else match.reasonChip = `Opponent XI (${ot.avgXIOvr} OVR vs ${ut.avgXIOvr} OVR) proved decisive`;
    } else if (uScore > oScore) {
      if (uAtk > oDef + 1) match.reasonChip = `Your frontline (${uAtk} avg) breached their defense (${oDef} avg)`;
      else if (uGk.ovr >= oGk.ovr + 2 && uGk.ovr >= 89) match.reasonChip = `Masterclass by ${uGk.name} (${uGk.ovr} OVR) protected the win`;
      else if (uMid > oMid) match.reasonChip = `Midfield dominance (${uMid} vs ${oMid} avg) powered the victory`;
      else match.reasonChip = `Superior Starting XI (${ut.avgXIOvr} vs ${ot.avgXIOvr} OVR) won the 3 points`;
    } else {
      if (uGk.ovr >= 90 && oGk.ovr >= 90) match.reasonChip = `Goalkeeping stalemate: ${uGk.name} (${uGk.ovr}) vs ${oGk.name} (${oGk.ovr})`;
      else match.reasonChip = `Evenly matched sides (${ut.avgXIOvr} vs ${ot.avgXIOvr} OVR) shared the points`;
    }
  }

  return match;
}

export function computeStandings(clubs, rounds) {
  const rows = clubs.map((c) => ({
    clubId: c.id,
    name: c.name,
    manager: c.manager,
    icon: c.icon,
    crest: c.crest,
    p: 0, w: 0, d: 0, l: 0, gf: 0, ga: 0, gd: 0, pts: 0
  }));
  const byId = new Map(rows.map((r) => [r.clubId, r]));

  for (const r of rounds || []) {
    for (const m of r.matches || []) {
      if (!m.played) continue;
      const h = byId.get(m.homeId);
      const a = byId.get(m.awayId);
      if (!h || !a) continue;
      h.p++; a.p++;
      h.gf += m.homeScore; h.ga += m.awayScore;
      a.gf += m.awayScore; a.ga += m.homeScore;
      if (m.homeScore > m.awayScore) { h.w++; h.pts += 3; a.l++; }
      else if (m.homeScore < m.awayScore) { a.w++; a.pts += 3; h.l++; }
      else { h.d++; a.d++; h.pts++; a.pts++; }
      h.gd = h.gf - h.ga;
      a.gd = a.gf - a.ga;
    }
  }

  rows.sort((a, b) => {
    if (b.pts !== a.pts) return b.pts - a.pts;
    if (b.gd !== a.gd) return b.gd - a.gd;
    return b.gf - a.gf;
  });
  return rows;
}

export function simulateRound(seasonState, clubs, rng = Math.random, focusClubId = null) {
  if (seasonState.currentRoundIdx >= seasonState.rounds.length) {
    seasonState.completed = true;
    return null;
  }
  const round = seasonState.rounds[seasonState.currentRoundIdx];
  round.matches.forEach((m) => simulateMatch(m, clubs, seasonState.goldenBoot, rng, focusClubId));
  seasonState.currentRoundIdx++;
  seasonState.standings = computeStandings(clubs, seasonState.rounds);
  if (seasonState.currentRoundIdx >= seasonState.rounds.length) {
    seasonState.completed = true;
  }
  return round;
}

export function getGoldenBootLeaders(goldenBoot, limit = 5) {
  return Object.entries(goldenBoot || {})
    .map(([name, goals]) => ({ name, goals }))
    .sort((a, b) => b.goals - a.goals || a.name.localeCompare(b.name))
    .slice(0, limit);
}

export function ordinal(n) {
  const s = ['TH', 'ST', 'ND', 'RD'];
  const v = n % 100;
  return n + (s[(v - 20) % 10] || s[v] || s[0]);
}

export function getFinishVerdict(position, row, managerName = 'Gaffer') {
  const pos = Math.max(1, Math.min(10, Number(position) || 10));
  const badges = { 1: '🏆', 2: '🥈', 3: '🥉', 4: '🇪🇺', 5: '🌍', 6: '📊', 7: '😐', 8: '😅', 9: '⚠️', 10: '🥄' };
  const headlines = {
    1: `YOU FINISHED 1ST — SUPER LEAGUE CHAMPIONS!`,
    2: `YOU FINISHED 2ND — RUNNERS-UP`,
    3: `YOU FINISHED 3RD — PODIUM FINISH`,
    10: `YOU FINISHED 10TH — WOODEN SPOON`
  };
  const gdStr = row ? (row.gd >= 0 ? `+${row.gd}` : `${row.gd}`) : '0';
  return {
    position: pos,
    badge: badges[pos] || '⚽',
    headline: headlines[pos] || `YOU FINISHED ${ordinal(pos)}`,
    subline: row
      ? `Manager: ${managerName} · P${row.p} W${row.w} D${row.d} L${row.l} · ${row.pts} PTS (GD ${gdStr})`
      : `Manager: ${managerName}`,
    humour: FINISH_HUMOUR[pos] || FINISH_HUMOUR[7]
  };
}

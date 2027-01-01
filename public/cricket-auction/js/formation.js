/**
 * Global Cricket Champions League — Pure T20 XI Formation & Swap Law
 * Legal XI: 1–2 WK, 3–5 BAT, 1–4 ALL, 3–5 BOWL, and BOWL + ALL >= 5.
 * Zero overseas/local limit.
 */

import { BALANCE_PRESETS } from './config.js';

const sortDesc = (arr) => [...arr].sort((a, b) => (b.ovr || 0) - (a.ovr || 0));
const pid = (p) => p?.id || p?.name;

export function getLegalBalancePresets(squad) {
  if (!Array.isArray(squad)) return [];
  const counts = {
    WK: squad.filter((p) => p.role === 'WK').length,
    BAT: squad.filter((p) => p.role === 'BAT').length,
    ALL: squad.filter((p) => p.role === 'ALL').length,
    BOWL: squad.filter((p) => p.role === 'BOWL').length
  };
  return BALANCE_PRESETS
    .filter((b) => counts.WK >= b.wk && counts.BAT >= b.bat && counts.ALL >= b.all && counts.BOWL >= b.bowl)
    .map((b) => b.name);
}

export function buildT20XI(squad, preferredBalance = null) {
  if (!Array.isArray(squad) || squad.length === 0) {
    return {
      shape: 'Balanced',
      startingXI: [],
      bench: [],
      wks: [], bats: [], alls: [], bowls: [],
      avgBat: 0, avgBowl: 0, avgOvr: 0, benchAvg: 0,
      bowlingOptions: 0,
      legal: false
    };
  }

  const wks = sortDesc(squad.filter((p) => p.role === 'WK'));
  const bats = sortDesc(squad.filter((p) => p.role === 'BAT'));
  const alls = sortDesc(squad.filter((p) => p.role === 'ALL'));
  const bowls = sortDesc(squad.filter((p) => p.role === 'BOWL'));

  let chosen = null;
  if (preferredBalance) {
    const p = BALANCE_PRESETS.find((b) => b.name === preferredBalance);
    if (p && wks.length >= p.wk && bats.length >= p.bat && alls.length >= p.all && bowls.length >= p.bowl) {
      chosen = p;
    }
  }

  if (!chosen) {
    let bestScore = -1;
    for (const p of BALANCE_PRESETS) {
      if (wks.length >= p.wk && bats.length >= p.bat && alls.length >= p.all && bowls.length >= p.bowl) {
        const xi = [...wks.slice(0, p.wk), ...bats.slice(0, p.bat), ...alls.slice(0, p.all), ...bowls.slice(0, p.bowl)];
        const score = xi.reduce((s, x) => s + x.ovr, 0);
        if (score > bestScore) { bestScore = score; chosen = p; }
      }
    }
  }

  let selWks, selBats, selAlls, selBowls, shape;
  if (chosen) {
    selWks = wks.slice(0, chosen.wk);
    selBats = bats.slice(0, chosen.bat);
    selAlls = alls.slice(0, chosen.all);
    selBowls = bowls.slice(0, chosen.bowl);
    shape = chosen.name;
  } else {
    selWks = wks.slice(0, Math.min(1, wks.length));
    selBats = bats.slice(0, Math.min(4, bats.length));
    selAlls = alls.slice(0, Math.min(2, alls.length));
    selBowls = bowls.slice(0, Math.min(4, bowls.length));
    const used = new Set([...selWks, ...selBats, ...selAlls, ...selBowls].map(pid));
    const rest = sortDesc(squad.filter((p) => !used.has(pid(p))));
    while (selWks.length + selBats.length + selAlls.length + selBowls.length < 11 && rest.length > 0) {
      const next = rest.shift();
      if (next.role === 'WK') selWks.push(next);
      else if (next.role === 'BAT') selBats.push(next);
      else if (next.role === 'ALL') selAlls.push(next);
      else selBowls.push(next);
    }
    shape = `${selBats.length}-${selAlls.length}-${selBowls.length}-${selWks.length}`;
  }

  const startingXI = [...selWks, ...selBats, ...selAlls, ...selBowls];
  const xiIds = new Set(startingXI.map(pid));
  const bench = squad.filter((p) => !xiIds.has(pid(p)));

  const avg = (arr, k) => arr.length ? Math.round(arr.reduce((s, p) => s + (p[k] || 0), 0) / arr.length) : 0;
  const bowlingOptions = selBowls.length + selAlls.length;
  const legal =
    startingXI.length === 11 &&
    selWks.length >= 1 && selWks.length <= 2 &&
    selBats.length >= 3 && selBats.length <= 5 &&
    selAlls.length >= 1 && selAlls.length <= 4 &&
    selBowls.length >= 3 && selBowls.length <= 5 &&
    bowlingOptions >= 5;

  return {
    shape,
    startingXI,
    bench,
    wks: selWks, bats: selBats, alls: selAlls, bowls: selBowls,
    avgBat: avg([...selBats, ...selWks, ...selAlls], 'bat'),
    avgBowl: avg([...selBowls, ...selAlls], 'bowl'),
    avgOvr: avg(startingXI, 'ovr'),
    benchAvg: avg(bench, 'ovr'),
    bowlingOptions,
    legal
  };
}

export function applyCricketSwap(franchise, starterName, benchName) {
  if (!franchise || !Array.isArray(franchise.squad)) return { ok: false, reason: 'Invalid franchise.' };
  const cur = franchise.tactical || buildT20XI(franchise.squad, franchise.preferredBalance || null);
  const starter = cur.startingXI.find((p) => p.name === starterName);
  const sub = cur.bench.find((p) => p.name === benchName);
  if (!starter || !sub) return { ok: false, reason: 'Select one Starting XI player and one Impact Sub.' };

  const nextXI = cur.startingXI.map((p) => (p.name === starter.name ? sub : p));
  const wks = nextXI.filter((p) => p.role === 'WK');
  const bats = nextXI.filter((p) => p.role === 'BAT');
  const alls = nextXI.filter((p) => p.role === 'ALL');
  const bowls = nextXI.filter((p) => p.role === 'BOWL');

  if (wks.length < 1 || wks.length > 2) return { ok: false, reason: 'XI requires 1–2 Wicketkeepers (WK).' };
  if (bats.length < 3 || bats.length > 5) return { ok: false, reason: 'XI requires 3–5 Batters (BAT).' };
  if (alls.length < 1 || alls.length > 4) return { ok: false, reason: 'XI requires 1–4 All-Rounders (ALL).' };
  if (bowls.length < 3 || bowls.length > 5) return { ok: false, reason: 'XI requires 3–5 Bowlers (BOWL).' };
  if (bowls.length + alls.length < 5) return { ok: false, reason: 'XI requires at least 5 bowling options (BOWL + ALL).' };

  const xiIds = new Set(nextXI.map(pid));
  const bench = franchise.squad.filter((p) => !xiIds.has(pid(p)));
  const avg = (arr, k) => arr.length ? Math.round(arr.reduce((s, p) => s + (p[k] || 0), 0) / arr.length) : 0;

  franchise.tactical = {
    shape: `${bats.length}-${alls.length}-${bowls.length}-${wks.length}`,
    startingXI: nextXI,
    bench,
    wks, bats, alls, bowls,
    avgBat: avg([...bats, ...wks, ...alls], 'bat'),
    avgBowl: avg([...bowls, ...alls], 'bowl'),
    avgOvr: avg(nextXI, 'ovr'),
    benchAvg: avg(bench, 'ovr'),
    bowlingOptions: bowls.length + alls.length,
    legal: true
  };
  franchise.preferredBalance = franchise.tactical.shape;
  return { ok: true, franchise, tactical: franchise.tactical };
}

/**
 * The Super League — Pure Tactical Formation Builder & Squad Swap Rules
 */

import { LEGAL_FORMATIONS } from './config.js';

function sortByOvrDesc(list) {
  return [...list].sort((a, b) => (b.ovr || 0) - (a.ovr || 0));
}

function findPlayerId(p) {
  return p?.id || p?.name;
}

export function getLegalFormations(squad) {
  if (!Array.isArray(squad)) return [];
  const defs = squad.filter((p) => p.pos === 'DEF').length;
  const mids = squad.filter((p) => p.pos === 'MID').length;
  const fwds = squad.filter((p) => p.pos === 'FWD').length;
  return LEGAL_FORMATIONS.filter((c) => defs >= c.d && mids >= c.m && fwds >= c.f).map((c) => c.name);
}

export function buildTacticalFormation(squad, preferredFormation = null) {
  if (!Array.isArray(squad) || squad.length === 0) {
    return {
      formation: '4-3-3',
      startingXI: [],
      xi: [],
      startingGK: null,
      startingDefs: [],
      startingMids: [],
      startingFwds: [],
      bench: [],
      benchStrength: 0,
      avgXIOvr: 0
    };
  }

  const gks = sortByOvrDesc(squad.filter((p) => p.pos === 'GK'));
  const startingGK = gks[0] || { name: 'Reserve GK', pos: 'GK', ovr: 83, country: 'Global' };
  const defs = sortByOvrDesc(squad.filter((p) => p.pos === 'DEF'));
  const mids = sortByOvrDesc(squad.filter((p) => p.pos === 'MID'));
  const fwds = sortByOvrDesc(squad.filter((p) => p.pos === 'FWD'));

  let bestConfig = null;
  let maxOvr = -1;

  if (preferredFormation) {
    const target = LEGAL_FORMATIONS.find((c) => c.name === preferredFormation);
    if (target && defs.length >= target.d && mids.length >= target.m && fwds.length >= target.f) {
      bestConfig = {
        formation: target.name,
        startingDefs: defs.slice(0, target.d),
        startingMids: mids.slice(0, target.m),
        startingFwds: fwds.slice(0, target.f)
      };
    }
  }

  if (!bestConfig) {
    for (const cand of LEGAL_FORMATIONS) {
      if (defs.length >= cand.d && mids.length >= cand.m && fwds.length >= cand.f) {
        const selDefs = defs.slice(0, cand.d);
        const selMids = mids.slice(0, cand.m);
        const selFwds = fwds.slice(0, cand.f);
        const totalOvr =
          startingGK.ovr +
          selDefs.reduce((s, p) => s + p.ovr, 0) +
          selMids.reduce((s, p) => s + p.ovr, 0) +
          selFwds.reduce((s, p) => s + p.ovr, 0);
        if (totalOvr > maxOvr) {
          maxOvr = totalOvr;
          bestConfig = {
            formation: cand.name,
            startingDefs: selDefs,
            startingMids: selMids,
            startingFwds: selFwds
          };
        }
      }
    }
  }

  if (!bestConfig) {
    const outfielders = sortByOvrDesc([...defs, ...mids, ...fwds]);
    let dCount = Math.min(Math.max(defs.length, 3), 5);
    let mCount = Math.min(Math.max(mids.length, 3), 5);
    let fCount = 10 - dCount - mCount;
    if (fCount < 1) {
      fCount = 1;
      if (dCount > 3) dCount--;
      else if (mCount > 3) mCount--;
    }

    const selDefs = defs.slice(0, dCount);
    const selMids = mids.slice(0, mCount);
    const selFwds = fwds.slice(0, fCount);
    const used = new Set([...selDefs, ...selMids, ...selFwds].map(findPlayerId));
    const remaining = outfielders.filter((p) => !used.has(findPlayerId(p)));

    while (selDefs.length + selMids.length + selFwds.length < 10 && remaining.length > 0) {
      const next = remaining.shift();
      if (next.pos === 'DEF') selDefs.push(next);
      else if (next.pos === 'MID') selMids.push(next);
      else selFwds.push(next);
    }

    bestConfig = {
      formation: `${selDefs.length}-${selMids.length}-${selFwds.length}`,
      startingDefs: selDefs,
      startingMids: selMids,
      startingFwds: selFwds
    };
  }

  const startingXI = [
    startingGK,
    ...bestConfig.startingDefs,
    ...bestConfig.startingMids,
    ...bestConfig.startingFwds
  ];
  const xiIds = new Set(startingXI.map(findPlayerId));
  const bench = squad.filter((p) => !xiIds.has(findPlayerId(p)));

  const benchStrength = bench.length > 0
    ? Math.round(bench.reduce((s, p) => s + p.ovr, 0) / bench.length)
    : 0;
  const avgXIOvr = startingXI.length > 0
    ? Math.round(startingXI.reduce((s, p) => s + p.ovr, 0) / startingXI.length)
    : 0;

  return {
    formation: bestConfig.formation,
    startingXI,
    xi: startingXI,
    startingGK,
    startingDefs: bestConfig.startingDefs,
    startingMids: bestConfig.startingMids,
    startingFwds: bestConfig.startingFwds,
    bench,
    benchStrength,
    avgXIOvr
  };
}

export function applySquadSwap(club, starterName, benchName) {
  if (!club || !Array.isArray(club.squad)) {
    return { ok: false, reason: 'Invalid club.' };
  }
  const current = club.tactical || buildTacticalFormation(club.squad, club.preferredFormation || null);
  const starter = current.startingXI.find((p) => p.name === starterName);
  const benchPlayer = current.bench.find((p) => p.name === benchName);

  if (!starter || !benchPlayer) {
    return { ok: false, reason: 'Select one starter and one bench player from this squad.' };
  }
  if (starter.pos === 'GK' && benchPlayer.pos !== 'GK') {
    return { ok: false, reason: 'Goalkeeper (GK) can only be swapped with another GK.' };
  }
  if (benchPlayer.pos === 'GK' && starter.pos !== 'GK') {
    return { ok: false, reason: 'Outfield player cannot be swapped for a Goalkeeper.' };
  }

  const nextXI = current.startingXI.map((p) => (p.name === starter.name ? benchPlayer : p));
  const nextGK = nextXI.find((p) => p.pos === 'GK');
  const nextDefs = nextXI.filter((p) => p.pos === 'DEF');
  const nextMids = nextXI.filter((p) => p.pos === 'MID');
  const nextFwds = nextXI.filter((p) => p.pos === 'FWD');

  if (nextDefs.length < 3 || nextDefs.length > 5) {
    return { ok: false, reason: `Swap rejected: ${nextDefs.length} defenders violates legal formation law (3–5 DEF).` };
  }
  if (nextMids.length < 3 || nextMids.length > 5) {
    return { ok: false, reason: `Swap rejected: ${nextMids.length} midfielders violates legal formation law (3–5 MID).` };
  }
  if (nextFwds.length < 1 || nextFwds.length > 4) {
    return { ok: false, reason: `Swap rejected: ${nextFwds.length} forwards violates legal formation law (1–4 FWD).` };
  }

  const xiIds = new Set(nextXI.map(findPlayerId));
  const nextBench = club.squad.filter((p) => !xiIds.has(findPlayerId(p)));
  const avgXIOvr = Math.round(nextXI.reduce((s, p) => s + p.ovr, 0) / nextXI.length);
  const benchStrength = nextBench.length > 0
    ? Math.round(nextBench.reduce((s, p) => s + p.ovr, 0) / nextBench.length)
    : 0;

  club.tactical = {
    formation: `${nextDefs.length}-${nextMids.length}-${nextFwds.length}`,
    startingXI: nextXI,
    xi: nextXI,
    startingGK: nextGK,
    startingDefs: nextDefs,
    startingMids: nextMids,
    startingFwds: nextFwds,
    bench: nextBench,
    benchStrength,
    avgXIOvr
  };
  club.preferredFormation = club.tactical.formation;

  return { ok: true, club, tactical: club.tactical };
}

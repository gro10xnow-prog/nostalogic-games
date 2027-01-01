/**
 * Global Cricket Champions League — Pure 2,000 Cr Purse Guard & Role-Cap Laws
 */

import { RESERVE_PER_SLOT, ROLE_CAPS, SQUAD_SIZE, STARTING_PURSE } from './config.js';
import { buildT20XI } from './formation.js';

export function getPurseGuardInfo(franchise, proposedLot = null) {
  if (!franchise) {
    return { allowed: false, maxBid: 0, reserveNeeded: 0, slotsLeft: 0, reason: 'Invalid franchise.' };
  }
  const squad = Array.isArray(franchise.squad) ? franchise.squad : [];
  const slotsLeft = SQUAD_SIZE - squad.length;
  if (slotsLeft <= 0) {
    return { allowed: false, maxBid: 0, reserveNeeded: 0, slotsLeft: 0, reason: `Squad full (${SQUAD_SIZE}/${SQUAD_SIZE}).` };
  }

  const counts = {
    WK: squad.filter((p) => p.role === 'WK').length,
    BAT: squad.filter((p) => p.role === 'BAT').length,
    ALL: squad.filter((p) => p.role === 'ALL').length,
    BOWL: squad.filter((p) => p.role === 'BOWL').length
  };

  if (proposedLot) {
    const r = proposedLot.role;
    const cap = ROLE_CAPS[r]?.maxSquad ?? 7;
    if ((counts[r] || 0) >= cap) {
      return {
        allowed: false,
        maxBid: 0,
        reserveNeeded: (slotsLeft - 1) * RESERVE_PER_SLOT,
        slotsLeft,
        reason: `Role cap reached: max ${cap} ${r} players per squad.`
      };
    }

    // Final-slot WK mandate
    if (slotsLeft === 1 && counts.WK === 0 && r !== 'WK') {
      return {
        allowed: false,
        maxBid: 0,
        reserveNeeded: RESERVE_PER_SLOT,
        slotsLeft,
        reason: 'Purse Guard locked: final slot must be a Wicketkeeper (WK).'
      };
    }

    // Ensure remaining slots can still reach 5 bowling options (BOWL + ALL >= 5)
    const bowlingHave = counts.BOWL + counts.ALL;
    const isBowling = r === 'BOWL' || r === 'ALL';
    const slotsAfter = slotsLeft - 1;
    const neededBowlers = Math.max(0, 5 - (bowlingHave + (isBowling ? 1 : 0)));
    if (neededBowlers > slotsAfter) {
      return {
        allowed: false,
        maxBid: 0,
        reserveNeeded: slotsAfter * RESERVE_PER_SLOT,
        slotsLeft,
        reason: 'Role Guard: need BOWL or ALL to reach 5 bowling options in XI.'
      };
    }
  }

  const reserveNeeded = (slotsLeft - 1) * RESERVE_PER_SLOT;
  const maxBid = franchise.purse - reserveNeeded;
  if (maxBid <= 0) {
    return {
      allowed: false,
      maxBid: 0,
      reserveNeeded,
      slotsLeft,
      reason: `Purse depleted: must hold ${RESERVE_PER_SLOT} Cr per remaining slot.`
    };
  }

  let reason = `Max bid ${maxBid} Cr · ${slotsLeft} slots left (holding ${reserveNeeded} Cr reserve)`;
  if (counts.WK === 0 && proposedLot?.role !== 'WK') reason += ' · 1 WK needed';
  return { allowed: true, maxBid, reserveNeeded, slotsLeft, reason };
}

export function reconcileFranchiseLedger(franchise) {
  const squad = Array.isArray(franchise?.squad) ? franchise.squad : [];
  const spent = squad.reduce((s, p) => s + (Number(p.boughtPrice) || 0), 0);
  const remaining = Number(franchise?.purse) || 0;
  const tactical = franchise?.tactical || buildT20XI(squad, franchise?.preferredBalance || null);
  return {
    startingPurse: STARTING_PURSE,
    spent,
    remaining,
    totalAccounted: spent + remaining,
    balanced: spent + remaining === STARTING_PURSE,
    squadSize: squad.length,
    legalXI: Boolean(tactical.legal)
  };
}

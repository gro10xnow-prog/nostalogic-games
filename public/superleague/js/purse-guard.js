/**
 * The Super League — Pure Purse Guard & Ledger Reconciliation
 */

import { RESERVE_PER_SLOT, SQUAD_SIZE, STARTING_PURSE } from './config.js';
import { buildTacticalFormation } from './formation.js';

export function getPurseGuardInfo(club, proposedLot = null) {
  if (!club) {
    return { allowed: false, maxBid: 0, reason: 'Invalid club', reserveNeeded: 0, slotsLeft: 0 };
  }
  const squad = Array.isArray(club.squad) ? club.squad : [];
  const slotsLeft = SQUAD_SIZE - squad.length;
  if (slotsLeft <= 0) {
    return { allowed: false, maxBid: 0, reason: `Squad full (${SQUAD_SIZE}/${SQUAD_SIZE} players)`, reserveNeeded: 0, slotsLeft: 0 };
  }

  const gkCount = squad.filter((p) => p.pos === 'GK').length;
  const isGK = Boolean(proposedLot && proposedLot.pos === 'GK');

  if (slotsLeft === 1 && gkCount === 0 && !isGK) {
    return {
      allowed: false,
      maxBid: 0,
      reserveNeeded: RESERVE_PER_SLOT,
      slotsLeft,
      reason: 'Purse Guard locked: Final slot must be a Goalkeeper (GK) to complete legal formation.'
    };
  }

  const reserveNeeded = (slotsLeft - 1) * RESERVE_PER_SLOT;
  const maxBid = club.purse - reserveNeeded;

  if (maxBid <= 0) {
    return {
      allowed: false,
      maxBid: 0,
      reserveNeeded,
      slotsLeft,
      reason: `Purse depleted: Must reserve ${RESERVE_PER_SLOT} pts for each remaining slot.`
    };
  }

  let reason = `Max allowed bid ${maxBid} pts — ${slotsLeft} slots open. Guard holding ${reserveNeeded} pts for remaining legal squad.`;
  if (gkCount === 0 && !isGK) {
    reason += ' (Includes 1 GK mandate reserve).';
  }

  return { allowed: true, maxBid, reason, reserveNeeded, slotsLeft };
}

export function reconcileClubLedger(club) {
  const squad = Array.isArray(club?.squad) ? club.squad : [];
  const spent = squad.reduce((sum, p) => sum + (Number(p.boughtPrice) || 0), 0);
  const remaining = Number(club?.purse) || 0;
  const tactical = club?.tactical || buildTacticalFormation(squad, club?.preferredFormation || null);
  const legalXI =
    squad.length === SQUAD_SIZE &&
    Boolean(tactical.startingGK) &&
    tactical.startingDefs.length >= 3 && tactical.startingDefs.length <= 5 &&
    tactical.startingMids.length >= 3 && tactical.startingMids.length <= 5 &&
    tactical.startingFwds.length >= 1 && tactical.startingFwds.length <= 4;

  return {
    startingPurse: STARTING_PURSE,
    spent,
    remaining,
    totalAccounted: spent + remaining,
    balanced: spent + remaining === STARTING_PURSE,
    squadSize: squad.length,
    legalXI
  };
}

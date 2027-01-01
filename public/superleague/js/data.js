/**
 * The Super League — Asset Path Resolvers & Bounded Lot Preloader
 */

import { COACH_RENDERS, PLAYER_RENDERS, STADIUM_RENDERS } from './config.js';

const preloadedUrls = new Set();

export function getPlayerImageUrl(player) {
  if (!player || !player.name) return null;
  const file = PLAYER_RENDERS[player.name];
  return file ? `./images/player-renders/${file}` : null;
}

export function getClubCrestUrl(club) {
  if (!club) return null;
  return club.crest || null;
}

export function getCoachUrl(clubOrKey) {
  if (!clubOrKey) return null;
  if (typeof clubOrKey === 'string') return COACH_RENDERS[clubOrKey] || null;
  return clubOrKey.coach || COACH_RENDERS[clubOrKey.id] || COACH_RENDERS[clubOrKey.name] || COACH_RENDERS[clubOrKey.manager] || null;
}

export function getStadiumUrls(stadiumName) {
  return STADIUM_RENDERS[stadiumName] || STADIUM_RENDERS['Hostel Nou Camp'];
}

export function preloadNextLots(players, startIdx = 0, count = 4) {
  if (typeof Image === 'undefined' || !Array.isArray(players)) return 0;
  let loaded = 0;
  const end = Math.min(players.length, startIdx + count);
  for (let i = Math.max(0, startIdx); i < end; i++) {
    const url = getPlayerImageUrl(players[i]);
    if (!url || preloadedUrls.has(url)) continue;
    preloadedUrls.add(url);
    const img = new Image();
    img.decoding = 'async';
    img.src = url;
    loaded++;
  }
  return loaded;
}

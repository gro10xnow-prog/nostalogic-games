/**
 * Global Cricket Champions League — Holographic Action-Art Card Renderer
 * + Zero-404 drop-in portrait manifest loader (`./images/players/manifest.json`).
 */

import { COUNTRY_META, slugifyPlayerName } from './config.js';

let dropInManifest = {};
let manifestLoaded = false;

export async function loadDropInPlayerManifest() {
  if (manifestLoaded || typeof fetch === 'undefined') return dropInManifest;
  manifestLoaded = true;
  try {
    const res = await fetch('./images/players/manifest.json', { cache: 'no-cache' });
    if (res && res.ok) {
      const json = await res.json();
      if (json && typeof json === 'object') dropInManifest = json;
    }
  } catch {}
  return dropInManifest;
}

export function getDropInPortraitUrl(player) {
  if (!player) return null;
  const slug = slugifyPlayerName(player.name);
  const file = dropInManifest[slug] || dropInManifest[player.id] || null;
  return file ? `./images/players/${file}` : null;
}

export function getRoleTheme(role) {
  if (role === 'WK') return { bg1: '#1e1b4b', bg2: '#7c3aed', accent: '#c4b5fd', label: 'KEEPER' };
  if (role === 'BAT') return { bg1: '#0c2340', bg2: '#0284c7', accent: '#38bdf8', label: 'BATTER' };
  if (role === 'ALL') return { bg1: '#3b0764', bg2: '#db2777', accent: '#f472b6', label: 'ALL-ROUNDER' };
  return { bg1: '#064e3b', bg2: '#059669', accent: '#34d399', label: 'BOWLER' };
}

function getActionSilhouetteSvg(role, specialty, primary, accent) {
  const isSpin = /spin/i.test(specialty || '');
  if (role === 'WK') {
    return `<svg viewBox="0 0 180 180" class="ccl-art-svg" aria-hidden="true">
      <circle cx="90" cy="84" r="56" fill="${primary}" fill-opacity="0.24"/>
      <path d="M52 138 L66 86 L92 78 L118 88 L130 138 Z" fill="#0f172a" stroke="${accent}" stroke-width="3"/>
      <circle cx="92" cy="54" r="20" fill="#111827" stroke="${accent}" stroke-width="3"/>
      <path d="M74 52 H112" stroke="#facc15" stroke-width="3.5" stroke-linecap="round"/>
      <rect x="44" y="96" width="22" height="28" rx="9" fill="#facc15" stroke="#0f172a" stroke-width="2.5"/>
      <rect x="114" y="96" width="22" height="28" rx="9" fill="#facc15" stroke="#0f172a" stroke-width="2.5"/>
      <circle cx="90" cy="112" r="9" fill="#ef4444" stroke="#fff" stroke-width="2"/>
    </svg>`;
  }
  if (role === 'BOWL') {
    return `<svg viewBox="0 0 180 180" class="ccl-art-svg" aria-hidden="true">
      <circle cx="90" cy="84" r="58" fill="${primary}" fill-opacity="0.26"/>
      ${isSpin
        ? `<path d="M36 126 Q90 38 144 92" fill="none" stroke="${accent}" stroke-width="4" stroke-dasharray="8 6"/>`
        : `<path d="M26 116 L152 64" stroke="#facc15" stroke-width="4" stroke-dasharray="10 6"/>`}
      <path d="M62 144 L80 90 L108 72 L126 144 Z" fill="#0f172a" stroke="${accent}" stroke-width="3"/>
      <path d="M104 74 L132 34" stroke="${accent}" stroke-width="8" stroke-linecap="round"/>
      <circle cx="88" cy="52" r="17" fill="#111827" stroke="${accent}" stroke-width="3"/>
      <circle cx="138" cy="30" r="11" fill="#ef4444" stroke="#fde047" stroke-width="2.5"/>
    </svg>`;
  }
  if (role === 'ALL') {
    return `<svg viewBox="0 0 180 180" class="ccl-art-svg" aria-hidden="true">
      <polygon points="90,14 148,54 132,138 48,138 32,54" fill="${primary}" fill-opacity="0.22" stroke="${accent}" stroke-width="2"/>
      <rect x="44" y="42" width="14" height="94" rx="5" transform="rotate(-24 51 89)" fill="#facc15" stroke="#0f172a" stroke-width="2.5"/>
      <circle cx="118" cy="58" r="13" fill="#ef4444" stroke="#fde047" stroke-width="2.5"/>
      <path d="M68 146 L80 90 L110 86 L122 146 Z" fill="#0f172a" stroke="${accent}" stroke-width="3"/>
      <circle cx="95" cy="58" r="18" fill="#111827" stroke="${accent}" stroke-width="3"/>
    </svg>`;
  }
  // BAT
  return `<svg viewBox="0 0 180 180" class="ccl-art-svg" aria-hidden="true">
    <circle cx="90" cy="84" r="58" fill="${primary}" fill-opacity="0.24"/>
    <path d="M36 62 L148 34" stroke="#facc15" stroke-width="4" stroke-dasharray="10 6" opacity="0.7"/>
    <rect x="108" y="34" width="17" height="106" rx="5" transform="rotate(26 116 87)" fill="#f59e0b" stroke="#0f172a" stroke-width="3"/>
    <path d="M60 144 L76 86 L104 82 L116 144 Z" fill="#0f172a" stroke="${accent}" stroke-width="3"/>
    <circle cx="88" cy="54" r="18" fill="#111827" stroke="${accent}" stroke-width="3"/>
    <path d="M72 52 H106" stroke="#fde047" stroke-width="3" stroke-linecap="round"/>
  </svg>`;
}

export function renderPlayerCardVisual(player, { size = 'md' } = {}) {
  if (!player) return '';
  const theme = getRoleTheme(player.role);
  const cmeta = COUNTRY_META[player.country] || { flag: '🌍', c1: theme.bg1, c2: theme.bg2 };
  const isLegend = player.era === 'LEGEND';
  const dropUrl = getDropInPortraitUrl(player);
  const cls = `ccl-card-art is-${size}${isLegend ? ' is-legend' : ' is-current'}`;

  const inner = dropUrl
    ? `<img src="${dropUrl}" alt="${player.name}" class="ccl-dropin-img" loading="lazy" decoding="async">`
    : getActionSilhouetteSvg(player.role, player.specialty, cmeta.c1, theme.accent);

  if (size === 'sm') {
    return `<div class="${cls}" style="--c1:${cmeta.c1};--c2:${cmeta.c2};--acc:${theme.accent};">
      ${inner}
      <span class="ccl-mini-flag">${cmeta.flag}</span>
    </div>`;
  }

  return `<div class="${cls}" style="--c1:${cmeta.c1};--c2:${cmeta.c2};--acc:${theme.accent};">
    <div class="ccl-foil-sweep"></div>
    <div class="ccl-card-top-meta">
      <span class="ccl-era-pill ${isLegend ? 'legend' : 'current'}">${isLegend ? '★ LEGEND' : '⚡ CURRENT'}</span>
      <span class="ccl-jersey">#${player.jersey || 1}</span>
    </div>
    ${inner}
    <div class="ccl-card-bottom-meta">
      <span class="ccl-flag-badge">${cmeta.flag} ${player.country}</span>
      <span class="ccl-role-badge">${theme.label}</span>
    </div>
  </div>`;
}

/**
 * The Super League — Full-Bleed 16:9 Big Screen Auctioneer Board
 */

import { renderQrToCanvas } from '../../../js/qr-canvas.js';
import { getClubShortName } from '../config.js';
import { getPlayerImageUrl, getClubCrestUrl, getCoachUrl, getStadiumUrls } from '../data.js';
import { buildRoomJoinUrl } from '../room-sync.js';
import { escapeHtml } from './doors-lobby.js';

export function bindBoardView(actions) {
  const $ = (id) => document.getElementById(id);
  $('btn-board-exit')?.addEventListener('click', () => actions.onExitBoard());
  $('btn-board-pause')?.addEventListener('click', () => actions.onTogglePause());
  $('btn-board-pace')?.addEventListener('click', () => actions.onTogglePace());
  $('btn-board-sim-lot')?.addEventListener('click', () => actions.onSimLot());
  $('btn-board-sim-end')?.addEventListener('click', () => actions.onSimToEnd());
}

export function renderBoardView({ auction, roomCode, isHost, isRoomMode, stadiumName }) {
  const $ = (id) => document.getElementById(id);
  if (!auction) return;

  const bg = $('board-stadium-bg');
  const stUrls = getStadiumUrls(stadiumName || 'Hostel Nou Camp');
  if (bg && stUrls?.interior && bg.getAttribute('src') !== stUrls.interior) {
    bg.setAttribute('src', stUrls.interior);
  }

  $('board-room-pill').textContent = isRoomMode && roomCode ? `ROOM ${roomCode}` : 'SOLO BOARD';
  $('board-lot-counter').textContent = `LOT ${auction.currentLotIdx} · ${auction.queueRemaining} LEFT`;
  $('board-phase-pill').textContent = auction.paused ? 'PAUSED' : (auction.benchPhaseActive ? 'BENCH PHASE' : 'LIVE AUCTION');

  const lot = auction.currentLot;
  if (lot) {
    const imgEl = $('board-player-img');
    const url = getPlayerImageUrl(lot);
    if (imgEl && url) imgEl.setAttribute('src', url);
    $('board-player-ovr').textContent = String(lot.ovr);
    const posEl = $('board-player-pos');
    posEl.textContent = lot.pos;
    posEl.className = `lot-pos-pill pos-${lot.pos}`;
    $('board-player-name').textContent = lot.name;
    $('board-player-meta').textContent = `${lot.country || 'Global'} · ${lot.prime || 'Legend'} · Base ${lot.basePrice} pts`;
  }

  const onDeck = $('board-ondeck-strip');
  if (onDeck) {
    onDeck.innerHTML = (auction.nextLots || []).slice(0, 3).map((p) =>
      `<span class="player-attr-chip">${escapeHtml(p.name)} (${p.ovr})</span>`
    ).join('');
  }

  const timerEl = $('board-timer');
  const ring = $('board-gavel-ring');
  if (timerEl) timerEl.textContent = String(auction.timer);
  if (ring) ring.classList.toggle('is-urgent', auction.timer <= 4);

  const banner = $('board-status-banner');
  if (banner) {
    if (auction.antiSnipeActive) {
      banner.hidden = false;
      banner.textContent = 'ANTI-SNIPE TRIGGERED!';
    } else if (auction.goingOnceActive) {
      banner.hidden = false;
      banner.textContent = 'GOING ONCE... GOING TWICE...';
    } else {
      banner.hidden = true;
    }
  }

  $('board-current-bid').textContent = `${auction.currentBid.toLocaleString()} PTS`;
  const leader = auction.clubs.find((c) => c.id === auction.currentBidderId);
  const crestEl = $('board-leader-crest');
  const coachEl = $('board-leader-coach');
  if (leader) {
    $('board-leader-club').textContent = leader.name;
    $('board-leader-mgr').textContent = leader.manager;
    if (crestEl) { crestEl.style.display = 'block'; crestEl.setAttribute('src', getClubCrestUrl(leader)); }
    if (coachEl) { coachEl.style.display = 'block'; coachEl.setAttribute('src', getCoachUrl(leader)); }
  } else {
    $('board-leader-club').textContent = 'Awaiting Opening Bid';
    $('board-leader-mgr').textContent = lot ? `Opening at ${lot.basePrice} pts` : '—';
    if (crestEl) crestEl.style.display = 'none';
    if (coachEl) coachEl.style.display = 'none';
  }

  const ticker = $('board-ticker');
  if (ticker) {
    ticker.innerHTML = (auction.bidLogs || []).slice(0, 10).map((l) =>
      `<div>${escapeHtml(l.text)}</div>`
    ).join('');
  }

  const strip = $('board-clubs-strip');
  if (strip) {
    strip.innerHTML = auction.clubs.map((c) => `
      <div class="sl-board-club-chip">
        <span style="white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${escapeHtml(getClubShortName(c))}</span>
        <strong>${c.purse} · ${c.squad.length}/15</strong>
      </div>
    `).join('');
  }

  const qrPill = $('board-qr-pill');
  if (qrPill) {
    qrPill.style.display = isRoomMode && roomCode ? 'flex' : 'none';
    if (isRoomMode && roomCode) {
      $('board-qr-code-text').textContent = `CODE: ${roomCode}`;
      const cv = $('board-qr-canvas');
      if (cv) {
        try { renderQrToCanvas(cv, buildRoomJoinUrl(roomCode), { size: 84 }); } catch {}
      }
    }
  }

  const hostBar = $('board-host-bar');
  if (hostBar) hostBar.hidden = isRoomMode && !isHost;
  const pauseBtn = $('btn-board-pause');
  if (pauseBtn) pauseBtn.textContent = auction.paused ? '▶ RESUME' : '⏸ PAUSE';
  const paceBtn = $('btn-board-pace');
  if (paceBtn) paceBtn.textContent = auction.pace === 'turbo' ? '⚡ TURBO (7s)' : '⏱ STD (12s)';
}

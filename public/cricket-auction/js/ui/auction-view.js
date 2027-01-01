/**
 * Global Cricket Champions League — Phone Auction & Big Screen Board Views
 */

import { renderQrToCanvas } from '../../../js/qr-canvas.js';
import { getStadiumUrl } from '../config.js';
import { renderPlayerCardVisual } from '../card-art.js';
import { getPurseGuardInfo } from '../purse-guard.js';
import { buildRoomJoinUrl } from '../room-sync.js';
import { esc } from './doors-lobby.js';

export function bindAuctionView(actions) {
  const $ = (id) => document.getElementById(id);
  $('btn-bid-20')?.addEventListener('click', () => actions.onBid(20));
  $('btn-bid-50')?.addEventListener('click', () => actions.onBid(50));
  $('btn-bid-100')?.addEventListener('click', () => actions.onBid(100));
  $('btn-pass-lot')?.addEventListener('click', () => actions.onPass());
  $('btn-view-squad')?.addEventListener('click', () => actions.onOpenSquad());
  $('btn-sim-lot')?.addEventListener('click', () => actions.onSimLot());
  $('btn-sim-end')?.addEventListener('click', () => actions.onSimToEnd());
  $('btn-open-board-auction')?.addEventListener('click', () => actions.onOpenBoard());
  $('modal-squad-close')?.addEventListener('click', () => { $('modal-squad').hidden = true; });
}

export function renderAuctionView({ auction, myClubId, isHost, isRoomMode, isSpectator }) {
  const $ = (id) => document.getElementById(id);
  if (!auction) return;
  const lot = auction.currentLot;
  const me = auction.clubs.find((c) => c.id === myClubId) || null;
  const canAct = Boolean(me) && !isSpectator && !auction.paused;

  $('spectator-banner').hidden = !isSpectator;
  $('host-auction-tools').style.display = (!isRoomMode || isHost) ? 'flex' : 'none';

  const alert = $('auction-alert-banner');
  if (auction.antiSnipeActive) { alert.hidden = false; alert.textContent = 'ANTI-SNIPE TRIGGERED!'; }
  else if (auction.goingOnceActive) { alert.hidden = false; alert.textContent = 'GOING ONCE... GOING TWICE...'; }
  else alert.hidden = true;

  $('auction-timer').textContent = `${auction.timer}s`;
  $('auction-timer-pill').classList.toggle('is-urgent', auction.timer <= 4);

  if (me) {
    const wk = me.squad.filter((p) => p.role === 'WK').length;
    const bowl = me.squad.filter((p) => p.role === 'BOWL' || p.role === 'ALL').length;
    $('auction-journey-head').textContent = `${me.short} · ${me.squad.length}/15 · ${me.purse} Cr`;
    $('auction-journey-sub').textContent = `${wk < 1 ? 'Need 1 WK' : 'WK OK'} · ${bowl < 5 ? `${5 - bowl} bowling opts needed` : 'Bowling OK'}`;
  } else {
    $('auction-journey-head').textContent = 'Live Spectator Mode';
    $('auction-journey-sub').textContent = `Lot ${auction.currentLotIdx} · ${auction.queueRemaining} left`;
  }

  if (lot) {
    $('lot-role-pill').textContent = lot.role;
    $('lot-idx-label').textContent = `LOT ${auction.currentLotIdx}`;
    $('lot-card-art').innerHTML = renderPlayerCardVisual(lot, { size: 'md' });
    $('lot-player-name').textContent = lot.name;
    $('lot-player-meta').textContent = `${lot.style} · ${lot.specialty} · Base ${lot.basePrice} Cr`;
    $('lot-player-ovr').textContent = String(lot.ovr);
    $('lot-bat-val').textContent = String(lot.bat);
    $('lot-bowl-val').textContent = String(lot.bowl);
    $('lot-bat-bar').style.width = `${lot.bat}%`;
    $('lot-bowl-bar').style.width = `${lot.bowl}%`;
  }

  $('queue-rem').textContent = `${auction.queueRemaining} left`;
  $('ondeck-strip').innerHTML = (auction.nextLots || []).slice(0, 4).map((p) => `
    <div class="ondeck-chip">
      ${renderPlayerCardVisual(p, { size: 'sm' })}
      <div><strong>${esc(p.name)}</strong><span>${p.role} · ${p.ovr}</span></div>
    </div>
  `).join('');

  $('current-bid-val').textContent = `${auction.currentBid} Cr`;
  const leader = auction.clubs.find((c) => c.id === auction.currentBidderId);
  $('bid-leader-val').innerHTML = leader
    ? `<img src="${leader.crest}" alt="">${esc(leader.short)}${leader.id === myClubId ? ' (YOU)' : ''}`
    : 'Opening Bid';

  const g = me ? getPurseGuardInfo(me, lot) : { allowed: false, maxBid: 0, reason: 'Spectator mode — watching live.' };
  $('user-purse-val').textContent = me ? `${me.purse} Cr` : '—';
  $('user-squad-val').textContent = me ? `${me.squad.length} / 15` : '—';
  $('purse-guard-reason').textContent = g.reason;

  const isLeading = Boolean(me && auction.currentBidderId === me.id);
  const passed = Boolean(me && (auction.passedClubIds || []).includes(me.id));
  const base = auction.lotBidsCount === 0 ? (lot?.basePrice || 0) : auction.currentBid;
  [20, 50, 100].forEach((inc) => {
    const b = $(`btn-bid-${inc}`);
    const nxt = auction.lotBidsCount === 0 ? base + (inc > 20 ? inc - 20 : 0) : base + inc;
    b.disabled = !canAct || isLeading || passed || !g.allowed || nxt > g.maxBid;
    b.querySelector('strong').textContent = `${nxt}`;
  });
  $('btn-pass-lot').disabled = !canAct || isLeading || passed;

  $('bid-ticker-box').innerHTML = (auction.bidLogs || []).slice(0, 12).map((l) => `<div>${esc(l.text)}</div>`).join('');
}

export function openSquadModal(club) {
  const $ = (id) => document.getElementById(id);
  if (!club) return;
  $('modal-squad-title').textContent = `${club.name} (${club.squad.length}/15 · ${club.purse} Cr)`;
  $('modal-squad-list').innerHTML = club.squad.length
    ? [...club.squad].sort((a, b) => b.ovr - a.ovr).map((p) => `
      <div class="roster-row">
        <span class="role-mini">${p.role}</span>
        <span class="name">${esc(p.name)}</span>
        <span class="mono" style="color:var(--gold);">${p.ovr}</span>
        <span class="mono muted">${p.boughtPrice || p.basePrice}Cr</span>
      </div>
    `).join('')
    : '<p class="muted" style="text-align:center;padding:18px;">No players signed yet.</p>';
  $('modal-squad').hidden = false;
}

export function bindBoardView(actions) {
  const $ = (id) => document.getElementById(id);
  $('btn-board-exit')?.addEventListener('click', () => actions.onExit());
  $('btn-board-pause')?.addEventListener('click', () => actions.onPause());
  $('btn-board-pace')?.addEventListener('click', () => actions.onTogglePace());
  $('btn-board-sim-lot')?.addEventListener('click', () => actions.onSimLot());
  $('btn-board-sim-end')?.addEventListener('click', () => actions.onSimEnd());
}

export function renderBoardView({ auction, roomCode, isHost, isRoomMode, stadiumName }) {
  const $ = (id) => document.getElementById(id);
  if (!auction) return;
  const stUrl = getStadiumUrl(stadiumName);
  const bg = $('board-stadium-bg');
  if (bg && bg.getAttribute('src') !== stUrl) bg.setAttribute('src', stUrl);

  $('board-room-pill').textContent = isRoomMode && roomCode ? `ROOM ${roomCode}` : 'SOLO BOARD';
  $('board-lot-cnt').textContent = `LOT ${auction.currentLotIdx} · ${auction.queueRemaining} LEFT`;
  $('board-phase-chip').textContent = auction.paused ? 'PAUSED' : (auction.benchPhaseActive ? 'BENCH PHASE' : 'LIVE AUCTION');

  const lot = auction.currentLot;
  if (lot) {
    $('board-card-art').innerHTML = renderPlayerCardVisual(lot, { size: 'lg' });
    $('board-player-name').textContent = lot.name;
    $('board-player-meta').textContent = `${lot.style} · ${lot.specialty} · Base ${lot.basePrice} Cr`;
    $('board-bat-pill').textContent = `BAT ${lot.bat}`;
    $('board-bowl-pill').textContent = `BOWL ${lot.bowl}`;
    $('board-ovr-pill').textContent = `OVR ${lot.ovr}`;
  }
  $('board-ondeck').innerHTML = (auction.nextLots || []).slice(0, 3).map((p) => `<span>${esc(p.name)} (${p.ovr})</span>`).join('');

  $('board-timer').textContent = String(auction.timer);
  $('board-gavel-ring').classList.toggle('is-urgent', auction.timer <= 4);
  const al = $('board-alert-banner');
  if (auction.antiSnipeActive) { al.hidden = false; al.textContent = 'ANTI-SNIPE!'; }
  else if (auction.goingOnceActive) { al.hidden = false; al.textContent = 'GOING ONCE...'; }
  else al.hidden = true;

  $('board-current-bid').textContent = `${auction.currentBid} Cr`;
  const leader = auction.clubs.find((c) => c.id === auction.currentBidderId);
  if (leader) {
    $('board-leader-name').textContent = leader.name;
    $('board-leader-coach').textContent = leader.manager;
    $('board-leader-crest').style.display = 'block'; $('board-leader-crest').setAttribute('src', leader.crest);
    $('board-leader-coach-img').style.display = 'block'; $('board-leader-coach-img').setAttribute('src', leader.coach);
  } else {
    $('board-leader-name').textContent = 'Opening Bid';
    $('board-leader-coach').textContent = lot ? `${lot.basePrice} Cr base` : '—';
    $('board-leader-crest').style.display = 'none';
    $('board-leader-coach-img').style.display = 'none';
  }

  $('board-ticker').innerHTML = (auction.bidLogs || []).slice(0, 8).map((l) => `<div>${esc(l.text)}</div>`).join('');
  $('board-clubs').innerHTML = auction.clubs.map((c) => `
    <div class="tv-club-chip">
      <span>${esc(c.short)}</span>
      <strong>${c.purse} · ${c.squad.length}/15</strong>
    </div>
  `).join('');

  const qrBox = $('board-qr-box');
  qrBox.hidden = !(isRoomMode && roomCode);
  if (isRoomMode && roomCode) {
    $('board-qr-code').textContent = `CODE: ${roomCode}`;
    try { renderQrToCanvas($('board-qr-canvas'), buildRoomJoinUrl(roomCode), { size: 76 }); } catch {}
  }

  $('board-host-bar').hidden = isRoomMode && !isHost;
  $('btn-board-pause').textContent = auction.paused ? '▶ RESUME' : '⏸ PAUSE';
  $('btn-board-pace').textContent = auction.pace === 'turbo' ? '⚡ TURBO (7s)' : '⏱ STD (12s)';
}

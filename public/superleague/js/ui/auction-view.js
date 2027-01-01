/**
 * The Super League — Phone-First Auction Console View
 */

import { getPlayerImageUrl, getClubCrestUrl, preloadNextLots } from '../data.js';
import { getPurseGuardInfo } from '../purse-guard.js';
import { escapeHtml } from './doors-lobby.js';

export function bindAuctionView(actions) {
  const $ = (id) => document.getElementById(id);
  $('btn-bid-20')?.addEventListener('click', () => actions.onBid(20));
  $('btn-bid-50')?.addEventListener('click', () => actions.onBid(50));
  $('btn-bid-100')?.addEventListener('click', () => actions.onBid(100));
  $('btn-pass-lot')?.addEventListener('click', () => actions.onPass());
  $('btn-view-squad')?.addEventListener('click', () => actions.onOpenSquad());
  $('btn-sim-lot')?.addEventListener('click', () => actions.onSimLot());
  $('btn-sim-auction')?.addEventListener('click', () => actions.onSimToEnd());
  $('btn-open-board-auction')?.addEventListener('click', () => actions.onOpenBoard());
  $('modal-squad-close')?.addEventListener('click', () => {
    $('modal-squad-overlay')?.classList.remove('active');
  });
}

export function renderAuctionView({ auction, myClubId, isHost, isRoomMode, isSpectator }) {
  const $ = (id) => document.getElementById(id);
  if (!auction) return;

  const lot = auction.currentLot;
  const userClub = auction.clubs.find((c) => c.id === myClubId) || null;
  const canAct = Boolean(userClub) && !isSpectator && !auction.paused;

  const specBanner = $('spectator-banner');
  if (specBanner) specBanner.hidden = !isSpectator;

  const hostTools = $('host-auction-tools');
  if (hostTools) hostTools.style.display = (!isRoomMode || isHost) ? 'flex' : 'none';

  const benchBanner = $('bench-phase-banner');
  if (benchBanner) {
    benchBanner.style.display = auction.benchPhaseActive ? 'block' : 'none';
    benchBanner.textContent = auction.pace === 'turbo' ? '⚡ BENCH PHASE: 5S LOTS' : '⚡ BENCH PHASE: 8S LOTS';
  }

  const antiBanner = $('anti-snipe-banner');
  if (antiBanner) {
    antiBanner.style.display = auction.antiSnipeActive ? 'inline-block' : 'none';
    antiBanner.classList.toggle('active', Boolean(auction.antiSnipeActive));
  }

  const quickBanner = $('quick-close-banner');
  if (quickBanner) {
    if (auction.goingOnceActive) {
      quickBanner.style.display = 'block';
      quickBanner.textContent = '⚡ GOING ONCE... GOING TWICE...';
    } else if (auction.quickCloseActive) {
      quickBanner.style.display = 'block';
      quickBanner.textContent = '⚡ QUICK-CLOSE: NO BIDS';
    } else {
      quickBanner.style.display = 'none';
    }
  }

  const timerEl = $('timer-display-num');
  if (timerEl) {
    timerEl.textContent = `${auction.timer}s`;
    timerEl.classList.toggle('danger', auction.timer <= 4);
  }

  // Player journey headline
  const headEl = $('user-journey-headline');
  const phaseEl = $('user-journey-phase');
  if (userClub) {
    const gkCount = userClub.squad.filter((p) => p.pos === 'GK').length;
    if (headEl) headEl.textContent = `${userClub.name} · ${userClub.squad.length}/15 · ${userClub.purse.toLocaleString()} pts`;
    if (phaseEl) {
      phaseEl.textContent = userClub.squad.length >= 11
        ? 'Bench depth phase'
        : (gkCount === 0 ? 'Building XI — GK needed' : 'Building your Starting XI');
    }
  } else {
    if (headEl) headEl.textContent = 'Live Auction Spectator';
    if (phaseEl) phaseEl.textContent = `Lot ${auction.currentLotIdx} · ${auction.queueRemaining} remaining`;
  }

  if (lot) {
    const posTag = $('lot-pos-tag');
    if (posTag) {
      posTag.textContent = lot.pos;
      posTag.className = `lot-pos-pill pos-${lot.pos}`;
    }
    const idxEl = $('lot-index-display');
    if (idxEl) idxEl.textContent = `LOT ${auction.currentLotIdx}`;
    const nameEl = $('player-name-display');
    if (nameEl) nameEl.textContent = lot.name;
    const ovrEl = $('player-ovr-display');
    if (ovrEl) ovrEl.textContent = String(lot.ovr);
    const countryEl = $('player-country-tag');
    if (countryEl) countryEl.textContent = lot.country || 'Global';
    const footEl = $('player-foot-tag');
    if (footEl) footEl.textContent = `Foot: ${lot.foot || 'R'}`;
    const primeEl = $('player-prime-tag');
    if (primeEl) primeEl.textContent = lot.prime || 'Legend';
    const baseEl = $('player-base-price-tag');
    if (baseEl) baseEl.textContent = `Base: ${lot.basePrice} pts`;

    const avatarEl = $('player-avatar-circle');
    const url = getPlayerImageUrl(lot);
    if (avatarEl) {
      if (url) {
        avatarEl.innerHTML = `<img src="${url}" alt="${escapeHtml(lot.name)}" decoding="async" style="width:100%;height:100%;object-fit:cover;object-position:top center;border-radius:inherit;">`;
      } else {
        avatarEl.textContent = '⚽';
      }
    }
  }

  // On-deck strip + bounded preload
  const nextLots = Array.isArray(auction.nextLots) ? auction.nextLots : [];
  if (nextLots.length > 0) preloadNextLots(nextLots, 0, 4);
  const remEl = $('queue-remaining-badge');
  if (remEl) remEl.textContent = `${auction.queueRemaining} left`;
  const strip = $('next-lots-strip');
  if (strip) {
    strip.innerHTML = nextLots.slice(0, 4).map((p) => {
      const url = getPlayerImageUrl(p);
      return `
        <div class="next-lot-chip" style="display:flex;align-items:center;gap:6px;padding:6px 8px;background:var(--bg-surface);border:1px solid var(--border-subtle);border-radius:10px;min-width:130px;">
          ${url ? `<img src="${url}" alt="" loading="lazy" style="width:26px;height:26px;border-radius:6px;object-fit:cover;object-position:top;">` : '⚽'}
          <div style="min-width:0;">
            <div style="font-size:10px;font-weight:700;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;max-width:86px;">${escapeHtml(p.name)}</div>
            <div style="font-size:9px;color:var(--grad-cyan);font-family:var(--font-mono);">${p.pos} · ${p.ovr}</div>
          </div>
        </div>
      `;
    }).join('');
  }

  // Bid panel
  const curBidEl = $('current-bid-display');
  if (curBidEl) curBidEl.textContent = `${auction.currentBid.toLocaleString()} PTS`;
  const leader = auction.clubs.find((c) => c.id === auction.currentBidderId);
  const leaderEl = $('bid-leader-display');
  if (leaderEl) {
    if (leader) {
      const crest = getClubCrestUrl(leader);
      const youTag = leader.id === myClubId ? ' (YOU)' : '';
      leaderEl.innerHTML = `${crest ? `<img src="${crest}" alt="" style="width:18px;height:18px;vertical-align:middle;margin-right:5px;">` : ''}${escapeHtml(leader.name)}${youTag}`;
    } else {
      leaderEl.textContent = 'Opening Bid';
    }
  }

  // Purse guard + dock button states
  const purseEl = $('user-purse-display');
  const sqEl = $('user-squad-count-display');
  const reasonEl = $('purse-guard-reason-text');
  const guard = userClub ? getPurseGuardInfo(userClub, lot) : { allowed: false, maxBid: 0, reason: 'Spectator mode — watching live.' };

  if (purseEl) purseEl.textContent = userClub ? `${userClub.purse.toLocaleString()} PTS` : '—';
  if (sqEl) sqEl.textContent = userClub ? `${userClub.squad.length} / 15` : '—';
  if (reasonEl) reasonEl.textContent = guard.reason;

  const isLeading = Boolean(userClub && auction.currentBidderId === userClub.id);
  const hasPassed = Boolean(userClub && (auction.passedClubIds || []).includes(userClub.id));
  const baseForCalc = auction.lotBidsCount === 0 ? (lot?.basePrice || 0) : auction.currentBid;

  [20, 50, 100].forEach((inc) => {
    const btn = $(`btn-bid-${inc}`);
    if (!btn) return;
    const nextAmt = auction.lotBidsCount === 0 ? baseForCalc + (inc > 20 ? inc - 20 : 0) : baseForCalc + inc;
    btn.disabled = !canAct || isLeading || hasPassed || !guard.allowed || nextAmt > guard.maxBid;
    const lbl = btn.querySelector('.bid-amount-label');
    if (lbl) lbl.textContent = `${nextAmt}`;
  });

  const passBtn = $('btn-pass-lot');
  if (passBtn) passBtn.disabled = !canAct || isLeading || hasPassed;

  // Ticker
  const feed = $('bid-activity-feed-box');
  if (feed) {
    feed.innerHTML = (auction.bidLogs || []).slice(0, 12).map((l) => {
      const col = l.color && l.color !== '#000000' ? l.color : 'var(--text-white)';
      return `<div style="color:${col};opacity:0.92;">${escapeHtml(l.text)}</div>`;
    }).join('') || '<div style="color:var(--text-dim);">Awaiting opening bid…</div>';
  }
}

export function openSquadModal(club) {
  const $ = (id) => document.getElementById(id);
  if (!club) return;
  $('modal-squad-title').textContent = `${club.name} (${club.squad.length}/15 · ${club.purse} pts left)`;
  const list = $('modal-squad-list');
  if (!list) return;
  if (club.squad.length === 0) {
    list.innerHTML = '<div style="font-size:13px;color:var(--text-dim);text-align:center;padding:20px;">No players signed yet.</div>';
  } else {
    list.innerHTML = [...club.squad]
      .sort((a, b) => b.ovr - a.ovr)
      .map((p) => {
        const url = getPlayerImageUrl(p);
        return `
          <div style="display:flex;align-items:center;gap:10px;padding:8px;border-bottom:1px solid var(--border-subtle);">
            ${url ? `<img src="${url}" alt="" style="width:34px;height:34px;border-radius:7px;object-fit:cover;object-position:top;">` : '⚽'}
            <div style="flex:1;min-width:0;">
              <div style="font-size:13px;font-weight:700;">${escapeHtml(p.name)}</div>
              <div style="font-size:11px;color:var(--text-muted);font-family:var(--font-mono);">${p.pos} · OVR ${p.ovr}</div>
            </div>
            <div style="font-family:var(--font-mono);font-size:12px;color:#facc15;font-weight:700;">${p.boughtPrice || p.basePrice}p</div>
          </div>
        `;
      }).join('');
  }
  $('modal-squad-overlay')?.classList.add('active');
}

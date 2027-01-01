/**
 * The Super League — Doors & Live Lobby UI View
 */

import { renderQrToCanvas } from '../../../js/qr-canvas.js';
import { STADIUMS } from '../config.js';
import { getClubCrestUrl, getCoachUrl } from '../data.js';
import { buildRoomJoinUrl } from '../room-sync.js';

export function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function bindDoorsAndLobby(actions) {
  const $ = (id) => document.getElementById(id);

  $('btn-door-create')?.addEventListener('click', () => actions.onCreateRoom());
  $('btn-door-play')?.addEventListener('click', () => actions.onPlaySolo());
  $('btn-door-join')?.addEventListener('click', () => {
    const val = ($('join-room-input')?.value || '').trim().toUpperCase();
    actions.onJoinRoom(val);
  });
  $('join-room-input')?.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
      actions.onJoinRoom(($('join-room-input')?.value || '').trim().toUpperCase());
    }
  });

  $('manager-name-input')?.addEventListener('change', (e) => {
    actions.onChangeName(e.target.value);
  });
  $('btn-lobby-back')?.addEventListener('click', () => actions.onBackToDoors());
  $('btn-start-auction')?.addEventListener('click', () => actions.onStartAuction());
  $('btn-copy-room-link')?.addEventListener('click', () => actions.onCopyRoomLink());
  $('btn-open-board-lobby')?.addEventListener('click', () => actions.onOpenBoard());

  document.querySelectorAll('#diff-toggle-group .sl-seg-btn').forEach((btn) => {
    btn.addEventListener('click', () => actions.onSetDifficulty(btn.dataset.diff));
  });
  document.querySelectorAll('#pace-toggle-group .sl-seg-btn').forEach((btn) => {
    btn.addEventListener('click', () => actions.onSetPace(btn.dataset.pace));
  });
}

export function renderLobbyView({
  mode, // 'solo' | 'room'
  isHost,
  roomCode,
  wsStatus,
  clubs,
  myClubId,
  myStadium,
  members = [],
  pace,
  botDifficulty,
  onSelectClub,
  onSelectStadium
}) {
  const $ = (id) => document.getElementById(id);
  const codeEl = $('lobby-room-code');
  if (codeEl) codeEl.textContent = mode === 'room' ? roomCode : 'SOLO';

  const statusEl = $('lobby-conn-status');
  if (statusEl) {
    if (mode !== 'room') {
      statusEl.textContent = '● Solo vs 9 Bots';
      statusEl.className = 'sl-conn-pill';
    } else if (wsStatus === 'joined') {
      statusEl.textContent = '● Live Synced';
      statusEl.className = 'sl-conn-pill';
    } else if (wsStatus === 'reconnecting' || wsStatus === 'connecting') {
      statusEl.textContent = '● Connecting…';
      statusEl.className = 'sl-conn-pill is-warn';
    } else {
      statusEl.textContent = '● Offline';
      statusEl.className = 'sl-conn-pill is-warn';
    }
  }

  const qrCard = $('lobby-qr-card');
  const shareActions = $('lobby-share-actions');
  if (qrCard && shareActions) {
    const showRoomShare = mode === 'room' && roomCode;
    qrCard.hidden = !showRoomShare;
    shareActions.style.display = showRoomShare ? 'flex' : 'none';
    if (showRoomShare) {
      const qrCanvas = $('lobby-qr-canvas');
      if (qrCanvas) {
        try { renderQrToCanvas(qrCanvas, buildRoomJoinUrl(roomCode), { size: 136 }); } catch {}
      }
      const humanCount = members.filter((m) => !m.isSpectator).length || 1;
      const botsCount = Math.max(0, 10 - humanCount);
      const countEl = $('lobby-human-count');
      if (countEl) countEl.textContent = `${humanCount} human${humanCount === 1 ? '' : 's'} · ${botsCount} bot${botsCount === 1 ? '' : 's'}`;
    }
  }

  // Difficulty & pace toggles (host / solo can edit)
  document.querySelectorAll('#diff-toggle-group .sl-seg-btn').forEach((btn) => {
    btn.classList.toggle('is-active', btn.dataset.diff === botDifficulty);
    btn.disabled = mode === 'room' && !isHost;
  });
  document.querySelectorAll('#pace-toggle-group .sl-seg-btn').forEach((btn) => {
    btn.classList.toggle('is-active', btn.dataset.pace === pace);
    btn.disabled = mode === 'room' && !isHost;
  });

  // Start CTA vs guest waiting note
  const startBtn = $('btn-start-auction');
  const waitNote = $('lobby-wait-note');
  if (startBtn && waitNote) {
    const canStart = mode === 'solo' || isHost;
    startBtn.hidden = !canStart;
    waitNote.hidden = canStart;
  }

  // Stadium pills
  const stWrap = $('stadium-pills-wrap');
  if (stWrap) {
    stWrap.innerHTML = '';
    STADIUMS.forEach((st) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = `stadium-pill${st === myStadium ? ' selected' : ''}`;
      b.textContent = st;
      b.addEventListener('click', () => onSelectStadium(st));
      stWrap.appendChild(b);
    });
  }

  // Club grid
  const grid = $('club-selection-grid');
  if (grid) {
    grid.innerHTML = '';
    clubs.forEach((c) => {
      const mine = c.id === myClubId;
      const takenByOther = mode === 'room' && c.isHuman && !mine;
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `club-card-btn${mine ? ' selected' : ''}${takenByOther ? ' is-taken' : ''}`;
      btn.disabled = takenByOther;
      const dot = c.isHuman
        ? `<span class="sl-club-owner-dot${c.humanOnline === false ? ' offline' : ''}"></span>`
        : '';
      const crest = getClubCrestUrl(c);
      const coach = getCoachUrl(c);
      btn.innerHTML = `
        <div style="display:flex;align-items:center;gap:8px;width:100%;">
          ${crest ? `<img src="${crest}" alt="" style="width:28px;height:28px;object-fit:contain;flex-shrink:0;" loading="lazy">` : c.icon}
          <div style="text-align:left;min-width:0;flex:1;">
            <div style="font-size:11px;font-weight:800;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${escapeHtml(c.name)}</div>
            <div style="font-size:10px;color:var(--text-muted);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${dot}${escapeHtml(c.manager)}${mine ? ' (YOU)' : ''}</div>
          </div>
          ${coach ? `<img src="${coach}" alt="" style="width:24px;height:24px;border-radius:50%;object-fit:cover;object-position:top;" loading="lazy">` : ''}
        </div>
      `;
      btn.addEventListener('click', () => onSelectClub(c.id));
      grid.appendChild(btn);
    });
  }
}

/**
 * Global Cricket Champions League — Doors & Live Lobby UI View
 */

import { renderQrToCanvas } from '../../../js/qr-canvas.js';
import { INITIAL_FRANCHISES } from '../config.js';
import { buildRoomJoinUrl } from '../room-sync.js';

export const esc = (s) => String(s ?? '')
  .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
  .replace(/"/g, '&quot;').replace(/'/g, '&#39;');

export function renderDoorsParade() {
  const el = document.getElementById('doors-crest-parade');
  if (!el) return;
  el.innerHTML = INITIAL_FRANCHISES.map((f) => `<img src="${f.crest}" alt="${esc(f.name)}" title="${esc(f.name)}">`).join('');
}

export function bindDoorsLobby(actions) {
  const $ = (id) => document.getElementById(id);
  $('btn-door-create')?.addEventListener('click', () => actions.onCreateRoom());
  $('btn-door-solo')?.addEventListener('click', () => actions.onPlaySolo());
  $('btn-door-join')?.addEventListener('click', () => actions.onJoinRoom(($('join-room-input')?.value || '').trim().toUpperCase()));
  $('join-room-input')?.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') actions.onJoinRoom(($('join-room-input')?.value || '').trim().toUpperCase());
  });
  $('manager-name-input')?.addEventListener('change', (e) => actions.onChangeName(e.target.value));
  $('btn-lobby-back')?.addEventListener('click', () => actions.onBack());
  $('btn-start-auction')?.addEventListener('click', () => actions.onStart());
  $('btn-copy-link')?.addEventListener('click', () => actions.onCopyLink());
  $('btn-open-board-lobby')?.addEventListener('click', () => actions.onOpenBoard());
  document.querySelectorAll('#diff-group .seg-btn').forEach((b) => b.addEventListener('click', () => actions.onSetDiff(b.dataset.diff)));
  document.querySelectorAll('#pace-group .seg-btn').forEach((b) => b.addEventListener('click', () => actions.onSetPace(b.dataset.pace)));
}

export function renderLobby({ mode, isHost, roomCode, wsStatus, clubs, myClubId, members = [], pace, botDifficulty, onSelectClub }) {
  const $ = (id) => document.getElementById(id);
  $('lobby-room-code').textContent = mode === 'room' ? roomCode : 'SOLO';

  const st = $('lobby-conn-status');
  if (mode !== 'room') { st.textContent = '● Solo vs 9 Bots'; st.className = 'conn-pill'; }
  else if (wsStatus === 'joined') { st.textContent = '● Live Synced'; st.className = 'conn-pill'; }
  else { st.textContent = '● Connecting…'; st.className = 'conn-pill is-warn'; }

  const showShare = mode === 'room' && Boolean(roomCode);
  $('lobby-qr-card').hidden = !showShare;
  $('lobby-share-actions').style.display = showShare ? 'flex' : 'none';
  if (showShare) {
    try { renderQrToCanvas($('lobby-qr-canvas'), buildRoomJoinUrl(roomCode), { size: 124 }); } catch {}
    const h = members.filter((m) => !m.isSpectator).length || 1;
    $('lobby-human-count').textContent = `${h} human${h === 1 ? '' : 's'} · ${Math.max(0, 10 - h)} bot${10 - h === 1 ? '' : 's'}`;
  }

  document.querySelectorAll('#diff-group .seg-btn').forEach((b) => { b.classList.toggle('is-active', b.dataset.diff === botDifficulty); b.disabled = mode === 'room' && !isHost; });
  document.querySelectorAll('#pace-group .seg-btn').forEach((b) => { b.classList.toggle('is-active', b.dataset.pace === pace); b.disabled = mode === 'room' && !isHost; });
  $('btn-start-auction').hidden = mode === 'room' && !isHost;
  $('lobby-wait-note').hidden = !(mode === 'room' && !isHost);

  const grid = $('franchise-grid');
  grid.innerHTML = '';
  clubs.forEach((c) => {
    const mine = c.id === myClubId;
    const taken = mode === 'room' && c.isHuman && !mine;
    const b = document.createElement('button');
    b.type = 'button';
    b.className = `fr-btn${mine ? ' is-selected' : ''}${taken ? ' is-taken' : ''}`;
    b.disabled = taken;
    b.innerHTML = `
      <img class="fr-crest" src="${c.crest}" alt="">
      <div class="fr-meta">
        <strong>${esc(c.short)}</strong>
        <span>${esc(c.manager)}${mine ? ' (YOU)' : ''}</span>
      </div>
      <img class="fr-coach" src="${c.coach}" alt="">
    `;
    b.addEventListener('click', () => onSelectClub(c.id, c.stadium));
    grid.appendChild(b);
  });
}

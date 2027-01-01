/**
 * The Super League — Post-Draft Squad & Purse Ledger UI View
 */

import { getClubShortName } from '../config.js';
import { getClubCrestUrl, getPlayerImageUrl } from '../data.js';
import { buildTacticalFormation, getLegalFormations } from '../formation.js';
import { reconcileClubLedger } from '../purse-guard.js';
import { escapeHtml } from './doors-lobby.js';

export function bindLedgerView(actions) {
  const $ = (id) => document.getElementById(id);
  $('btn-proceed-to-season-top')?.addEventListener('click', () => actions.onKickoff());
  $('btn-proceed-to-season')?.addEventListener('click', () => actions.onKickoff());
}

export function renderLedgerView({
  clubs,
  activeClubId,
  myClubId,
  isHost,
  isRoomMode,
  selectedStarter,
  swapMsg,
  swapType = 'success',
  onSelectClubTab,
  onSelectFormation,
  onPickStarter,
  onPickBench
}) {
  const $ = (id) => document.getElementById(id);
  const canKickoff = !isRoomMode || isHost;
  const topBtn = $('btn-proceed-to-season-top');
  const btmBtn = $('btn-proceed-to-season');
  const wait = $('ledger-wait-note');
  if (topBtn) topBtn.hidden = !canKickoff;
  if (btmBtn) btmBtn.hidden = !canKickoff;
  if (wait) wait.hidden = canKickoff;

  const tabs = $('ledger-club-tabs');
  if (tabs) {
    tabs.innerHTML = '';
    clubs.forEach((c) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = `stadium-pill${c.id === activeClubId ? ' selected' : ''}`;
      b.textContent = `${getClubShortName(c)}${c.id === myClubId ? ' ★' : ''}`;
      b.addEventListener('click', () => onSelectClubTab(c.id));
      tabs.appendChild(b);
    });
  }

  const container = $('ledger-active-club-container');
  const club = clubs.find((c) => c.id === activeClubId) || clubs[0];
  if (!container || !club) return;

  const tactical = club.tactical || buildTacticalFormation(club.squad, club.preferredFormation || null);
  const ledger = reconcileClubLedger(club);
  const canEdit = !isRoomMode ? club.id === myClubId : club.id === myClubId;
  const legalForms = getLegalFormations(club.squad);
  const crest = getClubCrestUrl(club);

  const renderRow = (p, isBench) => {
    const url = getPlayerImageUrl(p);
    const isSel = !isBench && selectedStarter === p.name;
    const btnHtml = canEdit
      ? `<button type="button" class="btn-swap${isSel ? ' active' : ''}" data-swap-role="${isBench ? 'bench' : 'starter'}" data-name="${escapeHtml(p.name)}">${isBench ? (selectedStarter ? 'SWAP IN' : 'BENCH') : (isSel ? 'SELECTED' : 'SWAP')}</button>`
      : '';
    return `
      <div style="display:flex;align-items:center;gap:8px;padding:7px 8px;border-bottom:1px solid var(--border-subtle);">
        ${url ? `<img src="${url}" alt="" loading="lazy" style="width:30px;height:30px;border-radius:6px;object-fit:cover;object-position:top;">` : '⚽'}
        <span class="lot-pos-pill pos-${p.pos}" style="font-size:9px;padding:2px 6px;">${p.pos}</span>
        <div style="flex:1;min-width:0;">
          <div style="font-size:12px;font-weight:700;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${escapeHtml(p.name)}</div>
        </div>
        <span style="font-family:var(--font-mono);font-size:11px;color:#facc15;font-weight:800;">${p.ovr}</span>
        <span style="font-family:var(--font-mono);font-size:11px;color:var(--text-muted);width:38px;text-align:right;">${p.boughtPrice || 0}p</span>
        ${btnHtml}
      </div>
    `;
  };

  container.innerHTML = `
    <div class="agency-panel">
      <div style="display:flex;align-items:center;gap:10px;justify-content:space-between;flex-wrap:wrap;">
        <div style="display:flex;align-items:center;gap:10px;">
          ${crest ? `<img src="${crest}" alt="" style="width:36px;height:36px;object-fit:contain;">` : ''}
          <div>
            <div style="font-weight:800;font-size:15px;">${escapeHtml(club.name)}</div>
            <div style="font-size:11px;color:var(--text-muted);">${escapeHtml(club.manager)} · ${tactical.formation} · XI AVG ${tactical.avgXIOvr}</div>
          </div>
        </div>
        <span class="badge-live" style="${ledger.balanced ? '' : 'background:rgba(244,63,94,0.2);color:#fda4af;'}">${ledger.balanced ? '✓ 2,000 RECONCILED' : '⚠ CHECK LEDGER'}</span>
      </div>
      <div style="display:grid;grid-template-columns:repeat(3,1fr);gap:8px;margin-top:10px;font-family:var(--font-mono);font-size:11px;">
        <div style="background:#07070c;padding:8px;border-radius:8px;border:1px solid var(--border-subtle);"><div style="color:var(--text-dim);">SPENT</div><strong>${ledger.spent} pts</strong></div>
        <div style="background:#07070c;padding:8px;border-radius:8px;border:1px solid var(--border-subtle);"><div style="color:var(--text-dim);">LEFT</div><strong style="color:var(--grad-cyan);">${ledger.remaining} pts</strong></div>
        <div style="background:#07070c;padding:8px;border-radius:8px;border:1px solid var(--border-subtle);"><div style="color:var(--text-dim);">SQUAD</div><strong>${ledger.squadSize}/15</strong></div>
      </div>
      ${canEdit ? `
        <div class="formation-picker-wrap">
          ${legalForms.slice(0, 6).map((f) => `<button type="button" class="formation-pill${f === tactical.formation ? ' selected' : ''}" data-form="${f}">${f}</button>`).join('')}
        </div>
      ` : ''}
      ${swapMsg ? `<div style="margin-top:8px;font-size:11px;font-weight:700;color:${swapType === 'error' ? '#fda4af' : '#34d399'};">${escapeHtml(swapMsg)}</div>` : ''}
    </div>

    <div style="background:var(--bg-surface);border:1px solid var(--border-subtle);border-radius:14px;overflow:hidden;margin-bottom:10px;">
      <div style="padding:8px 10px;font-size:10px;font-weight:800;letter-spacing:0.06em;color:var(--grad-cyan);border-bottom:1px solid var(--border-subtle);">STARTING XI (${tactical.formation})</div>
      ${tactical.startingXI.map((p) => renderRow(p, false)).join('')}
    </div>

    <div style="background:var(--bg-surface);border:1px solid var(--border-subtle);border-radius:14px;overflow:hidden;">
      <div style="padding:8px 10px;font-size:10px;font-weight:800;letter-spacing:0.06em;color:var(--text-muted);border-bottom:1px solid var(--border-subtle);">SUBSTITUTES (BENCH AVG ${tactical.benchStrength})</div>
      ${tactical.bench.map((p) => renderRow(p, true)).join('')}
    </div>
  `;

  container.querySelectorAll('[data-form]').forEach((btn) => {
    btn.addEventListener('click', () => onSelectFormation(btn.dataset.form));
  });
  container.querySelectorAll('[data-swap-role="starter"]').forEach((btn) => {
    btn.addEventListener('click', () => onPickStarter(btn.dataset.name));
  });
  container.querySelectorAll('[data-swap-role="bench"]').forEach((btn) => {
    btn.addEventListener('click', () => onPickBench(btn.dataset.name));
  });
}

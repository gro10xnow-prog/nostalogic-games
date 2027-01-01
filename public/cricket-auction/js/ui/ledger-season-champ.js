/**
 * Global Cricket Champions League — Ledger, 9-Round T20 Season & Champion Views
 */

import { getStadiumUrl } from '../config.js';
import { buildT20XI, getLegalBalancePresets } from '../formation.js';
import { reconcileFranchiseLedger } from '../purse-guard.js';
import { getFinishVerdict, getTopCaps } from '../season-engine.js';
import { exportCricketPoster } from '../poster-renderer.js';
import { esc } from './doors-lobby.js';

export function bindLedgerSeasonChamp(actions) {
  const $ = (id) => document.getElementById(id);
  $('btn-kickoff-top')?.addEventListener('click', () => actions.onKickoff());
  $('btn-kickoff-bottom')?.addEventListener('click', () => actions.onKickoff());
  $('btn-sim-round')?.addEventListener('click', () => actions.onSimRound());
  $('btn-auto-sim-season')?.addEventListener('click', () => actions.onAutoSim());
  $('btn-view-champion')?.addEventListener('click', () => actions.onViewChampion());
  $('btn-export-xi')?.addEventListener('click', () => actions.onExport('xi'));
  $('btn-export-table')?.addEventListener('click', () => actions.onExport('table'));
  $('btn-export-champ')?.addEventListener('click', () => actions.onExport('champ'));
  $('btn-share-result')?.addEventListener('click', () => actions.onShare());
  $('btn-rematch')?.addEventListener('click', () => actions.onRematch());
}

export function renderLedger({ clubs, activeId, myClubId, isHost, isRoomMode, selectedStarter, swapMsg, swapErr, onTab, onBalance, onStarter, onBench }) {
  const $ = (id) => document.getElementById(id);
  const canKick = !isRoomMode || isHost;
  $('btn-kickoff-top').hidden = !canKick;
  $('btn-kickoff-bottom').hidden = !canKick;
  $('ledger-wait-note').hidden = canKick;

  const tabs = $('ledger-tabs');
  tabs.innerHTML = '';
  clubs.forEach((c) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = `tab-pill${c.id === activeId ? ' is-active' : ''}`;
    b.textContent = `${c.short}${c.id === myClubId ? ' ★' : ''}`;
    b.addEventListener('click', () => onTab(c.id));
    tabs.appendChild(b);
  });

  const club = clubs.find((c) => c.id === activeId) || clubs[0];
  if (!club) return;
  const tac = club.tactical || buildT20XI(club.squad, club.preferredBalance || null);
  const led = reconcileFranchiseLedger(club);
  const canEdit = club.id === myClubId;
  const presets = getLegalBalancePresets(club.squad);

  const row = (p, isBench) => `
    <div class="roster-row">
      <span class="role-mini">${p.role}</span>
      <span class="name">${esc(p.name)}</span>
      <span class="mono" style="color:var(--gold);font-size:11px;">${p.ovr}</span>
      <span class="mono muted" style="font-size:10px;width:36px;text-align:right;">${p.boughtPrice || 0}Cr</span>
      ${canEdit ? `<button type="button" class="swap-btn${!isBench && selectedStarter === p.name ? ' is-active' : ''}" data-srole="${isBench ? 'bench' : 'xi'}" data-name="${esc(p.name)}">${isBench ? (selectedStarter ? 'IN' : 'SUB') : (selectedStarter === p.name ? 'SEL' : 'SWAP')}</button>` : ''}
    </div>
  `;

  const body = $('ledger-body');
  body.innerHTML = `
    <div class="agency-box">
      <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;">
        <div style="display:flex;align-items:center;gap:10px;">
          <img src="${club.crest}" alt="" style="width:36px;height:36px;object-fit:contain;">
          <div><strong>${esc(club.name)}</strong><div class="muted">${esc(club.manager)} · ${tac.shape} · ${tac.bowlingOptions} bowl opts</div></div>
        </div>
        <span class="live-chip" style="${led.balanced ? '' : 'background:var(--rose);color:#fff;'}">${led.balanced ? '✓ 2,000 Cr RECONCILED' : '⚠ CHECK LEDGER'}</span>
      </div>
      <div class="agency-stats">
        <div><span>SPENT</span><strong>${led.spent} Cr</strong></div>
        <div><span>LEFT</span><strong style="color:var(--cyan);">${led.remaining} Cr</strong></div>
        <div><span>BAT / BOWL</span><strong>${tac.avgBat} / ${tac.avgBowl}</strong></div>
      </div>
      ${canEdit && presets.length ? `<div class="scroller">${presets.map((pr) => `<button type="button" class="tab-pill${pr === tac.shape ? ' is-active' : ''}" data-bal="${pr}">${pr}</button>`).join('')}</div>` : ''}
      ${swapMsg ? `<div style="font-size:11px;font-weight:700;color:${swapErr ? '#fda4af' : 'var(--emerald)'};">${esc(swapMsg)}</div>` : ''}
    </div>
    <div class="roster-box" style="margin-top:10px;">
      <div class="roster-head">STARTING XI (${tac.avgOvr} OVR)</div>
      ${tac.startingXI.map((p) => row(p, false)).join('')}
    </div>
    <div class="roster-box" style="margin-top:10px;">
      <div class="roster-head" style="color:var(--muted);">IMPACT SUBS (AVG ${tac.benchAvg})</div>
      ${tac.bench.map((p) => row(p, true)).join('')}
    </div>
  `;

  body.querySelectorAll('[data-bal]').forEach((b) => b.addEventListener('click', () => onBalance(b.dataset.bal)));
  body.querySelectorAll('[data-srole="xi"]').forEach((b) => b.addEventListener('click', () => onStarter(b.dataset.name)));
  body.querySelectorAll('[data-srole="bench"]').forEach((b) => b.addEventListener('click', () => onBench(b.dataset.name)));
}

export function renderSeason({ season, clubs, myClubId, isHost, isRoomMode }) {
  const $ = (id) => document.getElementById(id);
  if (!season) return;
  const canDrive = !isRoomMode || isHost;
  $('season-host-controls').style.display = canDrive ? 'flex' : 'none';
  $('season-wait-note').hidden = canDrive;

  const idx = Math.max(0, Math.min(season.rounds.length - 1, season.currentRoundIdx > 0 ? season.currentRoundIdx - 1 : 0));
  const rd = season.rounds[idx];
  $('season-round-pill').textContent = `ROUND ${Math.min(9, idx + 1)} / 9`;

  const byId = new Map(clubs.map((c) => [c.id, c]));
  const sp = rd.matches.find((m) => m.homeId === myClubId || m.awayId === myClubId) || rd.matches[0];
  if (sp) {
    const h = byId.get(sp.homeId), a = byId.get(sp.awayId);
    $('spotlight-stadium-bg').setAttribute('src', getStadiumUrl(sp.stadium));
    $('spotlight-stadium-name').textContent = `${(sp.stadium || '').toUpperCase()}`;
    $('sp-home-crest').setAttribute('src', h?.crest || '');
    $('sp-away-crest').setAttribute('src', a?.crest || '');
    $('sp-home-name').textContent = h?.short || 'HOME';
    $('sp-away-name').textContent = a?.short || 'AWAY';
    $('sp-home-score').textContent = sp.played ? `${sp.homeRuns}/${sp.homeWkts} (${sp.homeOvers})` : '—';
    $('sp-away-score').textContent = sp.played ? `${sp.awayRuns}/${sp.awayWkts} (${sp.awayOvers})` : '—';
    $('sp-margin-chip').hidden = !sp.played;
    $('sp-margin-chip').textContent = sp.margin || '';
    $('sp-reason-chip').hidden = !sp.played || !sp.reasonChip;
    $('sp-reason-chip').textContent = sp.reasonChip || '';
  }

  $('other-fixtures-grid').innerHTML = rd.matches.filter((m) => m !== sp).map((m) => {
    const h = byId.get(m.homeId), a = byId.get(m.awayId);
    return `<div class="other-chip"><span>${esc(h?.short)} vs ${esc(a?.short)}</span><strong>${m.played ? `${m.homeRuns}–${m.awayRuns}` : 'T20'}</strong></div>`;
  }).join('');

  $('nrr-tbody').innerHTML = (season.standings || []).map((r, i) => `
    <tr class="${r.clubId === myClubId ? 'is-me' : ''}">
      <td class="mono" style="color:${i === 0 ? 'var(--gold)' : 'var(--muted)'};font-weight:800;">${i + 1}</td>
      <td><strong>${esc(r.short)}</strong></td>
      <td>${r.p}</td>
      <td>${r.w}</td>
      <td class="mono">${r.nrr >= 0 ? `+${r.nrr.toFixed(3)}` : r.nrr.toFixed(3)}</td>
      <td class="mono" style="font-weight:800;color:${i === 0 ? 'var(--gold)' : '#fff'};">${r.pts}</td>
    </tr>
  `).join('');

  const { orange, purple } = season.topCaps || getTopCaps(season.caps, 4);
  $('orange-cap-list').innerHTML = orange.length ? orange.map((x) => `<div class="cap-row"><span>${esc(x.name)}</span><strong>${x.val}</strong></div>`).join('') : '<span class="muted">Play round 1</span>';
  $('purple-cap-list').innerHTML = purple.length ? purple.map((x) => `<div class="cap-row"><span>${esc(x.name)}</span><strong>${x.val}</strong></div>`).join('') : '<span class="muted">Play round 1</span>';

  $('btn-sim-round').hidden = season.completed;
  $('btn-auto-sim-season').hidden = season.completed;
  $('btn-view-champion').hidden = !season.completed;
}

export function renderChampion({ season, clubs, myClubId, managerName, isHost, isRoomMode, onToast }) {
  const $ = (id) => document.getElementById(id);
  if (!season?.standings?.length) return null;
  const posIdx = Math.max(0, season.standings.findIndex((r) => r.clubId === myClubId));
  const row = season.standings[posIdx] || season.standings[0];
  const verdict = getFinishVerdict(posIdx + 1, row, managerName);

  $('champ-badge').textContent = verdict.badge;
  $('champ-headline').textContent = verdict.headline;
  $('champ-subline').textContent = verdict.subline;
  $('champ-humour').textContent = `"${verdict.humour}"`;
  $('champ-winner-note').hidden = posIdx === 0;
  if (posIdx > 0) {
    $('champ-winner-note').textContent = `Champions: ${season.standings[0].name} (${season.standings[0].pts} PTS · NRR ${season.standings[0].nrr >= 0 ? '+' : ''}${season.standings[0].nrr.toFixed(3)})`;
  }
  $('btn-rematch').hidden = isRoomMode && !isHost;

  return {
    verdict,
    exportCard: async (type) => {
      const club = clubs.find((c) => c.id === myClubId) || clubs[0];
      await exportCricketPoster(type, { club, clubs, standings: season.standings, caps: season.caps, finishVerdict: verdict, managerName });
      onToast(`✓ ${type.toUpperCase()} 9:16 poster downloaded!`);
    }
  };
}

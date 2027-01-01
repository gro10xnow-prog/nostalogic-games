/**
 * The Super League — 9-Round Season Simulation View
 */

import { getClubShortName } from '../config.js';
import { getClubCrestUrl } from '../data.js';
import { getGoldenBootLeaders } from '../season-engine.js';
import { escapeHtml } from './doors-lobby.js';

export function bindSeasonView(actions) {
  const $ = (id) => document.getElementById(id);
  $('btn-sim-round')?.addEventListener('click', () => actions.onSimRound());
  $('btn-auto-sim-season')?.addEventListener('click', () => actions.onAutoSim());
  $('btn-view-champion-moment')?.addEventListener('click', () => actions.onViewChampion());
}

export function renderSeasonView({ season, clubs, myClubId, isHost, isRoomMode }) {
  const $ = (id) => document.getElementById(id);
  if (!season) return;

  const canDrive = !isRoomMode || isHost;
  const hostStack = $('season-host-controls');
  const wait = $('season-wait-note');
  if (hostStack) hostStack.style.display = canDrive ? 'flex' : 'none';
  if (wait) wait.hidden = canDrive;

  const shownIdx = Math.max(0, Math.min(season.rounds.length - 1, season.currentRoundIdx > 0 ? season.currentRoundIdx - 1 : 0));
  const round = season.rounds[shownIdx];
  $('current-round-pill').textContent = `ROUND ${Math.min(9, shownIdx + 1)} / 9`;

  const byId = new Map(clubs.map((c) => [c.id, c]));
  const spotlight = round.matches.find((m) => m.homeId === myClubId || m.awayId === myClubId) || round.matches[0];
  if (spotlight) {
    const h = byId.get(spotlight.homeId);
    const a = byId.get(spotlight.awayId);
    $('spotlight-stadium-tag').textContent = `STADIUM: ${(spotlight.stadium || 'HOSTEL NOU CAMP').toUpperCase()}`;
    const hb = $('spotlight-home-badge');
    const ab = $('spotlight-away-badge');
    if (hb) hb.innerHTML = h ? `<img src="${getClubCrestUrl(h)}" alt="" style="width:40px;height:40px;object-fit:contain;">` : '⚽';
    if (ab) ab.innerHTML = a ? `<img src="${getClubCrestUrl(a)}" alt="" style="width:40px;height:40px;object-fit:contain;">` : '⚽';
    $('spotlight-home-name').textContent = h?.name || 'HOME';
    $('spotlight-away-name').textContent = a?.name || 'AWAY';
    $('spotlight-score-display').textContent = spotlight.played ? `${spotlight.homeScore} - ${spotlight.awayScore}` : 'VS';
    $('spotlight-minute-display').textContent = spotlight.played ? 'FULL TIME' : 'KICKOFF READY';

    const chip = $('spotlight-reason-chip');
    if (chip) {
      chip.style.display = spotlight.played && spotlight.reasonChip ? 'inline-flex' : 'none';
      chip.textContent = spotlight.reasonChip || '';
    }
    const feed = $('spotlight-scorers-feed');
    if (feed) {
      if (spotlight.played && spotlight.scorers?.length) {
        feed.style.display = 'block';
        feed.innerHTML = spotlight.scorers.map((s) =>
          `<span>⚽ ${escapeHtml(s.player)} ${s.minute}'</span>`
        ).join(' · ');
      } else {
        feed.style.display = 'none';
      }
    }
  }

  const simGrid = $('simultaneous-fixtures-grid');
  if (simGrid) {
    simGrid.innerHTML = round.matches.filter((m) => m !== spotlight).map((m) => {
      const h = byId.get(m.homeId);
      const a = byId.get(m.awayId);
      const sc = m.played ? `${m.homeScore} - ${m.awayScore}` : 'vs';
      return `<div class="sim-match-chip" style="display:flex;justify-content:space-between;padding:7px 10px;background:var(--bg-surface);border:1px solid var(--border-subtle);border-radius:9px;font-size:11px;">
        <span>${escapeHtml(getClubShortName(h))}</span>
        <strong style="font-family:var(--font-mono);color:var(--grad-cyan);">${sc}</strong>
        <span>${escapeHtml(getClubShortName(a))}</span>
      </div>`;
    }).join('');
  }

  const tbody = $('standings-table-body');
  if (tbody) {
    tbody.innerHTML = (season.standings || []).map((r, i) => `
      <tr style="${r.clubId === myClubId ? 'background:rgba(0,220,255,0.1);' : ''}">
        <td style="font-family:var(--font-mono);font-weight:800;color:${i === 0 ? '#facc15' : 'var(--text-muted)'};">${i + 1}</td>
        <td><strong>${escapeHtml(r.name)}</strong></td>
        <td>${r.p}</td>
        <td style="font-family:var(--font-mono);">${r.gd >= 0 ? `+${r.gd}` : r.gd}</td>
        <td style="font-family:var(--font-mono);font-weight:800;color:${i === 0 ? '#facc15' : '#fff'};">${r.pts}</td>
      </tr>
    `).join('');
  }

  const gb = $('golden-boot-list');
  if (gb) {
    const leaders = season.goldenBootLeaders || getGoldenBootLeaders(season.goldenBoot, 5);
    gb.innerHTML = leaders.length
      ? leaders.map((l) => `<div style="display:flex;justify-content:space-between;font-size:12px;padding:3px 0;"><span>${escapeHtml(l.name)}</span><strong style="font-family:var(--font-mono);color:#facc15;">${l.goals} G</strong></div>`).join('')
      : '<div style="font-size:11px;color:var(--text-dim);">Kick off round 1 to start the Golden Boot race.</div>';
  }

  const btnRound = $('btn-sim-round');
  const btnAuto = $('btn-auto-sim-season');
  const btnChamp = $('btn-view-champion-moment');
  if (btnRound) btnRound.style.display = season.completed ? 'none' : 'block';
  if (btnAuto) btnAuto.style.display = season.completed ? 'none' : 'block';
  if (btnChamp) btnChamp.style.display = season.completed ? 'block' : 'none';
}

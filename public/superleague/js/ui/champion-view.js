/**
 * The Super League — Champion Moment, 9:16 Share Studio & Honest League Inquiry
 */

import { getFinishVerdict } from '../season-engine.js';
import { exportPoster } from '../poster-renderer.js';
import { submitLeagueLead } from '../leads.js';

export function bindChampionView(actions) {
  const $ = (id) => document.getElementById(id);

  $('btn-export-squad-card')?.addEventListener('click', () => actions.onExport('squad'));
  $('btn-export-table-card')?.addEventListener('click', () => actions.onExport('table'));
  $('btn-export-champions-card')?.addEventListener('click', () => actions.onExport('champions'));
  $('btn-viral-share')?.addEventListener('click', () => actions.onShare());
  $('btn-rematch')?.addEventListener('click', () => actions.onRematch());

  document.querySelectorAll('.chips-select-row .chip-option').forEach((chip) => {
    chip.addEventListener('click', () => {
      document.querySelectorAll('.chips-select-row .chip-option').forEach((c) => c.classList.remove('selected'));
      chip.classList.add('selected');
      actions.onSelectExpectedPlayers(chip.dataset.val || '50 - 200');
    });
  });

  $('btn-submit-lead')?.addEventListener('click', async () => {
    const btn = $('btn-submit-lead');
    const name = ($('lead-name-input')?.value || '').trim();
    const phone = ($('lead-phone-input')?.value || '').trim();
    const org = ($('lead-org-input')?.value || '').trim();
    if (!name || !phone) {
      actions.onToast('Enter your name and WhatsApp number.');
      return;
    }
    if (btn) { btn.disabled = true; btn.textContent = 'SUBMITTING…'; }
    try {
      const res = await submitLeagueLead({
        name,
        phone,
        org,
        expectedPlayers: actions.getExpectedPlayers(),
        managerName: actions.getManagerName()
      });
      $('lead-form-fields').style.display = 'none';
      const box = $('lead-confirmed-box');
      box.style.display = 'flex';
      $('lead-confirmed-ref').textContent = res.refCode;
      if (res.status === 'transmitted') {
        $('lead-confirmed-icon').textContent = '✅';
        $('lead-confirmed-title').textContent = 'LEAGUE REQUEST TRANSMITTED';
        $('lead-confirmed-desc').textContent = 'A Nostalogic tournament engineer will connect via WhatsApp soon.';
      } else {
        $('lead-confirmed-icon').textContent = '💾';
        $('lead-confirmed-title').textContent = 'SAVED LOCALLY (OFFLINE)';
        $('lead-confirmed-desc').textContent = 'Could not reach the server right now. Screenshot your ref code and send it on WhatsApp.';
      }
    } catch (err) {
      actions.onToast(err.message || 'Please check your input.');
      if (btn) { btn.disabled = false; btn.textContent = 'REQUEST MY LEAGUE →'; }
    }
  });
}

export function renderChampionView({ season, clubs, myClubId, managerName, isHost, isRoomMode, onToast }) {
  const $ = (id) => document.getElementById(id);
  if (!season?.standings?.length) return null;

  const standings = season.standings;
  const userPosIdx = Math.max(0, standings.findIndex((r) => r.clubId === myClubId));
  const userRow = standings[userPosIdx] || standings[0];
  const verdict = getFinishVerdict(userPosIdx + 1, userRow, managerName);

  $('user-finish-badge').textContent = verdict.badge;
  $('user-finish-headline').textContent = verdict.headline;
  $('user-finish-subline').textContent = verdict.subline;
  $('user-finish-humour').textContent = `"${verdict.humour}"`;

  const sec = $('secondary-champ-container');
  if (sec) {
    if (userPosIdx > 0) {
      sec.style.display = 'block';
      sec.textContent = `League Champion: ${standings[0].name} (${standings[0].pts} PTS · GD ${standings[0].gd >= 0 ? '+' : ''}${standings[0].gd})`;
    } else {
      sec.style.display = 'none';
    }
  }

  const rematchBtn = $('btn-rematch');
  if (rematchBtn) {
    rematchBtn.hidden = isRoomMode && !isHost;
  }

  return {
    verdict,
    exportCard: async (type) => {
      const club = clubs.find((c) => c.id === myClubId) || clubs[0];
      await exportPoster(type, {
        club,
        clubs,
        standings,
        goldenBoot: season.goldenBoot,
        finishVerdict: verdict,
        managerName
      });
      onToast(`✓ ${type.toUpperCase()} 9:16 poster downloaded!`);
    }
  };
}

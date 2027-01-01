/**
 * The Super League — 1080×1920 9:16 HD Poster Exporter (WebP renders)
 */

import { getPlayerImageUrl, getClubCrestUrl } from './data.js';
import { buildTacticalFormation } from './formation.js';

function loadImageSafe(src) {
  return new Promise((resolve) => {
    if (!src || typeof Image === 'undefined') { resolve(null); return; }
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

function drawBackdrop(ctx, w, h) {
  const bg = ctx.createLinearGradient(0, 0, w, h);
  bg.addColorStop(0, '#050508');
  bg.addColorStop(0.45, '#100c1e');
  bg.addColorStop(1, '#040407');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);

  const glow = ctx.createRadialGradient(w * 0.5, 160, 40, w * 0.5, 160, 620);
  glow.addColorStop(0, 'rgba(0, 220, 255, 0.18)');
  glow.addColorStop(0.55, 'rgba(150, 70, 255, 0.10)');
  glow.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, w, h);

  // Top studio accent stripe
  const stripe = ctx.createLinearGradient(0, 0, w, 0);
  stripe.addColorStop(0, '#00DCFF');
  stripe.addColorStop(0.5, '#9646FF');
  stripe.addColorStop(1, '#FF00C8');
  ctx.fillStyle = stripe;
  ctx.fillRect(0, 0, w, 12);
}

function drawFooter(ctx, w, h) {
  ctx.textAlign = 'center';
  ctx.fillStyle = 'rgba(255,255,255,0.45)';
  ctx.font = '700 22px "Space Grotesk", sans-serif';
  ctx.fillText('NOSTALOGIC GAMES  ·  THE SUPER LEAGUE', w / 2, h - 78);
  ctx.fillStyle = '#00DCFF';
  ctx.font = '600 18px "JetBrains Mono", monospace';
  ctx.fillText('nostalogic-games.vercel.app/superleague', w / 2, h - 44);
}

function drawHeader(ctx, w, subtitle, title, accent = '#00DCFF') {
  ctx.textAlign = 'center';
  ctx.fillStyle = accent;
  ctx.font = '800 24px "Space Grotesk", sans-serif';
  ctx.fillText(subtitle.toUpperCase(), w / 2, 92);
  ctx.fillStyle = '#FFFFFF';
  ctx.font = '800 58px "Space Grotesk", sans-serif';
  ctx.fillText(title.toUpperCase().slice(0, 26), w / 2, 162);
}

function roundRectPath(ctx, x, y, w, h, r) {
  ctx.beginPath();
  if (ctx.roundRect) ctx.roundRect(x, y, w, h, r);
  else ctx.rect(x, y, w, h);
}

async function renderSquadCard(ctx, w, h, { club, managerName, finishVerdict }) {
  drawBackdrop(ctx, w, h);
  const crest = await loadImageSafe(getClubCrestUrl(club));
  if (crest) ctx.drawImage(crest, w / 2 - 64, 190, 128, 128);
  drawHeader(ctx, w, `MANAGER: ${managerName}`, club.name, '#FF00C8');

  const tactical = club.tactical || buildTacticalFormation(club.squad, club.preferredFormation || null);
  ctx.textAlign = 'center';
  ctx.fillStyle = 'rgba(255,255,255,0.78)';
  ctx.font = '700 26px "JetBrains Mono", monospace';
  const verdictLine = finishVerdict ? `FINISHED #${finishVerdict.position}  ·  ` : '';
  ctx.fillText(`${verdictLine}${tactical.formation}  ·  XI AVG ${tactical.avgXIOvr}`, w / 2, 366);

  const starRows = [...club.squad].sort((a, b) => b.ovr - a.ovr);
  const startY = 410;
  const rowH = 88;
  const imgs = await Promise.all(starRows.map((p) => loadImageSafe(getPlayerImageUrl(p))));

  starRows.forEach((p, idx) => {
    const y = startY + idx * rowH;
    roundRectPath(ctx, 72, y, w - 144, rowH - 12, 18);
    ctx.fillStyle = idx < 11 ? 'rgba(255,255,255,0.06)' : 'rgba(255,255,255,0.025)';
    ctx.fill();
    ctx.strokeStyle = idx < 11 ? 'rgba(0,220,255,0.28)' : 'rgba(255,255,255,0.09)';
    ctx.lineWidth = 1.5;
    ctx.stroke();

    const im = imgs[idx];
    if (im) {
      ctx.save();
      roundRectPath(ctx, 90, y + 8, 60, 60, 12);
      ctx.clip();
      ctx.drawImage(im, 90, y + 8, 60, 60 * (im.height / Math.max(1, im.width)));
      ctx.restore();
    }

    ctx.textAlign = 'left';
    ctx.fillStyle = idx < 11 ? '#00DCFF' : '#94a3b8';
    ctx.font = '800 22px "JetBrains Mono", monospace';
    ctx.fillText(p.pos, 172, y + 47);

    ctx.fillStyle = '#FFFFFF';
    ctx.font = '700 30px "Space Grotesk", sans-serif';
    ctx.fillText(p.name.slice(0, 22), 252, y + 48);

    ctx.textAlign = 'right';
    ctx.fillStyle = '#FACC15';
    ctx.font = '800 32px "JetBrains Mono", monospace';
    ctx.fillText(`${p.ovr}`, w - 196, y + 48);
    ctx.fillStyle = 'rgba(255,255,255,0.55)';
    ctx.font = '600 22px "JetBrains Mono", monospace';
    ctx.fillText(`${p.boughtPrice || p.basePrice}p`, w - 96, y + 48);
  });

  drawFooter(ctx, w, h);
}

async function renderTableCard(ctx, w, h, { standings }) {
  drawBackdrop(ctx, w, h);
  drawHeader(ctx, w, '9-ROUND SEASON SPRINT', 'FINAL LEAGUE TABLE', '#00DCFF');

  const colsY = 260;
  ctx.font = '700 24px "JetBrains Mono", monospace';
  ctx.fillStyle = 'rgba(255,255,255,0.5)';
  ctx.textAlign = 'left';
  ctx.fillText('POS  CLUB', 86, colsY);
  ctx.textAlign = 'right';
  ctx.fillText('W  D  L    GD   PTS', w - 86, colsY);

  standings.forEach((row, idx) => {
    const y = 310 + idx * 124;
    roundRectPath(ctx, 64, y, w - 128, 108, 20);
    ctx.fillStyle = idx === 0 ? 'rgba(250,204,21,0.14)' : (idx === 9 ? 'rgba(244,63,94,0.12)' : 'rgba(255,255,255,0.055)');
    ctx.fill();
    ctx.strokeStyle = idx === 0 ? '#FACC15' : 'rgba(255,255,255,0.14)';
    ctx.lineWidth = idx === 0 ? 3 : 1.5;
    ctx.stroke();

    ctx.textAlign = 'left';
    ctx.fillStyle = idx === 0 ? '#FACC15' : '#00DCFF';
    ctx.font = '800 36px "JetBrains Mono", monospace';
    ctx.fillText(String(idx + 1).padStart(2, '0'), 92, y + 66);

    ctx.fillStyle = '#FFFFFF';
    ctx.font = '800 30px "Space Grotesk", sans-serif';
    ctx.fillText(row.name.slice(0, 18), 168, y + 54);
    ctx.fillStyle = 'rgba(255,255,255,0.55)';
    ctx.font = '600 22px "Inter", sans-serif';
    ctx.fillText(row.manager, 168, y + 86);

    ctx.textAlign = 'right';
    ctx.fillStyle = 'rgba(255,255,255,0.82)';
    ctx.font = '700 24px "JetBrains Mono", monospace';
    const gd = row.gd >= 0 ? `+${row.gd}` : `${row.gd}`;
    ctx.fillText(`${row.w}  ${row.d}  ${row.l}   ${gd.padStart(3, ' ')}`, w - 188, y + 64);

    ctx.fillStyle = idx === 0 ? '#FACC15' : '#FFFFFF';
    ctx.font = '800 40px "JetBrains Mono", monospace';
    ctx.fillText(`${row.pts}`, w - 92, y + 68);
  });

  drawFooter(ctx, w, h);
}

async function renderChampionsCard(ctx, w, h, { clubs, standings, goldenBoot }) {
  drawBackdrop(ctx, w, h);
  const champRow = standings[0];
  const champClub = clubs.find((c) => c.id === champRow?.clubId) || clubs[0];
  const crest = await loadImageSafe(getClubCrestUrl(champClub));
  if (crest) ctx.drawImage(crest, w / 2 - 74, 185, 148, 148);
  drawHeader(ctx, w, 'SUPER LEAGUE CHAMPIONS', champClub.name, '#FACC15');

  const tactical = champClub.tactical || buildTacticalFormation(champClub.squad);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#E2E8F0';
  ctx.font = '700 28px "JetBrains Mono", monospace';
  ctx.fillText(`${champRow.pts} PTS  ·  GD ${champRow.gd >= 0 ? '+' : ''}${champRow.gd}  ·  ${tactical.formation}`, w / 2, 384);

  // Pitch panel
  roundRectPath(ctx, 72, 430, w - 144, 920, 28);
  const pitch = ctx.createLinearGradient(0, 430, 0, 1350);
  pitch.addColorStop(0, '#0c3b28');
  pitch.addColorStop(1, '#07241a');
  ctx.fillStyle = pitch;
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.22)';
  ctx.lineWidth = 3;
  ctx.stroke();

  const drawRow = (list, y) => {
    const gap = (w - 220) / Math.max(1, list.length);
    list.forEach((p, i) => {
      const cx = 110 + gap * i + gap / 2;
      ctx.fillStyle = 'rgba(0,0,0,0.62)';
      roundRectPath(ctx, cx - 88, y - 34, 176, 86, 14);
      ctx.fill();
      ctx.strokeStyle = '#FACC15';
      ctx.lineWidth = 1.5;
      ctx.stroke();
      ctx.textAlign = 'center';
      ctx.fillStyle = '#FACC15';
      ctx.font = '800 24px "JetBrains Mono", monospace';
      ctx.fillText(`${p.ovr}`, cx, y - 2);
      ctx.fillStyle = '#FFFFFF';
      ctx.font = '700 20px "Space Grotesk", sans-serif';
      ctx.fillText(p.name.split(' ').slice(-1)[0].slice(0, 12), cx, y + 30);
    });
  };

  drawRow(tactical.startingFwds, 560);
  drawRow(tactical.startingMids, 780);
  drawRow(tactical.startingDefs, 1000);
  if (tactical.startingGK) drawRow([tactical.startingGK], 1210);

  // Awards strip
  const gbTop = Object.entries(goldenBoot || {}).sort((a, b) => b[1] - a[1])[0];
  const spoon = standings[standings.length - 1];
  roundRectPath(ctx, 72, 1390, w - 144, 180, 22);
  ctx.fillStyle = 'rgba(255,255,255,0.06)';
  ctx.fill();
  ctx.textAlign = 'left';
  ctx.fillStyle = '#00DCFF';
  ctx.font = '800 24px "Space Grotesk", sans-serif';
  ctx.fillText('BENCH STRENGTH', 106, 1444);
  ctx.fillText('GOLDEN BOOT', 106, 1500);
  ctx.fillText('WOODEN SPOON', 106, 1548);
  ctx.textAlign = 'right';
  ctx.fillStyle = '#FFFFFF';
  ctx.font = '700 24px "JetBrains Mono", monospace';
  ctx.fillText(`${tactical.benchStrength} AVG (${tactical.bench.length} SUBS)`, w - 106, 1444);
  ctx.fillText(gbTop ? `${gbTop[0]} (${gbTop[1]}G)` : '—', w - 106, 1500);
  ctx.fillText(spoon ? spoon.name.slice(0, 20) : '—', w - 106, 1548);

  drawFooter(ctx, w, h);
}

export async function exportPoster(type, data) {
  if (typeof document === 'undefined') return null;
  const canvas = document.createElement('canvas');
  canvas.width = 1080;
  canvas.height = 1920;
  const ctx = canvas.getContext('2d');

  if (type === 'squad') await renderSquadCard(ctx, 1080, 1920, data);
  else if (type === 'table') await renderTableCard(ctx, 1080, 1920, data);
  else await renderChampionsCard(ctx, 1080, 1920, data);

  const url = canvas.toDataURL('image/png');
  const a = document.createElement('a');
  a.href = url;
  a.download = `superleague-${type}-${Date.now()}.png`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  return url;
}

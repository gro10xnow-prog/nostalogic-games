/**
 * Global Cricket Champions League — 1080×1920 9:16 Poster Exporter
 */

import { buildT20XI } from './formation.js';
import { getTopCaps } from './season-engine.js';

function loadImg(src) {
  return new Promise((resolve) => {
    if (!src || typeof Image === 'undefined') { resolve(null); return; }
    const im = new Image();
    im.crossOrigin = 'anonymous';
    im.onload = () => resolve(im);
    im.onerror = () => resolve(null);
    im.src = src;
  });
}

function rrect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  if (ctx.roundRect) ctx.roundRect(x, y, w, h, r);
  else ctx.rect(x, y, w, h);
}

function drawFrame(ctx, w, h, eyebrow, title, accent = '#00DF89') {
  const bg = ctx.createLinearGradient(0, 0, w, h);
  bg.addColorStop(0, '#041410'); bg.addColorStop(0.5, '#091124'); bg.addColorStop(1, '#04060d');
  ctx.fillStyle = bg; ctx.fillRect(0, 0, w, h);
  const top = ctx.createLinearGradient(0, 0, w, 0);
  top.addColorStop(0, '#00DF89'); top.addColorStop(0.5, '#00DCFF'); top.addColorStop(1, '#FACC15');
  ctx.fillStyle = top; ctx.fillRect(0, 0, w, 14);
  ctx.textAlign = 'center';
  ctx.fillStyle = accent; ctx.font = '800 24px sans-serif'; ctx.fillText(eyebrow.toUpperCase(), w / 2, 96);
  ctx.fillStyle = '#FFFFFF'; ctx.font = '900 54px sans-serif'; ctx.fillText(title.toUpperCase().slice(0, 26), w / 2, 166);
  ctx.fillStyle = 'rgba(255,255,255,0.45)'; ctx.font = '700 22px sans-serif';
  ctx.fillText('NOSTALOGIC GAMES  ·  GLOBAL CRICKET CHAMPIONS LEAGUE', w / 2, h - 76);
  ctx.fillStyle = '#00DCFF'; ctx.font = '700 18px monospace';
  ctx.fillText('nostalogic-games.vercel.app/cricket-auction', w / 2, h - 42);
}

export async function exportCricketPoster(type, { club, clubs, standings, caps, finishVerdict, managerName }) {
  if (typeof document === 'undefined') return null;
  const cv = document.createElement('canvas'); cv.width = 1080; cv.height = 1920;
  const ctx = cv.getContext('2d');

  if (type === 'xi') {
    const crest = await loadImg(club.crest);
    drawFrame(ctx, 1080, 1920, `SUPER CUP · ${managerName}`, club.name, '#00DF89');
    if (crest) ctx.drawImage(crest, 476, 195, 128, 128);
    const tac = club.tactical || buildT20XI(club.squad);
    ctx.fillStyle = '#cbd5e1'; ctx.font = '700 26px monospace'; ctx.textAlign = 'center';
    ctx.fillText(`#${finishVerdict?.position || '—'} · ${tac.shape} · BAT ${tac.avgBat} · BOWL ${tac.avgBowl}`, 540, 368);
    const sorted = [...club.squad].sort((a, b) => b.ovr - a.ovr);
    sorted.forEach((p, idx) => {
      const y = 412 + idx * 88;
      rrect(ctx, 72, y, 936, 76, 16);
      ctx.fillStyle = idx < 11 ? 'rgba(0,223,137,0.1)' : 'rgba(255,255,255,0.04)';
      ctx.fill();
      ctx.textAlign = 'left';
      ctx.fillStyle = p.era === 'LEGEND' ? '#FACC15' : '#00DCFF';
      ctx.font = '800 22px monospace'; ctx.fillText(p.role, 102, y + 46);
      ctx.fillStyle = '#fff'; ctx.font = '800 30px sans-serif'; ctx.fillText(p.name.slice(0, 24), 192, y + 46);
      ctx.textAlign = 'right';
      ctx.fillStyle = '#FACC15'; ctx.font = '800 30px monospace'; ctx.fillText(`${p.ovr}`, 860, y + 46);
      ctx.fillStyle = '#94a3b8'; ctx.font = '700 22px monospace'; ctx.fillText(`${p.boughtPrice || p.basePrice}Cr`, 980, y + 46);
    });
  } else if (type === 'table') {
    drawFrame(ctx, 1080, 1920, '9-ROUND GLOBAL LEAGUE', 'FINAL NRR TABLE', '#00DCFF');
    ctx.font = '700 24px monospace'; ctx.fillStyle = '#94a3b8';
    ctx.textAlign = 'left'; ctx.fillText('POS  FRANCHISE', 84, 260);
    ctx.textAlign = 'right'; ctx.fillText('W  L    NRR     PTS', 996, 260);
    standings.forEach((r, i) => {
      const y = 308 + i * 124;
      rrect(ctx, 64, y, 952, 108, 20);
      ctx.fillStyle = i === 0 ? 'rgba(250,204,21,0.16)' : (i === 9 ? 'rgba(244,63,94,0.12)' : 'rgba(255,255,255,0.05)');
      ctx.fill();
      ctx.textAlign = 'left';
      ctx.fillStyle = i === 0 ? '#FACC15' : '#00DF89'; ctx.font = '800 36px monospace'; ctx.fillText(String(i + 1).padStart(2, '0'), 92, y + 66);
      ctx.fillStyle = '#fff'; ctx.font = '800 30px sans-serif'; ctx.fillText(r.name, 168, y + 54);
      ctx.fillStyle = '#94a3b8'; ctx.font = '600 22px sans-serif'; ctx.fillText(r.manager, 168, y + 86);
      ctx.textAlign = 'right';
      const nrr = r.nrr >= 0 ? `+${r.nrr.toFixed(3)}` : r.nrr.toFixed(3);
      ctx.fillStyle = '#e2e8f0'; ctx.font = '700 24px monospace'; ctx.fillText(`${r.w}  ${r.l}  ${nrr.padStart(7, ' ')}`, 895, y + 64);
      ctx.fillStyle = i === 0 ? '#FACC15' : '#fff'; ctx.font = '800 40px monospace'; ctx.fillText(`${r.pts}`, 988, y + 68);
    });
  } else {
    const champRow = standings[0];
    const champ = clubs.find((c) => c.id === champRow?.clubId) || clubs[0];
    const crest = await loadImg(champ.crest);
    drawFrame(ctx, 1080, 1920, 'SUPER CUP CHAMPIONS', champ.name, '#FACC15');
    if (crest) ctx.drawImage(crest, 466, 192, 148, 148);
    ctx.textAlign = 'center'; ctx.fillStyle = '#e2e8f0'; ctx.font = '700 28px monospace';
    ctx.fillText(`${champRow.pts} PTS · NRR ${champRow.nrr >= 0 ? '+' : ''}${champRow.nrr.toFixed(3)} · ${champ.stadium}`, 540, 386);
    const { orange, purple } = getTopCaps(caps, 1);
    const spoon = standings[standings.length - 1];
    rrect(ctx, 72, 460, 936, 980, 28);
    ctx.fillStyle = 'rgba(0,223,137,0.08)'; ctx.fill();
    ctx.strokeStyle = 'rgba(0,223,137,0.3)'; ctx.lineWidth = 3; ctx.stroke();
    const tac = champ.tactical || buildT20XI(champ.squad);
    tac.startingXI.forEach((p, idx) => {
      const y = 528 + idx * 80;
      ctx.textAlign = 'left';
      ctx.fillStyle = p.era === 'LEGEND' ? '#FACC15' : '#00DCFF'; ctx.font = '800 24px monospace'; ctx.fillText(p.role, 120, y);
      ctx.fillStyle = '#fff'; ctx.font = '800 32px sans-serif'; ctx.fillText(p.name, 220, y);
      ctx.textAlign = 'right';
      ctx.fillStyle = '#00DF89'; ctx.font = '800 28px monospace'; ctx.fillText(`${p.ovr} OVR`, 960, y);
    });
    rrect(ctx, 72, 1480, 936, 190, 22);
    ctx.fillStyle = 'rgba(255,255,255,0.06)'; ctx.fill();
    ctx.textAlign = 'left'; ctx.fillStyle = '#FACC15'; ctx.font = '800 24px sans-serif';
    ctx.fillText('ORANGE CAP', 108, 1540);
    ctx.fillStyle = '#c084fc'; ctx.fillText('PURPLE CAP', 108, 1595);
    ctx.fillStyle = '#fda4af'; ctx.fillText('WOODEN SPOON', 108, 1648);
    ctx.textAlign = 'right'; ctx.fillStyle = '#fff'; ctx.font = '700 24px monospace';
    ctx.fillText(orange[0] ? `${orange[0].name} (${orange[0].val}R)` : '—', 972, 1540);
    ctx.fillText(purple[0] ? `${purple[0].name} (${purple[0].val}W)` : '—', 972, 1595);
    ctx.fillText(spoon ? spoon.name : '—', 972, 1648);
  }

  const url = cv.toDataURL('image/png');
  const a = document.createElement('a'); a.href = url; a.download = `supercup-${type}-${Date.now()}.png`;
  document.body.appendChild(a); a.click(); document.body.removeChild(a);
  return url;
}

/********************************************************************
 * Goli Fighter — 1200x630 PNG Victory / Challenger Share Card (ESM)
 * Generates a downloadable PNG for Discord / bKash tournament sharing.
 ********************************************************************/

import { CHARACTERS } from './data.js';
import { Fighter } from './fighter.js';
import { renderFighterRig } from './arena-renderer.js';
import { GROUND_Y, getDhakaStreetRank } from './match-session.js';
import { EVENT_PRESETS } from './broadcast-studio.js';
import { announceA11y } from './utils.js';

export function formatShareCardMeta(options = {}) {
    const isChallenger = Boolean(options.isChallenger || (options.charData && options.charData.isCustom));
    const bc = options.broadcast && typeof options.broadcast === 'object' ? options.broadcast : null;
    const presetKey = bc && bc.eventPreset && Object.prototype.hasOwnProperty.call(EVENT_PRESETS, bc.eventPreset)
        ? bc.eventPreset
        : 'dhaka';
    const preset = EVENT_PRESETS[presetKey];
    const hasCustomEvent = !!(bc && bc.eventLabel && (bc.streamMode || bc.seriesTarget > 0));
    const badgeLabel = hasCustomEvent ? String(bc.eventLabel).toUpperCase().slice(0, 26) : (isChallenger ? 'CHALLENGER CARD' : 'VICTORY CARD');
    const badgeBg = hasCustomEvent ? preset.bg : (isChallenger ? '#0284c7' : '#e11d48');
    const fastestKoSec = (typeof options.fastestKoSec === 'number' && options.fastestKoSec > 0)
        ? Math.round(options.fastestKoSec)
        : null;
    const baseSeriesLine = (bc && bc.seriesTarget > 0)
        ? `${String(bc.p1Tag || 'P1').toUpperCase()} ${bc.p1Wins | 0} - ${bc.p2Wins | 0} ${String(bc.p2Tag || 'P2').toUpperCase()} · FT${bc.seriesTarget}`
        : '';
    const seriesLine = fastestKoSec !== null
        ? (baseSeriesLine ? `${baseSeriesLine} · FASTEST KO ${fastestKoSec}s` : `FASTEST KO ${fastestKoSec}s`)
        : baseSeriesLine;

    const st = options.skillStats && typeof options.skillStats === 'object' ? options.skillStats : null;
    const skillPills = st
        ? [
            { label: 'PARRIES', value: st.parries | 0, accent: '#fde047' },
            { label: 'REFLECTS', value: st.reflects | 0, accent: '#facc15' },
            { label: 'WHIFF', value: st.whiffPunishes | 0, accent: '#38bdf8' },
            { label: 'BURSTS', value: st.bursts | 0, accent: '#6ee7b7' },
            { label: 'MAX COMBO', value: st.maxCombo | 0, accent: '#fb923c' }
        ]
        : [];

    return { badgeLabel, badgeBg, badgeText: hasCustomEvent ? preset.text : '#ffffff', seriesLine, skillPills };
}

export function getChallengerUrl(slug) {
    try {
        const url = new URL(window.location.href);
        url.search = '';
        url.hash = '';
        if (slug) url.searchParams.set('challenger', slug);
        return url.toString();
    } catch {
        return slug ? `https://nostalogic.games/goli-fighter/?challenger=${encodeURIComponent(slug)}` : 'https://nostalogic.games/goli-fighter/';
    }
}

function pad6(n) {
    return String(Math.max(0, Math.floor(Number(n) || 0))).padStart(6, '0');
}

export function generateShareCard(options = {}) {
    const charData = options.charData || CHARACTERS[0] || null;
    const score = Number(options.score) || 0;
    const mode = String(options.mode || 'ARCADE').toUpperCase();
    const rank = options.rank || getDhakaStreetRank(score);
    const slug = options.slug || (charData && (charData.slug || charData.id)) || 'kader';
    const isChallenger = Boolean(options.isChallenger || (charData && charData.isCustom));
    const shareUrl = options.url || getChallengerUrl(slug);

    const W = 1200;
    const H = 630;
    const canvas = document.createElement('canvas');
    canvas.width = W;
    canvas.height = H;
    const ctx = canvas.getContext('2d');

    // 1. Deep Dhaka Night-Marquee Background
    const bg = ctx.createLinearGradient(0, 0, W, H);
    bg.addColorStop(0, '#090d1f');
    bg.addColorStop(0.52, '#1a1033');
    bg.addColorStop(1, '#091526');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, W, H);

    ctx.save();
    ctx.fillStyle = 'rgba(244, 42, 65, 0.14)';
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(540, 0);
    ctx.lineTo(390, H);
    ctx.lineTo(0, H);
    ctx.closePath();
    ctx.fill();
    ctx.restore();

    ctx.fillStyle = 'rgba(255, 255, 255, 0.025)';
    for (let y = 0; y < H; y += 6) {
        ctx.fillRect(0, y, W, 2);
    }

    ctx.strokeStyle = '#fbbf24';
    ctx.lineWidth = 6;
    ctx.strokeRect(18, 18, W - 36, H - 36);
    ctx.strokeStyle = '#006a4e';
    ctx.lineWidth = 3;
    ctx.strokeRect(28, 28, W - 56, H - 56);

    // 2. Left Stage: Procedural/Sprite Fighter Rig in Victory Pose
    const glow = ctx.createRadialGradient(270, 440, 30, 270, 440, 260);
    glow.addColorStop(0, 'rgba(251, 191, 36, 0.36)');
    glow.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = glow;
    ctx.fillRect(40, 80, 460, 480);

    ctx.fillStyle = 'rgba(15, 23, 42, 0.8)';
    ctx.fillRect(70, 518, 400, 14);

    if (charData) {
        try {
            const f = new Fighter(1, charData, 480, 1);
            f.josh = 0;
            f.height = 420;
            f.state = 'win';
            f.animTick = 16;
            const scale = 1.25;
            ctx.save();
            ctx.scale(scale, scale);
            ctx.translate(270 / scale - 480, 514 / scale - GROUND_Y);
            renderFighterRig(ctx, f, { GROUND_Y, matchState: 'MATCH_OVER', gameMode: mode, showHitboxes: false });
            ctx.restore();
        } catch {}
    }

    // 3. Right Column: Marquee Typography, Rank, Score, Skill Stats & Challenger Link
    const rx = 530;
    const meta = formatShareCardMeta({
        charData,
        isChallenger,
        skillStats: options.skillStats,
        broadcast: options.broadcast,
        fastestKoSec: options.fastestKoSec
    });

    ctx.fillStyle = meta.badgeBg;
    ctx.fillRect(rx, 54, 320, 36);
    ctx.fillStyle = meta.badgeText;
    ctx.font = 'bold 16px Bungee, Rajdhani, sans-serif';
    ctx.fillText(meta.badgeLabel, rx + 18, 78);

    ctx.fillStyle = '#fde047';
    ctx.font = 'bold 20px Rajdhani, sans-serif';
    ctx.fillText(meta.seriesLine || `${mode} MODE • GOLI FIGHTER`, rx, 128);

    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 52px Bungee, Rajdhani, sans-serif';
    const fighterName = String((charData && charData.name) || 'DHAKA FIGHTER').toUpperCase().slice(0, 18);
    ctx.fillText(fighterName, rx, 192);

    if (charData && charData.banglaName) {
        ctx.fillStyle = '#38bdf8';
        ctx.font = '700 28px "Hind Siliguri", sans-serif';
        ctx.fillText(charData.banglaName, rx, 232);
    }

    ctx.fillStyle = 'rgba(15, 23, 42, 0.85)';
    ctx.fillRect(rx, 260, 610, 136);
    ctx.strokeStyle = rank.color || '#fbbf24';
    ctx.lineWidth = 3;
    ctx.strokeRect(rx, 260, 610, 136);

    ctx.fillStyle = '#94a3b8';
    ctx.font = 'bold 15px Rajdhani, sans-serif';
    ctx.fillText('DHAKA STREET RANK', rx + 24, 294);
    ctx.fillStyle = rank.color || '#fbbf24';
    ctx.font = 'bold 60px Bungee, sans-serif';
    ctx.fillText(rank.grade || 'A', rx + 28, 360);
    ctx.fillStyle = '#f8fafc';
    ctx.font = 'bold 19px "Hind Siliguri", Rajdhani, sans-serif';
    ctx.fillText(String(rank.title || '').slice(0, 26), rx + 105, 348);

    ctx.fillStyle = '#94a3b8';
    ctx.font = 'bold 15px Rajdhani, sans-serif';
    ctx.fillText('SCORE', rx + 400, 294);
    ctx.fillStyle = '#34d399';
    ctx.font = 'bold 34px "Press Start 2P", monospace';
    ctx.fillText(pad6(score), rx + 398, 352);

    // Skill Breakdown Pills (Parries, Reflects, Whiff Punishes, Bursts, Max Combo)
    if (meta.skillPills.length > 0) {
        const pillW = 114;
        const pillGap = 10;
        meta.skillPills.forEach((p, idx) => {
            const px = rx + idx * (pillW + pillGap);
            ctx.fillStyle = 'rgba(15, 23, 42, 0.92)';
            ctx.fillRect(px, 410, pillW, 44);
            ctx.strokeStyle = p.accent;
            ctx.lineWidth = 1.6;
            ctx.strokeRect(px, 410, pillW, 44);
            ctx.fillStyle = '#cbd5e1';
            ctx.font = 'bold 11px Rajdhani, sans-serif';
            ctx.fillText(p.label, px + 8, 426);
            ctx.fillStyle = p.accent;
            ctx.font = 'bold 18px Bungee, sans-serif';
            ctx.fillText(String(p.value), px + 8, 446);
        });
    }

    ctx.fillStyle = '#0f172a';
    ctx.fillRect(rx, 468, 610, 66);
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 2;
    ctx.strokeRect(rx, 468, 610, 66);
    ctx.fillStyle = '#38bdf8';
    ctx.font = 'bold 15px Rajdhani, sans-serif';
    ctx.fillText('FIGHT THIS CHALLENGER:', rx + 20, 493);
    ctx.fillStyle = '#f8fafc';
    ctx.font = 'bold 18px monospace';
    ctx.fillText(shareUrl.slice(0, 56), rx + 20, 519);

    ctx.fillStyle = '#fbbf24';
    ctx.font = 'bold 16px Rajdhani, sans-serif';
    ctx.fillText('NOSTALOGIC GAMES • DHAKA TOURNAMENT EDITION', rx, 568);

    return canvas;
}

export function downloadShareCard(options = {}) {
    const canvas = generateShareCard(options);
    const charData = options.charData || CHARACTERS[0] || null;
    const slug = options.slug || (charData && (charData.slug || charData.id)) || 'fighter';
    const score = Number(options.score) || 0;
    const rank = options.rank || getDhakaStreetRank(score);
    const filename = `goli-fighter-${slug}-${rank.grade || 'A'}.png`;

    const triggerDownload = (href) => {
        const a = document.createElement('a');
        a.href = href;
        a.download = filename;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
    };

    if (canvas.toBlob) {
        canvas.toBlob((blob) => {
            if (!blob) {
                triggerDownload(canvas.toDataURL('image/png'));
                return;
            }
            const url = URL.createObjectURL(blob);
            triggerDownload(url);
            setTimeout(() => URL.revokeObjectURL(url), 4000);
        }, 'image/png');
    } else {
        triggerDownload(canvas.toDataURL('image/png'));
    }

    const shareUrl = getChallengerUrl(slug);
    try {
        if (navigator.clipboard && navigator.clipboard.writeText) {
            navigator.clipboard.writeText(shareUrl).catch(() => {});
        }
    } catch {}

    announceA11y('Downloaded 1200x630 Victory Share Card!');
    return { filename, shareUrl };
}

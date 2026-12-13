/********************************************************************
 * Goli Fighter — 1200x630 PNG Victory / Challenger Share Card
 * Generates a downloadable PNG for Discord / bKash tournament sharing.
 ********************************************************************/

(function (global) {
    'use strict';

    function getChallengerUrl(slug) {
        try {
            const url = new URL(global.location.href);
            url.search = '';
            url.hash = '';
            if (slug) url.searchParams.set('challenger', slug);
            return url.toString();
        } catch (e) {
            return slug ? `https://nostalogic.games/goli-fighter/?challenger=${encodeURIComponent(slug)}` : 'https://nostalogic.games/goli-fighter/';
        }
    }

    function pad6(n) {
        return String(Math.max(0, Math.floor(Number(n) || 0))).padStart(6, '0');
    }

    function generateShareCard(options) {
        const opts = options || {};
        const charData = opts.charData || (typeof CHARACTERS !== 'undefined' ? CHARACTERS[0] : null);
        const score = Number(opts.score) || 0;
        const mode = String(opts.mode || 'ARCADE').toUpperCase();
        const rank = opts.rank || (typeof getDhakaStreetRank === 'function'
            ? getDhakaStreetRank(score)
            : { grade: 'A', title: 'DHAKA FIGHTER', color: '#fbbf24' });
        const slug = opts.slug || (charData && (charData.slug || charData.id)) || 'kader';
        const isChallenger = Boolean(opts.isChallenger || (charData && charData.isCustom));
        const shareUrl = opts.url || getChallengerUrl(slug);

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

        // Diagonal accent beam behind fighter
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

        // Subtle scanlines
        ctx.fillStyle = 'rgba(255, 255, 255, 0.025)';
        for (let y = 0; y < H; y += 6) {
            ctx.fillRect(0, y, W, 2);
        }

        // Rickshaw-Art Double Border
        ctx.strokeStyle = '#fbbf24';
        ctx.lineWidth = 6;
        ctx.strokeRect(18, 18, W - 36, H - 36);
        ctx.strokeStyle = '#006a4e';
        ctx.lineWidth = 3;
        ctx.strokeRect(28, 28, W - 56, H - 56);

        // 2. Left Stage: Procedural 14-Jointed Fighter Rig in Victory Pose
        const glow = ctx.createRadialGradient(270, 440, 30, 270, 440, 260);
        glow.addColorStop(0, 'rgba(251, 191, 36, 0.36)');
        glow.addColorStop(1, 'rgba(0, 0, 0, 0)');
        ctx.fillStyle = glow;
        ctx.fillRect(40, 80, 460, 480);

        ctx.fillStyle = 'rgba(15, 23, 42, 0.8)';
        ctx.fillRect(70, 518, 400, 14);

        if (charData && typeof Fighter === 'function') {
            try {
                const f = new Fighter(1, charData, 480, 1);
                f.josh = 0;
                f.height = 420;
                f.state = 'win';
                f.animTick = 16;
                const scale = 1.25;
                ctx.save();
                ctx.scale(scale, scale);
                ctx.translate(270 / scale - 480, 514 / scale - (typeof GROUND_Y !== 'undefined' ? GROUND_Y : 465));
                f.draw(ctx);
                ctx.restore();
            } catch (e) {}
        }

        // 3. Right Column: Marquee Typography, Rank, Score & Challenger Link
        const rx = 530;

        // Top Pill
        ctx.fillStyle = isChallenger ? '#0284c7' : '#e11d48';
        ctx.fillRect(rx, 58, 290, 36);
        ctx.fillStyle = '#ffffff';
        ctx.font = 'bold 16px Bungee, Rajdhani, sans-serif';
        ctx.fillText(isChallenger ? 'CHALLENGER CARD' : 'VICTORY CARD', rx + 18, 82);

        // Mode tag
        ctx.fillStyle = '#fde047';
        ctx.font = 'bold 16px Rajdhani, sans-serif';
        ctx.fillText(`MODE: ${mode}`, rx + 310, 82);

        // Game Title
        ctx.fillStyle = '#fbbf24';
        ctx.font = 'bold 26px Bungee, Rajdhani, sans-serif';
        ctx.fillText('GOLI FIGHTER: DHAKA SHOWDOWN', rx, 134);

        // Fighter Name
        ctx.fillStyle = '#ffffff';
        ctx.font = 'bold 48px Bungee, Rajdhani, sans-serif';
        ctx.fillText((charData ? charData.name : 'DHAKA FIGHTER').toUpperCase().slice(0, 20), rx, 198);

        // Bangla Name + Title
        ctx.fillStyle = '#38bdf8';
        ctx.font = 'bold 26px "Hind Siliguri", sans-serif';
        ctx.fillText(`${charData ? charData.banglaName : ''}  •  ${charData ? charData.title : ''}`.slice(0, 44), rx, 240);

        // Score & Rank Boxes
        ctx.fillStyle = 'rgba(15, 23, 42, 0.88)';
        ctx.fillRect(rx, 272, 295, 136);
        ctx.strokeStyle = '#334155';
        ctx.lineWidth = 2;
        ctx.strokeRect(rx, 272, 295, 136);

        ctx.fillStyle = '#94a3b8';
        ctx.font = 'bold 16px Rajdhani, sans-serif';
        ctx.fillText('FINAL SCORE', rx + 22, 304);
        ctx.fillStyle = '#34d399';
        ctx.font = 'bold 46px "Press Start 2P", monospace';
        ctx.fillText(pad6(score), rx + 22, 368);

        // Rank Box
        ctx.fillStyle = 'rgba(15, 23, 42, 0.88)';
        ctx.fillRect(rx + 315, 272, 295, 136);
        ctx.strokeStyle = rank.color || '#fde047';
        ctx.lineWidth = 2;
        ctx.strokeRect(rx + 315, 272, 295, 136);

        ctx.fillStyle = '#94a3b8';
        ctx.font = 'bold 16px Rajdhani, sans-serif';
        ctx.fillText('DHAKA STREET RANK', rx + 337, 304);
        ctx.fillStyle = rank.color || '#fde047';
        ctx.font = 'bold 58px Bungee, sans-serif';
        ctx.fillText(rank.grade || 'A', rx + 337, 370);
        ctx.fillStyle = '#f8fafc';
        ctx.font = 'bold 15px "Hind Siliguri", sans-serif';
        ctx.fillText(String(rank.title || '').slice(0, 24), rx + 402, 362);

        // Challenger Link Box
        ctx.fillStyle = 'rgba(2, 132, 199, 0.16)';
        ctx.fillRect(rx, 434, 610, 84);
        ctx.strokeStyle = '#38bdf8';
        ctx.lineWidth = 2;
        ctx.strokeRect(rx, 434, 610, 84);

        ctx.fillStyle = '#7dd3fc';
        ctx.font = 'bold 15px Rajdhani, sans-serif';
        ctx.fillText('FIGHT MY CHALLENGER — COPY & SHARE ON DISCORD / BKASH:', rx + 18, 464);
        ctx.fillStyle = '#ffffff';
        ctx.font = 'bold 18px monospace';
        ctx.fillText(shareUrl.slice(0, 56), rx + 18, 496);

        // Footer
        ctx.fillStyle = '#fbbf24';
        ctx.font = 'bold 16px Rajdhani, sans-serif';
        ctx.fillText('NOSTALOGIC GAMES • DHAKA TOURNAMENT EDITION', rx, 566);

        return canvas;
    }

    function downloadShareCard(options) {
        const opts = options || {};
        const canvas = generateShareCard(opts);
        const charData = opts.charData || (typeof CHARACTERS !== 'undefined' ? CHARACTERS[0] : null);
        const slug = opts.slug || (charData && (charData.slug || charData.id)) || 'fighter';
        const score = Number(opts.score) || 0;
        const rank = opts.rank || (typeof getDhakaStreetRank === 'function' ? getDhakaStreetRank(score) : { grade: 'A' });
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
        } catch (e) {}

        if (typeof announceA11y === 'function') {
            announceA11y('Downloaded 1200x630 Victory Share Card!');
        }
        return { filename, shareUrl };
    }

    global.GoliShareCard = {
        generateShareCard,
        downloadShareCard,
        getChallengerUrl
    };
})(window);

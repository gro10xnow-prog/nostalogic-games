/********************************************************************
 * Goli Fighter — Title Screen, Splash, Fullscreen & Rotate Prompt
 ********************************************************************/

import { CHARACTERS } from '../data.js';
import { Fighter } from '../fighter.js';
import { renderFighterRig } from '../arena-renderer.js';
import { GROUND_Y } from '../match-session.js';
import { FIGHTER_SPRITE_REGISTRY, renderFighterPortraitToDataURL } from '../sprites.js';
import { sfx } from '../sound.js';
import { GoliEvents, safeGetStorage, safeGetSession, safeSetSession, isReducedMotion } from '../utils.js';
import { loadVideoManifest, getIntroPlaylist, playIntroSequence } from './intro-video.js';
import { initLivingTitleMenu } from './living-title.js';
import { initLivingModeSelect } from './living-mode.js';

export function initTitleScreen({ session }) {
    try { initLivingTitleMenu(); } catch {}
    try { initLivingModeSelect(); } catch {}
/********************************************************************
 * ARCADE MARQUEE TITLE SCREEN (presentation only — game logic untouched)
 * - Records read live from the game's own localStorage persistence.
 * - Hero face-off & roster portraits are rendered with the game's OWN
 *   vector rig: Fighter.draw() and renderFighterPortraitToDataURL() —
 *   the identical fighters used in the fights and the select screen.
 * - Backdrop: animated Puran Dhaka street at dusk, drawn on canvas.
 ********************************************************************/
(function () {
    var section = document.getElementById('screen-title');
    if (!section) return;

    /* ---------- Records: the player's real saved top score & best rank ---------- */
    var scoreEl = document.getElementById('titleScoreVal');
    var rankEl = document.getElementById('titleRankVal');
    var lastScore = null, lastRank = null;
    function syncRecords() {
        var s = parseInt(safeGetStorage('goli_top_arcade_score', '0'), 10) || 0;
        var r = safeGetStorage('goli_best_street_rank', null);
        if (typeof session.savedTopScore !== 'undefined' && session.savedTopScore > s) s = session.savedTopScore;
        if (typeof session.savedBestRank !== 'undefined' && session.savedBestRank) r = session.savedBestRank;
        if (s !== lastScore) { lastScore = s; if (scoreEl) scoreEl.textContent = String(s).padStart(6, '0'); }
        if (r !== lastRank) { lastRank = r; if (rankEl) rankEl.textContent = r || '—'; }
    }
    syncRecords();
    GoliEvents.on('scoreChange', syncRecords);
    GoliEvents.on('screenChange', function (s) { if (s === 'title') syncRecords(); });

    /* ---------- Roster strip: same portraits as the fighter-select screen ---------- */
    var rosterRow = document.getElementById('titleRosterRow');
    if (rosterRow && typeof CHARACTERS !== 'undefined' && typeof renderFighterPortraitToDataURL === 'function') {
        CHARACTERS.forEach(function (c) {
            var cell = document.createElement('figure');
            cell.className = 'roster-cell';
            var img = document.createElement('img');
            img.src = renderFighterPortraitToDataURL(c);
            img.alt = c.name + ' portrait';
            var cap = document.createElement('figcaption');
            cap.textContent = c.name;
            cell.appendChild(img);
            cell.appendChild(cap);
            rosterRow.appendChild(cell);
        });
    }

    /* ---------- Animated Puran Dhaka dusk backdrop ---------- */
    var bg = document.getElementById('titleBgCanvas');
    var bctx = bg ? bg.getContext('2d') : null;
    var skylineFar = null, skylineNear = null, crowdStrip = null;
    var BW = 0, BH = 0;

    function rng(seed) { var s = seed; return function () { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; }; }

    function buildSkyline(w, h, baseY, color, winColor, seed, minH, maxH, windows) {
        var cv = document.createElement('canvas');
        cv.width = Math.max(2, Math.floor(w)); cv.height = Math.max(2, Math.floor(h));
        var c = cv.getContext('2d');
        var rand = rng(seed);
        var x = -10;
        c.fillStyle = color;
        while (x < w + 10) {
            var bw = 26 + rand() * 54;
            var bh = minH + rand() * (maxH - minH);
            c.fillRect(x, baseY - bh, bw, bh + (h - baseY) + 2);
            if (rand() < 0.3) c.fillRect(x + bw * 0.3, baseY - bh - 8, bw * 0.4, 8);
            if (windows) {
                for (var wy = baseY - bh + 8; wy < baseY - 10; wy += 13) {
                    for (var wx = x + 5; wx < x + bw - 6; wx += 11) {
                        if (rand() < 0.42) {
                            c.fillStyle = winColor;
                            c.globalAlpha = 0.35 + rand() * 0.6;
                            c.fillRect(wx, wy, 5, 7);
                        }
                    }
                }
                c.globalAlpha = 1;
                c.fillStyle = color;
            }
            x += bw + 2 + rand() * 10;
        }
        // Mosque dome + minaret silhouette for the Dhaka skyline (centered at x = w * 0.50 +- 1%)
        c.fillStyle = color;
        var dx = w * 0.50, dy = baseY;
        c.fillRect(dx - 28, dy - maxH * 0.60, 56, maxH * 0.60 + (h - baseY) + 2);
        c.beginPath(); c.arc(dx, dy - maxH * 0.60, 26, Math.PI, 0); c.fill();
        c.fillRect(dx - 3, dy - maxH * 0.60 - 34, 6, 15);
        c.fillRect(dx + 38, dy - maxH * 0.96, 8, maxH * 0.96 + (h - baseY) + 2);
        c.beginPath(); c.arc(dx + 42, dy - maxH * 0.96, 7, Math.PI, 0); c.fill();
        return cv;
    }

    function buildCrowd(w) {
        var cv = document.createElement('canvas');
        cv.width = Math.max(2, Math.floor(w)); cv.height = 56;
        var c = cv.getContext('2d');
        var rand = rng(777);
        var x, x2;
        for (x = 6; x < w; x += 15 + rand() * 8) {
            c.fillStyle = '#221239';
            c.beginPath(); c.arc(x, 26, 6.5, 0, Math.PI * 2); c.fill();
            c.beginPath(); c.arc(x, 46, 11, Math.PI, 0); c.fill();
        }
        for (x2 = 2; x2 < w; x2 += 19 + rand() * 9) {
            c.fillStyle = '#0a0516';
            c.beginPath(); c.arc(x2, 38, 8.5, 0, Math.PI * 2); c.fill();
            c.beginPath(); c.arc(x2, 62, 14, Math.PI, 0); c.fill();
        }
        return cv;
    }

    function sizeBackdrop() {
        if (!bctx) return;
        var w = section.clientWidth || 0;
        var h = section.clientHeight || 0;
        if (w < 50 || h < 50 || (w === BW && h === BH)) return;
        BW = w; BH = h;
        bg.width = w;
        bg.height = h;
        skylineFar = buildSkyline(bg.width, bg.height, bg.height * 0.78, '#2a1245', null, 1234, bg.height * 0.10, bg.height * 0.30, false);
        skylineNear = buildSkyline(bg.width, bg.height, bg.height * 0.86, '#150826', '#fbbf24', 987, bg.height * 0.08, bg.height * 0.24, true);
        crowdStrip = buildCrowd(bg.width);
    }

    function drawBunting(c, w, h, t) {
        var strings = [
            [-20, h * 0.05, w * 0.45, h * 0.17, w + 20, h * 0.03],
            [-20, h * 0.21, w * 0.55, h * 0.31, w + 20, h * 0.15]
        ];
        var cols = ['#f42a41', '#fbbf24', '#06b6d4', '#10b981', '#ec4899'];
        strings.forEach(function (s, si) {
            c.strokeStyle = 'rgba(8, 4, 18, 0.85)';
            c.lineWidth = 2;
            c.beginPath();
            c.moveTo(s[0], s[1]);
            c.quadraticCurveTo(s[2], s[3], s[4], s[5]);
            c.stroke();
            var N = Math.max(6, Math.floor(w / 34));
            for (var i = 1; i < N; i++) {
                var u = i / N;
                var px = (1 - u) * (1 - u) * s[0] + 2 * (1 - u) * u * s[2] + u * u * s[4];
                var py = (1 - u) * (1 - u) * s[1] + 2 * (1 - u) * u * s[3] + u * u * s[5];
                var sway = Math.sin(t * 0.0022 + i * 0.9 + si * 2.1) * 3;
                c.fillStyle = cols[(i + si * 2) % cols.length];
                c.beginPath();
                c.moveTo(px - 7, py);
                c.lineTo(px + 7, py);
                c.lineTo(px + sway, py + 15);
                c.closePath();
                c.fill();
            }
        });
    }

    function drawMosqueArch(c, cx, baseY, w, h) {
        c.save();
        // Mosque dimensions sized to boldly fill the central skyline opening
        var mw = Math.min(w * 0.36, Math.max(220, h * 0.48));
        var mh = mw * 0.75;

        var wallColor = '#24081c';
        var wallHighlight = '#4c1135';
        var goldTrim = '#fbbf24';

        // 1. Minarets (Far Left & Far Right)
        var minaretW = mw * 0.085;
        var minaretH = mh * 1.35;
        var minOffsets = [-mw * 0.48, mw * 0.48];

        minOffsets.forEach(function (ox) {
            var mx = cx + ox;
            var my = baseY - minaretH;

            // Tapered shaft
            c.fillStyle = wallColor;
            c.beginPath();
            c.moveTo(mx - minaretW * 0.45, baseY);
            c.lineTo(mx - minaretW * 0.35, my + minaretH * 0.2);
            c.lineTo(mx + minaretW * 0.35, my + minaretH * 0.2);
            c.lineTo(mx + minaretW * 0.45, baseY);
            c.closePath();
            c.fill();
            c.strokeStyle = '#581c87'; c.lineWidth = 1.5; c.stroke();

            // Lower Balcony (Chhatri gallery)
            c.fillStyle = goldTrim;
            c.fillRect(mx - minaretW * 0.6, my + minaretH * 0.55, minaretW * 1.2, 3.5);
            c.fillRect(mx - minaretW * 0.55, my + minaretH * 0.32, minaretW * 1.1, 3.5);

            // Upper pavilion (Arched Chhatri with columns)
            var pTop = my + minaretH * 0.08;
            c.fillStyle = wallColor;
            c.fillRect(mx - minaretW * 0.5, pTop, minaretW, minaretH * 0.12);
            c.fillStyle = '#fbbf24';
            c.fillRect(mx - minaretW * 0.2, pTop + 2, minaretW * 0.4, minaretH * 0.09);

            // Minaret pointed dome & spire
            c.fillStyle = wallHighlight;
            c.beginPath();
            c.moveTo(mx - minaretW * 0.55, pTop);
            c.quadraticCurveTo(mx - minaretW * 0.5, my, mx, my);
            c.quadraticCurveTo(mx + minaretW * 0.5, my, mx + minaretW * 0.55, pTop);
            c.closePath();
            c.fill();
            c.strokeStyle = goldTrim; c.lineWidth = 1.5; c.stroke();

            // Needle spire + golden crescent
            c.strokeStyle = goldTrim; c.lineWidth = 2;
            c.beginPath();
            c.moveTo(mx, my);
            c.lineTo(mx, my - minaretH * 0.12);
            c.stroke();
            c.beginPath();
            c.arc(mx + 2, my - minaretH * 0.12, 3.5, Math.PI * 0.6, Math.PI * 1.8);
            c.stroke();
        });

        // 2. Main Building Facade (Rectangular central Pishtaq flanked by wings)
        var facadeW = mw * 0.76;
        var facadeH = mh * 0.70;
        var fTop = baseY - facadeH;

        c.fillStyle = wallColor;
        c.fillRect(cx - facadeW * 0.5, fTop, facadeW, facadeH);
        c.strokeStyle = goldTrim; c.lineWidth = 2;
        c.strokeRect(cx - facadeW * 0.5, fTop, facadeW, facadeH);

        // Parapet merlons along roof
        for (var pmx = cx - facadeW * 0.48; pmx <= cx + facadeW * 0.48; pmx += 14) {
            c.fillStyle = goldTrim;
            c.fillRect(pmx - 3.5, fTop - 5, 7, 5);
        }

        // 3. Side Domes (Left and Right of central dome)
        [-facadeW * 0.32, facadeW * 0.32].forEach(function (sox) {
            var sx = cx + sox;
            var sDomeR = mw * 0.12;
            var sDomeH = sDomeR * 1.4;
            var sBase = fTop;

            c.fillStyle = wallHighlight;
            c.beginPath();
            c.moveTo(sx - sDomeR, sBase);
            c.bezierCurveTo(sx - sDomeR * 1.25, sBase - sDomeH * 0.5, sx - sDomeR * 0.3, sBase - sDomeH * 0.95, sx, sBase - sDomeH);
            c.bezierCurveTo(sx + sDomeR * 0.3, sBase - sDomeH * 0.95, sx + sDomeR * 1.25, sBase - sDomeH * 0.5, sx + sDomeR, sBase);
            c.closePath();
            c.fill();
            c.strokeStyle = goldTrim; c.lineWidth = 1.5; c.stroke();

            c.strokeStyle = goldTrim; c.lineWidth = 1.5;
            c.beginPath();
            c.moveTo(sx, sBase - sDomeH);
            c.lineTo(sx, sBase - sDomeH - 10);
            c.stroke();
        });

        // 4. Grand Central Bulbous Mughal Onion Dome
        var cDomeR = mw * 0.20;
        var cDomeH = cDomeR * 1.6;
        var cBase = fTop - 2;

        // Dome drum / neck
        c.fillStyle = wallColor;
        c.fillRect(cx - cDomeR * 0.85, cBase - 8, cDomeR * 1.7, 8);
        c.strokeStyle = goldTrim; c.lineWidth = 1.5;
        c.strokeRect(cx - cDomeR * 0.85, cBase - 8, cDomeR * 1.7, 8);

        // Bulbous onion curve
        c.fillStyle = '#2d0a27';
        c.beginPath();
        c.moveTo(cx - cDomeR * 0.85, cBase - 8);
        c.bezierCurveTo(cx - cDomeR * 1.35, cBase - cDomeH * 0.45, cx - cDomeR * 0.4, cBase - cDomeH * 0.95, cx, cBase - cDomeH);
        c.bezierCurveTo(cx + cDomeR * 0.4, cBase - cDomeH * 0.95, cx + cDomeR * 1.35, cBase - cDomeH * 0.45, cx + cDomeR * 0.85, cBase - 8);
        c.closePath();
        c.fill();
        c.strokeStyle = goldTrim; c.lineWidth = 2.5; c.stroke();

        // Decorative ribs on central dome
        c.strokeStyle = 'rgba(251, 191, 36, 0.45)'; c.lineWidth = 1.2;
        [-0.5, -0.25, 0, 0.25, 0.5].forEach(function (frac) {
            c.beginPath();
            c.moveTo(cx + cDomeR * frac * 1.2, cBase - 8);
            c.quadraticCurveTo(cx + cDomeR * frac * 0.8, cBase - cDomeH * 0.6, cx, cBase - cDomeH);
            c.stroke();
        });

        // Central Grand Spire + Large Glowing Crescent
        var spireTip = cBase - cDomeH - 22;
        c.strokeStyle = goldTrim; c.lineWidth = 2.5;
        c.beginPath();
        c.moveTo(cx, cBase - cDomeH);
        c.lineTo(cx, spireTip);
        c.stroke();
        c.beginPath();
        c.arc(cx + 4, spireTip - 2, 7, Math.PI * 0.5, Math.PI * 1.85);
        c.stroke();

        // 5. Grand Mughal Multifold Archway (Great Central Pishtaq)
        var archW = facadeW * 0.52;
        var archSpringY = baseY - facadeH * 0.42;
        var archPeakY = fTop + facadeH * 0.16;

        var archGrad = c.createRadialGradient(cx, archSpringY, 4, cx, archSpringY, archW * 0.7);
        archGrad.addColorStop(0, 'rgba(254, 240, 138, 0.98)');
        archGrad.addColorStop(0.35, 'rgba(245, 158, 11, 0.90)');
        archGrad.addColorStop(0.75, 'rgba(180, 83, 9, 0.85)');
        archGrad.addColorStop(1, '#1a051d');

        c.fillStyle = archGrad;
        c.beginPath();
        c.moveTo(cx - archW * 0.5, baseY);
        c.lineTo(cx - archW * 0.5, archSpringY);
        c.quadraticCurveTo(cx - archW * 0.42, archPeakY + 12, cx - archW * 0.2, archPeakY + 4);
        c.quadraticCurveTo(cx - archW * 0.08, archPeakY, cx, archPeakY);
        c.quadraticCurveTo(cx + archW * 0.08, archPeakY, cx + archW * 0.2, archPeakY + 4);
        c.quadraticCurveTo(cx + archW * 0.42, archPeakY + 12, cx + archW * 0.5, archSpringY);
        c.lineTo(cx + archW * 0.5, baseY);
        c.closePath();
        c.fill();
        c.strokeStyle = '#fef08a'; c.lineWidth = 3; c.stroke();

        // Outer decorative arch frame
        c.strokeStyle = goldTrim; c.lineWidth = 1.5;
        c.beginPath();
        c.moveTo(cx - archW * 0.58, baseY);
        c.lineTo(cx - archW * 0.58, archSpringY - 4);
        c.quadraticCurveTo(cx - archW * 0.48, archPeakY - 8, cx, archPeakY - 12);
        c.quadraticCurveTo(cx + archW * 0.48, archPeakY - 8, cx + archW * 0.58, archSpringY - 4);
        c.lineTo(cx + archW * 0.58, baseY);
        c.stroke();

        // Hanging brass mosque lamp silhouette
        c.strokeStyle = goldTrim; c.lineWidth = 1.5;
        c.beginPath();
        c.moveTo(cx, archPeakY);
        c.lineTo(cx, archPeakY + 22);
        c.stroke();
        c.fillStyle = '#fef08a';
        c.beginPath();
        c.arc(cx, archPeakY + 25, 4, 0, Math.PI * 2);
        c.fill();

        // 6. Flanking Arched Niches on Side Walls
        [-facadeW * 0.35, facadeW * 0.35].forEach(function (nox) {
            var nx = cx + nox;
            var nw = facadeW * 0.14;
            var ny = baseY - facadeH * 0.38;
            c.fillStyle = '#120315';
            c.beginPath();
            c.moveTo(nx - nw * 0.5, baseY);
            c.lineTo(nx - nw * 0.5, ny);
            c.quadraticCurveTo(nx, ny - 14, nx + nw * 0.5, ny);
            c.lineTo(nx + nw * 0.5, baseY);
            c.closePath();
            c.fill();
            c.strokeStyle = goldTrim; c.lineWidth = 1.2; c.stroke();
        });

        c.restore();
    }

    function drawRickshaw(c, x, gy, t) {
        c.save();
        c.translate(x, gy);
        var ink = '#0f172a';
        function wheel(wx, wy, r) {
            c.save();
            c.translate(wx, wy);
            c.strokeStyle = ink;
            c.lineWidth = 3.5;
            c.beginPath(); c.arc(0, 0, r, 0, Math.PI * 2); c.stroke();
            c.lineWidth = 1.5;
            c.save();
            c.rotate(t * 0.004 + wx);
            for (var a = 0; a < 4; a++) {
                c.beginPath(); c.moveTo(-r + 2, 0); c.lineTo(r - 2, 0); c.stroke();
                c.rotate(Math.PI / 4);
            }
            c.restore();
            c.fillStyle = '#fbbf24';
            c.beginPath(); c.arc(0, 0, 4, 0, Math.PI * 2); c.fill();
            c.restore();
        }

        // Rickshaw Frame & Body (Dhaka tin chassis with green/teal enamel)
        c.strokeStyle = ink; c.lineWidth = 4;
        c.beginPath(); c.moveTo(-36, 0); c.lineTo(0, -32); c.lineTo(54, -28); c.lineTo(72, -2); c.stroke();
        c.fillStyle = '#0d9488'; c.strokeStyle = ink; c.lineWidth = 2.5;
        c.beginPath(); c.roundRect(-42, -40, 58, 16, 4); c.fill(); c.stroke();

        // Dhaka Rickshaw Painted Backplate (Folk Art with Rose Emblem)
        c.fillStyle = '#fbbf24';
        c.beginPath(); c.roundRect(-40, -56, 14, 22, 3); c.fill(); c.stroke();
        c.fillStyle = '#dc2626';
        c.beginPath(); c.arc(-33, -45, 4, 0, Math.PI * 2); c.fill();

        // PROMINENT PINK RICKSHAW CANOPY (Folding hood with gold scalloped trim & crimson pleats)
        // Center of canopy arc is at x-offset 0, so canopy is EXACTLY centred at x = w * 0.50 (500/1000 +- 0.0%)
        var cRadius = 46;
        var cY = -44;

        // Outer vibrant hot-pink canopy shell
        c.fillStyle = '#ec4899';
        c.beginPath(); c.arc(0, cY, cRadius, Math.PI, 0); c.fill();

        // Inner dark pink pleated segments
        c.fillStyle = '#db2777';
        c.beginPath(); c.arc(0, cY, cRadius * 0.82, Math.PI, 0); c.fill();
        c.fillStyle = '#f43f5e';
        c.beginPath(); c.arc(0, cY, cRadius * 0.62, Math.PI, 0); c.fill();

        // Canopy ribs / fold lines
        c.strokeStyle = '#be185d'; c.lineWidth = 2;
        for (var angle = Math.PI + 0.35; angle < Math.PI * 2 - 0.2; angle += 0.45) {
            c.beginPath();
            c.moveTo(0, cY);
            c.lineTo(Math.cos(angle) * cRadius, cY + Math.sin(angle) * cRadius);
            c.stroke();
        }

        // Scalloped gold border & brass tassel fringe
        c.strokeStyle = '#fbbf24'; c.lineWidth = 3.5;
        c.beginPath(); c.arc(0, cY, cRadius, Math.PI, 0); c.stroke();
        c.fillStyle = '#fde047';
        for (var tx = -cRadius; tx <= cRadius; tx += 9) {
            c.beginPath(); c.arc(tx, cY, 2.5, 0, Math.PI * 2); c.fill();
        }

        // Passenger silhouette in hood
        c.fillStyle = ink;
        c.beginPath(); c.arc(-6, -48, 7, 0, Math.PI * 2); c.fill();

        // Rickshaw Puller / Driver pedalling up front
        c.fillStyle = '#f59e0b';
        c.beginPath(); c.arc(52, -56, 7.5, 0, Math.PI * 2); c.fill(); c.stroke();
        c.strokeStyle = ink; c.lineWidth = 4;
        c.beginPath(); c.moveTo(50, -48); c.lineTo(44, -26); c.moveTo(50, -46); c.lineTo(64, -34); c.stroke();

        // Front and rear wheels
        wheel(-20, 0, 18);
        wheel(72, -2, 16);
        c.restore();
    }

    var embers = [];
    for (var ei = 0; ei < 22; ei++) embers.push({ x: Math.random(), y: Math.random(), s: 0.5 + Math.random(), ph: Math.random() * 6.28 });

    function drawBackdrop(now) {
        if (!bctx || !BW) return;
        var w = bg.width, h = bg.height;
        var sky = bctx.createLinearGradient(0, 0, 0, h);
        sky.addColorStop(0, '#160b31');
        sky.addColorStop(0.45, '#3d1454');
        sky.addColorStop(0.72, '#8a2a4d');
        sky.addColorStop(0.92, '#e0651f');
        sky.addColorStop(1, '#7c2d12');
        bctx.fillStyle = sky;
        bctx.fillRect(0, 0, w, h);
        // Setting sun + warm glow
        var sx = w * 0.7, sy = h * 0.64, sr = Math.min(w, h) * 0.16;
        var glow = bctx.createRadialGradient(sx, sy, sr * 0.2, sx, sy, sr * 2.6);
        glow.addColorStop(0, 'rgba(251, 191, 36, 0.5)');
        glow.addColorStop(1, 'rgba(251, 191, 36, 0)');
        bctx.fillStyle = glow;
        bctx.fillRect(sx - sr * 2.6, sy - sr * 2.6, sr * 5.2, sr * 5.2);
        bctx.fillStyle = '#f59e0b';
        bctx.beginPath(); bctx.arc(sx, sy, sr, 0, Math.PI * 2); bctx.fill();
        bctx.fillStyle = '#fbbf24';
        bctx.beginPath(); bctx.arc(sx, sy, sr * 0.8, 0, Math.PI * 2); bctx.fill();
        // Skyline layers with bunting strung between them
        if (skylineFar) bctx.drawImage(skylineFar, 0, 0);
        drawBunting(bctx, w, h, now);

        // 2. Grand Mughal Mosque Arch & Dome (Centered at exact x = w * 0.50, 500/1000 +- 0.0%)
        drawMosqueArch(bctx, w * 0.50, h * 0.84, w, h);

        if (skylineNear) bctx.drawImage(skylineNear, 0, 0);
        // Street band
        var road = bctx.createLinearGradient(0, h * 0.84, 0, h);
        road.addColorStop(0, 'rgba(10, 4, 20, 0)');
        road.addColorStop(0.35, 'rgba(10, 4, 20, 0.88)');
        road.addColorStop(1, '#05020e');
        bctx.fillStyle = road;
        bctx.fillRect(0, h * 0.84, w, h * 0.16);
        // Crowd silhouettes in the background
        if (crowdStrip) bctx.drawImage(crowdStrip, 0, h - 54 + Math.sin(now * 0.0016) * 1.5);

        // Prominent Dhaka Rickshaw with vivid Pink Canopy (Centered at exact x = w * 0.50, 500/1000 +- 0.0%)
        // Drawn in foreground on street, above crowdStrip so it is 100% visible
        drawRickshaw(bctx, w * 0.50, h - 22, now);

        // KOF AFK Lineup: Bookends Chunnu & Dorbesh + 9 middle action figures
        drawTitleKofLineup(bctx, w, h, now);

        // Drifting embers
        embers.forEach(function (e) {
            var ey = h - ((now * 0.012 * e.s + e.y * h) % h);
            var ex = e.x * w + Math.sin(now * 0.001 + e.ph) * 14;
            bctx.globalAlpha = 0.3 + 0.3 * Math.sin(now * 0.004 + e.ph);
            bctx.fillStyle = '#fbbf24';
            bctx.beginPath(); bctx.arc(ex, ey, e.s * 1.8, 0, Math.PI * 2); bctx.fill();
        });
        bctx.globalAlpha = 1;
    }

    /* ---------- KOF AFK Lineup: Chunnu Mama Left, Dorbesh Baba Right, 9 Middle Fighters ---------- */
    var heroCanvas = document.getElementById('titleHeroCanvas');
    var hctx = heroCanvas ? heroCanvas.getContext('2d') : null;
    var heroL = null, heroR = null;
    try {
        var kChar = null, dChar = null;
        if (typeof CHARACTERS !== 'undefined' && typeof Fighter === 'function') {
            CHARACTERS.forEach(function (c) {
                if (c.id === 'kader') kChar = c;
                if (c.id === 'borobhai') dChar = c;
            });
            if (kChar && dChar) {
                heroL = new Fighter(1, kChar, 140, 1);
                heroR = new Fighter(2, dChar, 820, -1);
                heroL.josh = 0; heroR.josh = 0;
                heroL.height = 400;
                heroR.height = 400;
            }
        }
    } catch (e) { heroL = null; heroR = null; }

    // Middle 9 fighters in signature action poses
    var middleFighters = [
        { id: 'haji', pose: 'victory', facing: 1 },
        { id: 'bagh', pose: 'heavy', facing: 1 },
        { id: 'jamuna', pose: 'victory', facing: 1 },
        { id: 'baul', pose: 'victory', facing: 1 },
        { id: 'rupa', pose: 'kick', facing: -1 },
        { id: 'aparajita', pose: 'special', facing: -1 },
        { id: 'phatakeshto', pose: 'heavy', facing: -1 },
        { id: 'shesh_alam', pose: 'victory', facing: -1 },
        { id: 'escobar', pose: 'walk', facing: -1 }
    ];

    function drawTitleKofLineup(c, w, h, now) {
        if (!c) return;
        // Narrow portrait mobile (e.g. 390x844): let the dusk skyline, mosque & rickshaw breathe cleanly
        // behind the logo/tagline/2-col button stack with zero hero faces cut across text.
        if (h > w && w <= 640) return;
        // 1. Chunnu Mama (FAR LEFT BOOKEND - strictly >= 40% stage height at all 4 viewports)
        // Character visible figure height is ~395px in the 512x512 box (pivot y=480 up to head y=85).
        // Setting scale = targetH / 395 ensures the visible figure height equals targetH >= 0.46 * h.
        var regK = (typeof FIGHTER_SPRITE_REGISTRY !== 'undefined') ? FIGHTER_SPRITE_REGISTRY['kader'] : null;
        var targetH = Math.max(180, h * 0.46);
        var scaleK = targetH / 395;
        var gy = h - 16; // Ground baseline near bottom
        var pxLeft = Math.max(68, targetH * 0.32);

        if (regK && regK.loaded && regK.image && regK.manifest) {
            var fMetaK = regK.manifest.frames['idle'] || regK.manifest.frames['01-idle.png'];
            if (fMetaK) {
                c.save();
                c.translate(pxLeft, gy);
                c.scale(scaleK, scaleK);
                c.drawImage(regK.image, fMetaK.x, fMetaK.y, fMetaK.w, fMetaK.h, -256, -480, 512, 512);
                c.restore();
            }
        } else if (heroL) {
            c.save();
            c.translate(pxLeft, gy);
            c.scale(scaleK * 1.5, scaleK * 1.5);
            c.translate(-140, -GROUND_Y);
            renderFighterRig(c, heroL, { GROUND_Y, matchState: session.matchState, gameMode: session.gameMode, showHitboxes: false });
            c.restore();
        }

        // 2. Dorbesh Baba (FAR RIGHT BOOKEND - strictly >= 40% stage height at all 4 viewports)
        var regD = (typeof FIGHTER_SPRITE_REGISTRY !== 'undefined') ? FIGHTER_SPRITE_REGISTRY['borobhai'] : null;
        var scaleD = targetH / 395;
        var pxRight = w - Math.max(68, targetH * 0.32);

        if (regD && regD.loaded && regD.image && regD.manifest) {
            var fMetaD = regD.manifest.frames['idle'];
            if (fMetaD) {
                c.save();
                c.translate(pxRight, gy);
                c.scale(-scaleD, scaleD); // Facing left towards center
                c.drawImage(regD.image, fMetaD.x, fMetaD.y, fMetaD.w, fMetaD.h, -256, -480, 512, 512);
                c.restore();
            }
        } else if (heroR) {
            c.save();
            c.translate(pxRight, gy);
            c.scale(scaleD * 1.5, scaleD * 1.5);
            c.translate(-820, -GROUND_Y);
            renderFighterRig(c, heroR, { GROUND_Y, matchState: session.matchState, gameMode: session.gameMode, showHitboxes: false });
            c.restore();
        }

        // 3. Middle 9 Fighters along BOTTOM in signature action poses (fully visible, zero button overlap)
        var leftBound = pxLeft + targetH * 0.28;
        var rightBound = pxRight - targetH * 0.28;
        var midFigureH = Math.min(170, Math.max(70, h * 0.28));
        var midScale = midFigureH / 395;
        var centerX = w * 0.50;
        var centerGap = Math.min(95, Math.max(48, w * 0.09));

        var leftStep = ((centerX - centerGap * 0.5) - leftBound) / 5;
        var rightStep = (rightBound - (centerX + centerGap * 0.5)) / 6;

        middleFighters.forEach(function (mf, idx) {
            var reg = (typeof FIGHTER_SPRITE_REGISTRY !== 'undefined') ? FIGHTER_SPRITE_REGISTRY[mf.id] : null;
            if (!reg || !reg.loaded || !reg.image || !reg.manifest) return;
            var frame = reg.manifest.frames[mf.pose] || reg.manifest.frames['idle'];
            if (!frame) return;

            var fx;
            if (idx < 4) {
                fx = leftBound + leftStep * (idx + 1);
            } else {
                fx = (centerX + centerGap * 0.5) + rightStep * (idx - 4 + 1);
            }
            var bob = Math.sin(now * 0.002 + idx * 0.7) * 2;

            c.save();
            c.translate(fx, gy + bob);
            c.scale(mf.facing * midScale, midScale);
            c.drawImage(reg.image, frame.x, frame.y, frame.w, frame.h, -256, -480, 512, 512);
            c.restore();
        });
    }

    function drawHeroes() {
        // Replaced by drawTitleKofLineup rendered in backdrop pass
        if (hctx && heroCanvas) {
            hctx.clearRect(0, 0, heroCanvas.width, heroCanvas.height);
        }
    }

    /* ---------- Drive the title animation only while the title screen is up ---------- */
    var reduced = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
    function renderFrame(now) {
        sizeBackdrop();
        drawBackdrop(now);
        drawHeroes(now);
    }
    if (reduced) {
        renderFrame(4000);
        setTimeout(function () { renderFrame(4000); }, 350);
    } else {
        var loop = function (now) {
            requestAnimationFrame(loop);
            if (document.hidden || !section.classList.contains('active')) return;
            renderFrame(now);
        };
        requestAnimationFrame(loop);
    }
    window.addEventListener('resize', function () {
        BW = 0;
        sizeBackdrop();
        if (reduced) renderFrame(4000);
    });
})();


/********************************************************************
 * FULLSCREEN TOGGLE — shell pass (presentation only)
 * Uses the Fullscreen API on the root game container (the body shell,
 * which is locked to 100dvw x 100dvh). Where element fullscreen is
 * unavailable (e.g. iPhone Safari), the buttons hide and the locked
 * 100dvh layout is the fallback — no error, no dead button.
 ********************************************************************/
(function () {
    var rootEl = document.body;
    var req = rootEl.requestFullscreen || rootEl.webkitRequestFullscreen;
    var exitFn = document.exitFullscreen || document.webkitExitFullscreen;
    var supported = !!req && !!exitFn && document.fullscreenEnabled !== false;
    if (!supported) {
        document.body.classList.add('fs-unsupported');
        return;
    }
    function fsElement() {
        return document.fullscreenElement || document.webkitFullscreenElement || null;
    }
    function syncFsUI() {
        var active = !!fsElement();
        document.body.classList.toggle('fs-active', active);
        var t = document.getElementById('btnFullscreenTitle');
        if (t) {
            t.setAttribute('aria-pressed', active ? 'true' : 'false');
            var tl = t.querySelector('.fs-label');
            if (tl) tl.textContent = active ? 'EXIT FULLSCREEN' : 'FULLSCREEN';
        }
        var f = document.getElementById('btnFullscreenFight');
        if (f) {
            f.setAttribute('aria-pressed', active ? 'true' : 'false');
            var fl = f.querySelector('.fs-label');
            if (fl) fl.textContent = active ? 'EXIT' : 'FULL';
        }
    }
    function toggleFullscreen() {
        try {
            if (fsElement()) {
                var p = exitFn.call(document);
                if (p && p.catch) p.catch(function () {});
            } else {
                var r = req.call(rootEl, { navigationUI: 'hide' });
                if (r && r.catch) {
                    r.catch(function () {
                        try { req.call(rootEl); } catch (e) {}
                    });
                }
            }
        } catch (e) {
            try { if (!fsElement()) req.call(rootEl); } catch (e2) {}
        }
        setTimeout(syncFsUI, 60);
    }
    ['btnFullscreenTitle', 'btnFullscreenFight'].forEach(function (id) {
        var b = document.getElementById(id);
        if (b) b.addEventListener('click', toggleFullscreen);
    });
    document.addEventListener('fullscreenchange', syncFsUI);
    document.addEventListener('webkitfullscreenchange', syncFsUI);
    syncFsUI();
})();


/********************************************************************
 * 16:9 ALWAYS — ROTATE PROMPT + MATCHUP STRIP (presentation only)
 * Rotate prompt: shown once per session when the game launches in a
 * portrait viewport; dismisses on rotation to landscape or on the
 * PLAY IN FRAME button, and never reappears that session. Its wrapper
 * never intercepts taps, so the game is fully playable either way.
 * Matchup strip: a slim bar across the top of the stage driven by the
 * existing game state (P1 fighter, selected arena, round/mode) —
 * visible during INTRO and ROUND_OVER, hidden during active FIGHT,
 * exactly as focus mode treats the other chrome.
 ********************************************************************/
(function () {
    /* ---------- Rotate prompt ---------- */
    var prompt = document.getElementById('rotatePrompt');
    var done = safeGetSession('goli_rotate_prompt_done') === '1';
    function isPortrait() { return window.innerHeight > window.innerWidth; }
    function markDone() {
        done = true;
        safeSetSession('goli_rotate_prompt_done', '1');
    }
    function hidePrompt() { if (prompt) prompt.classList.remove('rp-on'); }
    if (prompt && !done && isPortrait()) prompt.classList.add('rp-on');
    var dismissBtn = document.getElementById('btnRotateDismiss');
    if (dismissBtn) dismissBtn.addEventListener('click', function () { markDone(); hidePrompt(); });
    function onTurn() {
        if (!isPortrait() && prompt && prompt.classList.contains('rp-on')) { markDone(); hidePrompt(); }
    }
    window.addEventListener('resize', onTurn);
    window.addEventListener('orientationchange', onTurn);
})();

/********************************************************************
 * SCREEN 0 — NOSTALOGIC GAMES BOOT SPLASH (presentation only)
 * The splash markup is the first thing inside the 16:9 stage, so it is
 * on screen from the first paint, over the Title screen. This script
 * only dismisses it: after about two seconds (a shorter static hold
 * under prefers-reduced-motion) it fades out and the node is removed
 * from the DOM — which is what makes it once-per-page-load: there is
 * nothing left to replay when the player later returns to Title.
 * Tap / click / any keypress skips immediately. Every step is guarded
 * so a failure here can never trap the player: the CSS failsafe
 * animation (splashFailsafe) also clears the splash on its own, and
 * the backstop timer below removes the node unconditionally.
 * Audio: a short power-on blip through the game's existing SoundEngine
 * ('jump' — a rising sweep) is attempted ONLY when the engine already
 * has a running AudioContext. On a cold load there is no context yet
 * (browsers require a user gesture), so the splash stays silent
 * without touching audio initialisation at all. A skip tap IS a
 * gesture, so it wakes the engine through the game's own init(),
 * exactly as its buttons do, and blips if the context came up running.
 ********************************************************************/
(function () {
    var el = document.getElementById('bootSplash');
    if (!el) return;
    var done = false;
    var reduced = false;
    try { reduced = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches); } catch (e) {}

    function engineRunning() {
        try {
            return (typeof sfx !== 'undefined' && sfx && sfx.ctx && sfx.ctx.state === 'running' && typeof sfx.play === 'function');
        } catch (e) { return false; }
    }
    function tryBlip() {
        try { if (engineRunning()) sfx.play('jump'); } catch (e) {}
    }
    // Cold load: silent (no context yet). Warm context: power-on blip.
    tryBlip();

    function removeNode() {
        try { if (el && el.parentNode) el.parentNode.removeChild(el); } catch (e) {}
        el = null;
    }
    var pendingPlaylist = [];
    loadVideoManifest().then(function (m) {
        pendingPlaylist = getIntroPlaylist(m);
        if (typeof window !== 'undefined') {
            window.gfPlayOpening = function () {
                return pendingPlaylist.length > 0 ? playIntroSequence({ playlist: pendingPlaylist }) : Promise.resolve({ played: 0, skipped: false });
            };
        }
    });
    function finish() {
        if (done) return;
        done = true;
        try { window.removeEventListener('keydown', onKey, true); } catch (e) {}
        if (pendingPlaylist.length > 0 && !reduced) {
            playIntroSequence({ playlist: pendingPlaylist });
        }
        try {
            el.style.animation = 'none'; // hand control from the CSS failsafe to the fade
            el.classList.add('splash-out');
        } catch (e) { removeNode(); return; }
        setTimeout(removeNode, 550);
    }
    function onKey() { finish(); }
    el.addEventListener('pointerdown', function () {
        try { if (typeof sfx !== 'undefined' && sfx && typeof sfx.init === 'function') sfx.init(); } catch (e) {}
        tryBlip();
        finish();
    });
    window.addEventListener('keydown', onKey, true);
    setTimeout(finish, reduced ? 1000 : 1950);
    // Absolute backstop: whatever happened above, the splash clears.
    setTimeout(removeNode, reduced ? 2800 : 4200);
})();

}

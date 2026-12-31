import { CHARACTERS } from './data.js';
import { Fighter } from './fighter.js';
import { renderFighterRig } from './arena-renderer.js';
import { GROUND_Y } from './match-session.js';
import { safeGetStorage, safeSetStorage, announceA11y } from './utils.js';

/********************************************************************
 * Goli Fighter — Custom Fighter Forge & Challenger Loader (ESM)
 ********************************************************************/
let _sessionRef = null;
let _showScreenFn = null;
let _onRosterUpdatedFn = null;
let _customFighterApi = null;
const global = window;

(function () {
    'use strict';

    const STORAGE_KEY = 'goli_custom_fighters_v1';

    const WEAPON_LABELS = {
        crank: 'Rickshaw Crank & Chain',
        khunti: 'Khunti Spatula & Lid',
        claws: 'Twin Baagh-Nakh Claws',
        shuttle: 'Badminton Racket',
        mic: 'Dotara & Brass Mic',
        sickle: 'Tea-Garden Sickle',
        dhunuchi: 'Flaming Dhunuchi',
        cane: 'Syndicate Gold Cane',
        tyre: 'Burnt Rubber Tyre',
        ledger: 'Steel Bank Ledger',
        smartwatch: 'Tactical Smartwatch',
        mugur: 'Twin Mugur Clubs'
    };

    const WEIGHT_STATS = {
        nimble: { maxHp: 98, speed: 6.0, dashSpeed: 14.2, jumpForce: 15.8, powerMult: 0.96, range: 3 },
        mid:    { maxHp: 110, speed: 5.3, dashSpeed: 12.4, jumpForce: 15.0, powerMult: 1.05, range: 3 },
        heavy:  { maxHp: 126, speed: 4.3, dashSpeed: 10.4, jumpForce: 13.8, powerMult: 1.18, range: 4 }
    };

    function getQueryParams() {
        try {
            return new URLSearchParams(global.location.search || '');
        } catch (e) {
            return new URLSearchParams();
        }
    }

    function isLocalHost() {
        try {
            const host = global.location.hostname || '';
            return host === 'localhost' || host === '127.0.0.1' || host === '::1';
        } catch (e) {
            return false;
        }
    }

    function isForgeEnabled() {
        const params = getQueryParams();
        return params.get('forge') === '1' || isLocalHost();
    }

    function isPreviewEnabled() {
        const params = getQueryParams();
        return params.get('preview') === '1' || isForgeEnabled();
    }

    function getChallengerSlugFromUrl() {
        const params = getQueryParams();
        const raw = params.get('challenger');
        return raw ? raw.trim().toLowerCase() : '';
    }

    function getP1SlugFromUrl() {
        const params = getQueryParams();
        const raw = params.get('p1');
        return raw ? raw.trim().toLowerCase() : '';
    }

    function isStreamMode() {
        const params = getQueryParams();
        return params.get('stream') === '1';
    }

    function applyStreamMode() {
        if (isStreamMode() && document.body) {
            document.body.classList.add('gf-stream-mode');
        }
    }

    function slugify(text) {
        const cleaned = String(text || '')
            .toLowerCase()
            .replace(/[^a-z0-9]+/g, '-')
            .replace(/^-+|-+$/g, '')
            .slice(0, 40);
        return cleaned || ('fighter-' + Date.now().toString(36));
    }

    function darkenHex(hex, factor) {
        const m = /^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i.exec(String(hex || ''));
        if (!m) return '#7c4a21';
        const f = typeof factor === 'number' ? factor : 0.72;
        const r = Math.max(0, Math.min(255, Math.round(parseInt(m[1], 16) * f)));
        const g = Math.max(0, Math.min(255, Math.round(parseInt(m[2], 16) * f)));
        const b = Math.max(0, Math.min(255, Math.round(parseInt(m[3], 16) * f)));
        return '#' + [r, g, b].map(v => v.toString(16).padStart(2, '0')).join('');
    }

    function normalizeFighterToCharacter(raw) {
        const src = raw || {};
        const name = String(src.name || src.fighter_name || 'Dhaka Challenger').trim().slice(0, 32);
        const slug = slugify(src.slug || name);
        const weightClass = WEIGHT_STATS[src.weightClass || src.weight_class] ? (src.weightClass || src.weight_class) : 'mid';
        const stats = WEIGHT_STATS[weightClass];
        const bodyType = ['athletic', 'stout', 'prowler', 'colossus', 'boss'].includes(src.bodyType || src.body_type)
            ? (src.bodyType || src.body_type)
            : 'athletic';
        const weapon = WEAPON_LABELS[src.weapon] ? src.weapon : 'crank';
        const projType = ['bell', 'chili', 'claw', 'storm', 'raga', 'leaf', 'agni', 'tesla', 'shock'].includes(src.projType || src.proj_type)
            ? (src.projType || src.proj_type)
            : 'shock';
        const skinColor = src.skinColor || src.skin_color || '#c68642';
        const topColor = src.topColor || src.top_color || '#e11d48';
        const bottomColor = src.bottomColor || src.bottom_color || '#0f172a';
        const accentColor = src.accentColor || src.accent_color || '#fbbf24';
        const projColor = src.projColor || src.proj_color || '#38bdf8';
        const specialName = String(src.specialName || src.special_name || 'Goli Strike').trim().slice(0, 42);
        const ultiName = String(src.ultiName || src.ulti_name || (name.toUpperCase() + ' OVERDRIVE')).trim().slice(0, 52);
        const introQuote = String(src.introQuote || src.intro_quote || '"গলিতে দেখা হবে!"').trim().slice(0, 120);
        const banglaName = String(src.banglaName || src.bangla_name || 'চ্যালেঞ্জার').trim().slice(0, 40);
        const tickifyRef = String(src.tickifyRef || src.tickify_ref || '').trim().slice(0, 40);
        const discordHandle = String(src.discordHandle || src.discord_handle || '').trim().slice(0, 40);

        return {
            id: 'custom_' + slug,
            slug,
            isCustom: true,
            name,
            banglaName,
            gender: src.gender === 'F' ? 'F' : 'M',
            title: discordHandle ? `Challenger (${discordHandle})` : 'Dhaka Tournament Challenger',
            origin: tickifyRef ? `Tickify #${tickifyRef}` : 'Dhaka Custom Forge',
            bodyType,
            weightClass,
            speed: stats.speed,
            dashSpeed: stats.dashSpeed,
            jumpForce: stats.jumpForce,
            maxHp: stats.maxHp,
            powerMult: stats.powerMult,
            range: stats.range,
            skinColor,
            skinShadow: src.skinShadow || darkenHex(skinColor, 0.72),
            topColor,
            bottomColor,
            accentColor,
            goldColor: src.goldColor || accentColor,
            passiveName: 'Tournament Spirit (+10% Josh Gain)',
            specialName,
            dirSpecialName: specialName + ' EX',
            dirInputHint: 'Fwd + Special',
            ultiName,
            projType,
            projColor,
            weapon,
            weaponName: WEAPON_LABELS[weapon] || 'Signature Weapon',
            rivalId: 'borobhai',
            rivalBanter: introQuote,
            introQuote,
            quote: introQuote,
            endingTitle: `${name.toUpperCase()} — DHAKA CHAMPION!`,
            endingText: `${name} conquered the 8-stage Dhaka Showdown gauntlet and claimed the Golden Rickshaw Belt!`,
            desc: `Custom ${weightClass} ${bodyType} fighter wielding ${WEAPON_LABELS[weapon] || weapon}.`,
            tickifyRef,
            discordHandle
        };
    }

    function readLocalCustomFighters() {
        try {
            const raw = safeGetStorage(STORAGE_KEY, '[]');
            const arr = JSON.parse(raw || '[]');
            return Array.isArray(arr) ? arr : [];
        } catch (e) {
            return [];
        }
    }

    function writeLocalCustomFighters(list) {
        try {
            const json = JSON.stringify(list);
            return safeSetStorage(STORAGE_KEY, json);
        } catch (e) {
            return false;
        }
    }

    function registerCustomFighter(raw, persistLocal) {
        if (typeof CHARACTERS === 'undefined' || !Array.isArray(CHARACTERS)) return null;
        const charObj = normalizeFighterToCharacter(raw);
        const existingIdx = CHARACTERS.findIndex(c => c.id === charObj.id || (c.slug && c.slug === charObj.slug));
        if (existingIdx >= 0) {
            CHARACTERS[existingIdx] = charObj;
        } else {
            CHARACTERS.push(charObj);
        }

        if (persistLocal) {
            const list = readLocalCustomFighters();
            const lIdx = list.findIndex(item => slugify(item.slug || item.name || item.fighter_name) === charObj.slug);
            const storable = {
                slug: charObj.slug,
                name: charObj.name,
                banglaName: charObj.banglaName,
                gender: charObj.gender,
                bodyType: charObj.bodyType,
                weightClass: charObj.weightClass,
                weapon: charObj.weapon,
                projType: charObj.projType,
                skinColor: charObj.skinColor,
                topColor: charObj.topColor,
                bottomColor: charObj.bottomColor,
                accentColor: charObj.accentColor,
                projColor: charObj.projColor,
                specialName: charObj.specialName,
                ultiName: charObj.ultiName,
                introQuote: charObj.introQuote,
                tickifyRef: charObj.tickifyRef,
                discordHandle: charObj.discordHandle
            };
            if (lIdx >= 0) list[lIdx] = storable;
            else list.push(storable);
            writeLocalCustomFighters(list);
        }

        if (typeof _onRosterUpdatedFn === 'function') {
            _onRosterUpdatedFn();
        }
        return charObj;
    }

    function findFighterIndexBySlug(slug) {
        if (!slug || typeof CHARACTERS === 'undefined') return -1;
        return CHARACTERS.findIndex(c => c.slug === slug || c.id === 'custom_' + slug || c.id === slug);
    }

    function applyP1BySlug(slug) {
        const idx = findFighterIndexBySlug(slug);
        if (idx < 0) return false;
        if (_sessionRef) _sessionRef.setSelection({ p1Index: idx });
        if (typeof _onRosterUpdatedFn === 'function') {
            _onRosterUpdatedFn();
        }
        return true;
    }

    function applyChallengerBySlug(slug) {
        const idx = findFighterIndexBySlug(slug);
        if (idx < 0) return false;
        if (_sessionRef) _sessionRef.setSelection({ p2Index: idx, challengerIndex: idx });
        if (typeof _onRosterUpdatedFn === 'function') {
            _onRosterUpdatedFn();
        }
        const c = CHARACTERS[idx];
        const banner = document.getElementById('challengerBanner');
        if (banner && c) {
            banner.textContent = `⚔️ CHALLENGER LOADED: ${c.name} (${c.banglaName}) — Stage 1 / P2 Rival!`;
            banner.hidden = false;
        }
        if (typeof announceA11y === 'function' && c) {
            announceA11y(`Challenger loaded: ${c.name}`);
        }
        return true;
    }

    async function resolveSlugIntoRoster(slug, applyFn) {
        if (!slug) return;
        if (applyFn(slug)) return;
        const bridge = global.NostalogicBridge;
        if (bridge && typeof bridge.getTournamentFighterBySlug === 'function') {
            try {
                const row = await bridge.getTournamentFighterBySlug(slug);
                if (row) {
                    registerCustomFighter(row, false);
                    applyFn(slug);
                }
            } catch (err) {
                console.warn('[CustomFighter] getTournamentFighterBySlug failed:', err);
            }
        }
    }

    async function hydrateCustomFighters() {
        // 1. Load local custom fighters first
        const localList = readLocalCustomFighters();
        localList.forEach(item => registerCustomFighter(item, false));

        // 2. Load remote tournament fighters from NostalogicBridge (guarded)
        const bridge = global.NostalogicBridge;
        if (bridge && typeof bridge.listTournamentFighters === 'function') {
            try {
                const remoteList = await bridge.listTournamentFighters(50, isPreviewEnabled());
                if (Array.isArray(remoteList)) {
                    remoteList.forEach(row => registerCustomFighter(row, false));
                }
            } catch (err) {
                console.warn('[CustomFighter] listTournamentFighters failed:', err);
            }
        }

        // 3. Resolve ?p1=<slug> and ?challenger=<slug> URL params
        await resolveSlugIntoRoster(getP1SlugFromUrl(), applyP1BySlug);
        await resolveSlugIntoRoster(getChallengerSlugFromUrl(), applyChallengerBySlug);
    }

    // ---- Forge Modal UI & Live Fighter Rig Preview ----
    function initForgeUI() {
        const forgeAllowed = isForgeEnabled();
        const btnOpen = document.getElementById('btnOpenForge');
        const btnTitleOpen = document.getElementById('btnTitleForge');
        const modal = document.getElementById('forgeModal');

        if (!forgeAllowed) {
            if (btnOpen) btnOpen.style.display = 'none';
            if (btnTitleOpen) btnTitleOpen.style.display = 'none';
            return;
        }
        if (btnOpen) btnOpen.hidden = false;
        if (btnTitleOpen) btnTitleOpen.hidden = false;
        if (!modal) return;
        if (modal.parentElement !== document.body) {
            modal.classList.remove('absolute');
            modal.classList.add('fixed');
            document.body.appendChild(modal);
        }

        const previewCanvas = document.getElementById('forgePreviewCanvas');
        const pctx = previewCanvas ? previewCanvas.getContext('2d') : null;
        let rafId = null;
        let previewTick = 0;
        let previewPose = 'idle';

        const fields = {
            name: document.getElementById('forgeName'),
            banglaName: document.getElementById('forgeBanglaName'),
            slug: document.getElementById('forgeSlug'),
            gender: document.getElementById('forgeGender'),
            bodyType: document.getElementById('forgeBodyType'),
            weightClass: document.getElementById('forgeWeightClass'),
            weapon: document.getElementById('forgeWeapon'),
            projType: document.getElementById('forgeProjType'),
            skinColor: document.getElementById('forgeSkinColor'),
            topColor: document.getElementById('forgeTopColor'),
            bottomColor: document.getElementById('forgeBottomColor'),
            accentColor: document.getElementById('forgeAccentColor'),
            projColor: document.getElementById('forgeProjColor'),
            specialName: document.getElementById('forgeSpecialName'),
            ultiName: document.getElementById('forgeUltiName'),
            introQuote: document.getElementById('forgeIntroQuote'),
            tickifyRef: document.getElementById('forgeTickifyRef'),
            discordHandle: document.getElementById('forgeDiscordHandle')
        };
        const statusEl = document.getElementById('forgeStatusMsg');
        const jsonBox = document.getElementById('forgeJsonBox');

        function readDraft() {
            return normalizeFighterToCharacter({
                name: fields.name ? fields.name.value : 'Dhaka Challenger',
                banglaName: fields.banglaName ? fields.banglaName.value : 'চ্যালেঞ্জার',
                slug: fields.slug && fields.slug.value.trim() ? fields.slug.value.trim() : undefined,
                gender: fields.gender ? fields.gender.value : 'M',
                bodyType: fields.bodyType ? fields.bodyType.value : 'athletic',
                weightClass: fields.weightClass ? fields.weightClass.value : 'mid',
                weapon: fields.weapon ? fields.weapon.value : 'crank',
                projType: fields.projType ? fields.projType.value : 'shock',
                skinColor: fields.skinColor ? fields.skinColor.value : '#c68642',
                topColor: fields.topColor ? fields.topColor.value : '#e11d48',
                bottomColor: fields.bottomColor ? fields.bottomColor.value : '#0f172a',
                accentColor: fields.accentColor ? fields.accentColor.value : '#fbbf24',
                projColor: fields.projColor ? fields.projColor.value : '#38bdf8',
                specialName: fields.specialName ? fields.specialName.value : 'Goli Strike',
                ultiName: fields.ultiName ? fields.ultiName.value : '',
                introQuote: fields.introQuote ? fields.introQuote.value : '"গলিতে দেখা হবে!"',
                tickifyRef: fields.tickifyRef ? fields.tickifyRef.value : '',
                discordHandle: fields.discordHandle ? fields.discordHandle.value : ''
            });
        }

        function writeDraftToForm(raw) {
            const c = normalizeFighterToCharacter(raw);
            if (fields.name) fields.name.value = c.name;
            if (fields.banglaName) fields.banglaName.value = c.banglaName;
            if (fields.slug) fields.slug.value = c.slug;
            if (fields.gender) fields.gender.value = c.gender;
            if (fields.bodyType) fields.bodyType.value = c.bodyType;
            if (fields.weightClass) fields.weightClass.value = c.weightClass;
            if (fields.weapon) fields.weapon.value = c.weapon;
            if (fields.projType) fields.projType.value = c.projType;
            if (fields.skinColor) fields.skinColor.value = c.skinColor;
            if (fields.topColor) fields.topColor.value = c.topColor;
            if (fields.bottomColor) fields.bottomColor.value = c.bottomColor;
            if (fields.accentColor) fields.accentColor.value = c.accentColor;
            if (fields.projColor) fields.projColor.value = c.projColor;
            if (fields.specialName) fields.specialName.value = c.specialName;
            if (fields.ultiName) fields.ultiName.value = c.ultiName;
            if (fields.introQuote) fields.introQuote.value = c.introQuote;
            if (fields.tickifyRef) fields.tickifyRef.value = c.tickifyRef;
            if (fields.discordHandle) fields.discordHandle.value = c.discordHandle;
        }

        function renderPreviewLoop() {
            if (modal.classList.contains('hidden')) {
                rafId = null;
                return;
            }
            if (pctx && typeof Fighter === 'function') {
                const W = previewCanvas.width;
                const H = previewCanvas.height;
                pctx.clearRect(0, 0, W, H);

                const bgGrad = pctx.createLinearGradient(0, 0, 0, H);
                bgGrad.addColorStop(0, '#0f172a');
                bgGrad.addColorStop(1, '#1e1b4b');
                pctx.fillStyle = bgGrad;
                pctx.fillRect(0, 0, W, H);

                pctx.fillStyle = 'rgba(251, 191, 36, 0.14)';
                pctx.fillRect(0, H - 36, W, 36);

                const draft = readDraft();
                try {
                    const f = new Fighter(1, draft, 480, 1, _sessionRef);
                    f.josh = 0;
                    f.height = 400;
                    f.state = previewPose;
                    f.animTick = previewTick;
                    f.stateTimer = (previewTick % 40) + 1;
                    pctx.save();
                    const scale = 1.15;
                    pctx.scale(scale, scale);
                    pctx.translate((W / 2) / scale - 480, (H - 34) / scale - GROUND_Y);
                    renderFighterRig(pctx, f, { GROUND_Y, matchState: 'FIGHT', gameMode: '1P', showHitboxes: false });
                    pctx.restore();
                } catch (e) {}
            }
            previewTick++;
            rafId = global.requestAnimationFrame(renderPreviewLoop);
        }

        function openForge() {
            modal.classList.remove('hidden');
            if (!rafId) renderPreviewLoop();
        }

        function closeForge() {
            modal.classList.add('hidden');
            if (rafId) {
                global.cancelAnimationFrame(rafId);
                rafId = null;
            }
        }

        if (btnOpen) btnOpen.addEventListener('click', openForge);
        if (btnTitleOpen) btnTitleOpen.addEventListener('click', openForge);
        const btnClose = document.getElementById('btnCloseForge');
        if (btnClose) btnClose.addEventListener('click', closeForge);

        document.querySelectorAll('[data-forge-pose]').forEach(btn => {
            btn.addEventListener('click', () => {
                previewPose = btn.getAttribute('data-forge-pose') || 'idle';
                document.querySelectorAll('[data-forge-pose]').forEach(b => b.classList.toggle('is-active', b === btn));
            });
        });

        const btnSave = document.getElementById('btnForgeSave');
        if (btnSave) {
            btnSave.addEventListener('click', async () => {
                const draft = readDraft();
                const registered = registerCustomFighter(draft, true);
                if (statusEl) {
                    statusEl.textContent = `Saved locally as ?challenger=${registered.slug}. Syncing to Nostalogic...`;
                }

                const bridge = global.NostalogicBridge;
                if (bridge && typeof bridge.saveTournamentFighter === 'function') {
                    try {
                        const res = await bridge.saveTournamentFighter({
                            slug: registered.slug,
                            fighter_name: registered.name,
                            bangla_name: registered.banglaName,
                            tickify_ref: registered.tickifyRef || null,
                            discord_handle: registered.discordHandle || null,
                            body_type: registered.bodyType,
                            weight_class: registered.weightClass,
                            weapon: registered.weapon,
                            skin_color: registered.skinColor,
                            top_color: registered.topColor,
                            bottom_color: registered.bottomColor,
                            accent_color: registered.accentColor,
                            proj_color: registered.projColor,
                            special_name: registered.specialName,
                            ulti_name: registered.ultiName,
                            intro_quote: registered.introQuote
                        });
                        if (statusEl) {
                            statusEl.textContent = res && res.saved
                                ? `✅ Synced! Share link: ?challenger=${registered.slug}`
                                : `💾 Saved locally (sign in for cloud sync). Link: ?challenger=${registered.slug}`;
                        }
                    } catch (err) {
                        if (statusEl) {
                            statusEl.textContent = `💾 Saved locally (cloud sync skipped: ${err.message}).`;
                        }
                    }
                } else if (statusEl) {
                    statusEl.textContent = `💾 Saved locally! Challenger link: ?challenger=${registered.slug}`;
                }
            });
        }

        const btnExport = document.getElementById('btnForgeExport');
        if (btnExport) {
            btnExport.addEventListener('click', async () => {
                const draft = readDraft();
                const payload = {
                    slug: draft.slug,
                    fighter_name: draft.name,
                    bangla_name: draft.banglaName,
                    gender: draft.gender,
                    body_type: draft.bodyType,
                    weight_class: draft.weightClass,
                    weapon: draft.weapon,
                    proj_type: draft.projType,
                    skin_color: draft.skinColor,
                    top_color: draft.topColor,
                    bottom_color: draft.bottomColor,
                    accent_color: draft.accentColor,
                    proj_color: draft.projColor,
                    special_name: draft.specialName,
                    ulti_name: draft.ultiName,
                    intro_quote: draft.introQuote,
                    tickify_ref: draft.tickifyRef,
                    discord_handle: draft.discordHandle
                };
                const jsonStr = JSON.stringify(payload, null, 2);
                if (jsonBox) {
                    jsonBox.value = jsonStr;
                    jsonBox.hidden = false;
                }
                try {
                    if (navigator.clipboard && navigator.clipboard.writeText) {
                        await navigator.clipboard.writeText(jsonStr);
                        if (statusEl) statusEl.textContent = '📋 Copied Fighter JSON config to clipboard!';
                        return;
                    }
                } catch (e) {}
                if (statusEl) statusEl.textContent = 'JSON generated below — copy manually.';
            });
        }

        const btnImport = document.getElementById('btnForgeImport');
        if (btnImport) {
            btnImport.addEventListener('click', () => {
                if (!jsonBox) return;
                if (jsonBox.hidden) {
                    jsonBox.hidden = false;
                    jsonBox.placeholder = 'Paste fighter JSON here, then click IMPORT JSON again...';
                    if (statusEl) statusEl.textContent = 'Paste JSON into the box below and click IMPORT JSON again.';
                    return;
                }
                try {
                    const parsed = JSON.parse(jsonBox.value);
                    writeDraftToForm(parsed);
                    if (statusEl) statusEl.textContent = '✅ Imported JSON into Forge!';
                } catch (err) {
                    if (statusEl) statusEl.textContent = '❌ Invalid JSON: ' + err.message;
                }
            });
        }

        const btnTest = document.getElementById('btnForgeTest');
        if (btnTest) {
            btnTest.addEventListener('click', () => {
                const draft = readDraft();
                const registered = registerCustomFighter(draft, true);
                const idx = CHARACTERS.findIndex(c => c.id === registered.id);
                if (idx >= 0 && _sessionRef) {
                    _sessionRef.setSelection({ p1Index: idx });
                }
                closeForge();
                if (typeof _showScreenFn === 'function') {
                    _showScreenFn('select');
                }
            });
        }
    }

    _customFighterApi = {
        initCustomFighter({ session, showScreen, onRosterUpdated } = {}) {
            _sessionRef = session || null;
            _showScreenFn = showScreen || null;
            _onRosterUpdatedFn = onRosterUpdated || null;
            applyStreamMode();
            initForgeUI();
            hydrateCustomFighters();
        },
        isForgeEnabled,
        isPreviewEnabled,
        isStreamMode,
        getChallengerSlugFromUrl,
        getP1SlugFromUrl,
        normalizeFighterToCharacter,
        registerCustomFighter,
        applyP1BySlug,
        applyChallengerBySlug,
        hydrateCustomFighters
    };
})();

export function initCustomFighter(ctx) {
    return _customFighterApi.initCustomFighter(ctx);
}
export { _customFighterApi as customFighterApi };

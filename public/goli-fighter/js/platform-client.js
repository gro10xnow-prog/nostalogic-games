/********************************************************************
 * Goli Fighter — GoliPlatformClient (Deep Platform & Bridge Seam)
 * Pure ESM with injectable bridge/host hooks so Node Vitest tests run
 * without DOM mocks. Single writer for Won credits, leaderboard, and
 * tournament fighter cloud sync.
 ********************************************************************/

import { getDhakaStreetRank } from './match-session.js';

export const RANK_ORDER = Object.freeze({
    S: 6,
    A: 5,
    B: 4,
    C: 3,
    D: 2,
    E: 1,
    ROOKIE: 0
});

const MODE_MAP = Object.freeze({
    '1p': 'vs',
    vs: 'vs',
    arcade: 'arcade',
    tournament: 'tournament',
    '2p': '2p',
    daily: 'daily'
});

export function pickBestStreetRank(rankA, rankB) {
    const a = String(rankA || '').trim().toUpperCase();
    const b = String(rankB || '').trim().toUpperCase();
    const scoreA = Object.prototype.hasOwnProperty.call(RANK_ORDER, a) ? RANK_ORDER[a] : -1;
    const scoreB = Object.prototype.hasOwnProperty.call(RANK_ORDER, b) ? RANK_ORDER[b] : -1;
    if (scoreA < 0 && scoreB < 0) return 'E';
    return scoreA >= scoreB ? a : b;
}

export function normalizePlatformMode(mode) {
    const key = String(mode || '').trim().toLowerCase();
    return Object.prototype.hasOwnProperty.call(MODE_MAP, key) ? MODE_MAP[key] : null;
}

export function computeMatchCredits(info) {
    if (!info || !normalizePlatformMode(info.mode)) return 0;
    if (info.state === 'ARCADE_ENDING') return 50;
    if (info.state === 'STAGE_CLEAR') return 10;
    if (info.state === 'MATCH_OVER' && info.p1Won) return 15;
    return 0;
}

export function createGoliPlatformClient(options = {}) {
    const resolveBridge = () => {
        if (Object.prototype.hasOwnProperty.call(options, 'bridge')) {
            return options.bridge || null;
        }
        return typeof window !== 'undefined' ? (window.NostalogicBridge || null) : null;
    };
    const getSavedBestRank = typeof options.getSavedBestRank === 'function' ? options.getSavedBestRank : () => null;
    const nowFn = typeof options.now === 'function' ? options.now : () => Date.now();
    const claimedKeys = new Set();

    function emitHostEvent(type, payload) {
        try {
            const bridge = resolveBridge();
            if (bridge && typeof bridge.emitHostEvent === 'function') {
                bridge.emitHostEvent(type, payload);
                return true;
            }
            if (typeof options.postMessage === 'function') {
                options.postMessage({ source: 'nostalogic-game', type, payload }, options.locationOrigin || '*');
                return true;
            }
            if (typeof window !== 'undefined' && window.parent && window.parent !== window) {
                window.parent.postMessage({ source: 'nostalogic-game', type, payload }, window.location.origin);
                return true;
            }
        } catch {
            // Ignore cross-origin postMessage restrictions
        }
        return false;
    }

    async function getAuthStatus() {
        const bridge = resolveBridge();
        if (!bridge) {
            return { signedIn: false, shortName: 'GUEST', wonCredits: null };
        }
        const session = typeof bridge.getSession === 'function' ? bridge.getSession() : null;
        if (!session || !session.user) {
            return { signedIn: false, shortName: 'GUEST', wonCredits: null };
        }
        const email = session.user.email || 'PLAYER';
        const shortName = email.split('@')[0].slice(0, 14).toUpperCase();
        let wonCredits = null;
        if (typeof bridge.getBalance === 'function') {
            try {
                const bal = await bridge.getBalance();
                if (typeof bal === 'number') wonCredits = bal;
                else if (bal && typeof bal.total_credits === 'number') wonCredits = bal.total_credits;
                else if (bal && typeof bal.won_credits === 'number') wonCredits = bal.won_credits;
            } catch {
                wonCredits = null;
            }
        }
        return { signedIn: true, shortName, wonCredits };
    }

    async function reportMatchComplete(info) {
        if (!info) {
            return { signedIn: false, skipped: true, reason: 'invalid_info', awarded: 0, leaderboardUpdated: false };
        }
        const normalizedMode = normalizePlatformMode(info.mode);
        if (!normalizedMode) {
            return { signedIn: false, skipped: true, reason: 'non_competitive_mode', awarded: 0, leaderboardUpdated: false };
        }
        const bridge = resolveBridge();
        if (!bridge) {
            return { signedIn: false, skipped: true, reason: 'no_bridge', awarded: 0, leaderboardUpdated: false };
        }
        if (typeof bridge.getSession === 'function') {
            const session = bridge.getSession();
            if (!session || !session.user) {
                return { signedIn: false, skipped: false, awarded: 0, leaderboardUpdated: false };
            }
        }

        const stageNum = info.stageNum || 1;
        const matchKey = `gf_${normalizedMode}_${info.state}_s${stageNum}_${Math.floor(nowFn() / 5000)}`;
        if (claimedKeys.has(matchKey)) {
            return { signedIn: true, skipped: true, reason: 'duplicate', awarded: 0, leaderboardUpdated: false };
        }
        claimedKeys.add(matchKey);

        const score = Math.max(0, Math.floor(Number(info.score) || 0));
        const matchGrade = getDhakaStreetRank(score).grade;
        const bestRank = pickBestStreetRank(getSavedBestRank(), matchGrade);
        const credits = computeMatchCredits(info);
        const arcadeClear = info.state === 'ARCADE_ENDING';
        const won = !!info.p1Won;
        const durationMs = Math.max(4000, Math.floor(Number(info.durationMs) || 5000));

        let awarded = 0;
        let source = null;
        let error = null;
        let edgeWroteLeaderboard = false;
        let leaderboardUpdated = false;

        const rawRoom = String(info.roomCode || info.room_code || '').trim().toUpperCase();
        const roomCode = /^[A-Z0-9]{4,6}$/.test(rawRoom) ? rawRoom : null;

        if (credits > 0) {
            try {
                if (typeof bridge.claimValidatedReward === 'function') {
                    const res = await bridge.claimValidatedReward('goli-fighter', {
                        matchKey,
                        mode: normalizedMode,
                        stage: stageNum,
                        score,
                        won,
                        credits,
                        street_rank: bestRank,
                        arcade_clear: arcadeClear,
                        duration_ms: durationMs,
                        ...(roomCode ? { room_code: roomCode } : {})
                    });
                    awarded = Number(res && res.awarded) || 0;
                    source = (res && res.source) || 'rpc';
                    error = (res && res.error) || null;
                    if (source === 'edge' && !error) {
                        edgeWroteLeaderboard = true;
                        leaderboardUpdated = true;
                    }
                } else if (typeof bridge.claimReward === 'function') {
                    const res = await bridge.claimReward('goli-fighter', credits, matchKey, null, {
                        mode: normalizedMode,
                        stage: stageNum,
                        state: info.state,
                        score
                    });
                    awarded = Number(res && res.awarded) || 0;
                    source = 'rpc';
                    error = (res && res.error) || null;
                }
            } catch (err) {
                error = err && err.message ? err.message : 'Reward claim failed';
            }
        }

        // Edge-first single-writer: write leaderboard client-side only if Edge didn't already write it
        if (!edgeWroteLeaderboard && typeof bridge.submitLeaderboardScore === 'function' && (credits > 0 || score > 0)) {
            try {
                const lbRes = await bridge.submitLeaderboardScore('goli-fighter', {
                    score,
                    street_rank: bestRank,
                    arcade_clear: arcadeClear,
                    won
                });
                leaderboardUpdated = !!(lbRes && lbRes.submitted);
            } catch (err) {
                if (!error) error = err && err.message ? err.message : 'Leaderboard update failed';
            }
        }

        if (awarded > 0) {
            emitHostEvent('WALLET_DELTA', { delta: awarded, gameId: 'goli-fighter', state: info.state });
        }

        return {
            signedIn: true,
            skipped: false,
            awarded,
            source,
            leaderboardUpdated,
            bestRank,
            mode: normalizedMode,
            matchKey,
            error
        };
    }

    async function getLeaderboard(limit = 20) {
        const bridge = resolveBridge();
        if (!bridge || typeof bridge.getLeaderboard !== 'function') {
            return { ok: false, rows: [], offline: true, error: 'Bridge unavailable' };
        }
        try {
            const rows = await bridge.getLeaderboard('goli-fighter', limit, { throwOnError: true });
            return {
                ok: true,
                rows: Array.isArray(rows) ? rows : [],
                offline: false,
                error: null
            };
        } catch (err) {
            return {
                ok: false,
                rows: [],
                offline: true,
                error: err && err.message ? err.message : 'Leaderboard unavailable'
            };
        }
    }

    async function listTournamentFighters(limit = 50, includePending = false) {
        const bridge = resolveBridge();
        if (!bridge || typeof bridge.listTournamentFighters !== 'function') {
            return [];
        }
        try {
            const rows = await bridge.listTournamentFighters(limit, includePending);
            return Array.isArray(rows) ? rows : [];
        } catch {
            return [];
        }
    }

    async function getTournamentFighterBySlug(slug) {
        const bridge = resolveBridge();
        if (!bridge || typeof bridge.getTournamentFighterBySlug !== 'function') {
            return null;
        }
        try {
            return await bridge.getTournamentFighterBySlug(slug);
        } catch {
            return null;
        }
    }

    async function saveTournamentFighter(payload) {
        const bridge = resolveBridge();
        if (!bridge || typeof bridge.saveTournamentFighter !== 'function') {
            return { saved: false, signedIn: false, unavailable: true };
        }
        try {
            return await bridge.saveTournamentFighter(payload);
        } catch (err) {
            return {
                saved: false,
                signedIn: true,
                error: err && err.message ? err.message : 'Sync failed'
            };
        }
    }

    return {
        emitHostEvent,
        getAuthStatus,
        reportMatchComplete,
        getLeaderboard,
        listTournamentFighters,
        getTournamentFighterBySlug,
        saveTournamentFighter
    };
}

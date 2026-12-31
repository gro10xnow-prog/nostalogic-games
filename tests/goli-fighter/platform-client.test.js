import fs from 'node:fs';
import path from 'node:path';
import { describe, it, expect, vi } from 'vitest';
import {
    RANK_ORDER,
    pickBestStreetRank,
    normalizePlatformMode,
    computeMatchCredits,
    createGoliPlatformClient
} from '../../public/goli-fighter/js/platform-client.js';

function createMockBridge(overrides = {}) {
    return {
        getSession: vi.fn(() => ({ user: { id: 'u1', email: 'ostaad@nostalogic.games' } })),
        getBalance: vi.fn(async () => ({ total_credits: 120, won_credits: 40 })),
        claimValidatedReward: vi.fn(async () => ({ awarded: 15, source: 'edge' })),
        claimReward: vi.fn(async () => ({ awarded: 15, source: 'rpc' })),
        submitLeaderboardScore: vi.fn(async () => ({ submitted: true })),
        getLeaderboard: vi.fn(async () => []),
        emitHostEvent: vi.fn(() => true),
        listTournamentFighters: vi.fn(async () => []),
        getTournamentFighterBySlug: vi.fn(async () => null),
        saveTournamentFighter: vi.fn(async () => ({ saved: true })),
        ...overrides
    };
}

describe('GoliPlatformClient (pure Node unit tests)', () => {
    it('1. normalizes competitive modes and skips non-competitive modes', () => {
        expect(normalizePlatformMode('1P')).toBe('vs');
        expect(normalizePlatformMode('1p')).toBe('vs');
        expect(normalizePlatformMode('VS')).toBe('vs');
        expect(normalizePlatformMode('ARCADE')).toBe('arcade');
        expect(normalizePlatformMode('TOURNAMENT')).toBe('tournament');
        expect(normalizePlatformMode('2P')).toBe('2p');
        expect(normalizePlatformMode('DAILY')).toBe('daily');
        expect(normalizePlatformMode('TRAINING')).toBeNull();
        expect(normalizePlatformMode('BONUS')).toBeNull();
        expect(normalizePlatformMode('UNKNOWN')).toBeNull();

        expect(computeMatchCredits({ mode: '1P', state: 'MATCH_OVER', p1Won: true })).toBe(15);
        expect(computeMatchCredits({ mode: 'ARCADE', state: 'STAGE_CLEAR', p1Won: true })).toBe(10);
        expect(computeMatchCredits({ mode: 'ARCADE', state: 'ARCADE_ENDING', p1Won: true })).toBe(50);
        expect(computeMatchCredits({ mode: 'TRAINING', state: 'MATCH_OVER', p1Won: true })).toBe(0);
    });

    it('2. keeps street rank strictly monotonic (never downgrades S to E)', () => {
        expect(RANK_ORDER.S).toBeGreaterThan(RANK_ORDER.A);
        expect(pickBestStreetRank('S', 'E')).toBe('S');
        expect(pickBestStreetRank('E', 'S')).toBe('S');
        expect(pickBestStreetRank('ROOKIE', 'D')).toBe('D');
        expect(pickBestStreetRank('B', 'ROOKIE')).toBe('B');
        expect(pickBestStreetRank('', null)).toBe('E');
        expect(pickBestStreetRank('a', 'c')).toBe('A');
    });

    it('3. maps 1P win to mode "vs", awards 15 credits, and emits WALLET_DELTA', async () => {
        const bridge = createMockBridge();
        const client = createGoliPlatformClient({
            bridge,
            getSavedBestRank: () => 'A',
            now: () => 10_000
        });

        const res = await client.reportMatchComplete({
            mode: '1P',
            state: 'MATCH_OVER',
            stageNum: 1,
            score: 5000,
            p1Won: true,
            durationMs: 12000
        });

        expect(res.mode).toBe('vs');
        expect(res.awarded).toBe(15);
        expect(bridge.claimValidatedReward).toHaveBeenCalledTimes(1);
        const callPayload = bridge.claimValidatedReward.mock.calls[0][1];
        expect(callPayload.mode).toBe('vs');
        expect(callPayload.credits).toBe(15);
        expect(callPayload.street_rank).toBe('A');
        expect(callPayload.duration_ms).toBe(12000);
        expect(bridge.emitHostEvent).toHaveBeenCalledWith('WALLET_DELTA', {
            delta: 15,
            gameId: 'goli-fighter',
            state: 'MATCH_OVER'
        });
    });

    it('4. prevents double leaderboard counts when Edge succeeds (single-writer)', async () => {
        const bridge = createMockBridge({
            claimValidatedReward: vi.fn(async () => ({ awarded: 50, source: 'edge' }))
        });
        const client = createGoliPlatformClient({ bridge, now: () => 20_000 });

        const res = await client.reportMatchComplete({
            mode: 'ARCADE',
            state: 'ARCADE_ENDING',
            stageNum: 8,
            score: 29000,
            p1Won: true,
            durationMs: 90000
        });

        expect(res.awarded).toBe(50);
        expect(res.leaderboardUpdated).toBe(true);
        expect(bridge.claimValidatedReward).toHaveBeenCalledTimes(1);
        expect(bridge.submitLeaderboardScore).toHaveBeenCalledTimes(0);
    });

    it('5. falls back to submitLeaderboardScore exactly once on RPC fallback or score-only loss', async () => {
        // RPC fallback case
        const rpcBridge = createMockBridge({
            claimValidatedReward: vi.fn(async () => ({ awarded: 15, source: 'rpc' }))
        });
        const rpcClient = createGoliPlatformClient({
            bridge: rpcBridge,
            getSavedBestRank: () => 'S',
            now: () => 30_000
        });
        await rpcClient.reportMatchComplete({
            mode: '1P',
            state: 'MATCH_OVER',
            stageNum: 1,
            score: 2000,
            p1Won: true,
            durationMs: 10000
        });
        expect(rpcBridge.submitLeaderboardScore).toHaveBeenCalledTimes(1);
        expect(rpcBridge.submitLeaderboardScore.mock.calls[0][1].street_rank).toBe('S');

        // Score-only loss case (credits === 0, score > 0)
        const lossBridge = createMockBridge();
        const lossClient = createGoliPlatformClient({
            bridge: lossBridge,
            getSavedBestRank: () => 'B',
            now: () => 40_000
        });
        const lossRes = await lossClient.reportMatchComplete({
            mode: 'TOURNAMENT',
            state: 'MATCH_OVER',
            stageNum: 4,
            score: 8500,
            p1Won: false,
            durationMs: 25000
        });
        expect(lossRes.awarded).toBe(0);
        expect(lossBridge.claimValidatedReward).toHaveBeenCalledTimes(0);
        expect(lossBridge.submitLeaderboardScore).toHaveBeenCalledTimes(1);
        expect(lossBridge.submitLeaderboardScore.mock.calls[0][1]).toEqual({
            score: 8500,
            street_rank: 'B',
            arcade_clear: false,
            won: false
        });
    });

    it('6. deduplicates duplicate matchComplete events and skips TRAINING / BONUS / guests', async () => {
        const bridge = createMockBridge();
        const client = createGoliPlatformClient({ bridge, now: () => 50_000 });

        const info = { mode: 'ARCADE', state: 'STAGE_CLEAR', stageNum: 2, score: 4000, p1Won: true, durationMs: 10000 };
        const first = await client.reportMatchComplete(info);
        const dup = await client.reportMatchComplete(info);
        expect(first.skipped).toBe(false);
        expect(dup.skipped).toBe(true);
        expect(dup.reason).toBe('duplicate');
        expect(bridge.claimValidatedReward).toHaveBeenCalledTimes(1);

        const tr = await client.reportMatchComplete({ mode: 'TRAINING', state: 'MATCH_OVER', p1Won: true, score: 5000 });
        const bn = await client.reportMatchComplete({ mode: 'BONUS', state: 'MATCH_OVER', p1Won: true, score: 9000 });
        expect(tr.skipped).toBe(true);
        expect(bn.skipped).toBe(true);
        expect(bridge.claimValidatedReward).toHaveBeenCalledTimes(1);

        const guestBridge = createMockBridge({ getSession: vi.fn(() => null) });
        const guestClient = createGoliPlatformClient({ bridge: guestBridge });
        const guestRes = await guestClient.reportMatchComplete({ mode: '1P', state: 'MATCH_OVER', p1Won: true, score: 5000 });
        expect(guestRes.signedIn).toBe(false);
        expect(guestBridge.claimValidatedReward).toHaveBeenCalledTimes(0);
        expect(guestBridge.submitLeaderboardScore).toHaveBeenCalledTimes(0);
    });

    it('7. distinguishes offline network errors from genuine empty leaderboards', async () => {
        const offlineBridge = createMockBridge({
            getLeaderboard: vi.fn(async () => {
                throw new Error('ERR_NAME_NOT_RESOLVED');
            })
        });
        const offlineClient = createGoliPlatformClient({ bridge: offlineBridge });
        const offRes = await offlineClient.getLeaderboard(20);
        expect(offRes.ok).toBe(false);
        expect(offRes.offline).toBe(true);
        expect(offRes.rows).toEqual([]);
        expect(offlineBridge.getLeaderboard).toHaveBeenCalledWith('goli-fighter', 20, { throwOnError: true });

        const emptyBridge = createMockBridge({ getLeaderboard: vi.fn(async () => []) });
        const emptyClient = createGoliPlatformClient({ bridge: emptyBridge });
        const empRes = await emptyClient.getLeaderboard(20);
        expect(empRes.ok).toBe(true);
        expect(empRes.offline).toBe(false);
        expect(empRes.rows).toEqual([]);
    });

    it('8. keeps main.js, ui.js, and custom-fighter.js free of raw NostalogicBridge references', () => {
        for (const file of ['main.js', 'ui.js', 'custom-fighter.js']) {
            const p = path.resolve(process.cwd(), 'public/goli-fighter/js', file);
            const src = fs.readFileSync(p, 'utf8');
            expect(src.includes('NostalogicBridge')).toBe(false);
        }
    });
});

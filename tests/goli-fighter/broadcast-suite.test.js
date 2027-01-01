import { describe, it, expect } from 'vitest';
import {
    createBroadcastStore,
    EVENT_PRESETS,
    STORAGE_KEY
} from '../../public/goli-fighter/js/broadcast-studio.js';
import { formatShareCardMeta } from '../../public/goli-fighter/js/share-card.js';

function createMemoryStorage() {
    const map = new Map();
    return {
        getItem: (k) => (map.has(k) ? map.get(k) : null),
        setItem: (k, v) => map.set(k, String(v)),
        clear: () => map.clear()
    };
}

describe('Phase B — Creator & Tournament Broadcast Suite', () => {
    it('1. parses OBS URL query presets cleanly', () => {
        const store = createBroadcastStore({
            search: '?stream=1&p1name=AYMAN+SADIQ&p2name=TAHSAN&ft=3&preset=bkash&event=BKASH+SHOWDOWN&cam=br&camguide=1&guide=0'
        });
        expect(store.getState()).toEqual({
            streamMode: true,
            p1Tag: 'AYMAN SADIQ',
            p2Tag: 'TAHSAN',
            seriesTarget: 3,
            p1Wins: 0,
            p2Wins: 0,
            eventPreset: 'bkash',
            eventLabel: 'BKASH SHOWDOWN',
            camCorner: 'br',
            showCamGuide: true,
            hideGuide: true
        });
    });

    it('2. persists creator prefs in localStorage without auto-hijacking into stream mode on plain load', () => {
        const storage = createMemoryStorage();
        const s1 = createBroadcastStore({ storage });
        s1.update({
            streamMode: true,
            showCamGuide: true,
            p1Tag: 'PLAYER ONE',
            eventPreset: 'inception',
            camCorner: 'tr',
            seriesTarget: 2
        });
        expect(storage.getItem(STORAGE_KEY)).toBeTruthy();

        const s2 = createBroadcastStore({ storage });
        expect(s2.getState()).toMatchObject({
            streamMode: false,
            showCamGuide: false,
            p1Tag: 'PLAYER ONE',
            eventPreset: 'inception',
            eventLabel: EVENT_PRESETS.inception.label,
            camCorner: 'tr',
            seriesTarget: 2
        });
    });

    it('3. auto-tracks FT2/FT3 match wins and detects series champion', () => {
        const store = createBroadcastStore();
        store.update({ seriesTarget: 2 });

        expect(store.recordMatchResult({ p1Won: true, p2Won: false })).toEqual({
            p1Wins: 1, p2Wins: 0, champion: null
        });
        expect(store.recordMatchResult({ p1Won: false, p2Won: true })).toEqual({
            p1Wins: 1, p2Wins: 1, champion: null
        });
        expect(store.recordMatchResult({ p1Won: true, p2Won: false })).toEqual({
            p1Wins: 2, p2Wins: 1, champion: 1
        });
        expect(store.getSeriesChampion()).toBe(1);
    });

    it('4. clamps manual adjustWins and clears wins on resetSeries', () => {
        const store = createBroadcastStore();
        store.update({ seriesTarget: 3 });
        store.adjustWins(1, -5);
        expect(store.getState().p1Wins).toBe(0);
        store.adjustWins(2, 2);
        expect(store.getState().p2Wins).toBe(2);
        store.resetSeries();
        expect(store.getState().p1Wins).toBe(0);
        expect(store.getState().p2Wins).toBe(0);
    });

    it('5. round-trips buildObsUrl cleanly into a fresh store', () => {
        const s1 = createBroadcastStore();
        s1.update({
            streamMode: true,
            p1Tag: 'AYMAN',
            p2Tag: 'TAHSAN',
            seriesTarget: 3,
            eventPreset: 'bkash',
            eventLabel: 'BKASH CUP',
            camCorner: 'bl',
            showCamGuide: true,
            hideGuide: true
        });
        const built = s1.buildObsUrl('https://nostalogic.games', '/goli-fighter/');
        const query = built.slice(built.indexOf('?'));
        const s2 = createBroadcastStore({ search: query });
        expect(s2.getState()).toMatchObject({
            streamMode: true,
            p1Tag: 'AYMAN',
            p2Tag: 'TAHSAN',
            seriesTarget: 3,
            eventPreset: 'bkash',
            eventLabel: 'BKASH CUP',
            camCorner: 'bl',
            showCamGuide: true,
            hideGuide: true
        });
    });

    it('6. validates EVENT_PRESETS and safely falls back on unknown preset', () => {
        expect(Object.keys(EVENT_PRESETS)).toEqual(['dhaka', 'bkash', 'inception', 'custom']);
        const store = createBroadcastStore({ search: '?preset=invalid_brand' });
        expect(store.getState().eventPreset).toBe('dhaka');
        expect(store.getState().eventLabel).toBe(EVENT_PRESETS.dhaka.label);
    });

    it('7. sanitizes webcam safe-zone corner values', () => {
        const s = createBroadcastStore({ search: '?cam=tl_bogus' });
        expect(s.getState().camCorner).toBe('off');
        ['bl', 'br', 'tr', 'off'].forEach((corner) => {
            s.update({ camCorner: corner });
            expect(s.getState().camCorner).toBe(corner);
        });
    });

    it('8. formats Share Card metadata with Skill Breakdown pills and broadcast series line', () => {
        const meta = formatShareCardMeta({
            skillStats: { parries: 3, reflects: 2, whiffPunishes: 4, bursts: 1, maxCombo: 5 },
            broadcast: {
                streamMode: true,
                eventPreset: 'bkash',
                eventLabel: 'bKash SHOWDOWN',
                p1Tag: 'AYMAN',
                p2Tag: 'TAHSAN',
                seriesTarget: 3,
                p1Wins: 2,
                p2Wins: 1
            }
        });
        expect(meta.badgeLabel).toBe('BKASH SHOWDOWN');
        expect(meta.badgeBg).toBe(EVENT_PRESETS.bkash.bg);
        expect(meta.seriesLine).toBe('AYMAN 2 - 1 TAHSAN · FT3');
        expect(meta.skillPills).toHaveLength(5);
        expect(meta.skillPills.map((p) => `${p.label}:${p.value}`)).toEqual([
            'PARRIES:3',
            'REFLECTS:2',
            'WHIFF:4',
            'BURSTS:1',
            'MAX COMBO:5'
        ]);
    });

    it('9. resets persisted showCamGuide to false on clean ?stream=1 OBS URL without camguide', () => {
        const storage = createMemoryStorage();
        const s1 = createBroadcastStore({ storage });
        s1.update({ streamMode: true, showCamGuide: true });
        expect(s1.getState().showCamGuide).toBe(true);

        const s2 = createBroadcastStore({ storage, search: '?stream=1&guide=0' });
        expect(s2.getState().streamMode).toBe(true);
        expect(s2.getState().hideGuide).toBe(true);
        expect(s2.getState().showCamGuide).toBe(false);
    });
});

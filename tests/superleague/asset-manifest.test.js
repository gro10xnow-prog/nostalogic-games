import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { describe, it, expect } from 'vitest';

const ROOT = path.resolve('public/superleague');
const IMG_ROOT = path.join(ROOT, 'images');

function loadCanonicalPlayers() {
    const src = fs.readFileSync(path.join(ROOT, 'data/players.js'), 'utf8');
    const ctx = {};
    vm.createContext(ctx);
    vm.runInContext(src + '\n;this.__PLAYERS__ = SUPERLEAGUE_PLAYERS;', ctx);
    return ctx.__PLAYERS__;
}

function getDirSizeBytes(dir) {
    let total = 0;
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
        const full = path.join(dir, entry.name);
        if (entry.isDirectory()) total += getDirSizeBytes(full);
        else total += fs.statSync(full).size;
    }
    return total;
}

describe('The Super League asset manifest & WebP budget', () => {
    it('maps all 180 canonical players to existing .webp renders', async () => {
        const players = loadCanonicalPlayers();
        expect(players.length).toBe(180);
        const { PLAYER_RENDERS } = await import('../../public/superleague/js/config.js');
        const missing = [];
        for (const p of players) {
            const rel = PLAYER_RENDERS[p.name];
            if (!rel || !rel.endsWith('.webp')) {
                missing.push(`${p.name}: ${rel}`);
                continue;
            }
            const full = path.join(IMG_ROOT, 'player-renders', rel);
            if (!fs.existsSync(full)) missing.push(`${p.name}: missing ${rel}`);
        }
        expect(missing).toEqual([]);
    });

    it('maps all 10 clubs, coaches, and stadiums to existing .webp assets', async () => {
        const { INITIAL_CLUBS, STADIUMS, STADIUM_RENDERS, COACH_RENDERS } = await import('../../public/superleague/js/config.js');
        expect(INITIAL_CLUBS.length).toBe(10);
        expect(STADIUMS.length).toBe(10);
        const missing = [];
        for (const c of INITIAL_CLUBS) {
            if (!c.crest.endsWith('.webp') || !fs.existsSync(path.join(ROOT, c.crest.replace(/^\.\//, '')))) {
                missing.push(`crest:${c.id}:${c.crest}`);
            }
            if (!c.coach.endsWith('.webp') || !fs.existsSync(path.join(ROOT, c.coach.replace(/^\.\//, '')))) {
                missing.push(`coach:${c.id}:${c.coach}`);
            }
            if (!COACH_RENDERS[c.id]?.endsWith('.webp')) missing.push(`COACH_RENDERS:${c.id}`);
        }
        for (const s of STADIUMS) {
            const entry = STADIUM_RENDERS[s];
            if (!entry) { missing.push(`stadium:${s}`); continue; }
            for (const key of ['exterior', 'interior']) {
                const rel = entry[key];
                if (!rel?.endsWith('.webp') || !fs.existsSync(path.join(ROOT, rel.replace(/^\.\//, '')))) {
                    missing.push(`stadium:${s}:${key}:${rel}`);
                }
            }
        }
        expect(missing).toEqual([]);
    });

    it('removes oversized source PNGs from asset folders', () => {
        const subdirs = ['player-renders', 'stadiums', 'coaches', 'club-crests'];
        const leftovers = [];
        for (const sub of subdirs) {
            const dir = path.join(IMG_ROOT, sub);
            for (const f of fs.readdirSync(dir)) {
                if (f.toLowerCase().endsWith('.png')) leftovers.push(`${sub}/${f}`);
            }
        }
        expect(leftovers).toEqual([]);
    });

    it('keeps total public/superleague/ disk size <= 15 MB', () => {
        const totalMB = getDirSizeBytes(ROOT) / (1024 * 1024);
        expect(totalMB).toBeLessThanOrEqual(15);
    });
});

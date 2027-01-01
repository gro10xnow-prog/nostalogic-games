import fs from 'node:fs';
import path from 'node:path';
import { describe, it, expect } from 'vitest';
import { CRICKET_PLAYERS } from '../../public/cricket-auction/data/players.js';
import { INITIAL_FRANCHISES, STADIUMS, STADIUM_IMAGE_MAP } from '../../public/cricket-auction/js/config.js';

const ROOT = path.resolve('public/cricket-auction');

function dirBytes(dir) {
    let total = 0;
    for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
        const full = path.join(dir, e.name);
        total += e.isDirectory() ? dirBytes(full) : fs.statSync(full).size;
    }
    return total;
}

describe('Global Cricket Champions League asset manifest', () => {
    it('contains 180 players split 20 WK / 60 BAT / 40 ALL / 60 BOWL across LEGEND & CURRENT eras', () => {
        expect(CRICKET_PLAYERS.length).toBe(180);
        expect(CRICKET_PLAYERS.filter((p) => p.role === 'WK').length).toBe(20);
        expect(CRICKET_PLAYERS.filter((p) => p.role === 'BAT').length).toBe(60);
        expect(CRICKET_PLAYERS.filter((p) => p.role === 'ALL').length).toBe(40);
        expect(CRICKET_PLAYERS.filter((p) => p.role === 'BOWL').length).toBe(60);
        expect(CRICKET_PLAYERS.some((p) => p.era === 'LEGEND')).toBe(true);
        expect(CRICKET_PLAYERS.some((p) => p.era === 'CURRENT')).toBe(true);
    });

    it('has all 10 bespoke crests, 10 stadiums, 10 coaches as .webp and valid drop-in manifest', () => {
        expect(INITIAL_FRANCHISES.length).toBe(10);
        expect(STADIUMS.length).toBe(10);
        const missing = [];
        for (const f of INITIAL_FRANCHISES) {
            if (!fs.existsSync(path.join(ROOT, f.crest.replace(/^\.\//, '')))) missing.push(f.crest);
            if (!fs.existsSync(path.join(ROOT, f.coach.replace(/^\.\//, '')))) missing.push(f.coach);
            const st = STADIUM_IMAGE_MAP[f.stadium];
            if (!st || !fs.existsSync(path.join(ROOT, st.replace(/^\.\//, '')))) missing.push(st);
        }
        expect(missing).toEqual([]);
        const man = JSON.parse(fs.readFileSync(path.join(ROOT, 'images/players/manifest.json'), 'utf8'));
        expect(typeof man).toBe('object');
    });

    it('keeps total public/cricket-auction/ size <= 10 MB', () => {
        const mb = dirBytes(ROOT) / (1024 * 1024);
        expect(mb).toBeLessThanOrEqual(10);
    });
});

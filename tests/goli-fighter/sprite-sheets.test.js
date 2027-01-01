import fs from 'node:fs';
import path from 'node:path';
import { describe, it, expect } from 'vitest';

const SPRITES_DIR = path.resolve('public/goli-fighter/sprites');
const SPRITES_JS_PATH = path.resolve('public/goli-fighter/js/sprites.js');

const GOLD_STANDARD_SHEETS = [
    { folder: 'baba_dewan', id: 'baba_dewan' },
    { folder: 'game_baba', id: 'game_baba' },
    { folder: 'chunnu', id: 'chunnu' },
    { folder: 'viral_mizan', id: 'haji' },
    { folder: 'plabon_escobar', id: 'escobar' },
    { folder: 'dorbesh_baba', id: 'borobhai' },
    { folder: 'jamuna', id: 'jamuna' },
    { folder: 'laila', id: 'baul' },
    { folder: 'rupa', id: 'rupa' },
    { folder: 'maya', id: 'aparajita' },
    { folder: 'tiger_pandey', id: 'bagh' },
    { folder: 'phatakeshto', id: 'phatakeshto' },
    { folder: 'shesh_alam', id: 'shesh_alam' },
];

const CANONICAL_FRAMES = {
    idle: { x: 0, y: 0 },
    walk: { x: 512, y: 0 },
    jump: { x: 1024, y: 0 },
    jab: { x: 1536, y: 0 },
    heavy: { x: 0, y: 512 },
    kick: { x: 512, y: 512 },
    block: { x: 1024, y: 512 },
    special: { x: 1536, y: 512 },
    hit: { x: 0, y: 1024 },
    knockdown: { x: 512, y: 1024 },
    victory: { x: 1024, y: 1024 },
};

function readWebpSize(filePath) {
    const buf = fs.readFileSync(filePath);
    // WebP RIFF container: "RIFF" (0..3), file size (4..7), "WEBP" (8..11)
    expect(buf.toString('ascii', 0, 4)).toBe('RIFF');
    expect(buf.toString('ascii', 8, 12)).toBe('WEBP');
    const chunk = buf.toString('ascii', 12, 16);
    if (chunk === 'VP8X') {
        const width = 1 + (buf[24] | (buf[25] << 8) | (buf[26] << 16));
        const height = 1 + (buf[27] | (buf[28] << 8) | (buf[29] << 16));
        return { width, height, bytes: buf.length };
    }
    if (chunk === 'VP8L') {
        const bits = buf.readUInt32LE(21);
        const width = (bits & 0x3fff) + 1;
        const height = ((bits >> 14) & 0x3fff) + 1;
        return { width, height, bytes: buf.length };
    }
    // VP8 lossy frame header
    const width = buf.readUInt16LE(26) & 0x3fff;
    const height = buf.readUInt16LE(28) & 0x3fff;
    return { width, height, bytes: buf.length };
}

describe('Gold-standard fighter sprite sheets (All 13/13 playable roster — WebP)', () => {
    GOLD_STANDARD_SHEETS.forEach(({ folder, id }) => {
        it(`validates ${folder} (id=${id}) WebP sheet dimensions, size budget, and 11-pose manifest`, () => {
            const sheetPath = path.join(SPRITES_DIR, folder, `${folder}_sheet.webp`);
            const manifestPath = path.join(SPRITES_DIR, folder, `${folder}_manifest.json`);

            expect(fs.existsSync(sheetPath)).toBe(true);
            expect(fs.existsSync(manifestPath)).toBe(true);
            expect(fs.existsSync(path.join(SPRITES_DIR, folder, `${folder}_sheet.png`))).toBe(false);

            const webp = readWebpSize(sheetPath);
            expect(webp.width).toBe(2048);
            expect(webp.height).toBe(1536);
            expect(webp.bytes).toBeLessThan(650 * 1024);

            const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
            expect(manifest.character).toBe(folder);
            expect(manifest.id).toBe(id);
            expect(manifest.frameWidth).toBe(512);
            expect(manifest.frameHeight).toBe(512);
            expect(manifest.pivot).toEqual({ x: 256, y: 480 });
            expect(manifest.sheet).toBe(`${folder}_sheet.webp`);

            Object.entries(CANONICAL_FRAMES).forEach(([pose, pos]) => {
                const f = manifest.frames[pose];
                expect(f).toBeTruthy();
                expect(f.x).toBe(pos.x);
                expect(f.y).toBe(pos.y);
                expect(f.w).toBe(512);
                expect(f.h).toBe(512);
            });
        });
    });

    it('validates shared Bangla Tesla WebP prop sheet and manifest', () => {
        const sheetPath = path.join(SPRITES_DIR, 'tesla', 'tesla_sheet.webp');
        const manifestPath = path.join(SPRITES_DIR, 'tesla', 'tesla_manifest.json');
        expect(fs.existsSync(sheetPath)).toBe(true);
        expect(fs.existsSync(path.join(SPRITES_DIR, 'tesla', 'tesla_sheet.png'))).toBe(false);
        const webp = readWebpSize(sheetPath);
        expect(webp.width).toBe(2560);
        expect(webp.height).toBe(384);
        expect(webp.bytes).toBeLessThan(650 * 1024);
        const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
        expect(manifest.frameWidth).toBe(512);
        expect(manifest.frameHeight).toBe(384);
        expect(Object.keys(manifest.frames)).toEqual(['intact', 'dmg75', 'dmg50', 'dmg25', 'wrecked']);
    });

    it('removes the legacy #0b1328 canvas key-out hack for haji in sprites.js', () => {
        const src = fs.readFileSync(SPRITES_JS_PATH, 'utf8');
        expect(src).not.toContain('#0b1328');
        expect(src).not.toContain("charId === 'haji'");
    });
});

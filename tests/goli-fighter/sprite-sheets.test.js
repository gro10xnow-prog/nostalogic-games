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

function readPngSize(filePath) {
    const buf = fs.readFileSync(filePath);
    // PNG signature (8 bytes) + IHDR chunk length (4) + "IHDR" (4) + width (4 BE) + height (4 BE)
    expect(buf[0]).toBe(0x89);
    expect(buf[1]).toBe(0x50);
    expect(buf[2]).toBe(0x4e);
    expect(buf[3]).toBe(0x47);
    return {
        width: buf.readUInt32BE(16),
        height: buf.readUInt32BE(20),
        bytes: buf.length,
    };
}

describe('Gold-standard fighter sprite sheets (All 13/13 playable roster)', () => {
    GOLD_STANDARD_SHEETS.forEach(({ folder, id }) => {
        it(`validates ${folder} (id=${id}) sheet dimensions, size budget, and 11-pose manifest`, () => {
            const sheetPath = path.join(SPRITES_DIR, folder, `${folder}_sheet.png`);
            const manifestPath = path.join(SPRITES_DIR, folder, `${folder}_manifest.json`);

            expect(fs.existsSync(sheetPath)).toBe(true);
            expect(fs.existsSync(manifestPath)).toBe(true);

            const png = readPngSize(sheetPath);
            expect(png.width).toBe(2048);
            expect(png.height).toBe(1536);
            expect(png.bytes).toBeLessThan(2 * 1024 * 1024);

            const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
            expect(manifest.character).toBe(folder);
            expect(manifest.id).toBe(id);
            expect(manifest.frameWidth).toBe(512);
            expect(manifest.frameHeight).toBe(512);
            expect(manifest.pivot).toEqual({ x: 256, y: 480 });
            expect(manifest.sheet).toBe(`${folder}_sheet.png`);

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

    it('removes the legacy #0b1328 canvas key-out hack for haji in sprites.js', () => {
        const src = fs.readFileSync(SPRITES_JS_PATH, 'utf8');
        expect(src).not.toContain('#0b1328');
        expect(src).not.toContain("charId === 'haji'");
    });
});

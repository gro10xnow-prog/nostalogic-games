import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { FIGHTER_SPRITE_REGISTRY } from '../../public/goli-fighter/js/sprites.js';

const PORTRAITS_DIR = path.resolve('public/goli-fighter/portraits');
const MANIFEST_PATH = path.join(PORTRAITS_DIR, 'manifest.json');
const MAX_PORTRAIT_BYTES = 150 * 1024; // 150 KB cap for fast mobile loading

describe('Goli Fighter Step 5 portrait manifest', () => {
  it('manifest.json exists and is valid JSON object', () => {
    expect(fs.existsSync(MANIFEST_PATH)).toBe(true);
    const raw = fs.readFileSync(MANIFEST_PATH, 'utf8');
    const manifest = JSON.parse(raw);
    expect(manifest && typeof manifest === 'object' && !Array.isArray(manifest)).toBe(true);
  });

  it('every non-null entry maps to a valid fighter ID and existing WebP under 150 KB', () => {
    const manifest = JSON.parse(fs.readFileSync(MANIFEST_PATH, 'utf8'));
    const validIds = new Set(Object.keys(FIGHTER_SPRITE_REGISTRY));
    const diskFiles = new Set(fs.readdirSync(PORTRAITS_DIR));

    for (const [key, val] of Object.entries(manifest)) {
      if (key.startsWith('_')) continue;
      expect(validIds.has(key), `Unknown fighter ID in portraits/manifest.json: ${key}`).toBe(true);
      expect(val && typeof val === 'object').toBe(true);

      for (const kind of ['shout', 'victory', 'bust']) {
        const file = val[kind];
        if (file == null) continue;
        expect(typeof file).toBe('string');
        expect(file.endsWith('.webp'), `Expected .webp for ${key}.${kind}, got ${file}`).toBe(true);
        // Exact case-sensitive disk match (guards Vercel Linux deploys)
        expect(diskFiles.has(file), `Missing portrait file on disk: ${file}`).toBe(true);
        const stat = fs.statSync(path.join(PORTRAITS_DIR, file));
        expect(stat.size).toBeGreaterThan(0);
        expect(stat.size, `${file} exceeds 150 KB mobile budget`).toBeLessThanOrEqual(MAX_PORTRAIT_BYTES);
      }
    }
  });
});

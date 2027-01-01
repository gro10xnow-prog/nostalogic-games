/********************************************************************
 * Goli Fighter — Offline Pure-JS QR Code Encoder & Canvas Renderer
 * ISO/IEC 18004 Byte Mode, Error Correction Level L, Versions 1-6.
 * Zero external CDN dependencies — works offline & on Bangladesh 4G.
 ********************************************************************/

const VERSION_TABLE = [
    null,
    { version: 1, size: 21, dataBytes: 19, ecBytes: 7, blocks: 1, blockData: 19, align: [] },
    { version: 2, size: 25, dataBytes: 34, ecBytes: 10, blocks: 1, blockData: 34, align: [6, 18] },
    { version: 3, size: 29, dataBytes: 55, ecBytes: 15, blocks: 1, blockData: 55, align: [6, 22] },
    { version: 4, size: 33, dataBytes: 80, ecBytes: 20, blocks: 1, blockData: 80, align: [6, 26] },
    { version: 5, size: 37, dataBytes: 108, ecBytes: 26, blocks: 1, blockData: 108, align: [6, 30] },
    { version: 6, size: 41, dataBytes: 136, ecBytes: 18, blocks: 2, blockData: 68, align: [6, 34] }
];

// Precomputed 15-bit BCH format info for EC Level L (01) + masks 0..7
const FORMAT_BITS_L = [
    0x77C4, 0x72F3, 0x7DAA, 0x789D,
    0x662F, 0x6318, 0x6C41, 0x6976
];

// GF(256) exp/log tables with primitive polynomial 0x11D
const GF_EXP = new Uint8Array(512);
const GF_LOG = new Uint8Array(256);
(function initGf() {
    let x = 1;
    for (let i = 0; i < 255; i++) {
        GF_EXP[i] = x;
        GF_LOG[x] = i;
        x <<= 1;
        if (x & 0x100) x ^= 0x11D;
    }
    for (let i = 255; i < 512; i++) GF_EXP[i] = GF_EXP[i - 255];
})();

function gfMul(a, b) {
    if (a === 0 || b === 0) return 0;
    return GF_EXP[GF_LOG[a] + GF_LOG[b]];
}

function rsGeneratorPoly(degree) {
    let poly = [1];
    for (let i = 0; i < degree; i++) {
        const next = new Array(poly.length + 1).fill(0);
        const factor = GF_EXP[i];
        for (let j = 0; j < poly.length; j++) {
            next[j] ^= poly[j];
            next[j + 1] ^= gfMul(poly[j], factor);
        }
        poly = next;
    }
    return poly;
}

function rsComputeEc(data, ecCount) {
    const gen = rsGeneratorPoly(ecCount);
    const rem = new Uint8Array(ecCount);
    for (let i = 0; i < data.length; i++) {
        const factor = data[i] ^ rem[0];
        for (let j = 0; j < ecCount - 1; j++) rem[j] = rem[j + 1];
        rem[ecCount - 1] = 0;
        if (factor !== 0) {
            for (let j = 0; j < ecCount; j++) {
                rem[j] ^= gfMul(gen[j + 1], factor);
            }
        }
    }
    return Array.from(rem);
}

function toUtf8Bytes(text) {
    if (typeof TextEncoder !== 'undefined') {
        return Array.from(new TextEncoder().encode(String(text)));
    }
    const bytes = [];
    const str = String(text);
    for (let i = 0; i < str.length; i++) {
        const c = str.charCodeAt(i);
        if (c < 0x80) bytes.push(c);
        else if (c < 0x800) bytes.push(0xC0 | (c >> 6), 0x80 | (c & 0x3F));
        else bytes.push(0xE0 | (c >> 12), 0x80 | ((c >> 6) & 0x3F), 0x80 | (c & 0x3F));
    }
    return bytes;
}

function buildCodewords(bytes, spec) {
    const bits = [];
    const pushBits = (val, len) => {
        for (let i = len - 1; i >= 0; i--) bits.push((val >> i) & 1);
    };

    // Byte mode indicator (0100) + 8-bit length (valid for versions 1-9)
    pushBits(0b0100, 4);
    pushBits(bytes.length, 8);
    for (let i = 0; i < bytes.length; i++) pushBits(bytes[i], 8);

    const maxBits = spec.dataBytes * 8;
    const term = Math.min(4, maxBits - bits.length);
    pushBits(0, term);
    while (bits.length % 8 !== 0) bits.push(0);

    const data = [];
    for (let i = 0; i < bits.length; i += 8) {
        let b = 0;
        for (let j = 0; j < 8; j++) b = (b << 1) | bits[i + j];
        data.push(b);
    }

    const pads = [0xEC, 0x11];
    let pi = 0;
    while (data.length < spec.dataBytes) {
        data.push(pads[pi & 1]);
        pi++;
    }

    const dataBlocks = [];
    const ecBlocks = [];
    for (let b = 0; b < spec.blocks; b++) {
        const slice = data.slice(b * spec.blockData, (b + 1) * spec.blockData);
        dataBlocks.push(slice);
        ecBlocks.push(rsComputeEc(slice, spec.ecBytes));
    }

    const out = [];
    for (let i = 0; i < spec.blockData; i++) {
        for (let b = 0; b < spec.blocks; b++) out.push(dataBlocks[b][i]);
    }
    for (let i = 0; i < spec.ecBytes; i++) {
        for (let b = 0; b < spec.blocks; b++) out.push(ecBlocks[b][i]);
    }
    return out;
}

function makeGrid(size, fill = false) {
    return Array.from({ length: size }, () => new Array(size).fill(fill));
}

function placeFinder(modules, reserved, r0, c0, size) {
    for (let dr = -1; dr <= 7; dr++) {
        for (let dc = -1; dc <= 7; dc++) {
            const r = r0 + dr;
            const c = c0 + dc;
            if (r < 0 || r >= size || c < 0 || c >= size) continue;
            reserved[r][c] = true;
            const inOuter = dr >= 0 && dr <= 6 && dc >= 0 && dc <= 6;
            const isBorder = dr === 0 || dr === 6 || dc === 0 || dc === 6;
            const isCore = dr >= 2 && dr <= 4 && dc >= 2 && dc <= 4;
            modules[r][c] = inOuter && (isBorder || isCore);
        }
    }
}

function placeAlignment(modules, reserved, cr, cc) {
    for (let dr = -2; dr <= 2; dr++) {
        for (let dc = -2; dc <= 2; dc++) {
            const r = cr + dr;
            const c = cc + dc;
            reserved[r][c] = true;
            modules[r][c] = Math.max(Math.abs(dr), Math.abs(dc)) !== 1;
        }
    }
}

function placeFormatBits(modules, size, maskId) {
    const bits = FORMAT_BITS_L[maskId];
    for (let i = 0; i <= 5; i++) modules[8][i] = !!((bits >> (14 - i)) & 1);
    modules[8][7] = !!((bits >> 8) & 1);
    modules[8][8] = !!((bits >> 7) & 1);
    modules[7][8] = !!((bits >> 6) & 1);
    for (let i = 0; i <= 5; i++) modules[5 - i][8] = !!((bits >> (5 - i)) & 1);

    for (let i = 0; i <= 6; i++) modules[size - 1 - i][8] = !!((bits >> (14 - i)) & 1);
    for (let i = 0; i <= 7; i++) modules[8][size - 8 + i] = !!((bits >> (7 - i)) & 1);
}

function maskBit(maskId, r, c) {
    switch (maskId) {
        case 0: return ((r + c) % 2) === 0;
        case 1: return (r % 2) === 0;
        case 2: return (c % 3) === 0;
        case 3: return ((r + c) % 3) === 0;
        case 4: return ((Math.floor(r / 2) + Math.floor(c / 3)) % 2) === 0;
        case 5: return (((r * c) % 2) + ((r * c) % 3)) === 0;
        case 6: return ((((r * c) % 2) + ((r * c) % 3)) % 2) === 0;
        default: return ((((r + c) % 2) + ((r * c) % 3)) % 2) === 0;
    }
}

function scorePenalty(modules, size) {
    let score = 0;
    // Rule 1: horizontal/vertical runs >= 5
    for (let r = 0; r < size; r++) {
        let run = 1;
        for (let c = 1; c < size; c++) {
            if (modules[r][c] === modules[r][c - 1]) run++;
            else {
                if (run >= 5) score += 3 + (run - 5);
                run = 1;
            }
        }
        if (run >= 5) score += 3 + (run - 5);
    }
    for (let c = 0; c < size; c++) {
        let run = 1;
        for (let r = 1; r < size; r++) {
            if (modules[r][c] === modules[r - 1][c]) run++;
            else {
                if (run >= 5) score += 3 + (run - 5);
                run = 1;
            }
        }
        if (run >= 5) score += 3 + (run - 5);
    }
    // Rule 2: 2x2 blocks
    for (let r = 0; r < size - 1; r++) {
        for (let c = 0; c < size - 1; c++) {
            const v = modules[r][c];
            if (v === modules[r][c + 1] && v === modules[r + 1][c] && v === modules[r + 1][c + 1]) {
                score += 3;
            }
        }
    }
    // Rule 4: dark ratio balance
    let dark = 0;
    for (let r = 0; r < size; r++) {
        for (let c = 0; c < size; c++) if (modules[r][c]) dark++;
    }
    const pct = (dark * 100) / (size * size);
    score += Math.floor(Math.abs(pct - 50) / 5) * 10;
    return score;
}

export function encodeQrMatrix(text) {
    const bytes = toUtf8Bytes(text);
    let spec = null;
    for (let v = 1; v <= 6; v++) {
        // 4 bits mode + 8 bits length = 1.5 bytes -> conservative +2 bytes
        if (bytes.length + 2 <= VERSION_TABLE[v].dataBytes) {
            spec = VERSION_TABLE[v];
            break;
        }
    }
    if (!spec) {
        throw new Error(`QR payload too long (${bytes.length} bytes, max 134 bytes)`);
    }

    const { size } = spec;
    const base = makeGrid(size, false);
    const reserved = makeGrid(size, false);

    // 3 Finder patterns
    placeFinder(base, reserved, 0, 0, size);
    placeFinder(base, reserved, 0, size - 7, size);
    placeFinder(base, reserved, size - 7, 0, size);

    // Timing patterns
    for (let i = 8; i < size - 8; i++) {
        const dark = (i % 2) === 0;
        base[6][i] = dark;
        reserved[6][i] = true;
        base[i][6] = dark;
        reserved[i][6] = true;
    }

    // Alignment patterns
    for (const ar of spec.align) {
        for (const ac of spec.align) {
            if (reserved[ar][ac]) continue;
            placeAlignment(base, reserved, ar, ac);
        }
    }

    // Reserve format info cells + dark module
    for (let i = 0; i <= 8; i++) {
        reserved[8][i] = true;
        reserved[i][8] = true;
    }
    for (let i = 0; i < 8; i++) {
        reserved[8][size - 1 - i] = true;
        reserved[size - 1 - i][8] = true;
    }
    base[4 * spec.version + 9][8] = true;
    reserved[4 * spec.version + 9][8] = true;

    const codewords = buildCodewords(bytes, spec);
    const dataBits = [];
    for (let i = 0; i < codewords.length; i++) {
        for (let b = 7; b >= 0; b--) dataBits.push((codewords[i] >> b) & 1);
    }

    // Zigzag placement
    let bitIdx = 0;
    let upward = true;
    for (let col = size - 1; col >= 1; col -= 2) {
        if (col === 6) col--;
        for (let step = 0; step < size; step++) {
            const r = upward ? (size - 1 - step) : step;
            for (let dx = 0; dx < 2; dx++) {
                const c = col - dx;
                if (reserved[r][c]) continue;
                base[r][c] = bitIdx < dataBits.length ? !!dataBits[bitIdx] : false;
                bitIdx++;
            }
        }
        upward = !upward;
    }

    // Evaluate all 8 masks & pick lowest penalty
    let bestModules = null;
    let bestScore = Infinity;
    for (let mask = 0; mask < 8; mask++) {
        const trial = base.map((row) => row.slice());
        for (let r = 0; r < size; r++) {
            for (let c = 0; c < size; c++) {
                if (!reserved[r][c] && maskBit(mask, r, c)) {
                    trial[r][c] = !trial[r][c];
                }
            }
        }
        placeFormatBits(trial, size, mask);
        const pen = scorePenalty(trial, size);
        if (pen < bestScore) {
            bestScore = pen;
            bestModules = trial;
        }
    }

    return { version: spec.version, size, modules: bestModules };
}

export function renderQrToCanvas(canvas, text, opts = {}) {
    if (!canvas) return null;
    const qr = encodeQrMatrix(text);
    const margin = Number.isFinite(opts.margin) ? opts.margin : 3;
    const totalMods = qr.size + margin * 2;
    const targetPx = Number.isFinite(opts.size) ? opts.size : (canvas.width || 240);
    const scale = Math.max(2, Math.floor(targetPx / totalMods));
    const pxSize = scale * totalMods;
    canvas.width = pxSize;
    canvas.height = pxSize;

    const ctx = canvas.getContext('2d');
    if (!ctx) return qr;
    ctx.fillStyle = opts.light || '#ffffff';
    ctx.fillRect(0, 0, pxSize, pxSize);
    ctx.fillStyle = opts.dark || '#0f172a';

    for (let r = 0; r < qr.size; r++) {
        for (let c = 0; c < qr.size; c++) {
            if (qr.modules[r][c]) {
                ctx.fillRect((c + margin) * scale, (r + margin) * scale, scale, scale);
            }
        }
    }
    return qr;
}

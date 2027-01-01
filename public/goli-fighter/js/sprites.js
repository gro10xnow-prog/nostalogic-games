import { GoliEvents } from './utils.js';

/********************************************************************
 * 4. CEL-SHADED 14-JOINTED CHARACTER RIG & v0.7 COMBO ENGINE
 ********************************************************************/
// Helper to draw a cel-shaded anatomical limb (Upper + Lower + Hand/Foot) with dark comic ink outlines
export function drawArticulatedLimb(ctx, x1, y1, x2, y2, x3, y3, w1, w2, color1, color2, handColor, isClaw = false, isFoot = false) {
    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    // Upper segment (Bicep / Thigh)
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = w1 + 4;
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();

    ctx.strokeStyle = color1;
    ctx.lineWidth = w1;
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();

    // Lower segment (Forearm / Calf)
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = w2 + 4;
    ctx.beginPath();
    ctx.moveTo(x2, y2);
    ctx.lineTo(x3, y3);
    ctx.stroke();

    ctx.strokeStyle = color2;
    ctx.lineWidth = w2;
    ctx.beginPath();
    ctx.moveTo(x2, y2);
    ctx.lineTo(x3, y3);
    ctx.stroke();

    // Extremity (Fist, Tiger Claw, or Sandal/Foot)
    ctx.fillStyle = handColor;
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 2.5;
    if (isFoot) {
        ctx.beginPath();
        ctx.ellipse(x3 + 5, y3 + 1, 9, 5, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
    } else {
        ctx.beginPath();
        ctx.arc(x3, y3, w2 * 0.62, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        if (isClaw) {
            ctx.strokeStyle = '#fde047';
            ctx.lineWidth = 2;
            for (let c = -1; c <= 1; c++) {
                ctx.beginPath();
                ctx.moveTo(x3 + 4, y3 + c * 4);
                ctx.lineTo(x3 + 13, y3 + c * 6);
                ctx.stroke();
            }
        }
    }
    ctx.restore();
}

// Vector Bust Portrait Renderer for Character Select Cards & VS Banners
export function renderFighterPortraitToDataURL(char) {
    if (!char) return '';
    const pCanvas = document.createElement('canvas');
    pCanvas.width = 160;
    pCanvas.height = 88;
    const pCtx = pCanvas.getContext('2d');

    const isLightHex = (hex) => {
        const m = /^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i.exec(String(hex || ''));
        if (!m) return false;
        const lum = (0.299 * parseInt(m[1], 16) + 0.587 * parseInt(m[2], 16) + 0.114 * parseInt(m[3], 16)) / 255;
        return lum > 0.65;
    };
    const bgTop = isLightHex(char.bottomColor)
        ? (isLightHex(char.topColor) ? '#1e1b4b' : char.topColor)
        : (char.bottomColor || '#1e1b4b');

    // If painted sprite sheet is loaded, draw painted portrait frame
    if (typeof FIGHTER_SPRITE_REGISTRY !== 'undefined' && FIGHTER_SPRITE_REGISTRY[char.id] && FIGHTER_SPRITE_REGISTRY[char.id].loaded) {
        const reg = FIGHTER_SPRITE_REGISTRY[char.id];
        const frame = reg.manifest && reg.manifest.frames && (reg.manifest.frames['idle'] || Object.values(reg.manifest.frames)[0]);
        if (frame && reg.image) {
            const grad = pCtx.createLinearGradient(0, 0, 160, 88);
            grad.addColorStop(0, bgTop);
            grad.addColorStop(1, '#090d16');
            pCtx.fillStyle = grad;
            pCtx.fillRect(0, 0, 160, 88);
            pCtx.save();
            pCtx.translate(80, 44);
            pCtx.fillStyle = char.projColor || '#fbbf24';
            pCtx.globalAlpha = 0.25;
            pCtx.beginPath();
            pCtx.arc(0, 0, 42, 0, Math.PI * 2);
            pCtx.fill();
            pCtx.restore();
            // Bold head-and-shoulders hero portrait crop from 512x512 master idle frame
            const lowerHead = char.id === 'baba_dewan' || char.id === 'game_baba';
            const srcX = Math.floor(frame.w * (lowerHead ? 0.21 : 0.18));
            const srcY = Math.floor(frame.h * (lowerHead ? 0.11 : 0.04));
            const srcW = Math.floor(frame.w * (lowerHead ? 0.58 : 0.64));
            const srcH = Math.floor(frame.h * (lowerHead ? 0.40 : 0.44));
            pCtx.drawImage(reg.image, frame.x + srcX, frame.y + srcY, srcW, srcH, 16, 0, 128, 88);
            return pCanvas.toDataURL();
        }
    }

    // Radiant Rickshaw Art Backdrop (safe dark fallback for white/light bottomColor)
    const grad = pCtx.createLinearGradient(0, 0, 160, 88);
    grad.addColorStop(0, bgTop);
    grad.addColorStop(1, '#090d16');
    pCtx.fillStyle = grad;
    pCtx.fillRect(0, 0, 160, 88);

    // Decorative Sunburst rays
    pCtx.save();
    pCtx.translate(52, 54);
    pCtx.fillStyle = char.projColor;
    pCtx.globalAlpha = 0.22;
    pCtx.beginPath();
    pCtx.arc(0, 0, 38, 0, Math.PI * 2);
    pCtx.fill();
    pCtx.restore();

    // Sculpted Shoulders & Collar
    pCtx.save();
    pCtx.translate(54, 78);
    const isFem = char.gender === 'F';
    pCtx.fillStyle = char.topColor;
    pCtx.strokeStyle = '#0f172a';
    pCtx.lineWidth = 3;
    pCtx.beginPath();
    if (isFem) {
        pCtx.moveTo(-27, 12);
        pCtx.quadraticCurveTo(-22, -16, 0, -16);
        pCtx.quadraticCurveTo(22, -16, 27, 12);
    } else {
        pCtx.moveTo(-34, 12);
        pCtx.quadraticCurveTo(-28, -18, 0, -18);
        pCtx.quadraticCurveTo(28, -18, 34, 12);
    }
    pCtx.closePath();
    pCtx.fill();
    pCtx.stroke();

    // Flowing Hair Back-Layer for Heroines
    if (isFem) {
        pCtx.fillStyle = '#0f172a';
        pCtx.beginPath();
        pCtx.ellipse(-16, -24, 12, 22, 0.25, 0, Math.PI * 2);
        pCtx.ellipse(16, -24, 12, 22, -0.25, 0, Math.PI * 2);
        pCtx.fill();
    }

    // Neck & Gold Necklace for Heroines
    pCtx.fillStyle = char.skinShadow;
    pCtx.fillRect(isFem ? -5 : -7, -28, isFem ? 10 : 14, 14);
    if (isFem) {
        pCtx.strokeStyle = '#fde047';
        pCtx.lineWidth = 2;
        pCtx.beginPath();
        pCtx.arc(0, -16, 9, 0.15, Math.PI - 0.15);
        pCtx.stroke();
    }

    // Sculpted Jaw & Head (Tapered feminine chin vs broad masculine jaw)
    pCtx.fillStyle = char.skinColor;
    pCtx.strokeStyle = '#0f172a';
    pCtx.lineWidth = 2.8;
    pCtx.beginPath();
    if (isFem) {
        pCtx.moveTo(-17, -42);
        pCtx.quadraticCurveTo(-17, -57, 0, -57);
        pCtx.quadraticCurveTo(17, -57, 17, -42);
        pCtx.quadraticCurveTo(15, -22, 0, -19);
        pCtx.quadraticCurveTo(-15, -22, -17, -42);
    } else {
        pCtx.arc(0, -38, 19, 0, Math.PI * 2);
    }
    pCtx.fill();
    pCtx.stroke();

    // Fierce Fighting Eyes, Eyelashes & Eyebrows
    pCtx.fillStyle = '#ffffff';
    pCtx.fillRect(-10, -43, 7, 4);
    pCtx.fillRect(4, -43, 7, 4);
    pCtx.fillStyle = '#0f172a';
    pCtx.fillRect(-7, -43, 4, 4);
    pCtx.fillRect(6, -43, 4, 4);
    pCtx.strokeStyle = '#0f172a';
    pCtx.lineWidth = 2.2;
    pCtx.beginPath();
    if (isFem) {
        // Arched kohl eyebrows + outer winged eyelashes
        pCtx.moveTo(-13, -45); pCtx.quadraticCurveTo(-7, -49, -2, -45);
        pCtx.moveTo(13, -45);  pCtx.quadraticCurveTo(7, -49, 2, -45);
        pCtx.moveTo(-10, -43); pCtx.lineTo(-14, -46);
        pCtx.moveTo(11, -43);  pCtx.lineTo(15, -46);
    } else {
        pCtx.moveTo(-12, -46); pCtx.lineTo(-3, -43);
        pCtx.moveTo(12, -46);  pCtx.lineTo(3, -43);
    }
    pCtx.stroke();

    // Feminine Lip Tint, Red Tip (Bindi), Nose Pin (Nath) & Jhumka Earrings
    if (isFem) {
        // Red Bindi (Tip)
        pCtx.fillStyle = '#f42a41';
        pCtx.beginPath();
        pCtx.arc(0, -47, 2.5, 0, Math.PI * 2);
        pCtx.fill();
        // Gold Nose-Pin (Nath)
        pCtx.fillStyle = '#fde047';
        pCtx.beginPath();
        pCtx.arc(4, -35, 1.8, 0, Math.PI * 2);
        pCtx.fill();
        // Crimson/Rose Lip smile
        pCtx.fillStyle = '#e11d48';
        pCtx.beginPath();
        pCtx.ellipse(0, -27, 5, 2.2, 0, 0, Math.PI * 2);
        pCtx.fill();
        // Golden Jhumka Earrings
        pCtx.fillStyle = '#fbbf24';
        pCtx.beginPath();
        pCtx.arc(-18, -34, 4, 0, Math.PI * 2);
        pCtx.arc(18, -34, 4, 0, Math.PI * 2);
        pCtx.fill();
    }

    // Character Signature Headgear & Hair
    if (char.id === 'kader') {
        pCtx.fillStyle = '#f42a41';
        pCtx.fillRect(-19, -53, 38, 8);
        pCtx.fillStyle = '#ffffff';
        pCtx.fillRect(-12, -53, 5, 8);
        pCtx.fillRect(4, -53, 5, 8);
        pCtx.strokeStyle = '#0f172a';
        pCtx.lineWidth = 2;
        pCtx.beginPath();
        pCtx.moveTo(-5, -28);
        pCtx.lineTo(6, -30);
        pCtx.stroke();
    } else if (char.id === 'haji') {
        pCtx.fillStyle = '#ffffff';
        pCtx.beginPath();
        pCtx.arc(0, -50, 18, Math.PI, 0);
        pCtx.fill();
        pCtx.stroke();
        pCtx.fillStyle = '#1e293b';
        pCtx.beginPath();
        pCtx.arc(0, -32, 16, 0.1, Math.PI - 0.1);
        pCtx.fill();
    } else if (char.id === 'bagh') {
        pCtx.fillStyle = '#f59e0b';
        pCtx.beginPath();
        pCtx.arc(-14, -54, 7, 0, Math.PI * 2);
        pCtx.arc(14, -54, 7, 0, Math.PI * 2);
        pCtx.fill();
        pCtx.stroke();
        pCtx.fillStyle = '#0f172a';
        pCtx.fillRect(-17, -38, 7, 2.5);
        pCtx.fillRect(10, -38, 7, 2.5);
    } else if (char.id === 'jamuna') {
        // Sleek parted hair + cyan headband
        pCtx.fillStyle = '#0f172a';
        pCtx.beginPath();
        pCtx.arc(0, -45, 18, Math.PI * 0.9, Math.PI * 2.1);
        pCtx.fill();
        pCtx.fillStyle = '#06b6d4';
        pCtx.fillRect(-16, -54, 32, 5);
    } else if (char.id === 'jashim') {
        pCtx.fillStyle = '#dc2626';
        pCtx.fillRect(-19, -53, 38, 7);
        pCtx.fillStyle = '#0f172a';
        pCtx.beginPath();
        pCtx.moveTo(-12, -29);
        pCtx.quadraticCurveTo(0, -35, 12, -29);
        pCtx.stroke();
    } else if (char.id === 'baul') {
        // Wavy folk locks + Marigold (Genda Phool) hair garland
        pCtx.fillStyle = '#0f172a';
        pCtx.beginPath();
        pCtx.arc(0, -46, 18, Math.PI * 0.9, Math.PI * 2.1);
        pCtx.fill();
        [-12, -6, 0, 6, 12].forEach(mx => {
            pCtx.fillStyle = mx % 12 === 0 ? '#f97316' : '#facc15';
            pCtx.beginPath();
            pCtx.arc(mx, -53, 4, 0, Math.PI * 2);
            pCtx.fill();
        });
    } else if (char.id === 'rupa') {
        // Sylheti Tea-Garden Ninja: High topknot bun + Emerald & Magenta Manipuri woven headband
        pCtx.fillStyle = '#0f172a';
        pCtx.beginPath();
        pCtx.arc(0, -61, 9, 0, Math.PI * 2);
        pCtx.arc(0, -45, 18, Math.PI * 0.9, Math.PI * 2.1);
        pCtx.fill();
        pCtx.fillStyle = '#10b981';
        pCtx.fillRect(-17, -54, 34, 6);
        pCtx.fillStyle = '#db2777';
        pCtx.fillRect(-17, -51, 34, 2.5);
    } else if (char.id === 'aparajita') {
        // Sonargaon Jatra Queen: Golden Royal Mukut Crown + dramatic dark wavy hair
        pCtx.fillStyle = '#0f172a';
        pCtx.beginPath();
        pCtx.arc(0, -45, 18, Math.PI * 0.9, Math.PI * 2.1);
        pCtx.fill();
        pCtx.fillStyle = '#fbbf24';
        pCtx.strokeStyle = '#991b1b';
        pCtx.lineWidth = 1.8;
        pCtx.beginPath();
        pCtx.moveTo(-16, -51);
        pCtx.lineTo(-12, -63);
        pCtx.lineTo(-5, -55);
        pCtx.lineTo(0, -67);
        pCtx.lineTo(5, -55);
        pCtx.lineTo(12, -63);
        pCtx.lineTo(16, -51);
        pCtx.closePath();
        pCtx.fill();
        pCtx.stroke();
    } else if (char.id === 'borobhai') {
        // Syndicate Don Boro Bhai: Slick Back Boss Hair, Dark Aviator Sunglasses, Gold Chain & Toothpick
        pCtx.fillStyle = '#0f172a';
        pCtx.beginPath();
        pCtx.arc(0, -45, 20, Math.PI * 0.95, Math.PI * 2.05);
        pCtx.fill();
        pCtx.fillStyle = '#020617';
        pCtx.strokeStyle = '#fde047';
        pCtx.lineWidth = 2;
        pCtx.fillRect(-14, -45, 12, 7);
        pCtx.strokeRect(-14, -45, 12, 7);
        pCtx.fillRect(2, -45, 12, 7);
        pCtx.strokeRect(2, -45, 12, 7);
        pCtx.strokeStyle = '#fef08a';
        pCtx.beginPath();
        pCtx.moveTo(4, -29);
        pCtx.lineTo(19, -25);
        pCtx.stroke();
    }
    pCtx.restore();

    return pCanvas.toDataURL();
}


// ====================================================================
// VOIDLESS SPRITE ENGINE — FIGHTER SPRITE SHEET & MANIFEST SUBSYSTEM
// ====================================================================
export const FIGHTER_SPRITE_REGISTRY = {
    kader: {
        sheetSrc: 'sprites/chunnu/chunnu_sheet.webp',
        manifestSrc: 'sprites/chunnu/chunnu_manifest.json',
        loaded: false,
        image: null,
        manifest: null
    },
    haji: {
        sheetSrc: 'sprites/viral_mizan/viral_mizan_sheet.webp',
        manifestSrc: 'sprites/viral_mizan/viral_mizan_manifest.json',
        loaded: false,
        image: null,
        manifest: null
    },
    bagh: {
        sheetSrc: 'sprites/tiger_pandey/tiger_pandey_sheet.webp',
        manifestSrc: 'sprites/tiger_pandey/tiger_pandey_manifest.json',
        loaded: false,
        image: null,
        manifest: null
    },
    jamuna: {
        sheetSrc: 'sprites/jamuna/jamuna_sheet.webp',
        manifestSrc: 'sprites/jamuna/jamuna_manifest.json',
        loaded: false,
        image: null,
        manifest: null
    },
    baul: {
        sheetSrc: 'sprites/laila/laila_sheet.webp',
        manifestSrc: 'sprites/laila/laila_manifest.json',
        loaded: false,
        image: null,
        manifest: null
    },
    rupa: {
        sheetSrc: 'sprites/rupa/rupa_sheet.webp',
        manifestSrc: 'sprites/rupa/rupa_manifest.json',
        loaded: false,
        image: null,
        manifest: null
    },
    aparajita: {
        sheetSrc: 'sprites/maya/maya_sheet.webp',
        manifestSrc: 'sprites/maya/maya_manifest.json',
        loaded: false,
        image: null,
        manifest: null
    },
    borobhai: {
        sheetSrc: 'sprites/dorbesh_baba/dorbesh_baba_sheet.webp',
        manifestSrc: 'sprites/dorbesh_baba/dorbesh_baba_manifest.json',
        loaded: false,
        image: null,
        manifest: null
    },
    phatakeshto: {
        sheetSrc: 'sprites/phatakeshto/phatakeshto_sheet.webp',
        manifestSrc: 'sprites/phatakeshto/phatakeshto_manifest.json',
        loaded: false,
        image: null,
        manifest: null
    },
    shesh_alam: {
        sheetSrc: 'sprites/shesh_alam/shesh_alam_sheet.webp',
        manifestSrc: 'sprites/shesh_alam/shesh_alam_manifest.json',
        loaded: false,
        image: null,
        manifest: null
    },
    escobar: {
        sheetSrc: 'sprites/plabon_escobar/plabon_escobar_sheet.webp',
        manifestSrc: 'sprites/plabon_escobar/plabon_escobar_manifest.json',
        loaded: false,
        image: null,
        manifest: null
    },
    baba_dewan: {
        sheetSrc: 'sprites/baba_dewan/baba_dewan_sheet.webp',
        manifestSrc: 'sprites/baba_dewan/baba_dewan_manifest.json',
        loaded: false,
        image: null,
        manifest: null
    },
    game_baba: {
        sheetSrc: 'sprites/game_baba/game_baba_sheet.webp',
        manifestSrc: 'sprites/game_baba/game_baba_manifest.json',
        loaded: false,
        image: null,
        manifest: null
    }
};


export function loadFighterSprite(charId) {
    if (typeof Image === 'undefined') return Promise.resolve(null);
    const entry = FIGHTER_SPRITE_REGISTRY[charId];
    if (!entry) return Promise.resolve(null);
    if (entry.loaded) return Promise.resolve(entry);
    if (entry.loadingPromise) return entry.loadingPromise;

    entry.loadingPromise = new Promise((resolve) => {
        const img = new Image();
        img.decoding = 'async';
        img.onload = () => {
            entry.image = img;
            fetch(entry.manifestSrc)
                .then(r => r.json())
                .then(m => {
                    entry.manifest = m;
                    entry.loaded = true;
                    if (GoliEvents) GoliEvents.emit('spriteLoaded', charId);
                    resolve(entry);
                })
                .catch(err => {
                    console.warn('[Sprites] Manifest load error for ' + charId, err);
                    resolve(entry);
                });
        };
        img.onerror = (e) => {
            console.warn('[Sprites] Sprite sheet load failed for ' + charId, e);
            resolve(entry);
        };
        img.src = entry.sheetSrc;
    });
    return entry.loadingPromise;
}

export const PROP_SPRITE_REGISTRY = {
    bangla_tesla: {
        sheetSrc: 'sprites/tesla/tesla_sheet.webp',
        manifestSrc: 'sprites/tesla/tesla_manifest.json',
        loaded: false,
        image: null,
        manifest: null
    }
};

export function loadPropSprite(propId) {
    if (typeof Image === 'undefined') return Promise.resolve(null);
    const entry = PROP_SPRITE_REGISTRY[propId];
    if (!entry) return Promise.resolve(null);
    if (entry.loaded) return Promise.resolve(entry);
    if (entry.loadingPromise) return entry.loadingPromise;

    entry.loadingPromise = new Promise((resolve) => {
        const img = new Image();
        img.decoding = 'async';
        img.onload = () => {
            entry.image = img;
            fetch(entry.manifestSrc)
                .then(r => r.json())
                .then(m => {
                    entry.manifest = m;
                    entry.loaded = true;
                    if (GoliEvents) GoliEvents.emit('propSpriteLoaded', propId);
                    resolve(entry);
                })
                .catch(err => {
                    console.warn('[Sprites] Prop manifest load error for ' + propId, err);
                    resolve(entry);
                });
        };
        img.onerror = (e) => {
            console.warn('[Sprites] Prop sprite sheet load failed for ' + propId, e);
            resolve(entry);
        };
        img.src = entry.sheetSrc;
    });
    return entry.loadingPromise;
}

export function preloadMatchSprites(p1Id, p2Id) {
    return Promise.all([
        loadFighterSprite(p1Id),
        loadFighterSprite(p2Id),
        loadPropSprite('bangla_tesla')
    ]);
}

export function initFighterSprites() {
    // Immediate preload for Title Hero face-off pair + shared Bangla Tesla prop
    loadFighterSprite('kader');
    loadFighterSprite('borobhai');
    loadPropSprite('bangla_tesla');

    // Idle preload remaining compact WebP sheets so Move List & Select show 13/13 painted portraits instantly
    const preloadRest = () => {
        Object.keys(FIGHTER_SPRITE_REGISTRY).forEach((id) => {
            if (id !== 'kader' && id !== 'borobhai') loadFighterSprite(id);
        });
    };
    if (typeof window !== 'undefined' && typeof window.requestIdleCallback === 'function') {
        window.requestIdleCallback(preloadRest, { timeout: 1200 });
    } else if (typeof setTimeout === 'function') {
        setTimeout(preloadRest, 400);
    }
}

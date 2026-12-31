/********************************************************************
 * Goli Fighter — FighterCatalog (Deep Roster & Trait Seam)
 * Pure ESM, zero DOM. Single source of truth for fighter combatProfile,
 * passive descriptors, schema normalization, and custom registration.
 ********************************************************************/

import { CHARACTERS, HIDDEN_POOL } from './data.js';

export const VALID_PROJ_TYPES = [
    'bell',
    'chili',
    'claw',
    'storm',
    'raga',
    'leaf',
    'agni',
    'tesla',
    'shock',
    'drone'
];

const DEFAULT_COMBAT_PROFILE = Object.freeze({
    aiArchetype: 'brawler',
    specialProjSpeed: 9.2,
    specialLungeVx: 0,
    specialSfx: 'special',
    specialBurn: false,
    specialExtraBurstColor: null,
    armorOnStates: [],
    dirSpecial: Object.freeze({
        vx: null,
        vy: null,
        hitProperty: null,
        isUppercutHitbox: false,
        isMeleeDirSpecial: false,
        projectile: null,
        slamBanner: null
    })
});

const DEFAULT_PASSIVE = Object.freeze({ type: 'none' });

const BUILTIN_CATALOG_OVERRIDES = {
    kader: {
        combatProfile: {
            aiArchetype: 'brawler',
            dirSpecial: {
                vx: 9.5,
                vy: -11.5,
                hitProperty: 'launch',
                isUppercutHitbox: true,
                isMeleeDirSpecial: true
            }
        },
        passive: {
            type: 'low_hp_rage',
            rageThreshold: 0.32,
            rageMult: 1.25
        }
    },
    haji: {
        combatProfile: {
            aiArchetype: 'brawler',
            dirSpecial: {
                projectile: {
                    type: 'shock',
                    color: '#f97316',
                    vx: 9.5,
                    vy: 0,
                    offsetX: 134,
                    yFromGround: 53,
                    radius: 67,
                    damage: 15,
                    isLow: true,
                    isBurn: false,
                    screenShake: 8,
                    particleOffsetX: 120,
                    particleYFromGround: 24,
                    particleColor: '#f97316',
                    particleCount: 18
                }
            }
        },
        passive: {
            type: 'periodic_pickup',
            intervalTicks: 440
        }
    },
    bagh: {
        combatProfile: {
            aiArchetype: 'rushdown',
            dirSpecial: {
                vx: 13.0,
                vy: -9.5,
                hitProperty: 'overhead',
                isMeleeDirSpecial: true
            }
        },
        passive: {
            type: 'predator_pounce'
        }
    },
    jamuna: {
        combatProfile: {
            aiArchetype: 'rushdown',
            dirSpecial: {
                vx: 12.5,
                vy: 0,
                isMeleeDirSpecial: true
            }
        },
        passive: {
            type: 'move_josh_charge',
            minVx: 2,
            joshPerTick: 0.14
        }
    },
    baul: {
        combatProfile: {
            aiArchetype: 'zoner',
            dirSpecial: {
                projectile: {
                    type: 'raga',
                    color: '#fde047',
                    vx: 3.5,
                    vy: -7.5,
                    offsetX: 180,
                    yFromGround: 96,
                    radius: 82,
                    damage: 16,
                    isLow: false,
                    isBurn: false,
                    screenShake: 0,
                    particleOffsetX: 180,
                    particleYFromGround: 96,
                    particleColor: '#fde047',
                    particleCount: 20
                }
            }
        },
        passive: {
            type: 'backstep_evade',
            invulnFrames: 12
        }
    },
    rupa: {
        combatProfile: {
            aiArchetype: 'rushdown',
            specialProjSpeed: 12.0,
            dirSpecial: {
                vx: 12.0,
                vy: -12.2,
                hitProperty: 'launch',
                isMeleeDirSpecial: true
            }
        },
        passive: {
            type: 'air_damage_bonus',
            airDmgMult: 1.15
        }
    },
    aparajita: {
        combatProfile: {
            aiArchetype: 'zoner',
            specialBurn: true,
            specialExtraBurstColor: '#f97316',
            dirSpecial: {
                projectile: {
                    type: 'agni',
                    color: '#f43f5e',
                    vx: 11.2,
                    vy: 0,
                    offsetX: 144,
                    yFromGround: 62,
                    radius: 72,
                    damage: 17,
                    isLow: true,
                    isBurn: true,
                    screenShake: 7,
                    particleOffsetX: 132,
                    particleYFromGround: 53,
                    particleColor: '#f43f5e',
                    particleCount: 22
                }
            }
        },
        passive: {
            type: 'special_burn'
        }
    },
    borobhai: {
        combatProfile: {
            aiArchetype: 'boss',
            specialProjSpeed: 11.5,
            specialSfx: 'tesla_horn',
            armorOnStates: ['special', 'dir_special'],
            dirSpecial: {
                vx: 11.5,
                vy: -7.5,
                hitProperty: 'overhead',
                isMeleeDirSpecial: true,
                slamBanner: {
                    text: '💰 সিন্ডিকেট চাঁদা স্ল্যাম! CHANDA SLAM!',
                    color: '#fde047',
                    screenShake: 11,
                    particleOffsetX: 108,
                    particleYFromGround: 36,
                    particleCount: 24
                }
            }
        },
        passive: {
            type: 'syndicate_shield',
            chipMult: 0.08,
            passiveJoshPerTick: 0.09
        }
    },
    jashim: {
        combatProfile: {
            aiArchetype: 'brawler',
            specialProjSpeed: 10.5,
            specialLungeVx: 6,
            armorOnStates: ['kick', 'special', 'dir_special'],
            dirSpecial: {
                vx: 9.0,
                vy: 0,
                isMeleeDirSpecial: true
            }
        },
        passive: {
            type: 'super_armor'
        }
    },
    phatakeshto: {
        combatProfile: {
            aiArchetype: 'counter',
            armorOnStates: ['dir_special'],
            dirSpecial: {
                vx: 11.0,
                vy: -4.5,
                hitProperty: 'overhead',
                isMeleeDirSpecial: true
            }
        },
        passive: {
            type: 'block_rebound',
            blockKnockbackMult: 0.6,
            attackerBounceVx: 5.2,
            blockGuardRefund: 4,
            callout: '🛞 REBOUND! +4 GUARD',
            calloutColor: '#f59e0b'
        }
    },
    shesh_alam: {
        combatProfile: {
            aiArchetype: 'zoner',
            dirSpecial: {
                projectile: {
                    type: 'shock',
                    color: '#38bdf8',
                    vx: 10.5,
                    vy: 0,
                    offsetX: 136,
                    yFromGround: 55,
                    radius: 68,
                    damage: 16,
                    isLow: true,
                    isBurn: false,
                    screenShake: 7,
                    particleOffsetX: 124,
                    particleYFromGround: 30,
                    particleColor: '#38bdf8',
                    particleCount: 20
                }
            }
        },
        passive: {
            type: 'chip_reduction',
            chipMult: 0.136,
            callout: '🧊 LIQUIDATED!',
            calloutColor: '#38bdf8'
        }
    },
    escobar: {
        combatProfile: {
            aiArchetype: 'counter',
            dirSpecial: {
                vx: 12.2,
                vy: -3.0,
                hitProperty: 'low',
                isMeleeDirSpecial: true
            }
        },
        passive: {
            type: 'block_meter_bonus',
            blockJoshMult: 1.2,
            callout: '💰 CUSTOMS CUT!',
            calloutColor: '#10b981'
        }
    },
    baba_dewan: {
        combatProfile: {
            aiArchetype: 'counter',
            armorOnStates: ['dir_special'],
            dirSpecial: {
                vx: 12.8,
                vy: -3.5,
                hitProperty: 'mid',
                isMeleeDirSpecial: true
            }
        },
        passive: {
            type: 'counter_hit_josh',
            counterHitJosh: 15,
            callout: '⚡ DEWAN AURA! +15 JOSH',
            calloutColor: '#f59e0b'
        }
    },
    game_baba: {
        combatProfile: {
            aiArchetype: 'zoner',
            dirSpecial: {
                projectile: {
                    type: 'drone',
                    color: '#38bdf8',
                    vx: 12.5,
                    vy: 0,
                    offsetX: 125,
                    yFromFighter: 165,
                    radius: 68,
                    damage: 15,
                    isLow: false,
                    isBurn: false,
                    screenShake: 0,
                    particleOffsetX: 125,
                    particleYFromFighter: 165,
                    particleColor: '#38bdf8',
                    particleCount: 20
                }
            }
        },
        passive: {
            type: 'air_special_josh',
            airSpecialJosh: 4,
            callout: '⚡ OVERCLOCKED!',
            calloutColor: '#38bdf8'
        }
    }
};

function mergeCombatProfile(base = {}, override = {}, rawOverride = {}) {
    const dirBase = base.dirSpecial || {};
    const dirOv = override.dirSpecial || {};
    const dirRaw = rawOverride.dirSpecial || {};
    return {
        aiArchetype: rawOverride.aiArchetype ?? override.aiArchetype ?? base.aiArchetype,
        specialProjSpeed: rawOverride.specialProjSpeed ?? override.specialProjSpeed ?? base.specialProjSpeed,
        specialLungeVx: rawOverride.specialLungeVx ?? override.specialLungeVx ?? base.specialLungeVx,
        specialSfx: rawOverride.specialSfx ?? override.specialSfx ?? base.specialSfx,
        specialBurn: rawOverride.specialBurn ?? override.specialBurn ?? base.specialBurn,
        specialExtraBurstColor: rawOverride.specialExtraBurstColor ?? override.specialExtraBurstColor ?? base.specialExtraBurstColor,
        armorOnStates: Array.isArray(rawOverride.armorOnStates)
            ? [...rawOverride.armorOnStates]
            : (Array.isArray(override.armorOnStates) ? [...override.armorOnStates] : [...(base.armorOnStates || [])]),
        dirSpecial: {
            vx: dirRaw.vx !== undefined ? dirRaw.vx : (dirOv.vx !== undefined ? dirOv.vx : dirBase.vx),
            vy: dirRaw.vy !== undefined ? dirRaw.vy : (dirOv.vy !== undefined ? dirOv.vy : dirBase.vy),
            hitProperty: dirRaw.hitProperty !== undefined ? dirRaw.hitProperty : (dirOv.hitProperty !== undefined ? dirOv.hitProperty : dirBase.hitProperty),
            isUppercutHitbox: dirRaw.isUppercutHitbox !== undefined ? dirRaw.isUppercutHitbox : (dirOv.isUppercutHitbox !== undefined ? dirOv.isUppercutHitbox : dirBase.isUppercutHitbox),
            isMeleeDirSpecial: dirRaw.isMeleeDirSpecial !== undefined ? dirRaw.isMeleeDirSpecial : (dirOv.isMeleeDirSpecial !== undefined ? dirOv.isMeleeDirSpecial : dirBase.isMeleeDirSpecial),
            projectile: dirRaw.projectile ? { ...dirRaw.projectile } : (dirOv.projectile ? { ...dirOv.projectile } : null),
            slamBanner: dirRaw.slamBanner ? { ...dirRaw.slamBanner } : (dirOv.slamBanner ? { ...dirOv.slamBanner } : null)
        }
    };
}

export function normalizeFighterDefinition(raw) {
    const obj = raw && typeof raw === 'object' ? raw : {};
    const builtin = obj.id ? (BUILTIN_CATALOG_OVERRIDES[obj.id] || {}) : {};

    if (!VALID_PROJ_TYPES.includes(obj.projType)) {
        obj.projType = 'shock';
    }

    obj.combatProfile = mergeCombatProfile(
        DEFAULT_COMBAT_PROFILE,
        builtin.combatProfile || {},
        obj.combatProfile || {}
    );

    if (obj.passive && typeof obj.passive === 'object' && obj.passive.type) {
        obj.passive = { ...obj.passive };
    } else if (builtin.passive) {
        obj.passive = { ...builtin.passive };
    } else if (obj.isCustom) {
        obj.passive = {
            type: 'josh_gain_mult',
            joshGainMult: 1.1,
            callout: '🔥 TOURNAMENT SPIRIT!',
            calloutColor: '#fbbf24'
        };
    } else {
        obj.passive = { ...DEFAULT_PASSIVE };
    }

    return obj;
}

// Hydrate built-in roster and hidden pool once at module load
for (let i = 0; i < CHARACTERS.length; i++) {
    normalizeFighterDefinition(CHARACTERS[i]);
}
for (let i = 0; i < HIDDEN_POOL.length; i++) {
    normalizeFighterDefinition(HIDDEN_POOL[i]);
}

export function getRoster() {
    return CHARACTERS;
}

export function getFighterById(id) {
    if (!id) return null;
    return CHARACTERS.find((c) => c.id === id) || HIDDEN_POOL.find((c) => c.id === id) || null;
}

export function getFighterProfile(char) {
    if (char && char.combatProfile) return char.combatProfile;
    return normalizeFighterDefinition(char ? { ...char } : {}).combatProfile;
}

export function getFighterPassive(char) {
    if (char && char.passive && char.passive.type) return char.passive;
    if (char && char.id && BUILTIN_CATALOG_OVERRIDES[char.id]?.passive) {
        return BUILTIN_CATALOG_OVERRIDES[char.id].passive;
    }
    return DEFAULT_PASSIVE;
}

export function registerFighter(raw) {
    const normalized = normalizeFighterDefinition(raw);
    const existingIdx = CHARACTERS.findIndex(
        (c) => c.id === normalized.id || (normalized.slug && c.slug && c.slug === normalized.slug)
    );
    if (existingIdx >= 0) {
        CHARACTERS[existingIdx] = normalized;
    } else {
        CHARACTERS.push(normalized);
    }
    return normalized;
}

# Goli Fighter Domain Glossary

Canonical terms for the Goli Fighter domain. Pure vocabulary — no implementation details.

**MatchSession**: One continuous play session owning the active Bout, score, campaign progression, and deterministic event timeline.

**Bout**: A single fight consisting of up to three rounds between two Fighters inside a Dhaka Arena (or against the Bangla Tesla in a Bonus round).

**Fighter**: A playable or CPU-controlled contender defined by roster attributes, movement weight class, signature moves, and combat state.

**Josh**: A Fighter's three-bar energy resource (0–100) earned through combat, spent on EX specials (1 bar) and Ultimate finishers (3 bars).

**GuardMeter**: A Fighter's defensive stamina gauge (0–100) depleted by blocking attacks and regenerated when not guarding.

**GuardCrush**: The staggered vulnerability state triggered when a Fighter's GuardMeter reaches zero while blocking.

**CounterHit**: An enhanced hit triggered by striking a Fighter during their attack startup before the attack connects, yielding bonus damage and extra impact freeze.

**FakiriParry**: A tight just-frame defensive deflection that cancels incoming damage, grants bonus Josh, and staggers the attacker.

**Gauntlet**: The standardized 8-stage seeded campaign ladder across Dhaka arenas concluding at Don Boro Bhai (used in Arcade and Tournament modes).

**ArenaRenderer**: The stateless visual presenter that draws an Arena, Fighters, effects, and HUD from a MatchSession snapshot.

**FighterCatalog**: The validated roster seam owning each Fighter's CombatProfile, PassiveTrait descriptor, schema normalization, and custom-fighter registration.

**CombatProfile**: Declarative combat parameters for a Fighter (special projectile speed, lunge, burn flag, armor states, directional special kinematics/projectile/hitbox).

**PassiveTrait**: A declarative always-on combat rule attached to a Fighter that alters mechanics and triggers throttled visual feedback when activated.

**GoliPlatformClient**: The single client-side seam managing auth status, mode normalization, Edge-first reward claims, monotonic leaderboard updates, and tournament fighter cloud sync.

**ScreenFlow**: The pure DOM-free state machine owning screen transitions (`title`, `mode`, `select`, `fight`, `moves`), direct mode selection, fighter/arena select step, move-list return stack, and gameplay focus mode.

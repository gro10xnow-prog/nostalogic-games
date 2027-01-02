    const Config = {
      GRID_SIZE: 24,
      TILE_W: 72,
      TILE_H: 36,
      MONTH_MS: 7500,
      TERM_MONTHS: 24,
      SAVE_KEY: 'mayor_of_dhaka_save_v1',
      OB_KEY: 'mayor_dhaka_onboarding_done_v1'
    };

    const TILE = {
      GRASS: 0, WATER: 1, TREES: 2, TOWNHALL: 3,
      ROAD: 4, AVENUE: 5, RICKSHAW: 6, BRIDGE: 7, FLYOVER: 8,
      RES: 9, COM: 10, IND: 11,
      POWER: 12, WATER_PUMP: 13, BAZAAR: 14, MOSQUE: 15, SCHOOL: 16, HOSPITAL: 17,
      RICKSHAW_STAND: 18, MRT_TRACK: 19, MRT_STATION: 20,
      DRAIN: 21, DRAIN_PUMP: 22, SOLAR: 23
    };

    const ROAD_TYPES = new Set([TILE.ROAD, TILE.AVENUE, TILE.RICKSHAW, TILE.BRIDGE, TILE.FLYOVER]);
    const ZONE_TYPES = new Set([TILE.RES, TILE.COM, TILE.IND]);

    const WARDS = [
      { id: 0, name: 'Uttara', color: '#2E9E5B', cx: 5, cy: 5, trait: 'Garden Suburb', resMult: 1.15, comMult: 1.0, indMult: 0.95 },
      { id: 1, name: 'Mirpur', color: '#E82975', cx: 5, cy: 17, trait: 'Maker & Garment Hub', resMult: 1.0, comMult: 1.0, indMult: 1.18 },
      { id: 2, name: 'Banani', color: '#0E8A96', cx: 12, cy: 8, trait: 'Café & Transit Strip', resMult: 1.0, comMult: 1.15, indMult: 1.0 },
      { id: 3, name: 'Gulshan', color: '#F7A600', cx: 18, cy: 7, trait: 'Lakeside Diplomatic', resMult: 1.08, comMult: 1.15, indMult: 0.95 },
      { id: 4, name: 'Mohammadpur', color: '#6A3EA1', cx: 17, cy: 18, trait: 'Old Bazaar Quarter', resMult: 1.10, comMult: 1.10, indMult: 1.0 }
    ];

    const SOUTH_WARDS = [
      { id: 0, name: 'Dhanmondi', color: '#2E9E5B', cx: 5, cy: 6, trait: 'Lake & Campus', resMult: 1.15, comMult: 1.05, indMult: 0.95 },
      { id: 1, name: 'Old Dhaka', color: '#E82975', cx: 7, cy: 16, trait: 'Historic Bazaar', resMult: 1.10, comMult: 1.15, indMult: 1.0 },
      { id: 2, name: 'Motijheel', color: '#0E8A96', cx: 13, cy: 9, trait: 'Financial Core', resMult: 0.95, comMult: 1.22, indMult: 1.0 },
      { id: 3, name: 'Lalbagh', color: '#F7A600', cx: 17, cy: 15, trait: 'Heritage & Craft', resMult: 1.08, comMult: 1.05, indMult: 1.12 },
      { id: 4, name: 'Jatrabari', color: '#6A3EA1', cx: 19, cy: 7, trait: 'River Gateway', resMult: 1.0, comMult: 1.05, indMult: 1.18 }
    ];

    const CITIES = {
      'dhaka-north': { id: 'dhaka-north', name: 'Dhaka North', subtitle: '~6.0M people • Hatirjheel, Gulshan, Uttara, Mirpur' },
      'dhaka-south': { id: 'dhaka-south', name: 'Dhaka South', subtitle: '~4.3M people • Old Dhaka, Buriganga River & Motijheel' }
    };

    const TOOLS = {
      zones: [
        { id: 'res', tile: TILE.RES, name: 'Residential', ico: '🏠', cost: 400 },
        { id: 'com', tile: TILE.COM, name: 'Commercial', ico: '🏪', cost: 550 },
        { id: 'ind', tile: TILE.IND, name: 'Industrial', ico: '🏭', cost: 650 }
      ],
      roads: [
        { id: 'road', tile: TILE.ROAD, name: 'Local Road', ico: '🛣️', cost: 150 },
        { id: 'avenue', tile: TILE.AVENUE, name: 'Wide Avenue', ico: '🚧', cost: 350 },
        { id: 'rickshaw', tile: TILE.RICKSHAW, name: 'Rickshaw Ln', ico: '🚲', cost: 200 },
        { id: 'rstand', tile: TILE.RICKSHAW_STAND, name: 'Rickshaw St.', ico: '🛺', cost: 800, radius: 4 },
        { id: 'flyover', tile: TILE.FLYOVER, name: 'Flyover', ico: '🌉', cost: 1200 },
        { id: 'mrt_track', tile: TILE.MRT_TRACK, name: 'MRT Track', ico: '🚆', cost: 700 },
        { id: 'mrt_station', tile: TILE.MRT_STATION, name: 'MRT Station', ico: '🚉', cost: 3500, radius: 6 }
      ],
      services: [
        { id: 'power', tile: TILE.POWER, name: 'DESCO Sub.', ico: '⚡', cost: 1800 },
        { id: 'solar', tile: TILE.SOLAR, name: 'Solar Grid', ico: '☀️', cost: 1200 },
        { id: 'water', tile: TILE.WATER_PUMP, name: 'WASA Pump', ico: '💧', cost: 1500 },
        { id: 'bazaar', tile: TILE.BAZAAR, name: 'Bazaar', ico: '🧺', cost: 1200, radius: 4 },
        { id: 'mosque', tile: TILE.MOSQUE, name: 'Mosque', ico: '🕌', cost: 1000, radius: 5 },
        { id: 'school', tile: TILE.SCHOOL, name: 'School', ico: '🏫', cost: 1600, radius: 5 },
        { id: 'hospital', tile: TILE.HOSPITAL, name: 'Hospital', ico: '🏥', cost: 2200, radius: 6 },
        { id: 'drain', tile: TILE.DRAIN, name: 'Storm Drain', ico: '🕳️', cost: 500, radius: 3 },
        { id: 'dpump', tile: TILE.DRAIN_PUMP, name: 'Drain Pump', ico: '🌊', cost: 2400, radius: 6 }
      ]
    };

    const UPKEEP = {
      [TILE.AVENUE]: 18, [TILE.BRIDGE]: 25, [TILE.FLYOVER]: 60,
      [TILE.POWER]: 120, [TILE.SOLAR]: 30, [TILE.WATER_PUMP]: 100,
      [TILE.BAZAAR]: 75, [TILE.MOSQUE]: 40, [TILE.SCHOOL]: 110, [TILE.HOSPITAL]: 160,
      [TILE.RICKSHAW_STAND]: 35, [TILE.MRT_TRACK]: 40, [TILE.MRT_STATION]: 220,
      [TILE.DRAIN]: 25, [TILE.DRAIN_PUMP]: 150
    };

    const COSMETICS = [
      { id: 'rickshaw_hall', name: '🎨 Rickshaw-Art Town Hall', cost: 120, type: 'skin', desc: 'Transforms City Corporation Bhaban with vivid rickshaw floral panels & dusk bunting.' },
      { id: 'festival_park', name: '🌳 Festival Park', cost: 80, type: 'landmark', desc: 'Lush banyan lawn with alpana walkways and glowing marigold fairy lights.' },
      { id: 'cultural_plaza', name: '🏛️ Cultural Plaza', cost: 150, type: 'landmark', desc: 'Modernist white memorial arches with a glowing crimson sun backdrop.' },
      { id: 'alpana_roundabout', name: '🌀 Alpana Roundabout', cost: 90, type: 'landmark', desc: 'Hand-painted floral alpana medallion plaza to brighten any ward.' }
    ];

    const MILESTONES = [
      { id: 'GROWING_WARD', title: '🌱 Growing Ward', desc: 'Reach 1,000 Citizens in Dhaka North', reward: 50 },
      { id: 'MEGACITY_MAYOR', title: '🏙️ Megacity Mayor', desc: 'Reach 10,000 Citizens in Dhaka North', reward: 200 },
      { id: 'FIRST_MONSOON_DRY', title: '☂️ Dry Monsoon Master', desc: 'Survive a full Monsoon (M7–M9) with zero floods', reward: 100 },
      { id: 'FIRST_ELECTION_WON', title: '🗳️ First Election Won', desc: 'Win your first Dhaka North Municipal Election', reward: 150 },
      { id: 'TRANSIT_PIONEER', title: '🚆 Transit Pioneer', desc: 'Operate an active 2-station MRT Metro Line', reward: 100 }
    ];

    const OTHER_11_CITIES = [
      { name: 'Chattogram', tag: 'Port & Hills' }, { name: 'Khulna', tag: 'River & Sundarbans' },
      { name: 'Rajshahi', tag: 'Silk & Padma' }, { name: 'Sylhet', tag: 'Hills & Tea' },
      { name: 'Barishal', tag: 'Canals of the South' }, { name: 'Rangpur', tag: 'Northern Plains' },
      { name: 'Cumilla', tag: 'Heritage & Craft' }, { name: 'Narayanganj', tag: 'River Trade' },
      { name: 'Gazipur', tag: 'Industrial Belt' }, { name: 'Mymensingh', tag: 'Brahmaputra' },
      { name: 'Bogura', tag: '13th & Newest Corp.' }
    ];

    /* -------------------------------------------------------------------------
       GAME STATE
       ------------------------------------------------------------------------- */
    const State = {
      cityId: 'dhaka-north',
      cityName: 'Dhaka North',
      started: false,
      grid: [],
      treasury: 50000,
      netCashflow: 0,
      taxRate: 9,
      population: 0,
      happiness: 75,
      month: 1,
      year: 1,
      speed: 1,
      monthAccum: 0,
      rci: { r: 68, c: 52, i: 48 },
      powerCap: 0, powerUse: 0, loadShedding: false, blackoutPhase: 0,
      waterCap: 0, waterUse: 0,
      mrtActive: false,
      floodedCount: 0,
      monsoonHadFlood: false,
      jammedRoads: 0,
      wardStats: WARDS.map(w => ({ ...w, mood: 75, pop: 0, vote: 65 })),
      ledger: { res: 0, com: 0, ind: 0, srv: 0, trn: 0 },
      activeCat: 'inspect',
      activeTool: null,
      overlays: { wards: false, traffic: false },
      camera: { x: 0, y: 0, zoom: 1.0 },
      hoverTile: null,
      selectedTile: { x: 12, y: 12 },
      timeOfDay: 0.25,
      activeModifiers: [],
      eventCooldown: 0,
      ribbonCutDone: false,
      election: {
        termNumber: 1,
        termMonth: 1,
        electionsWon: 0,
        electionsLost: 0,
        dhakaSouthUnlocked: false,
        history: [],
        metrics: { powerOk: 0, floodMonths: 0, jamMonths: 0, totalMonths: 0 }
      },
      audio: { muted: false, volume: 0.65, sfx: true, amb: true, bgm: true, duskChime: false, skyMode: 'auto' },
      platform: {
        walletWon: 100,
        milestones: {},
        ownedCosmetics: {},
        townHallSkin: 'default',
        landmarks: [],
        placingLandmark: null
      }
    };

    /* -------------------------------------------------------------------------
       NOSTALOGIC BRIDGE v1.0.0 (preserves /js/nostalogic-bridge.js claimReward)
       ------------------------------------------------------------------------- */
    const milestoneListeners = [];
    if (typeof window !== 'undefined') {
      window.NostalogicBridge = Object.assign(window.NostalogicBridge || {}, {
        emit(type, payload = {}) {
          const msg = { source: 'MAYOR_OF_DHAKA', version: '2.0.0', type, timestamp: Date.now(), payload };
          try {
            if (window.parent && window.parent !== window) window.parent.postMessage(msg, '*');
            window.postMessage(msg, '*');
          } catch (e) {}
        },
        getWalletBalance() { return State.platform.walletWon; },
        setWalletBalance(won) {
          const n = Math.max(0, Math.floor(Number(won) || 0));
          State.platform.walletWon = n;
          if (typeof UI !== 'undefined') UI.syncHUD();
          if (typeof PlatformSys !== 'undefined') PlatformSys.renderWalletModal();
        },
        onMilestone(cb) { if (typeof cb === 'function') milestoneListeners.push(cb); },
        getSaveData() { return PlatformSys.serialize(); },
        loadSaveData(jsonStr) { return PlatformSys.deserialize(jsonStr); },
        getGameStateSummary() {
          return {
            city: State.cityName, version: '2.0.0', started: State.started,
            term: State.election.termNumber, termMonth: State.election.termMonth,
            population: State.population, treasury: Math.round(State.treasury),
            happiness: Math.round(State.happiness), electionsWon: State.election.electionsWon,
            dhakaSouthUnlocked: !!State.election.dhakaSouthUnlocked, walletWon: State.platform.walletWon
          };
        },
        pause() {
          if (State.speed > 0) State._hostPrevSpeed = State.speed;
          State.speed = 0;
          if (typeof UI !== 'undefined') UI.syncSpeedButtons();
          if (typeof AudioSys !== 'undefined') AudioSys.suspend();
        },
        resume() {
          State.speed = State._hostPrevSpeed || 1;
          if (typeof UI !== 'undefined') UI.syncSpeedButtons();
          if (typeof AudioSys !== 'undefined') AudioSys.resume();
        }
      });
    }

    if (typeof module !== 'undefined' && module.exports) {
      module.exports = {
        Config, TILE, ROAD_TYPES, ZONE_TYPES, WARDS, SOUTH_WARDS,
        CITIES, TOOLS, UPKEEP, COSMETICS, MILESTONES, OTHER_11_CITIES, State
      };
    }


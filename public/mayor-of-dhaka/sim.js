    const Iso = {
      gridToWorld(gx, gy) {
        return {
          x: (gx - gy) * (Config.TILE_W * 0.5),
          y: (gx + gy) * (Config.TILE_H * 0.5)
        };
      },
      worldToGrid(wx, wy) {
        const hw = Config.TILE_W * 0.5, hh = Config.TILE_H * 0.5;
        const gx = Math.floor((wx / hw + wy / hh) * 0.5);
        const gy = Math.floor((wy / hh - wx / hw) * 0.5);
        return { x: gx, y: gy };
      },
      screenToWorld(sx, sy) {
        return {
          x: (sx - Renderer.w * 0.5) / State.camera.zoom + State.camera.x,
          y: (sy - Renderer.h * 0.5) / State.camera.zoom + State.camera.y
        };
      },
      inBounds(x, y) { return x >= 0 && y >= 0 && x < Config.GRID_SIZE && y < Config.GRID_SIZE; },
      activeWards() { return State.cityId === 'dhaka-south' ? SOUTH_WARDS : WARDS; },
      wardFor(x, y) {
        let best = 0, bestD = 9999;
        for (const w of this.activeWards()) {
          const d = Math.hypot(x - w.cx, y - w.cy);
          if (d < bestD) { bestD = d; best = w.id; }
        }
        return best;
      },
      hasAdjacent(x, y, pred) {
        const dirs = [[1,0],[-1,0],[0,1],[0,-1]];
        for (const [dx, dy] of dirs) {
          const nx = x + dx, ny = y + dy;
          if (this.inBounds(nx, ny) && pred(State.grid[ny][nx])) return true;
        }
        return false;
      }
    };

    const MapGen = {
      createFresh(cityId = State.cityId) {
        State.cityId = cityId === 'dhaka-south' ? 'dhaka-south' : 'dhaka-north';
        State.cityName = (CITIES[State.cityId] || CITIES['dhaka-north']).name;
        State.grid = [];
        for (let y = 0; y < Config.GRID_SIZE; y++) {
          const row = [];
          for (let x = 0; x < Config.GRID_SIZE; x++) {
            row.push({
              x, y, type: TILE.GRASS, level: 0, ward: Iso.wardFor(x, y),
              powered: true, watered: true, civic: 0, drained: false, flooded: false,
              traffic: 0, bazaarState: 'steady', variant: (x * 7 + y * 13) % 4
            });
          }
          State.grid.push(row);
        }

        if (State.cityId === 'dhaka-south') {
          // Buriganga River along southern riverfront
          for (let x = 0; x < Config.GRID_SIZE; x++) {
            const shift = Math.round(Math.sin(x * 0.35) * 1);
            for (let dy = 0; dy <= 2; dy++) {
              const ry = 18 + dy + shift;
              if (Iso.inBounds(x, ry)) State.grid[ry][x].type = TILE.WATER;
            }
          }
          // Motijheel Avenue & Old Dhaka cross-streets with 2 Buriganga bridges
          for (let i = 3; i <= 20; i++) State.grid[10][i].type = TILE.AVENUE;
          for (let y = 4; y <= 22; y++) {
            State.grid[y][8].type = State.grid[y][8].type === TILE.WATER ? TILE.BRIDGE : TILE.ROAD;
            State.grid[y][16].type = State.grid[y][16].type === TILE.WATER ? TILE.BRIDGE : TILE.ROAD;
          }
          State.grid[9][12].type = TILE.TOWNHALL;

          // Cozy Old Dhaka starter neighborhood (safe power/water budget)
          const southStarter = [
            [10, 9, TILE.BAZAAR, 0],
            [14, 9, TILE.MOSQUE, 0],
            [9, 9, TILE.RES, 1],
            [11, 11, TILE.RES, 1],
            [13, 11, TILE.COM, 1],
            [10, 11, TILE.RICKSHAW_STAND, 0]
          ];
          for (const [sx, sy, stp, slv] of southStarter) {
            if (Iso.inBounds(sx, sy) && State.grid[sy][sx].type === TILE.GRASS) {
              State.grid[sy][sx].type = stp;
              State.grid[sy][sx].level = slv;
            }
          }
        } else {
          const lakeCoords = [
            [7,15],[8,15],[9,15],[10,15],[11,15],[12,15],[13,15],[14,15],[15,15],
            [8,16],[9,16],[10,16],[11,16],[12,16],[13,16],[14,16],[15,16],[16,16],
            [11,14],[12,14],[13,14],[14,14],[15,17],[16,17]
          ];
          for (const [x, y] of lakeCoords) State.grid[y][x].type = TILE.WATER;

          for (let i = 4; i <= 20; i++) {
            State.grid[11][i].type = TILE.AVENUE;
            if (State.grid[i][11].type === TILE.WATER) State.grid[i][11].type = TILE.BRIDGE;
            else State.grid[i][11].type = TILE.ROAD;
          }
          for (let i = 6; i <= 18; i++) {
            if (State.grid[i][16].type === TILE.WATER) State.grid[i][16].type = TILE.BRIDGE;
            else State.grid[i][16].type = TILE.ROAD;
          }

          State.grid[10][12].type = TILE.TOWNHALL;

          // Cozy Hatirjheel starter neighborhood (frame 1 looks alive & safe on power/water!)
          const northStarter = [
            [10, 10, TILE.BAZAAR, 0],
            [14, 10, TILE.MOSQUE, 0],
            [9, 10, TILE.RES, 1],
            [13, 12, TILE.RES, 1],
            [14, 12, TILE.COM, 1],
            [10, 12, TILE.RICKSHAW_STAND, 0]
          ];
          for (const [sx, sy, stp, slv] of northStarter) {
            if (Iso.inBounds(sx, sy) && State.grid[sy][sx].type === TILE.GRASS) {
              State.grid[sy][sx].type = stp;
              State.grid[sy][sx].level = slv;
            }
          }
        }

        for (let y = 0; y < Config.GRID_SIZE; y++) {
          for (let x = 0; x < Config.GRID_SIZE; x++) {
            const t = State.grid[y][x];
            if (t.type === TILE.GRASS && ((x * 31 + y * 17) % 11 === 0)) {
              t.type = TILE.TREES;
            }
          }
        }
      }
    };

    const FX = {
      popups: [],
      dust: [],
      confetti: [],
      bubbles: [],
      rain: Array.from({ length: 90 }, () => ({ x: Math.random(), y: Math.random(), spd: 0.7 + Math.random() * 0.5 })),
      bubbleTimer: 3,

      addPopup(gx, gy, text, color = '#F5C518') {
        const p = Iso.gridToWorld(gx, gy);
        this.popups.push({ x: p.x, y: p.y - 12, text, color, life: 1.2 });
        if (this.popups.length > 25) this.popups.shift();
      },
      spawnDust(gx, gy) {
        const p = Iso.gridToWorld(gx, gy);
        for (let i = 0; i < 6; i++) {
          const a = (Math.PI * 2 * i) / 6 + Math.random() * 0.5;
          this.dust.push({ x: p.x, y: p.y, vx: Math.cos(a) * 18, vy: Math.sin(a) * 9 - 8, life: 0.55, r: 3 + Math.random() * 2.5 });
        }
        if (this.dust.length > 60) this.dust.splice(0, this.dust.length - 60);
      },
      spawnConfetti(count = 55) {
        const cols = ['#E82975', '#F5C518', '#2E9E5B', '#0E8A96', '#F7A600', '#FDF6E7'];
        for (let i = 0; i < count; i++) {
          this.confetti.push({
            x: Math.random() * Renderer.w, y: -10 - Math.random() * 40,
            vx: (Math.random() - 0.5) * 90, vy: 80 + Math.random() * 110,
            rot: Math.random() * 6, vr: (Math.random() - 0.5) * 8,
            c: cols[i % cols.length], life: 2.6 + Math.random()
          });
        }
        if (this.confetti.length > 140) this.confetti.splice(0, this.confetti.length - 140);
      },
      spawnSpeechBubble() {
        if (this.bubbles.length >= 3) return;
        const season = Sim.getSeason().key;
        const candidates = [];
        for (let y = 0; y < Config.GRID_SIZE; y++) {
          for (let x = 0; x < Config.GRID_SIZE; x++) {
            const t = State.grid[y][x];
            if (ROAD_TYPES.has(t.type) && t.traffic > 95) candidates.push({ x, y, txt: Math.random() < 0.5 ? '🚦 Rasta jam!' : '🚦 30 min ek jaigay!', col: '#E82975' });
            else if (t.flooded) candidates.push({ x, y, txt: Math.random() < 0.5 ? '🌊 Pani jome geche!' : '🌊 Nouka lagbe naki?', col: '#0E8A96' });
            else if (ZONE_TYPES.has(t.type) && t.level > 0 && !t.powered) candidates.push({ x, y, txt: Math.random() < 0.5 ? '⚡ Current nai!' : '⚡ Fan bondho!', col: '#D97706' });
            else if (t.type === TILE.BAZAAR && t.bazaarState === 'thriving') candidates.push({ x, y, txt: '😊 Bazaar-e bhir, darun!', col: '#2E9E5B' });
            else if (t.type === TILE.MRT_STATION && State.mrtActive) candidates.push({ x, y, txt: '🚆 Metro-te 10 minute!', col: '#F5C518' });
            else if (t.type === TILE.RES && t.level >= 2 && t.powered && t.watered && !t.flooded) {
              const nearWater = Iso.hasAdjacent(x, y, n => n.type === TILE.WATER);
              candidates.push({ x, y, txt: nearWater ? '🌬️ Lake-er hawa bhalo!' : '🏡 Darun area, shob ok!', col: '#2E9E5B' });
            }
            else if (t.type === TILE.HOSPITAL || t.type === TILE.SCHOOL) candidates.push({ x, y, txt: t.type === TILE.HOSPITAL ? '🏥 Service ta khub bhalo!' : '🎓 School kache, tension nai!', col: '#0E8A96' });
            else if (t.type === TILE.RICKSHAW_STAND) candidates.push({ x, y, txt: '🚲 Mama, Gulshan jaben?', col: '#E82975' });
            else if (t.type === TILE.DRAIN_PUMP && season === 'monsoon') candidates.push({ x, y, txt: '💧 Drain pump kaj korche!', col: '#00F0FF' });
            else if (t.type === TILE.SOLAR && season === 'summer') candidates.push({ x, y, txt: '☀️ Gorom-e solar bachaiche!', col: '#F7A600' });
          }
        }
        if (!candidates.length) return;
        const pick = candidates[Math.floor(Math.random() * candidates.length)];
        const pos = Iso.gridToWorld(pick.x, pick.y);
        this.bubbles.push({ x: pos.x, y: pos.y - 26, text: pick.txt, col: pick.col, life: 3.6 });
      },
      update(dt) {
        for (let i = this.popups.length - 1; i >= 0; i--) {
          const p = this.popups[i]; p.y -= 20 * dt; p.life -= dt;
          if (p.life <= 0) this.popups.splice(i, 1);
        }
        for (let i = this.dust.length - 1; i >= 0; i--) {
          const d = this.dust[i]; d.x += d.vx * dt; d.y += d.vy * dt; d.life -= dt;
          if (d.life <= 0) this.dust.splice(i, 1);
        }
        for (let i = this.confetti.length - 1; i >= 0; i--) {
          const c = this.confetti[i]; c.x += c.vx * dt; c.y += c.vy * dt; c.rot += c.vr * dt; c.life -= dt;
          if (c.life <= 0) this.confetti.splice(i, 1);
        }
        for (let i = this.bubbles.length - 1; i >= 0; i--) {
          const b = this.bubbles[i]; b.y -= 4 * dt; b.life -= dt;
          if (b.life <= 0) this.bubbles.splice(i, 1);
        }
        if (State.started && State.speed > 0) {
          this.bubbleTimer -= dt;
          if (this.bubbleTimer <= 0) {
            this.bubbleTimer = 3.2 + Math.random() * 3.0;
            this.spawnSpeechBubble();
          }
        }
        if (Sim.getSeason().key === 'monsoon') {
          for (const r of this.rain) {
            r.y += r.spd * dt * 1.4;
            r.x -= r.spd * dt * 0.25;
            if (r.y > 1) { r.y = -0.05; r.x = Math.random() * 1.15; }
          }
        }
      }
    };

    /* -------------------------------------------------------------------------
       TRAFFIC & MRT TRAIN AGENT SIMULATION
       ------------------------------------------------------------------------- */
    const TrafficSim = {
      vehicles: [],
      mrtPath: [],
      mrtProgress: 0,
      mrtDir: 1,
      mrtDwell: 0,

      init() { this.vehicles = []; this.mrtDwell = 0; this.rebuildMrtPath(); },

      rebuildMrtPath() {
        const stations = [];
        const tracks = new Set();
        for (let y = 0; y < Config.GRID_SIZE; y++) {
          for (let x = 0; x < Config.GRID_SIZE; x++) {
            const t = State.grid[y][x];
            if (t.type === TILE.MRT_STATION) { stations.push({ x, y }); tracks.add(`${x},${y}`); }
            else if (t.type === TILE.MRT_TRACK) tracks.add(`${x},${y}`);
          }
        }
        this.mrtPath = [];
        State.mrtActive = false;
        if (stations.length < 2) return;

        const start = stations[0], goal = stations[1];
        const q = [[start]];
        const seen = new Set([`${start.x},${start.y}`]);
        const dirs = [[1,0],[-1,0],[0,1],[0,-1]];
        while (q.length) {
          const path = q.shift();
          const cur = path[path.length - 1];
          if (cur.x === goal.x && cur.y === goal.y) {
            this.mrtPath = path;
            this.mrtProgress = 0;
            this.mrtDir = 1;
            this.mrtDwell = 0.6;
            State.mrtActive = true;
            if (typeof PlatformSys !== 'undefined') PlatformSys.checkMilestone('TRANSIT_PIONEER');
            return;
          }
          for (const [dx, dy] of dirs) {
            const nx = cur.x + dx, ny = cur.y + dy, k = `${nx},${ny}`;
            if (tracks.has(k) && !seen.has(k)) {
              seen.add(k);
              q.push([...path, { x: nx, y: ny }]);
            }
          }
        }
      },

      getMrtCarPose(offsetUnits) {
        if (this.mrtPath.length < 2) return null;
        const maxIdx = this.mrtPath.length - 1;
        const clamped = Math.max(0, Math.min(maxIdx, this.mrtProgress + offsetUnits));
        const i = Math.min(maxIdx - 1, Math.floor(clamped));
        const frac = clamped - i;
        const a = this.mrtPath[i], b = this.mrtPath[i + 1];
        return {
          gx: a.x + (b.x - a.x) * frac,
          gy: a.y + (b.y - a.y) * frac,
          dx: b.x - a.x,
          dy: b.y - a.y
        };
      },

      syncCount() {
        const target = Math.min(50, Math.max(10, Math.floor(State.population / 45) + 8));
        const roads = [];
        for (let y = 0; y < Config.GRID_SIZE; y++)
          for (let x = 0; x < Config.GRID_SIZE; x++)
            if (ROAD_TYPES.has(State.grid[y][x].type)) roads.push(State.grid[y][x]);
        if (!roads.length) return;

        while (this.vehicles.length < target) {
          const r = roads[Math.floor(Math.random() * roads.length)];
          const roll = Math.random();
          const kind = roll < 0.42 ? 'rickshaw' : (roll < 0.7 ? 'cng' : (roll < 0.85 ? 'car' : 'bus'));
          const colors = kind === 'rickshaw' ? ['#E82975', '#F7A600', '#0E8A96'] : (kind === 'cng' ? ['#16A34A'] : (kind === 'bus' ? ['#2563EB', '#DC2626'] : ['#FDF6E7', '#94A3B8']));
          this.vehicles.push({
            x: r.x, y: r.y, tx: r.x, ty: r.y, prevX: r.x, prevY: r.y,
            dx: 1, dy: 0, t: 1, braking: false,
            kind, color: colors[Math.floor(Math.random() * colors.length)]
          });
        }
        if (this.vehicles.length > target) this.vehicles.length = target;
      },

      update(dt) {
        if (!State.started || State.speed === 0) return;
        const spdMult = State.speed === 1 ? 1 : (State.speed === 2 ? 1.65 : 2.3);
        const dirs = [[1,0],[-1,0],[0,1],[0,-1]];

        for (const v of this.vehicles) {
          const curTile = Iso.inBounds(v.x, v.y) ? State.grid[v.y][v.x] : null;
          let baseSpd = v.kind === 'rickshaw' ? 1.05 : (v.kind === 'cng' ? 1.45 : (v.kind === 'bus' ? 1.15 : 1.5));
          v.braking = !!(curTile && (curTile.traffic > 65 || curTile.flooded));
          if (curTile) {
            if (curTile.traffic > 95) baseSpd *= 0.35;
            else if (curTile.traffic > 65) baseSpd *= 0.65;
            if (curTile.flooded) baseSpd *= 0.5;
          }
          v.t += dt * baseSpd * spdMult;
          if (v.t >= 1) {
            const lastX = v.x, lastY = v.y;
            v.x = v.tx; v.y = v.ty; v.t = 0;
            v.prevX = lastX; v.prevY = lastY;
            const opts = [];
            for (const [dx, dy] of dirs) {
              const nx = v.x + dx, ny = v.y + dy;
              if (Iso.inBounds(nx, ny) && ROAD_TYPES.has(State.grid[ny][nx].type)) {
                opts.push(State.grid[ny][nx]);
              }
            }
            if (opts.length) {
              const forwardOpts = opts.filter(o => !(o.x === v.prevX && o.y === v.prevY));
              const pool = forwardOpts.length ? forwardOpts : opts;
              let pick = pool[Math.floor(Math.random() * pool.length)];
              if (v.kind === 'rickshaw') {
                const rl = pool.find(o => o.type === TILE.RICKSHAW);
                if (rl && Math.random() < 0.75) pick = rl;
              }
              v.tx = pick.x; v.ty = pick.y;
              v.dx = v.tx - v.x;
              v.dy = v.ty - v.y;
            }
          }
        }

        if (State.mrtActive && this.mrtPath.length >= 2) {
          if (this.mrtDwell > 0) {
            this.mrtDwell = Math.max(0, this.mrtDwell - dt * spdMult);
          } else {
            this.mrtProgress += dt * 1.9 * spdMult * this.mrtDir;
            if (this.mrtProgress >= this.mrtPath.length - 1) {
              this.mrtProgress = this.mrtPath.length - 1;
              this.mrtDir = -1;
              this.mrtDwell = 1.2;
              if (typeof AudioSys !== 'undefined') AudioSys.playMrtChime();
            } else if (this.mrtProgress <= 0) {
              this.mrtProgress = 0;
              this.mrtDir = 1;
              this.mrtDwell = 1.2;
              if (typeof AudioSys !== 'undefined') AudioSys.playMrtChime();
            }
          }
        }
      }
    };

    /* -------------------------------------------------------------------------
       CITY SIMULATION ENGINE
       ------------------------------------------------------------------------- */
    const Sim = {
      getSeason() {
        const m = ((State.month - 1) % 12) + 1;
        if (m <= 3) return { key: 'winter', label: 'Winter', ico: '🌤️' };
        if (m <= 6) return { key: 'summer', label: 'Summer', ico: '☀️' };
        if (m <= 9) return { key: 'monsoon', label: 'Monsoon', ico: '🌧️' };
        return { key: 'autumn', label: 'Autumn', ico: '🍂' };
      },

      getModSum(key) { return State.activeModifiers.reduce((s, m) => s + (m[key] || 0), 0); },
      getModMult(key) { return State.activeModifiers.reduce((s, m) => s * (m[key] || 1), 1); },

      recalculateAll() {
        const season = this.getSeason();
        const isSummer = season.key === 'summer';
        const isMonsoon = season.key === 'monsoon';
        const isAutumn = season.key === 'autumn';

        let powerCap = 40 + this.getModSum('powerCapBonus');
        let waterCap = 40;
        let powerUse = 0, waterUse = 0;
        let pop = 0, comJobs = 0, indJobs = 0;
        let srvUpkeep = 0, trnUpkeep = 0;

        const civicSources = [];
        const drainSources = [];
        const transitRelievers = [];
        const bazaars = [];

        for (let y = 0; y < Config.GRID_SIZE; y++) {
          for (let x = 0; x < Config.GRID_SIZE; x++) {
            const t = State.grid[y][x];
            t.civic = 0; t.drained = false; t.flooded = false; t.traffic = 0;

            if (UPKEEP[t.type]) {
              if ([TILE.AVENUE, TILE.BRIDGE, TILE.FLYOVER, TILE.RICKSHAW_STAND, TILE.MRT_TRACK, TILE.MRT_STATION].includes(t.type))
                trnUpkeep += UPKEEP[t.type];
              else srvUpkeep += UPKEEP[t.type];
            }

            if (t.type === TILE.POWER) powerCap += 120;
            if (t.type === TILE.SOLAR) powerCap += isSummer ? 95 : 65;
            if (t.type === TILE.WATER_PUMP) {
              const lakeside = Iso.hasAdjacent(x, y, n => n.type === TILE.WATER);
              waterCap += lakeside ? 150 : 120;
            }
            if (t.type === TILE.BAZAAR) { bazaars.push(t); civicSources.push({ x, y, r: 4, v: 12, kind: 'bazaar' }); }
            if (t.type === TILE.MOSQUE) civicSources.push({ x, y, r: 5, v: 9 });
            if (t.type === TILE.SCHOOL) civicSources.push({ x, y, r: 5, v: 10 });
            if (t.type === TILE.HOSPITAL) civicSources.push({ x, y, r: 6, v: 12 });
            if (t.type === TILE.DRAIN) drainSources.push({ x, y, r: 3 });
            if (t.type === TILE.DRAIN_PUMP) {
              const lakeside = Iso.hasAdjacent(x, y, n => n.type === TILE.WATER);
              drainSources.push({ x, y, r: lakeside ? 7 : 6 });
            }
            if (t.type === TILE.RICKSHAW_STAND) {
              transitRelievers.push({ x, y, r: 4, cut: 0.20 });
              civicSources.push({ x, y, r: 4, v: 5 });
            }
            if (t.type === TILE.MRT_STATION && State.mrtActive) {
              transitRelievers.push({ x, y, r: 6, cut: 0.45 });
              civicSources.push({ x, y, r: 6, v: 12 });
            }
          }
        }

        const pDemandMult = (isSummer ? 1.35 : 1.0) * this.getModMult('powerDemandMult');
        const trafficMult = this.getModMult('trafficMult');
        let floodedCount = 0;

        for (let y = 0; y < Config.GRID_SIZE; y++) {
          for (let x = 0; x < Config.GRID_SIZE; x++) {
            const t = State.grid[y][x];
            for (const d of drainSources) {
              if (Math.hypot(x - d.x, y - d.y) <= d.r) { t.drained = true; break; }
            }
            for (const c of civicSources) {
              if (Math.hypot(x - c.x, y - c.y) <= c.r) t.civic += c.v;
            }
            if (ZONE_TYPES.has(t.type) && t.level > 0) {
              const baseP = t.type === TILE.IND ? 8 : (t.type === TILE.COM ? 6 : 5);
              powerUse += baseP * t.level * pDemandMult;
              waterUse += (t.type === TILE.RES ? 6 : 4) * t.level;
              if (t.type === TILE.RES) pop += [0, 35, 110, 260][t.level];
              if (t.type === TILE.COM) comJobs += [0, 25, 80, 180][t.level];
              if (t.type === TILE.IND) indJobs += [0, 30, 90, 200][t.level];
            }
            if (isMonsoon && !t.drained && (ZONE_TYPES.has(t.type) || ROAD_TYPES.has(t.type))) {
              if (t.type !== TILE.FLYOVER && t.type !== TILE.BRIDGE) {
                t.flooded = true;
                if (ZONE_TYPES.has(t.type) && t.level > 0) floodedCount++;
              }
            }
          }
        }

        State.powerCap = Math.round(powerCap);
        State.powerUse = Math.round(powerUse);
        State.waterCap = Math.round(waterCap);
        State.waterUse = Math.round(waterUse);
        State.loadShedding = State.powerUse > State.powerCap;
        State.floodedCount = floodedCount;
        if (isMonsoon && floodedCount > 0) State.monsoonHadFlood = true;

        const waterOk = State.waterUse <= State.waterCap;

        let jammedRoads = 0;
        for (let y = 0; y < Config.GRID_SIZE; y++) {
          for (let x = 0; x < Config.GRID_SIZE; x++) {
            const t = State.grid[y][x];
            if (State.loadShedding) {
              t.powered = ((t.ward + State.blackoutPhase) % 3 !== 0);
            } else {
              t.powered = true;
            }
            t.watered = waterOk;

            if (ROAD_TYPES.has(t.type)) {
              let load = 14;
              for (let dy = -2; dy <= 2; dy++) {
                for (let dx = -2; dx <= 2; dx++) {
                  const nx = x + dx, ny = y + dy;
                  if (Iso.inBounds(nx, ny)) {
                    const n = State.grid[ny][nx];
                    if (ZONE_TYPES.has(n.type) && n.level > 0) load += n.level * 12;
                  }
                }
              }
              let cut = 1;
              for (const tr of transitRelievers) {
                if (Math.hypot(x - tr.x, y - tr.y) <= tr.r) cut *= (1 - tr.cut);
              }
              const cap = t.type === TILE.FLYOVER ? 360 : (t.type === TILE.AVENUE ? 240 : (t.type === TILE.RICKSHAW ? 90 : 100));
              t.traffic = Math.min(150, Math.round((load * cut * trafficMult / cap) * 100));
              if (t.flooded) t.traffic = Math.min(150, Math.round(t.traffic * 1.35));
              if (t.traffic > 95) jammedRoads++;
            }
          }
        }
        State.jammedRoads = jammedRoads;

        for (const b of bazaars) {
          const hasRoad = Iso.hasAdjacent(b.x, b.y, n => ROAD_TYPES.has(n.type));
          let nearHomes = 0;
          for (let dy = -3; dy <= 3; dy++)
            for (let dx = -3; dx <= 3; dx++)
              if (Iso.inBounds(b.x + dx, b.y + dy) && State.grid[b.y + dy][b.x + dx].type === TILE.RES && State.grid[b.y + dy][b.x + dx].level > 0)
                nearHomes++;
          if (!hasRoad || !b.powered || b.flooded) b.bazaarState = 'struggling';
          else if (nearHomes >= 3) b.bazaarState = 'thriving';
          else b.bazaarState = 'steady';
        }

        const activeWardList = Iso.activeWards();
        const wardBuckets = activeWardList.map(w => ({ id: w.id, name: w.name, color: w.color, trait: w.trait, cx: w.cx, cy: w.cy, pop: 0, moodSum: 0, count: 0, tax: 0 }));
        let resTax = 0, comTax = 0, indTax = 0;
        const taxMult = State.taxRate / 9;
        const comBonus = (isAutumn ? 1.15 : 1.0) * this.getModMult('comTaxMult');
        const globalMoodMod = this.getModSum('moodBonus') - (State.election.termNumber - 1) * 2.5;

        for (let y = 0; y < Config.GRID_SIZE; y++) {
          for (let x = 0; x < Config.GRID_SIZE; x++) {
            const t = State.grid[y][x];
            if (!ZONE_TYPES.has(t.type) || t.level === 0) continue;
            const scenic = (t.type === TILE.RES && Iso.hasAdjacent(x, y, n => n.type === TILE.WATER || n.type === TILE.TREES)) ? 4 : 0;
            let m = 70 + Math.min(24, t.civic + scenic) - (State.taxRate - 9) * 3.2 + globalMoodMod;
            if (!t.powered) m -= 25;
            if (!t.watered) m -= 20;
            if (t.flooded) m -= 18;
            const adjJam = Iso.hasAdjacent(x, y, n => ROAD_TYPES.has(n.type) && n.traffic > 95);
            if (adjJam) m -= 14;
            m = Math.max(10, Math.min(100, m));

            const wardCfg = activeWardList[t.ward] || activeWardList[0];
            const wb = wardBuckets[t.ward];
            wb.moodSum += m; wb.count++;
            if (t.type === TILE.RES) wb.pop += [0, 35, 110, 260][t.level];

            const nearThrivingBazaar = t.type === TILE.COM && bazaars.some(b => b.bazaarState === 'thriving' && Math.hypot(b.x - x, b.y - y) <= 3);
            const eff = (0.55 + (m / 100) * 0.65) * (t.flooded ? 0.7 : 1) * (!t.powered ? 0.65 : 1);
            let tileTax = 0;
            if (t.type === TILE.RES) {
              tileTax = [0, 38, 105, 230][t.level] * taxMult * eff * wardCfg.resMult;
              resTax += tileTax;
            }
            if (t.type === TILE.COM) {
              tileTax = [0, 52, 135, 290][t.level] * taxMult * eff * comBonus * wardCfg.comMult * (nearThrivingBazaar ? 1.15 : 1);
              comTax += tileTax;
            }
            if (t.type === TILE.IND) {
              tileTax = [0, 58, 150, 310][t.level] * taxMult * eff * wardCfg.indMult;
              indTax += tileTax;
            }
            wb.tax += tileTax;
          }
        }

        let totalMood = 0, activeWards = 0;
        for (const wb of wardBuckets) {
          const mood = wb.count > 0 ? Math.round(wb.moodSum / wb.count) : Math.max(40, Math.min(85, Math.round(74 - (State.taxRate - 9) * 2.5 + globalMoodMod)));
          wb.mood = mood;
          const recPenalty = State.election.metrics.totalMonths > 0
            ? ((State.election.metrics.floodMonths * 6 + State.election.metrics.jamMonths * 4) / Math.max(1, State.election.metrics.totalMonths))
            : 0;
          wb.vote = Math.max(12, Math.min(96, Math.round(mood * 0.88 + 6 - recPenalty + (State.mrtActive ? 6 : 0))));
          if (wb.count > 0) { totalMood += mood; activeWards++; }
        }
        State.wardStats = wardBuckets;
        State.population = pop;
        State.happiness = activeWards > 0 ? Math.round(totalMood / activeWards) : wardBuckets[0].mood;

        const taxDrag = (State.taxRate - 9) * 5;
        State.rci.r = Math.max(10, Math.min(100, Math.round(68 + (comJobs + indJobs - pop * 0.7) * 0.08 - taxDrag)));
        State.rci.c = Math.max(10, Math.min(100, Math.round(52 + (pop * 0.55 - comJobs) * 0.12 - taxDrag)));
        State.rci.i = Math.max(10, Math.min(100, Math.round(50 + (pop * 0.45 - indJobs) * 0.12 - taxDrag)));

        State.ledger = {
          res: Math.round(resTax), com: Math.round(comTax), ind: Math.round(indTax),
          srv: Math.round(srvUpkeep), trn: Math.round(trnUpkeep)
        };
        State.netCashflow = State.ledger.res + State.ledger.com + State.ledger.ind - srvUpkeep - trnUpkeep;

        if (State.population >= 1000 && typeof PlatformSys !== 'undefined') PlatformSys.checkMilestone('GROWING_WARD');
        if (State.population >= 10000 && typeof PlatformSys !== 'undefined') PlatformSys.checkMilestone('MEGACITY_MAYOR');
      },

      growZones() {
        for (let y = 0; y < Config.GRID_SIZE; y++) {
          for (let x = 0; x < Config.GRID_SIZE; x++) {
            const t = State.grid[y][x];
            if (!ZONE_TYPES.has(t.type) || t.level >= 3) continue;
            const hasRoad = Iso.hasAdjacent(x, y, n => ROAD_TYPES.has(n.type));
            if (!hasRoad) continue;
            const demand = t.type === TILE.RES ? State.rci.r : (t.type === TILE.COM ? State.rci.c : State.rci.i);
            if (demand < 30) continue;

            if (t.level === 0 && Math.random() < 0.55) {
              t.level = 1; if (typeof FX !== 'undefined') FX.spawnDust(x, y);
            } else if (t.level === 1 && t.powered && t.watered && !t.flooded && Math.random() < 0.25) {
              t.level = 2; if (typeof FX !== 'undefined') FX.spawnDust(x, y);
            } else if (t.level === 2 && t.powered && t.watered && !t.flooded && t.civic >= 12 && Math.random() < 0.14) {
              t.level = 3; if (typeof FX !== 'undefined') FX.spawnDust(x, y);
            }
          }
        }
      },

      tickMonth() {
        const prevSeason = this.getSeason().key;
        this.growZones();
        this.recalculateAll();

        State.treasury += State.netCashflow;
        if (typeof AudioSys !== 'undefined') AudioSys.playTaxChime(State.netCashflow >= 0);

        State.election.metrics.totalMonths++;
        if (!State.loadShedding) State.election.metrics.powerOk++;
        if (State.floodedCount > 0) State.election.metrics.floodMonths++;
        if (State.jammedRoads > 2) State.election.metrics.jamMonths++;
        if (typeof ElectionSys !== 'undefined') {
          if (!Array.isArray(State.election.history)) State.election.history = [];
          State.election.history.push(Math.round(ElectionSys.getOverallVote()));
          if (State.election.history.length > Config.TERM_MONTHS) State.election.history.shift();
        }

        State.month++;
        if (State.month > 12) { State.month = 1; State.year++; }
        State.election.termMonth++;

        const newSeason = this.getSeason().key;
        if (prevSeason === 'monsoon' && newSeason === 'autumn') {
          if (!State.monsoonHadFlood && State.population > 100 && typeof PlatformSys !== 'undefined') {
            PlatformSys.checkMilestone('FIRST_MONSOON_DRY');
          }
          State.monsoonHadFlood = false;
        }

        for (let i = State.activeModifiers.length - 1; i >= 0; i--) {
          State.activeModifiers[i].monthsLeft--;
          if (State.activeModifiers[i].monthsLeft <= 0) State.activeModifiers.splice(i, 1);
        }
        if (State.eventCooldown > 0) State.eventCooldown--;

        const left = Config.TERM_MONTHS - State.election.termMonth + 1;
        if (left === 3 && typeof UI !== 'undefined') UI.showToast(`🗳️ Election Campaign begins! 3 months left to win ${State.cityName}!`);

        if (State.election.termMonth > Config.TERM_MONTHS) {
          if (typeof ElectionSys !== 'undefined') ElectionSys.startElectionNight();
        } else {
          if (typeof EventsSys !== 'undefined') EventsSys.maybeTrigger();
        }

        TrafficSim.syncCount();
        if (typeof UI !== 'undefined') {
          UI.syncHUD();
          UI.renderAlertStack();
        }
        if (typeof PlatformSys !== 'undefined') PlatformSys.autoSave(true);
      }
    };

    const Builder = {
      pitchStep: 0,

      canPlace(gx, gy) {
        if (!Iso.inBounds(gx, gy)) return { ok: false, cost: 0 };
        const t = State.grid[gy][gx];

        if (State.platform.placingLandmark) {
          const occupied = State.platform.landmarks.some(l => l.x === gx && l.y === gy);
          return { ok: t.type === TILE.GRASS && !occupied, cost: 0 };
        }
        if (State.activeCat === 'clear') {
          if (t.type === TILE.TOWNHALL || t.type === TILE.WATER) return { ok: false, cost: 0 };
          const hasLm = State.platform.landmarks.some(l => l.x === gx && l.y === gy);
          if (t.type === TILE.GRASS && !hasLm) return { ok: false, cost: 0 };
          return { ok: true, cost: t.type === TILE.TREES ? 50 : 0 };
        }
        const tool = State.activeTool;
        if (!tool) return { ok: false, cost: 0 };

        if (tool.tile === TILE.ROAD && t.type === TILE.WATER) return { ok: true, cost: 450, override: TILE.BRIDGE };
        if (tool.tile === TILE.FLYOVER && (t.type === TILE.ROAD || t.type === TILE.AVENUE || t.type === TILE.GRASS)) return { ok: true, cost: tool.cost };
        if (tool.tile === TILE.MRT_TRACK && (t.type === TILE.GRASS || t.type === TILE.ROAD || t.type === TILE.AVENUE || t.type === TILE.WATER)) return { ok: true, cost: tool.cost };
        if (tool.tile === TILE.AVENUE && t.type === TILE.ROAD) return { ok: true, cost: tool.cost };
        if (t.type === TILE.GRASS) return { ok: true, cost: tool.cost };
        return { ok: false, cost: tool.cost };
      },

      apply(gx, gy) {
        const check = this.canPlace(gx, gy);
        if (!check.ok) {
          if (typeof AudioSys !== 'undefined' && AudioSys.playError) AudioSys.playError();
          return false;
        }
        const t = State.grid[gy][gx];

        if (State.platform.placingLandmark) {
          State.platform.landmarks.push({ id: State.platform.placingLandmark, x: gx, y: gy });
          FX.spawnDust(gx, gy);
          FX.spawnConfetti(30);
          if (typeof AudioSys !== 'undefined') AudioSys.playTaxChime(true);
          if (typeof PlatformSys !== 'undefined') {
            PlatformSys.cancelLandmarkPlacement();
            PlatformSys.autoSave(false);
          }
          if (typeof UI !== 'undefined') UI.showToast(`✨ Landmark placed in ${State.cityName}!`);
          return true;
        }

        if (State.activeCat === 'clear') {
          const lmIdx = State.platform.landmarks.findIndex(l => l.x === gx && l.y === gy);
          if (lmIdx >= 0) {
            State.platform.landmarks.splice(lmIdx, 1);
            FX.spawnDust(gx, gy);
            if (typeof AudioSys !== 'undefined') AudioSys.playBulldoze();
            return true;
          }
          if (t.type === TILE.TREES) {
            if (State.treasury < 50) {
              FX.addPopup(gx, gy, 'Need ৳ 50', '#E82975');
              if (typeof AudioSys !== 'undefined' && AudioSys.playError) AudioSys.playError();
              return false;
            }
            State.treasury -= 50; t.type = TILE.GRASS;
            FX.addPopup(gx, gy, '-৳ 50', '#E82975');
          } else {
            const refund = 150;
            State.treasury += refund; t.type = TILE.GRASS; t.level = 0;
            FX.addPopup(gx, gy, `+৳ ${refund}`, '#00DF89');
          }
          FX.spawnDust(gx, gy);
          if (typeof AudioSys !== 'undefined') AudioSys.playBulldoze();
          TrafficSim.rebuildMrtPath(); Sim.recalculateAll();
          if (typeof UI !== 'undefined') UI.syncHUD();
          return true;
        }

        if (State.treasury < check.cost) {
          FX.addPopup(gx, gy, 'Insufficient Funds!', '#E82975');
          if (typeof AudioSys !== 'undefined' && AudioSys.playError) AudioSys.playError();
          return false;
        }

        State.treasury -= check.cost;
        t.type = check.override ?? State.activeTool.tile;
        t.level = 0;
        t.spawnTime = (typeof performance !== 'undefined' ? performance.now() : Date.now());
        FX.spawnDust(gx, gy);
        FX.addPopup(gx, gy, `-৳ ${check.cost}`, '#F5C518');
        if (typeof AudioSys !== 'undefined') AudioSys.playBuild((this.pitchStep++) % 6);

        if (t.type === TILE.MRT_TRACK || t.type === TILE.MRT_STATION) TrafficSim.rebuildMrtPath();
        if (t.type === TILE.FLYOVER && typeof EventsSys !== 'undefined') EventsSys.triggerRibbonCutting('City Flyover');
        if (t.type === TILE.MRT_STATION && typeof EventsSys !== 'undefined') EventsSys.triggerRibbonCutting('Dhaka MRT Station');

        Sim.recalculateAll();
        TrafficSim.syncCount();
        if (typeof UI !== 'undefined') {
          UI.syncHUD();
          UI.inspectTile(gx, gy);
        }
        return true;
      }
    };

    if (typeof module !== 'undefined' && module.exports) {
      module.exports = { Iso, MapGen, FX, TrafficSim, Sim, Builder };
    }

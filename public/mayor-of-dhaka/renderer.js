    /* -------------------------------------------------------------------------
       MAYOR OF DHAKA v2.5 — BRIGHT GOLDEN-HOUR DIORAMA RENDERER
       Warm painterly storybook aesthetic (Studio Ghibli / Hatirjheel afternoon)
       ------------------------------------------------------------------------- */
    const Renderer = {
      canvas: null, ctx: null, w: 1280, h: 720, dpr: 1,
      boats: [],
      clouds: [
        { x: -380, y: 120, r: 95, spd: 12 },
        { x: 180, y: 260, r: 120, spd: 8 },
        { x: 420, y: 420, r: 85, spd: 15 },
        { x: -120, y: 540, r: 110, spd: 10 }
      ],

      init() {
        this.canvas = document.getElementById('game-canvas');
        this.ctx = this.canvas.getContext('2d');
        this.resize();
        this.centerCamera();
        this.seedBoats();
      },

      seedBoats() {
        const isSouth = State.cityId === 'dhaka-south';
        const colors = ['#E82975', '#F5C518', '#0E8A96', '#D97706', '#2E9E5B'];
        if (isSouth) {
          this.boats = [
            { x0: 2.5, x1: 6.8, y: 19, t: 0.2, spd: 0.11, col: colors[0] },
            { x0: 9.2, x1: 14.8, y: 18.6, t: 0.7, spd: 0.09, col: colors[1] },
            { x0: 17.2, x1: 21.5, y: 19.2, t: 0.4, spd: 0.12, col: colors[2] },
            { x0: 4.0, x1: 7.2, y: 20.1, t: 0.85, spd: 0.10, col: colors[3] }
          ];
        } else {
          this.boats = [
            { x0: 8.2, x1: 10.6, y: 15.2, t: 0.2, spd: 0.14, col: colors[0] },
            { x0: 11.5, x1: 14.6, y: 15.1, t: 0.65, spd: 0.12, col: colors[1] },
            { x0: 9.1, x1: 14.2, y: 16.0, t: 0.35, spd: 0.10, col: colors[2] },
            { x0: 11.6, x1: 13.8, y: 14.2, t: 0.8, spd: 0.13, col: colors[3] }
          ];
        }
      },

      resize() {
        const rect = document.getElementById('stage').getBoundingClientRect();
        this.dpr = Math.min(2, window.devicePixelRatio || 1);
        this.w = rect.width; this.h = rect.height;
        this.canvas.width = Math.round(this.w * this.dpr);
        this.canvas.height = Math.round(this.h * this.dpr);
      },

      centerCamera() {
        const mid = Iso.gridToWorld(Config.GRID_SIZE * 0.5, Config.GRID_SIZE * 0.5);
        State.camera.x = mid.x; State.camera.y = mid.y + 18;
        const isPortraitPhone = this.h > this.w && this.w <= 720;
        State.camera.zoom = isPortraitPhone ? 0.52 : 0.86;
      },

      panToGrid(gx, gy, targetZoom = null) {
        const pos = Iso.gridToWorld(gx, gy);
        State.camera.x = pos.x;
        State.camera.y = pos.y;
        if (targetZoom) {
          State.camera.zoom = Math.max(0.42, Math.min(1.85, targetZoom));
        }
      },

      getDuskFactor() {
        if (State.audio.skyMode === 'day') return 0;
        if (State.audio.skyMode === 'dusk') return 0.92;
        const t = State.timeOfDay;
        if (t < 0.58) return 0;
        if (t < 0.74) return (t - 0.58) / 0.16;
        if (t < 0.90) return 1;
        return Math.max(0, 1 - (t - 0.90) / 0.10);
      },

      getGoldenHourFactor() {
        if (State.audio.skyMode !== 'auto') return State.audio.skyMode === 'day' ? 0.35 : 0;
        const t = State.timeOfDay;
        if (t < 0.42 || t > 0.72) return 0.2;
        return 0.2 + Math.sin(((t - 0.42) / 0.30) * Math.PI) * 0.8;
      },

      getSeasonGroundColors(season, dusk) {
        if (dusk > 0.6) return ['#385E67', '#2F5159'];
        if (season === 'monsoon') return ['#5DA574', '#529568'];
        if (season === 'summer') return ['#84C668', '#75B85B'];
        if (season === 'autumn') return ['#7FC372', '#70B463'];
        return ['#71C86B', '#63BA5E'];
      },

      getBounceScale(t, now) {
        if (!t.spawnTime) return 1;
        const age = (now - t.spawnTime) / 280;
        if (age >= 1 || age < 0) return 1;
        return 0.68 + Math.sin(age * Math.PI * 0.75) * 0.40;
      },

      traceDiamond(ctx, cx, cy, w, h) {
        ctx.beginPath();
        ctx.moveTo(cx, cy - h * 0.5);
        ctx.lineTo(cx + w * 0.5, cy);
        ctx.lineTo(cx, cy + h * 0.5);
        ctx.lineTo(cx - w * 0.5, cy);
        ctx.closePath();
      },

      drawShadow(ctx, cx, cy, w, h, alpha = 0.22) {
        ctx.save();
        this.traceDiamond(ctx, cx + 4, cy + 3, w, h);
        ctx.fillStyle = `rgba(22, 42, 34, ${alpha})`;
        ctx.fill();
        ctx.restore();
      },

      drawBox(ctx, cx, cy, w, h, height, topC, leftC, rightC, litWindows = false, winColor = '#FFE69C', outline = 'rgba(42, 32, 24, 0.22)') {
        const hw = w * 0.5, hh = h * 0.5;
        // Sunlit left facade
        ctx.fillStyle = leftC;
        ctx.beginPath();
        ctx.moveTo(cx - hw, cy); ctx.lineTo(cx, cy + hh);
        ctx.lineTo(cx, cy + hh - height); ctx.lineTo(cx - hw, cy - height);
        ctx.closePath(); ctx.fill();
        ctx.strokeStyle = outline; ctx.lineWidth = 0.75; ctx.stroke();

        // Shaded right facade
        ctx.fillStyle = rightC;
        ctx.beginPath();
        ctx.moveTo(cx + hw, cy); ctx.lineTo(cx, cy + hh);
        ctx.lineTo(cx, cy + hh - height); ctx.lineTo(cx + hw, cy - height);
        ctx.closePath(); ctx.fill();
        ctx.strokeStyle = outline; ctx.lineWidth = 0.75; ctx.stroke();

        // Warm top roof
        ctx.fillStyle = topC;
        this.traceDiamond(ctx, cx, cy - height, w, h);
        ctx.fill();
        ctx.strokeStyle = 'rgba(255, 250, 235, 0.35)'; ctx.lineWidth = 0.85; ctx.stroke();

        if (height >= 13) {
          const rows = Math.min(5, Math.floor(height / 8));
          ctx.fillStyle = litWindows ? winColor : 'rgba(46, 86, 112, 0.58)';
          for (let r = 0; r < rows; r++) {
            const wy = cy - 4 - r * 7.2;
            ctx.fillRect(cx - hw * 0.68, wy - 1.5, 3.8, 3.1);
            ctx.fillRect(cx - hw * 0.34, wy + 1.5, 3.8, 3.1);
            ctx.fillRect(cx + hw * 0.16, wy + 1.5, 3.8, 3.1);
            ctx.fillRect(cx + hw * 0.50, wy - 1.5, 3.8, 3.1);
          }
        }
      },

      drawRoofTank(ctx, x, y) {
        ctx.fillStyle = '#38BDF8';
        ctx.fillRect(x - 2.6, y - 4.5, 5.2, 4.5);
        ctx.fillStyle = '#7DD3FC';
        ctx.beginPath(); ctx.ellipse(x, y - 4.5, 2.6, 1.3, 0, 0, Math.PI * 2); ctx.fill();
      },

      drawBdFlag(ctx, x, y, now) {
        const wave = Math.sin(now * 0.005 + x * 0.1) * 1.4;
        ctx.strokeStyle = '#334155'; ctx.lineWidth = 1.2;
        ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x, y - 13); ctx.stroke();
        ctx.fillStyle = '#006A4E';
        ctx.beginPath();
        ctx.moveTo(x, y - 13);
        ctx.lineTo(x + 9, y - 12 + wave);
        ctx.lineTo(x + 9, y - 7.5 + wave);
        ctx.lineTo(x, y - 8);
        ctx.closePath(); ctx.fill();
        ctx.fillStyle = '#F42A41';
        ctx.beginPath(); ctx.arc(x + 4, y - 10.2 + wave * 0.45, 1.8, 0, Math.PI * 2); ctx.fill();
      },

      drawZoneBuilding(ctx, t, p, w, h, lit, now) {
        const lvl = t.level;
        const bounce = this.getBounceScale(t, now);
        const hasSpriteBank = typeof SpriteBank !== 'undefined';

        if (t.type === TILE.RES) {
          if (lvl >= 3 && hasSpriteBank && SpriteBank.isReady('res_lv3')) {
            this.drawShadow(ctx, p.x, p.y, w * 0.78, h * 0.78, 0.24);
            SpriteBank.draw(ctx, 'res_lv3', p.x, p.y, w, h, { bounce });
            return;
          }
          this.drawShadow(ctx, p.x, p.y, w * 0.76, h * 0.76, 0.22);
          if (lvl === 1) {
            // Cozy Dhaka cream & terracotta cottage house with veranda & tin accent
            this.drawBox(ctx, p.x, p.y, w * 0.64 * bounce, h * 0.64 * bounce, 13 * bounce, '#D97757', '#FDF2DC', '#E8D5B5', lit);
            ctx.fillStyle = '#16A34A';
            this.traceDiamond(ctx, p.x, p.y - 13 * bounce, w * 0.50 * bounce, h * 0.50 * bounce);
            ctx.fill();
            ctx.fillStyle = '#0E7490'; ctx.fillRect(p.x - 3, p.y - 4, 6, 5);
          } else if (lvl === 2) {
            // Mid-rise sunlit coral & cream apartment with rooftop tank & garden
            this.drawBox(ctx, p.x, p.y, w * 0.72 * bounce, h * 0.72 * bounce, 26 * bounce, '#E2C9A6', '#FFF3DF', '#DFB895', lit);
            ctx.fillStyle = '#38A169';
            this.traceDiamond(ctx, p.x - 3, p.y - 26 * bounce, w * 0.42, h * 0.42); ctx.fill();
            this.drawRoofTank(ctx, p.x + 8, p.y - 27 * bounce);
          } else {
            // Fallback Lv3 apartment
            this.drawBox(ctx, p.x, p.y, w * 0.74 * bounce, h * 0.74 * bounce, 38 * bounce, '#F3E2C4', '#FFF6E8', '#E09B7A', lit);
            this.drawRoofTank(ctx, p.x + 8, p.y - 39 * bounce);
            ctx.fillStyle = '#2F855A';
            ctx.beginPath(); ctx.arc(p.x - 6, p.y - 40 * bounce, 5, 0, Math.PI * 2); ctx.fill();
          }
        } else if (t.type === TILE.COM) {
          if (lvl >= 3 && hasSpriteBank && SpriteBank.isReady('com_lv3')) {
            this.drawShadow(ctx, p.x, p.y, w * 0.80, h * 0.80, 0.25);
            SpriteBank.draw(ctx, 'com_lv3', p.x, p.y, w, h, { bounce });
            return;
          }
          this.drawShadow(ctx, p.x, p.y, w * 0.78, h * 0.78, 0.22);
          if (lvl === 1) {
            // Sunlit neighborhood shop with magenta/gold awning
            this.drawBox(ctx, p.x, p.y, w * 0.68 * bounce, h * 0.68 * bounce, 15 * bounce, '#F6DFBA', '#FDEFD2', '#E5C69A', lit, '#FFE4B5');
            ctx.fillStyle = '#E82975'; ctx.fillRect(p.x - 13, p.y - 6, 12, 4);
            ctx.fillStyle = '#F5C518'; ctx.fillRect(p.x + 1, p.y - 6, 12, 4);
          } else if (lvl === 2) {
            // Teal-glass Banani café & office block
            this.drawBox(ctx, p.x, p.y, w * 0.72 * bounce, h * 0.72 * bounce, 28 * bounce, '#9BE0EC', '#5CB8C8', '#2C8EA0', lit, '#FFF3B0');
            ctx.fillStyle = '#E82975'; ctx.fillRect(p.x - 12, p.y - 5, 11, 3.5);
          } else {
            this.drawBox(ctx, p.x, p.y, w * 0.76 * bounce, h * 0.76 * bounce, 44 * bounce, '#8FE0F0', '#48A9BC', '#25798A', lit, '#FEF08A');
            ctx.fillStyle = '#E82975'; ctx.fillRect(p.x - 14, p.y - 45 * bounce, 28, 3.5);
          }
        } else {
          if (lvl >= 2 && hasSpriteBank && SpriteBank.isReady('ind_lv2')) {
            this.drawShadow(ctx, p.x, p.y, w * 0.80, h * 0.80, 0.24);
            SpriteBank.draw(ctx, 'ind_lv2', p.x, p.y, w, h, { bounce });
            return;
          }
          this.drawShadow(ctx, p.x, p.y, w * 0.80, h * 0.80, 0.23);
          const ht = [0, 14, 22, 28][lvl] * bounce;
          // Classic terracotta brick Dhaka garment workshop with green sawtooth roof
          this.drawBox(ctx, p.x, p.y, w * 0.74 * bounce, h * 0.74 * bounce, ht, '#4BA87A', '#D1825C', '#AD6342', lit, '#FDE047');
          ctx.fillStyle = '#9E6247'; ctx.fillRect(p.x + 7, p.y - ht - 11, 4, 11);
          const puff = ((now * 0.0009 + t.x * 0.3) % 1);
          ctx.fillStyle = `rgba(255, 250, 240, ${(1 - puff) * 0.65})`;
          ctx.beginPath(); ctx.arc(p.x + 9 + puff * 6, p.y - ht - 13 - puff * 11, 2.5 + puff * 3, 0, Math.PI * 2); ctx.fill();
        }
      },

      drawSkyBackdrop(ctx, season, dusk, golden, now) {
        const grad = ctx.createLinearGradient(0, 0, 0, this.h);
        if (dusk > 0.65) {
          grad.addColorStop(0, '#16294D');
          grad.addColorStop(0.55, '#2C436E');
          grad.addColorStop(1, '#5B597A');
        } else if (season === 'monsoon') {
          grad.addColorStop(0, '#446880');
          grad.addColorStop(0.55, '#6C8FA2');
          grad.addColorStop(1, '#A2BAC0');
        } else if (golden > 0.55) {
          grad.addColorStop(0, '#5EA8DE');
          grad.addColorStop(0.46, '#A6D8E8');
          grad.addColorStop(0.76, '#FCE0A6');
          grad.addColorStop(1, '#F6C68C');
        } else {
          grad.addColorStop(0, '#55B0E6');
          grad.addColorStop(0.58, '#A9E0F2');
          grad.addColorStop(1, '#FDECC2');
        }
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, this.w, this.h);

        // Soft glowing sun disc & diagonal golden wash (day / golden hour)
        if (dusk < 0.7 && season !== 'monsoon') {
          const sx = this.w * 0.16, sy = this.h * 0.16;
          const sunGlow = ctx.createRadialGradient(sx, sy, 12, sx, sy, this.w * 0.48);
          sunGlow.addColorStop(0, `rgba(255, 245, 200, ${(0.55 * (1 - dusk)).toFixed(2)})`);
          sunGlow.addColorStop(0.28, `rgba(255, 224, 148, ${(0.22 * (1 - dusk)).toFixed(2)})`);
          sunGlow.addColorStop(1, 'rgba(255, 224, 148, 0)');
          ctx.fillStyle = sunGlow;
          ctx.fillRect(0, 0, this.w, this.h);
        }

        // Distant soft storybook horizon clouds in sky
        ctx.fillStyle = dusk > 0.5 ? 'rgba(226, 232, 255, 0.12)' : (season === 'monsoon' ? 'rgba(220, 234, 242, 0.28)' : 'rgba(255, 252, 242, 0.52)');
        for (let i = 0; i < 4; i++) {
          const cx = ((now * 0.008 * (i % 2 === 0 ? 1 : 0.6) + i * 390) % (this.w + 300)) - 150;
          const cy = 92 + (i % 3) * 76;
          ctx.beginPath();
          ctx.ellipse(cx, cy, 88, 22, 0, 0, Math.PI * 2);
          ctx.ellipse(cx + 38, cy - 12, 48, 18, 0, 0, Math.PI * 2);
          ctx.ellipse(cx - 34, cy - 8, 42, 16, 0, 0, Math.PI * 2);
          ctx.fill();
        }
      },

      drawIslandPlinth(ctx, dusk) {
        const N = Config.GRID_SIZE;
        const hw = Config.TILE_W * 0.5;
        const hh = Config.TILE_H * 0.5;
        const top = Iso.gridToWorld(0, 0);
        const right = Iso.gridToWorld(N - 1, 0);
        const bottom = Iso.gridToWorld(N - 1, N - 1);
        const left = Iso.gridToWorld(0, N - 1);

        const pLeft = { x: left.x - hw, y: left.y };
        const pBottom = { x: bottom.x, y: bottom.y + hh };
        const pRight = { x: right.x + hw, y: right.y };
        const pTop = { x: top.x, y: top.y - hh };

        const slabH = 34;

        // Soft floating shadow under the entire island
        ctx.save();
        ctx.fillStyle = dusk > 0.5 ? 'rgba(8, 14, 30, 0.34)' : 'rgba(26, 62, 82, 0.18)';
        ctx.beginPath();
        ctx.moveTo(pTop.x, pTop.y + slabH + 26);
        ctx.lineTo(pRight.x + 12, pRight.y + slabH + 22);
        ctx.lineTo(pBottom.x, pBottom.y + slabH + 34);
        ctx.lineTo(pLeft.x - 12, pLeft.y + slabH + 22);
        ctx.closePath();
        ctx.fill();
        ctx.restore();

        // Left vertical face (grass lip + warm terracotta earth + river bedrock)
        ctx.fillStyle = dusk > 0.5 ? '#2B4B44' : '#4C9A48';
        ctx.beginPath();
        ctx.moveTo(pLeft.x, pLeft.y); ctx.lineTo(pBottom.x, pBottom.y);
        ctx.lineTo(pBottom.x, pBottom.y + 8); ctx.lineTo(pLeft.x, pLeft.y + 8);
        ctx.closePath(); ctx.fill();

        ctx.fillStyle = dusk > 0.5 ? '#5E4638' : '#BC8B5F';
        ctx.beginPath();
        ctx.moveTo(pLeft.x, pLeft.y + 8); ctx.lineTo(pBottom.x, pBottom.y + 8);
        ctx.lineTo(pBottom.x, pBottom.y + 23); ctx.lineTo(pLeft.x, pLeft.y + 23);
        ctx.closePath(); ctx.fill();

        ctx.fillStyle = dusk > 0.5 ? '#3D302D' : '#8A6043';
        ctx.beginPath();
        ctx.moveTo(pLeft.x, pLeft.y + 23); ctx.lineTo(pBottom.x, pBottom.y + 23);
        ctx.lineTo(pBottom.x, pBottom.y + slabH); ctx.lineTo(pLeft.x, pLeft.y + slabH);
        ctx.closePath(); ctx.fill();

        // Right vertical face (cooler shaded earth)
        ctx.fillStyle = dusk > 0.5 ? '#213B36' : '#3C813A';
        ctx.beginPath();
        ctx.moveTo(pRight.x, pRight.y); ctx.lineTo(pBottom.x, pBottom.y);
        ctx.lineTo(pBottom.x, pBottom.y + 8); ctx.lineTo(pRight.x, pRight.y + 8);
        ctx.closePath(); ctx.fill();

        ctx.fillStyle = dusk > 0.5 ? '#4B362B' : '#966A46';
        ctx.beginPath();
        ctx.moveTo(pRight.x, pRight.y + 8); ctx.lineTo(pBottom.x, pBottom.y + 8);
        ctx.lineTo(pBottom.x, pBottom.y + 23); ctx.lineTo(pRight.x, pRight.y + 23);
        ctx.closePath(); ctx.fill();

        ctx.fillStyle = dusk > 0.5 ? '#2E2322' : '#6A4732';
        ctx.beginPath();
        ctx.moveTo(pRight.x, pRight.y + 23); ctx.lineTo(pBottom.x, pBottom.y + 23);
        ctx.lineTo(pBottom.x, pBottom.y + slabH); ctx.lineTo(pRight.x, pRight.y + slabH);
        ctx.closePath(); ctx.fill();
      },

      drawBoats(ctx, now, dusk) {
        if (!this.boats.length) return;
        for (const b of this.boats) {
          const cycle = (now * 0.00018 * b.spd * 12 + b.t) % 2;
          const goingRight = cycle < 1;
          const u = goingRight ? cycle : 2 - cycle;
          const gx = b.x0 + (b.x1 - b.x0) * u;
          const gy = b.y + Math.sin(now * 0.002 + b.t * 10) * 0.06;
          if (!Iso.inBounds(Math.floor(gx), Math.floor(gy))) continue;
          const tile = State.grid[Math.floor(gy)][Math.floor(gx)];
          if (tile.type !== TILE.WATER && tile.type !== TILE.BRIDGE) continue;
          const p = Iso.gridToWorld(gx, gy);

          ctx.save();
          ctx.translate(p.x, p.y);
          // Gentle wake ripple
          ctx.strokeStyle = dusk > 0.5 ? 'rgba(180, 240, 255, 0.35)' : 'rgba(255, 255, 255, 0.52)';
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.ellipse(goingRight ? -4 : 4, 2, 7.5, 2.6, 0, 0, Math.PI * 2);
          ctx.stroke();

          // Curved wooden nouka hull
          ctx.fillStyle = '#5C3A21';
          ctx.beginPath();
          ctx.moveTo(-7, 0); ctx.quadraticCurveTo(0, 4.5, 7, 0);
          ctx.lineTo(5, -2); ctx.quadraticCurveTo(0, 1.2, -5, -2);
          ctx.closePath(); ctx.fill();

          // Colorful bamboo canopy (chhoi)
          ctx.fillStyle = b.col;
          ctx.beginPath();
          ctx.ellipse(0, -2.5, 4, 2.6, 0, Math.PI, 0);
          ctx.fill();
          ctx.strokeStyle = '#FDE68A'; ctx.lineWidth = 0.7; ctx.stroke();

          if (dusk > 0.35) {
            ctx.fillStyle = '#FEF08A';
            ctx.beginPath(); ctx.arc(goingRight ? 5 : -5, -1.5, 1.3, 0, Math.PI * 2); ctx.fill();
          }
          ctx.restore();
        }
      },

      drawClouds(ctx, now) {
        ctx.save();
        ctx.fillStyle = 'rgba(255, 252, 245, 0.08)';
        for (const c of this.clouds) {
          const cx = ((c.x + now * 0.012 * c.spd + 900) % 1800) - 900;
          ctx.beginPath();
          ctx.ellipse(cx, c.y, c.r, c.r * 0.42, 0, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      },

      drawTile(ctx, t, now, dusk, season = 'winter') {
        const p = Iso.gridToWorld(t.x, t.y);
        const w = Config.TILE_W, h = Config.TILE_H;
        const lit = t.powered && dusk > 0.25;
        const bounce = this.getBounceScale(t, now);
        const hasSpriteBank = typeof SpriteBank !== 'undefined';

        this.traceDiamond(ctx, p.x, p.y, w, h);
        if (t.type === TILE.WATER) {
          const sh = Math.sin(now * 0.0028 + t.x * 0.7 + t.y) * 9;
          const r = dusk > 0.55 ? 28 : (season === 'monsoon' ? 38 : 44);
          const g = dusk > 0.55 ? 88 + sh * 0.6 : (season === 'monsoon' ? 128 + sh : 168 + sh);
          const b = dusk > 0.55 ? 118 + sh * 0.7 : (season === 'monsoon' ? 156 + sh : 198 + sh);
          // Seamless water fill (slight bleed hides grid hairline between adjacent water tiles)
          ctx.fillStyle = `rgb(${r}, ${Math.round(g)}, ${Math.round(b)})`;
          ctx.fill();
          ctx.strokeStyle = `rgb(${r}, ${Math.round(g)}, ${Math.round(b)})`;
          ctx.lineWidth = 1.2;
          ctx.stroke();

          // Soft sandy shoreline edge only on sides touching land
          const hw = w * 0.5, hh = h * 0.5;
          ctx.strokeStyle = dusk > 0.5 ? 'rgba(180, 224, 232, 0.25)' : 'rgba(255, 240, 200, 0.52)';
          ctx.lineWidth = 2.4;
          const isLand = (nx, ny) => !Iso.inBounds(nx, ny) || (State.grid[ny][nx].type !== TILE.WATER && State.grid[ny][nx].type !== TILE.BRIDGE);
          if (isLand(t.x, t.y - 1)) { ctx.beginPath(); ctx.moveTo(p.x, p.y - hh); ctx.lineTo(p.x + hw, p.y); ctx.stroke(); }
          if (isLand(t.x + 1, t.y)) { ctx.beginPath(); ctx.moveTo(p.x + hw, p.y); ctx.lineTo(p.x, p.y + hh); ctx.stroke(); }
          if (isLand(t.x, t.y + 1)) { ctx.beginPath(); ctx.moveTo(p.x, p.y + hh); ctx.lineTo(p.x - hw, p.y); ctx.stroke(); }
          if (isLand(t.x - 1, t.y)) { ctx.beginPath(); ctx.moveTo(p.x - hw, p.y); ctx.lineTo(p.x, p.y - hh); ctx.stroke(); }

          // Soft staggered sunlit wave glints (painterly dashes instead of uniform rings)
          if ((t.x * 3 + t.y * 5) % 2 === 0) {
            const drift = Math.sin(now * 0.0018 + t.x * 1.1 + t.y * 0.7) * 5;
            ctx.strokeStyle = dusk > 0.45 ? 'rgba(150, 236, 255, 0.34)' : 'rgba(255, 252, 235, 0.48)';
            ctx.lineWidth = 1.4;
            ctx.lineCap = 'round';
            ctx.beginPath();
            ctx.moveTo(p.x - 8 + drift, p.y - 2);
            ctx.quadraticCurveTo(p.x + drift, p.y - 4, p.x + 8 + drift, p.y - 2);
            ctx.stroke();
            ctx.beginPath();
            ctx.moveTo(p.x - 4 - drift * 0.6, p.y + 4);
            ctx.lineTo(p.x + 6 - drift * 0.6, p.y + 4);
            ctx.stroke();
          }
          return;
        } else {
          const [gA, gB] = this.getSeasonGroundColors(season, dusk);
          ctx.fillStyle = (t.x + t.y) % 2 === 0 ? gA : gB;
          ctx.fill();
          ctx.strokeStyle = dusk > 0.5 ? 'rgba(255, 255, 255, 0.06)' : 'rgba(42, 92, 42, 0.14)';
          ctx.lineWidth = 0.7;
          ctx.stroke();
        }

        if (State.overlays.wards) {
          this.traceDiamond(ctx, p.x, p.y, w - 2, h - 1);
          ctx.fillStyle = (Iso.activeWards()[t.ward] || WARDS[0]).color + '55';
          ctx.fill();
        }

        if (ROAD_TYPES.has(t.type)) {
          this.traceDiamond(ctx, p.x, p.y, w, h);
          if (t.type === TILE.RICKSHAW) ctx.fillStyle = '#9D5B63';
          else if (t.type === TILE.AVENUE) ctx.fillStyle = '#536273';
          else if (t.type === TILE.BRIDGE) ctx.fillStyle = '#6B7C8E';
          else ctx.fillStyle = '#5C6B7C';
          ctx.fill();
          ctx.strokeStyle = 'rgba(255, 248, 230, 0.25)'; ctx.lineWidth = 0.7; ctx.stroke();

          ctx.strokeStyle = t.type === TILE.AVENUE ? '#FDE047' : (t.type === TILE.RICKSHAW ? '#F9A8D4' : (t.type === TILE.BRIDGE ? '#E0F2FE' : 'rgba(255, 252, 240, 0.65)'));
          ctx.lineWidth = t.type === TILE.AVENUE ? 2 : 1.1;
          ctx.beginPath(); ctx.moveTo(p.x - 10, p.y - 5); ctx.lineTo(p.x + 10, p.y + 5); ctx.stroke();

          if (t.type === TILE.BRIDGE) {
            ctx.save();
            ctx.strokeStyle = dusk > 0.3 ? '#38BDF8' : '#FFFFFF';
            ctx.lineWidth = 2.4;
            ctx.beginPath();
            ctx.moveTo(p.x - 19, p.y); ctx.quadraticCurveTo(p.x, p.y - 20, p.x + 19, p.y);
            ctx.stroke();
            ctx.strokeStyle = '#F5C518'; ctx.lineWidth = 1.1;
            ctx.beginPath();
            ctx.moveTo(p.x - 15, p.y - 2); ctx.quadraticCurveTo(p.x, p.y - 14, p.x + 15, p.y - 2);
            ctx.stroke();
            ctx.restore();
          }

          if (t.type === TILE.FLYOVER) {
            this.drawShadow(ctx, p.x, p.y, w * 0.8, h * 0.8, 0.28);
            this.drawBox(ctx, p.x, p.y - 5, w * 0.82, h * 0.82, 9, '#94A3B8', '#CBD5E1', '#64748B');
            ctx.strokeStyle = '#F5C518'; ctx.lineWidth = 1.5;
            ctx.beginPath(); ctx.moveTo(p.x - 18, p.y - 14); ctx.lineTo(p.x + 18, p.y + 4); ctx.stroke();
          }

          if (State.overlays.traffic) {
            this.traceDiamond(ctx, p.x, p.y, w - 4, h - 2);
            ctx.fillStyle = t.traffic > 95 ? 'rgba(232,41,117,0.72)' : (t.traffic > 65 ? 'rgba(247,166,0,0.65)' : 'rgba(0,223,137,0.55)');
            ctx.fill();
          }

          if (dusk > 0.25 && t.powered) {
            const lamp = ctx.createRadialGradient(p.x, p.y - 2, 1, p.x, p.y - 2, 20);
            lamp.addColorStop(0, `rgba(255, 232, 148, ${(0.34 * dusk).toFixed(2)})`);
            lamp.addColorStop(1, 'rgba(255, 232, 148, 0)');
            ctx.fillStyle = lamp;
            ctx.beginPath(); ctx.arc(p.x, p.y - 2, 20, 0, Math.PI * 2); ctx.fill();
          }
        }
        else if (t.type === TILE.TREES) {
          this.drawShadow(ctx, p.x, p.y, w * 0.50, h * 0.48, 0.22);
          ctx.fillStyle = '#6B442A'; ctx.fillRect(p.x - 2, p.y - 12, 4, 12);
          // Lush layered tropical mango/rain-tree canopy
          ctx.fillStyle = dusk > 0.5 ? '#1D5A3E' : '#2C8A4B';
          ctx.beginPath(); ctx.arc(p.x, p.y - 18, 11.5, 0, Math.PI * 2); ctx.fill();
          ctx.fillStyle = dusk > 0.5 ? '#28734F' : '#46B562';
          ctx.beginPath(); ctx.arc(p.x - 5, p.y - 14, 7.2, 0, Math.PI * 2); ctx.fill();
          ctx.fillStyle = dusk > 0.5 ? '#226344' : '#399F54';
          ctx.beginPath(); ctx.arc(p.x + 5, p.y - 14, 6.8, 0, Math.PI * 2); ctx.fill();
          ctx.fillStyle = dusk > 0.5 ? 'rgba(120,200,140,0.25)' : 'rgba(218, 255, 168, 0.48)';
          ctx.beginPath(); ctx.arc(p.x - 3, p.y - 21, 5.2, 0, Math.PI * 2); ctx.fill();
        }
        else if (t.type === TILE.TOWNHALL) {
          const rick = State.platform.townHallSkin === 'rickshaw_hall';
          const spKey = rick && hasSpriteBank && SpriteBank.isReady('townhall_rickshaw') ? 'townhall_rickshaw' : 'townhall';
          this.drawShadow(ctx, p.x, p.y, w * 0.92, h * 0.92, 0.28);
          if (!hasSpriteBank || !SpriteBank.draw(ctx, spKey, p.x, p.y, w, h, { bounce })) {
            this.drawBox(ctx, p.x, p.y, w * 0.88, h * 0.88, 6, '#E2D8C4', '#CBBDA4', '#B1A188');
            this.drawBox(ctx, p.x, p.y - 6, w * 0.78, h * 0.78, 24,
              rick ? '#E82975' : '#FFF4E0', rick ? '#00C2D1' : '#F3E3C6', rick ? '#F5C518' : '#D4BEA0', lit);
            ctx.fillStyle = rick ? '#F5C518' : '#0E8A7D';
            ctx.beginPath(); ctx.arc(p.x, p.y - 31, 9, Math.PI, 0); ctx.fill();
            this.drawBdFlag(ctx, p.x, p.y - 38, now);
          }
        }
        else if (ZONE_TYPES.has(t.type)) {
          const baseCol = t.type === TILE.RES ? '#22C55E' : (t.type === TILE.COM ? '#EC4899' : '#F59E0B');
          this.traceDiamond(ctx, p.x, p.y, w - 4, h - 2);
          ctx.fillStyle = baseCol + (t.level === 0 ? '40' : '24'); ctx.fill();
          ctx.strokeStyle = baseCol + 'BB'; ctx.lineWidth = 1.3; ctx.stroke();

          if (t.level > 0) {
            this.drawZoneBuilding(ctx, t, p, w, h, lit, now);
          }
        }
        else if (t.type === TILE.POWER) {
          this.drawShadow(ctx, p.x, p.y, w * 0.8, h * 0.8);
          this.drawBox(ctx, p.x, p.y, w * 0.74 * bounce, h * 0.74 * bounce, 18 * bounce, '#FBBF24', '#FDE68A', '#D97706', lit);
          ctx.fillStyle = '#78350F'; ctx.font = 'bold 12px sans-serif'; ctx.textAlign = 'center'; ctx.fillText('⚡', p.x, p.y - 21 * bounce);
        }
        else if (t.type === TILE.SOLAR) {
          this.drawShadow(ctx, p.x, p.y, w * 0.8, h * 0.8);
          this.drawBox(ctx, p.x, p.y, w * 0.78 * bounce, h * 0.78 * bounce, 8 * bounce, '#38BDF8', '#0284C7', '#075985');
          ctx.strokeStyle = '#E0F2FE'; ctx.lineWidth = 1;
          ctx.beginPath(); ctx.moveTo(p.x - 12, p.y - 8); ctx.lineTo(p.x + 12, p.y - 8); ctx.stroke();
        }
        else if (t.type === TILE.WATER_PUMP) {
          this.drawShadow(ctx, p.x, p.y, w * 0.76, h * 0.76);
          this.drawBox(ctx, p.x, p.y, w * 0.72 * bounce, h * 0.72 * bounce, 15 * bounce, '#7DD3FC', '#38BDF8', '#0284C7');
          ctx.fillStyle = '#E0F2FE'; ctx.beginPath(); ctx.arc(p.x, p.y - 20 * bounce, 7.2, 0, Math.PI * 2); ctx.fill();
        }
        else if (t.type === TILE.BAZAAR) {
          this.drawShadow(ctx, p.x, p.y, w * 0.84, h * 0.84, 0.24);
          if (!hasSpriteBank || !SpriteBank.draw(ctx, 'bazaar', p.x, p.y, w, h, { bounce })) {
            this.drawBox(ctx, p.x, p.y, w * 0.82 * bounce, h * 0.82 * bounce, 11 * bounce, t.bazaarState === 'struggling' ? '#94A3B8' : '#E82975', '#F5C518', '#0E8A96');
            ctx.fillStyle = '#FFF8DC';
            ctx.beginPath(); ctx.arc(p.x - 9, p.y - 13, 2.2, 0, Math.PI * 2); ctx.arc(p.x + 9, p.y - 13, 2.2, 0, Math.PI * 2); ctx.fill();
          }
        }
        else if (t.type === TILE.MOSQUE) {
          this.drawShadow(ctx, p.x, p.y, w * 0.84, h * 0.84, 0.24);
          if (!hasSpriteBank || !SpriteBank.draw(ctx, 'mosque', p.x, p.y, w, h, { bounce })) {
            this.drawBox(ctx, p.x, p.y, w * 0.78 * bounce, h * 0.78 * bounce, 16 * bounce, '#FFFFFF', '#F1F5F9', '#CBD5E1', lit);
            ctx.fillStyle = '#0D9488'; ctx.beginPath(); ctx.arc(p.x, p.y - 19 * bounce, 8.5, Math.PI, 0); ctx.fill();
            ctx.fillStyle = '#FFFFFF'; ctx.fillRect(p.x - 15, p.y - 28 * bounce, 3, 18 * bounce); ctx.fillRect(p.x + 12, p.y - 28 * bounce, 3, 18 * bounce);
          }
        }
        else if (t.type === TILE.SCHOOL) {
          this.drawShadow(ctx, p.x, p.y, w * 0.84, h * 0.84, 0.24);
          if (!hasSpriteBank || !SpriteBank.draw(ctx, 'school', p.x, p.y, w, h, { bounce })) {
            this.drawBox(ctx, p.x, p.y, w * 0.82 * bounce, h * 0.82 * bounce, 16 * bounce, '#3B825E', '#D97757', '#B45B3E', lit);
            this.drawBdFlag(ctx, p.x - 8, p.y - 16 * bounce, now);
          }
        }
        else if (t.type === TILE.HOSPITAL) {
          this.drawShadow(ctx, p.x, p.y, w * 0.86, h * 0.86, 0.24);
          if (!hasSpriteBank || !SpriteBank.draw(ctx, 'hospital', p.x, p.y, w, h, { bounce })) {
            this.drawBox(ctx, p.x, p.y, w * 0.84 * bounce, h * 0.84 * bounce, 24 * bounce, '#F8FAFC', '#E2E8F0', '#CBD5E1', lit);
            ctx.fillStyle = '#E11D48'; ctx.fillRect(p.x - 6, p.y - 27 * bounce, 12, 3.5); ctx.fillRect(p.x - 1.75, p.y - 31 * bounce, 3.5, 12);
          }
        }
        else if (t.type === TILE.RICKSHAW_STAND) {
          this.drawShadow(ctx, p.x, p.y, w * 0.80, h * 0.80, 0.22);
          // Warm paved bay
          this.traceDiamond(ctx, p.x, p.y, w * 0.86, h * 0.86);
          ctx.fillStyle = '#E5D5BA'; ctx.fill();
          ctx.strokeStyle = 'rgba(130, 95, 65, 0.35)'; ctx.lineWidth = 1; ctx.stroke();
          // Open-sided wooden pillars
          ctx.fillStyle = '#6B442A';
          ctx.fillRect(p.x - 16, p.y - 12, 2.5, 11);
          ctx.fillRect(p.x + 13.5, p.y - 12, 2.5, 11);
          ctx.fillRect(p.x - 1, p.y - 4, 2.5, 10);
          // Festive striped rickshaw-art canopy roof
          this.traceDiamond(ctx, p.x, p.y - 11, w * 0.68 * bounce, h * 0.68 * bounce);
          ctx.fillStyle = '#E82975'; ctx.fill();
          ctx.strokeStyle = '#F5C518'; ctx.lineWidth = 1.6; ctx.stroke();
          this.traceDiamond(ctx, p.x, p.y - 12.5, w * 0.42 * bounce, h * 0.42 * bounce);
          ctx.fillStyle = '#0E8A96'; ctx.fill();
          // Tiny parked colorful rickshaw hoods underneath
          ctx.fillStyle = '#F5C518'; ctx.beginPath(); ctx.ellipse(p.x - 6, p.y + 1, 4, 2.6, 0, Math.PI, 0); ctx.fill();
          ctx.fillStyle = '#16A34A'; ctx.beginPath(); ctx.ellipse(p.x + 6, p.y - 1, 4, 2.6, 0, Math.PI, 0); ctx.fill();
        }
        else if (t.type === TILE.DRAIN) {
          this.traceDiamond(ctx, p.x, p.y, w * 0.62, h * 0.62); ctx.fillStyle = '#64748B'; ctx.fill();
          ctx.strokeStyle = '#38BDF8'; ctx.lineWidth = 1.2; ctx.stroke();
        }
        else if (t.type === TILE.DRAIN_PUMP) {
          this.drawShadow(ctx, p.x, p.y, w * 0.8, h * 0.8);
          this.drawBox(ctx, p.x, p.y, w * 0.78 * bounce, h * 0.78 * bounce, 15 * bounce, '#22D3EE', '#0E8A96', '#155E75');
        }
        else if (t.type === TILE.MRT_TRACK) {
          this.drawShadow(ctx, p.x, p.y, w * 0.44, h * 0.44, 0.2);
          this.drawBox(ctx, p.x, p.y, w * 0.22, h * 0.22, 13, '#CBD5E1', '#E2E8F0', '#94A3B8');
          this.drawBox(ctx, p.x, p.y - 13, w * 0.56, h * 0.56, 4, '#E2E8F0', '#CBD5E1', '#94A3B8');
          const isMrt = (nx, ny) => Iso.inBounds(nx, ny) && (State.grid[ny][nx].type === TILE.MRT_TRACK || State.grid[ny][nx].type === TILE.MRT_STATION);
          const conns = [[1, 0], [-1, 0], [0, 1], [0, -1]].filter(([dx, dy]) => isMrt(t.x + dx, t.y + dy));
          if (!conns.length) conns.push([1, 0], [-1, 0]);
          for (const [dx, dy] of conns) {
            const np = Iso.gridToWorld(t.x + dx * 0.5, t.y + dy * 0.5);
            ctx.strokeStyle = '#CBD5E1'; ctx.lineWidth = 6;
            ctx.beginPath(); ctx.moveTo(p.x, p.y - 15); ctx.lineTo(np.x, np.y - 15); ctx.stroke();
            ctx.strokeStyle = '#16A34A'; ctx.lineWidth = 2;
            ctx.beginPath(); ctx.moveTo(p.x, p.y - 16); ctx.lineTo(np.x, np.y - 16); ctx.stroke();
          }
        }
        else if (t.type === TILE.MRT_STATION) {
          this.drawShadow(ctx, p.x, p.y, w * 0.88, h * 0.88, 0.26);
          if (!hasSpriteBank || !SpriteBank.draw(ctx, 'mrt_station', p.x, p.y, w, h, { bounce })) {
            this.drawBox(ctx, p.x, p.y - 7, w * 0.88 * bounce, h * 0.88 * bounce, 18 * bounce, '#16A34A', '#F8FAFC', '#0E8A96', lit);
            ctx.strokeStyle = '#FFFFFF'; ctx.lineWidth = 1.6;
            this.traceDiamond(ctx, p.x, p.y - 25 * bounce, w * 0.88 * bounce, h * 0.88 * bounce); ctx.stroke();
          }
        }

        if (t.flooded) {
          this.traceDiamond(ctx, p.x, p.y, w - 4, h - 2);
          ctx.fillStyle = 'rgba(28, 152, 186, 0.58)';
          ctx.fill();
          const pulse = (Math.sin(now * 0.005 + t.x * 1.3 + t.y * 0.9) + 1) * 0.5;
          ctx.strokeStyle = `rgba(224, 247, 255, ${(0.25 + pulse * 0.45).toFixed(2)})`;
          ctx.lineWidth = 1.1;
          ctx.beginPath();
          ctx.ellipse(p.x, p.y, 6 + pulse * 10, 2.5 + pulse * 4.5, 0, 0, Math.PI * 2);
          ctx.stroke();
        }

        if (ZONE_TYPES.has(t.type) && t.level > 0) {
          if (!t.powered) {
            this.traceDiamond(ctx, p.x, p.y, w - 2, h - 1);
            ctx.fillStyle = 'rgba(20, 14, 29, 0.36)';
            ctx.fill();
            ctx.font = '12px sans-serif'; ctx.textAlign = 'center';
            ctx.fillText('⚡', p.x, p.y - 24 - Math.sin(now * 0.008) * 3);
          } else if (!t.watered) {
            ctx.font = '12px sans-serif'; ctx.textAlign = 'center';
            ctx.fillText('💧', p.x, p.y - 24 - Math.sin(now * 0.008) * 3);
          }
        }
      },

      drawLandmarks(ctx, dusk) {
        const w = Config.TILE_W, h = Config.TILE_H;
        for (const lm of State.platform.landmarks) {
          const p = Iso.gridToWorld(lm.x, lm.y);
          if (lm.id === 'festival_park') {
            this.traceDiamond(ctx, p.x, p.y, w - 4, h - 2); ctx.fillStyle = '#38A169'; ctx.fill();
            ctx.fillStyle = '#F5C518'; ctx.beginPath(); ctx.arc(p.x, p.y - 12, 8, 0, Math.PI * 2); ctx.fill();
            ctx.fillStyle = '#166534'; ctx.beginPath(); ctx.arc(p.x, p.y - 14, 7, 0, Math.PI * 2); ctx.fill();
          } else if (lm.id === 'cultural_plaza') {
            this.traceDiamond(ctx, p.x, p.y, w - 4, h - 2); ctx.fillStyle = '#F1F5F9'; ctx.fill();
            ctx.fillStyle = '#E11D48'; ctx.beginPath(); ctx.arc(p.x, p.y - 12, 7, 0, Math.PI * 2); ctx.fill();
            ctx.fillStyle = '#FFFFFF'; ctx.fillRect(p.x - 6, p.y - 24, 3, 20); ctx.fillRect(p.x - 1, p.y - 27, 3, 23); ctx.fillRect(p.x + 4, p.y - 24, 3, 20);
          } else if (lm.id === 'alpana_roundabout') {
            this.traceDiamond(ctx, p.x, p.y, w - 2, h - 1); ctx.fillStyle = '#FFFDF5'; ctx.fill();
            ctx.strokeStyle = '#E82975'; ctx.lineWidth = 2; ctx.beginPath(); ctx.ellipse(p.x, p.y, 13, 6.5, 0, 0, Math.PI * 2); ctx.stroke();
            ctx.fillStyle = '#F5C518'; ctx.beginPath(); ctx.ellipse(p.x, p.y, 6, 3, 0, 0, Math.PI * 2); ctx.fill();
          }
          if (dusk > 0.45) {
            ctx.fillStyle = 'rgba(245,197,24,0.88)';
            ctx.beginPath(); ctx.arc(p.x, p.y - 26, 2.2, 0, Math.PI * 2); ctx.fill();
          }
        }
      },

      render(now) {
        const ctx = this.ctx;
        const dusk = this.getDuskFactor();
        const golden = this.getGoldenHourFactor();
        const season = Sim.getSeason().key;

        ctx.save();
        ctx.scale(this.dpr, this.dpr);

        this.drawSkyBackdrop(ctx, season, dusk, golden, now);

        ctx.save();
        ctx.translate(this.w * 0.5, this.h * 0.5);
        ctx.scale(State.camera.zoom, State.camera.zoom);
        if (!State.started) {
          const orbitX = Math.sin(now * 0.00028) * 52;
          const orbitY = Math.cos(now * 0.00022) * 22;
          ctx.translate(-(State.camera.x + orbitX), -(State.camera.y + orbitY));
        } else {
          ctx.translate(-State.camera.x, -State.camera.y);
        }

        // Thick 3D floating island earth/sandstone slab
        this.drawIslandPlinth(ctx, dusk);

        for (let y = 0; y < Config.GRID_SIZE; y++) {
          for (let x = 0; x < Config.GRID_SIZE; x++) {
            this.drawTile(ctx, State.grid[y][x], now, dusk, season);
          }
        }

        // Traditional wooden nouka boats gliding on Hatirjheel / Buriganga
        this.drawBoats(ctx, now, dusk);

        this.drawLandmarks(ctx, dusk);

        for (const v of TrafficSim.vehicles) {
          this.drawVehicle(ctx, v, dusk);
        }

        if (State.mrtActive && TrafficSim.mrtPath.length >= 2) {
          this.drawMrtTrain(ctx, dusk);
        }

        // Soft drifting cloud shadows across sunlit island
        if (dusk < 0.65) this.drawClouds(ctx, now);

        if (State.hoverTile && Iso.inBounds(State.hoverTile.x, State.hoverTile.y)) {
          const { x, y } = State.hoverTile;
          const p = Iso.gridToWorld(x, y);
          const isBuild = State.activeCat !== 'inspect' || State.platform.placingLandmark;
          const check = isBuild ? Builder.canPlace(x, y) : { ok: true };

          if (State.activeTool?.radius) {
            const rad = State.activeTool.radius;
            for (let ry = Math.max(0, y - rad); ry <= Math.min(Config.GRID_SIZE - 1, y + rad); ry++) {
              for (let rx = Math.max(0, x - rad); rx <= Math.min(Config.GRID_SIZE - 1, x + rad); rx++) {
                if (Math.hypot(rx - x, ry - y) <= rad) {
                  const rp = Iso.gridToWorld(rx, ry);
                  this.traceDiamond(ctx, rp.x, rp.y, Config.TILE_W - 2, Config.TILE_H - 1);
                  ctx.fillStyle = 'rgba(14, 165, 233, 0.24)';
                  ctx.fill();
                }
              }
            }
            ctx.save();
            ctx.setLineDash([6, 4]);
            ctx.strokeStyle = 'rgba(255, 255, 255, 0.85)';
            ctx.lineWidth = 1.8;
            ctx.beginPath();
            ctx.ellipse(p.x, p.y, rad * Config.TILE_W * 0.56, rad * Config.TILE_H * 0.56, 0, 0, Math.PI * 2);
            ctx.stroke();
            ctx.restore();
          }

          this.traceDiamond(ctx, p.x, p.y, Config.TILE_W, Config.TILE_H);
          ctx.fillStyle = isBuild ? (check.ok ? 'rgba(245,197,24,0.45)' : 'rgba(232,41,117,0.45)') : 'rgba(255,255,255,0.28)';
          ctx.fill();
          ctx.strokeStyle = isBuild ? (check.ok ? '#F5C518' : '#E82975') : '#FFFFFF';
          ctx.lineWidth = 2.2; ctx.stroke();
        }

        if (State.overlays.wards) {
          for (const w of State.wardStats) {
            const p = Iso.gridToWorld(w.cx, w.cy);
            ctx.fillStyle = 'rgba(15, 23, 42, 0.9)';
            ctx.beginPath(); ctx.roundRect(p.x - 48, p.y - 16, 96, 22, 11); ctx.fill();
            ctx.strokeStyle = '#F5C518'; ctx.lineWidth = 1.5; ctx.stroke();
            ctx.fillStyle = '#FFFFFF'; ctx.font = 'bold 10.5px "Baloo 2", sans-serif'; ctx.textAlign = 'center';
            ctx.fillText(`${w.name} • ${w.mood}%`, p.x, p.y - 2);
          }
        }

        for (const d of FX.dust) {
          ctx.fillStyle = `rgba(255, 248, 228, ${Math.max(0, d.life)})`;
          ctx.beginPath(); ctx.arc(d.x, d.y, d.r, 0, Math.PI * 2); ctx.fill();
        }

        ctx.font = 'bold 12px "Baloo 2", sans-serif'; ctx.textAlign = 'center';
        for (const pop of FX.popups) {
          ctx.fillStyle = '#1E293B'; ctx.fillText(pop.text, pop.x + 1, pop.y + 1);
          ctx.fillStyle = pop.color; ctx.fillText(pop.text, pop.x, pop.y);
        }

        for (const b of FX.bubbles) {
          ctx.save();
          ctx.globalAlpha = Math.max(0.15, Math.min(1, b.life * 1.4));
          ctx.font = 'bold 10.5px "Hind Siliguri", sans-serif';
          const tw = ctx.measureText(b.text).width + 14;
          ctx.fillStyle = 'rgba(255, 253, 245, 0.97)';
          ctx.beginPath(); ctx.roundRect(b.x - tw * 0.5, b.y - 16, tw, 20, 10); ctx.fill();
          ctx.strokeStyle = b.col; ctx.lineWidth = 1.8; ctx.stroke();
          ctx.beginPath();
          ctx.moveTo(b.x - 3, b.y + 4); ctx.lineTo(b.x, b.y + 9); ctx.lineTo(b.x + 3, b.y + 4);
          ctx.closePath(); ctx.fill();
          ctx.fillStyle = '#1E293B'; ctx.textAlign = 'center';
          ctx.fillText(b.text, b.x, b.y - 3);
          ctx.restore();
        }

        ctx.restore();

        if (season === 'monsoon') {
          ctx.fillStyle = 'rgba(24, 62, 86, 0.14)'; ctx.fillRect(0, 0, this.w, this.h);
          ctx.strokeStyle = 'rgba(232, 246, 255, 0.58)'; ctx.lineWidth = 1.2;
          ctx.beginPath();
          for (let i = 0; i < FX.rain.length; i++) {
            const r = FX.rain[i];
            const rx = r.x * this.w, ry = r.y * this.h;
            const len = i % 3 === 0 ? 18 : 11;
            ctx.moveTo(rx, ry); ctx.lineTo(rx - 5, ry + len);
          }
          ctx.stroke();
        } else if (golden > 0.25 && dusk < 0.65) {
          ctx.fillStyle = `rgba(255, 210, 130, ${(golden * 0.08).toFixed(3)})`;
          ctx.fillRect(0, 0, this.w, this.h);
        }
        if (dusk > 0.05) {
          ctx.fillStyle = `rgba(18, 26, 56, ${(dusk * 0.24).toFixed(3)})`;
          ctx.fillRect(0, 0, this.w, this.h);
        }

        for (const c of FX.confetti) {
          ctx.save(); ctx.translate(c.x, c.y); ctx.rotate(c.rot);
          ctx.fillStyle = c.c; ctx.fillRect(-4, -2.5, 8, 5);
          ctx.restore();
        }

        ctx.restore();
      },

      drawVehicle(ctx, v, dusk) {
        const gx = v.x + (v.tx - v.x) * v.t;
        const gy = v.y + (v.ty - v.y) * v.t;
        const base = Iso.gridToWorld(gx, gy);
        const dx = v.dx || 1, dy = v.dy || 0;
        const rawFx = (dx - dy) * (Config.TILE_W * 0.5);
        const rawFy = (dx + dy) * (Config.TILE_H * 0.5);
        const len = Math.hypot(rawFx, rawFy) || 1;
        const fx = rawFx / len, fy = rawFy / len;
        const px = base.x + (-fy) * 3.2;
        const py = base.y + fx * 3.2 - 1.5;

        ctx.save();
        ctx.translate(px, py);
        ctx.rotate(Math.atan2(fy, fx));

        ctx.fillStyle = 'rgba(0, 0, 0, 0.28)';
        const bw = v.kind === 'bus' ? 11 : (v.kind === 'car' ? 7.5 : 6);
        const bh = v.kind === 'bus' ? 4.8 : 3.6;
        ctx.beginPath(); ctx.ellipse(0, 1.5, bw * 0.55, bh * 0.55, 0, 0, Math.PI * 2); ctx.fill();

        if (dusk > 0.2) {
          const coneAlpha = 0.25 + dusk * 0.35;
          ctx.fillStyle = `rgba(254, 240, 138, ${coneAlpha.toFixed(2)})`;
          ctx.beginPath();
          ctx.moveTo(bw * 0.45, -1);
          ctx.lineTo(bw * 0.45 + 9, -4.2);
          ctx.lineTo(bw * 0.45 + 9, 2.2);
          ctx.closePath();
          ctx.fill();
        }

        if (v.kind === 'rickshaw') {
          ctx.fillStyle = '#334155';
          ctx.fillRect(-1, -1.2, 4.5, 2.4);
          ctx.fillStyle = v.color;
          ctx.beginPath(); ctx.roundRect(-3.6, -2.1, 3.8, 4.2, 1.2); ctx.fill();
          ctx.strokeStyle = '#F5C518'; ctx.lineWidth = 0.8; ctx.stroke();
        } else if (v.kind === 'cng') {
          ctx.fillStyle = '#16A34A';
          ctx.beginPath(); ctx.roundRect(-3.2, -2, 6.4, 4, 1.4); ctx.fill();
          ctx.fillStyle = '#FACC15';
          ctx.fillRect(-1.2, -1.8, 2.4, 3.6);
          ctx.fillStyle = '#99F6E4';
          ctx.fillRect(1.8, -1.3, 1.1, 2.6);
        } else if (v.kind === 'bus') {
          ctx.fillStyle = v.color;
          ctx.beginPath(); ctx.roundRect(-5.5, -2.5, 11, 5, 1.2); ctx.fill();
          ctx.fillStyle = '#0F172A';
          ctx.fillRect(-4.2, -2.0, 8.4, 1.3);
          ctx.fillStyle = '#FEF08A';
          for (let wx = -3.8; wx <= 2.5; wx += 2.1) {
            ctx.fillRect(wx, -1.8, 1.4, 0.9);
          }
          ctx.fillStyle = '#E0F2FE';
          ctx.fillRect(4.1, -1.8, 1.1, 3.6);
        } else {
          ctx.fillStyle = v.color;
          ctx.beginPath(); ctx.roundRect(-3.8, -1.9, 7.6, 3.8, 1.1); ctx.fill();
          ctx.fillStyle = '#1E293B';
          ctx.fillRect(-1.2, -1.4, 3.2, 2.8);
        }

        if (v.braking) {
          ctx.fillStyle = '#EF4444';
          ctx.fillRect(-bw * 0.52, -1.6, 1.1, 1.1);
          ctx.fillRect(-bw * 0.52, 0.5, 1.1, 1.1);
        }
        ctx.restore();
      },

      drawMrtTrain(ctx, dusk) {
        const offsets = [-0.62, 0, 0.62];
        const poses = offsets.map(off => TrafficSim.getMrtCarPose(off * TrafficSim.mrtDir)).filter(Boolean);
        for (let idx = 0; idx < poses.length; idx++) {
          const pose = poses[idx];
          const p = Iso.gridToWorld(pose.gx, pose.gy);
          const isLead = idx === 2;
          this.drawBox(ctx, p.x, p.y - 16, 16, 8, 6.5, '#FFFFFF', '#16A34A', '#0E8A7D', dusk > 0.25);
          ctx.strokeStyle = '#FFFFFF'; ctx.lineWidth = 1;
          this.traceDiamond(ctx, p.x, p.y - 22.5, 13, 6.5); ctx.stroke();
          ctx.fillStyle = '#0F172A';
          ctx.fillRect(p.x - 4, p.y - 19.5, 2.5, 1.6);
          ctx.fillRect(p.x + 1.5, p.y - 19.5, 2.5, 1.6);
          if (isLead && dusk > 0.25) {
            const rawFx = (pose.dx - pose.dy) * TrafficSim.mrtDir;
            const rawFy = (pose.dx + pose.dy) * TrafficSim.mrtDir;
            const len = Math.hypot(rawFx, rawFy) || 1;
            ctx.fillStyle = `rgba(255, 240, 170, ${(0.28 + dusk * 0.25).toFixed(2)})`;
            ctx.beginPath(); ctx.arc(p.x + (rawFx / len) * 10, p.y - 18 + (rawFy / len) * 5, 7, 0, Math.PI * 2); ctx.fill();
          }
        }
      }
    };

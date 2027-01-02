    const Renderer = {
      canvas: null, ctx: null, w: 1280, h: 720, dpr: 1,

      init() {
        this.canvas = document.getElementById('game-canvas');
        this.ctx = this.canvas.getContext('2d');
        this.resize();
        this.centerCamera();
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
        State.camera.x = mid.x; State.camera.y = mid.y;
        const isPortraitPhone = this.h > this.w && this.w <= 720;
        State.camera.zoom = isPortraitPhone ? 0.50 : 0.85;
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
        if (t < 0.55) return 0;
        if (t < 0.72) return (t - 0.55) / 0.17;
        if (t < 0.90) return 1;
        return Math.max(0, 1 - (t - 0.90) / 0.10);
      },

      getGoldenHourFactor() {
        if (State.audio.skyMode !== 'auto') return 0;
        const t = State.timeOfDay;
        if (t < 0.46 || t > 0.70) return 0;
        return Math.sin(((t - 0.46) / 0.24) * Math.PI);
      },

      getSeasonGroundColors(season, dusk) {
        if (dusk > 0.6) return ['#142036', '#101A2C'];
        if (season === 'monsoon') return ['#13263B', '#0F1F31'];
        if (season === 'summer') return ['#1E283D', '#182133'];
        if (season === 'autumn') return ['#182C3C', '#132432'];
        return ['#18253A', '#131E30'];
      },

      traceDiamond(ctx, cx, cy, w, h) {
        ctx.beginPath();
        ctx.moveTo(cx, cy - h * 0.5);
        ctx.lineTo(cx + w * 0.5, cy);
        ctx.lineTo(cx, cy + h * 0.5);
        ctx.lineTo(cx - w * 0.5, cy);
        ctx.closePath();
      },

      drawShadow(ctx, cx, cy, w, h, alpha = 0.34) {
        ctx.save();
        this.traceDiamond(ctx, cx + 4, cy + 3, w, h);
        ctx.fillStyle = `rgba(3, 6, 14, ${alpha})`;
        ctx.fill();
        ctx.restore();
      },

      drawBox(ctx, cx, cy, w, h, height, topC, leftC, rightC, litWindows = false, winColor = '#FDE68A') {
        const hw = w * 0.5, hh = h * 0.5;
        ctx.fillStyle = leftC;
        ctx.beginPath();
        ctx.moveTo(cx - hw, cy); ctx.lineTo(cx, cy + hh);
        ctx.lineTo(cx, cy + hh - height); ctx.lineTo(cx - hw, cy - height);
        ctx.closePath(); ctx.fill();
        ctx.fillStyle = rightC;
        ctx.beginPath();
        ctx.moveTo(cx + hw, cy); ctx.lineTo(cx, cy + hh);
        ctx.lineTo(cx, cy + hh - height); ctx.lineTo(cx + hw, cy - height);
        ctx.closePath(); ctx.fill();
        ctx.fillStyle = topC;
        this.traceDiamond(ctx, cx, cy - height, w, h);
        ctx.fill();
        ctx.strokeStyle = 'rgba(0, 240, 255, 0.16)'; ctx.lineWidth = 0.8; ctx.stroke();

        if (litWindows && height >= 14) {
          ctx.fillStyle = winColor;
          const rows = Math.min(5, Math.floor(height / 8));
          for (let r = 0; r < rows; r++) {
            const wy = cy - 4 - r * 7.5;
            ctx.fillRect(cx - hw * 0.68, wy - 1, 3.5, 2.8);
            ctx.fillRect(cx - hw * 0.34, wy + 2, 3.5, 2.8);
            ctx.fillRect(cx + hw * 0.18, wy + 2, 3.5, 2.8);
            ctx.fillRect(cx + hw * 0.52, wy - 1, 3.5, 2.8);
          }
        }
      },

      drawZoneBuilding(ctx, t, p, w, h, lit, now) {
        const lvl = t.level;
        if (t.type === TILE.RES) {
          this.drawShadow(ctx, p.x, p.y, w * 0.78, h * 0.78);
          if (lvl === 1) {
            this.drawBox(ctx, p.x, p.y, w * 0.66, h * 0.66, 12, '#065F46', '#1E293B', '#0F172A', lit);
            ctx.fillStyle = '#00DF89'; ctx.fillRect(p.x - 4, p.y - 4, 8, 5);
          } else if (lvl === 2) {
            this.drawBox(ctx, p.x, p.y, w * 0.72, h * 0.72, 26, '#0E7490', '#164E63', '#083344', lit, '#A5F3FC');
            ctx.strokeStyle = '#00DF89'; ctx.lineWidth = 1.2;
            this.traceDiamond(ctx, p.x, p.y - 26, w * 0.72, h * 0.72); ctx.stroke();
            ctx.fillStyle = '#00F0FF'; ctx.fillRect(p.x - 4, p.y - 31, 8, 5);
          } else {
            this.drawBox(ctx, p.x, p.y, w * 0.76, h * 0.76, 42, '#047857', '#0F172A', '#064E3B', lit, '#A7F3D0');
            ctx.strokeStyle = '#00F0FF'; ctx.lineWidth = 1.4;
            this.traceDiamond(ctx, p.x, p.y - 42, w * 0.76, h * 0.76); ctx.stroke();
            ctx.fillStyle = '#00DF89'; ctx.fillRect(p.x - 5, p.y - 47, 10, 5);
          }
        } else if (t.type === TILE.COM) {
          this.drawShadow(ctx, p.x, p.y, w * 0.8, h * 0.8);
          if (lvl === 1) {
            this.drawBox(ctx, p.x, p.y, w * 0.7, h * 0.7, 15, '#312E81', '#1E1B4B', '#131036', lit, '#F9A8D4');
            ctx.fillStyle = '#E82975'; ctx.fillRect(p.x - 10, p.y - 10, 20, 3);
          } else if (lvl === 2) {
            this.drawBox(ctx, p.x, p.y, w * 0.74, h * 0.74, 28, '#831843', '#500724', '#3B071C', lit, '#FBCFE8');
            ctx.strokeStyle = '#E82975'; ctx.lineWidth = 1.4;
            this.traceDiamond(ctx, p.x, p.y - 28, w * 0.74, h * 0.74); ctx.stroke();
          } else {
            this.drawBox(ctx, p.x, p.y, w * 0.78, h * 0.78, 48, '#581C87', '#1E1B4B', '#2E1065', lit, '#E9D5FF');
            const pulse = 0.65 + 0.35 * Math.sin(now * 0.005 + t.x);
            ctx.strokeStyle = `rgba(232, 41, 117, ${pulse})`; ctx.lineWidth = 1.8;
            ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(p.x, p.y - 48); ctx.stroke();
            this.traceDiamond(ctx, p.x, p.y - 48, w * 0.78, h * 0.78); ctx.stroke();
          }
        } else {
          this.drawShadow(ctx, p.x, p.y, w * 0.82, h * 0.82);
          const ht = [0, 14, 22, 30][lvl];
          this.drawBox(ctx, p.x, p.y, w * 0.76, h * 0.76, ht, '#78350F', '#374151', '#1F2937', lit, '#FDE047');
          ctx.strokeStyle = '#F5C518'; ctx.lineWidth = 1.2;
          this.traceDiamond(ctx, p.x, p.y - ht, w * 0.76, h * 0.76); ctx.stroke();
          // Smokestack + animated wisp
          ctx.fillStyle = '#4B5563'; ctx.fillRect(p.x + 7, p.y - ht - 12, 4, 12);
          const puff = ((now * 0.001 + t.x * 0.3) % 1);
          ctx.fillStyle = `rgba(203, 213, 225, ${(1 - puff) * 0.45})`;
          ctx.beginPath(); ctx.arc(p.x + 9 + puff * 6, p.y - ht - 14 - puff * 10, 2.5 + puff * 3, 0, Math.PI * 2); ctx.fill();
        }
      },

      drawTile(ctx, t, now, dusk, season = 'winter') {
        const p = Iso.gridToWorld(t.x, t.y);
        const w = Config.TILE_W, h = Config.TILE_H;
        const lit = t.powered && dusk > 0.2;

        this.traceDiamond(ctx, p.x, p.y, w, h);
        if (t.type === TILE.WATER) {
          const sh = Math.sin(now * 0.003 + t.x * 0.7 + t.y) * 10;
          const monsoonDark = season === 'monsoon' ? -10 : 0;
          ctx.fillStyle = `rgb(${8 + Math.max(0, sh * 0.4)}, ${Math.max(40, 68 + sh + monsoonDark)}, ${Math.max(70, 102 + sh + monsoonDark)})`;
          ctx.fill();
          ctx.strokeStyle = dusk > 0.35 ? 'rgba(0, 240, 255, 0.45)' : 'rgba(0, 240, 255, 0.28)';
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.ellipse(p.x + Math.sin(now * 0.002 + t.x) * 4, p.y, 8, 3.2, 0, 0, Math.PI * 2);
          ctx.stroke();
          if (dusk > 0.3) {
            ctx.strokeStyle = 'rgba(247, 166, 0, 0.22)';
            ctx.beginPath();
            ctx.ellipse(p.x - Math.cos(now * 0.0025 + t.y) * 3, p.y + 2, 5, 2, 0, 0, Math.PI * 2);
            ctx.stroke();
          }
          return;
        } else {
          const [gA, gB] = this.getSeasonGroundColors(season, dusk);
          ctx.fillStyle = (t.x + t.y) % 2 === 0 ? gA : gB;
          ctx.fill();
          ctx.strokeStyle = 'rgba(0, 240, 255, 0.08)'; ctx.lineWidth = 0.8; ctx.stroke();
        }

        if (State.overlays.wards) {
          this.traceDiamond(ctx, p.x, p.y, w - 2, h - 1);
          ctx.fillStyle = (Iso.activeWards()[t.ward] || WARDS[0]).color + '44';
          ctx.fill();
        }

        if (ROAD_TYPES.has(t.type)) {
          this.traceDiamond(ctx, p.x, p.y, w, h);
          if (t.type === TILE.RICKSHAW) ctx.fillStyle = '#3B1D36';
          else if (t.type === TILE.AVENUE) ctx.fillStyle = '#1E293B';
          else if (t.type === TILE.BRIDGE) ctx.fillStyle = '#263449';
          else ctx.fillStyle = '#192234';
          ctx.fill();

          ctx.strokeStyle = t.type === TILE.AVENUE ? '#F5C518' : (t.type === TILE.RICKSHAW ? '#E82975' : (t.type === TILE.BRIDGE ? '#00F0FF' : 'rgba(0, 240, 255, 0.45)'));
          ctx.lineWidth = t.type === TILE.AVENUE ? 2 : 1.2;
          ctx.beginPath(); ctx.moveTo(p.x - 10, p.y - 5); ctx.lineTo(p.x + 10, p.y + 5); ctx.stroke();

          if (t.type === TILE.BRIDGE) {
            ctx.save();
            ctx.shadowColor = '#00F0FF';
            ctx.shadowBlur = dusk > 0.25 ? 8 : 3;
            ctx.strokeStyle = '#00F0FF'; ctx.lineWidth = 1.9;
            ctx.beginPath();
            ctx.moveTo(p.x - 18, p.y); ctx.quadraticCurveTo(p.x, p.y - 19, p.x + 18, p.y);
            ctx.stroke();
            ctx.strokeStyle = 'rgba(245, 197, 24, 0.75)'; ctx.lineWidth = 1;
            ctx.beginPath();
            ctx.moveTo(p.x - 14, p.y - 2); ctx.quadraticCurveTo(p.x, p.y - 14, p.x + 14, p.y - 2);
            ctx.stroke();
            ctx.restore();
          }

          if (t.type === TILE.FLYOVER) {
            this.drawShadow(ctx, p.x, p.y, w * 0.8, h * 0.8, 0.38);
            this.drawBox(ctx, p.x, p.y - 5, w * 0.82, h * 0.82, 9, '#334155', '#1E293B', '#0F172A');
            ctx.strokeStyle = '#00F0FF'; ctx.lineWidth = 1.4;
            ctx.beginPath(); ctx.moveTo(p.x - 18, p.y - 14); ctx.lineTo(p.x + 18, p.y + 4); ctx.stroke();
          }

          if (State.overlays.traffic) {
            this.traceDiamond(ctx, p.x, p.y, w - 4, h - 2);
            ctx.fillStyle = t.traffic > 95 ? 'rgba(232,41,117,0.72)' : (t.traffic > 65 ? 'rgba(247,166,0,0.65)' : 'rgba(0,223,137,0.55)');
            ctx.fill();
          }

          if (dusk > 0.25 && t.powered) {
            const lamp = ctx.createRadialGradient(p.x, p.y - 2, 1, p.x, p.y - 2, 18);
            lamp.addColorStop(0, `rgba(254, 240, 138, ${(0.22 * dusk).toFixed(2)})`);
            lamp.addColorStop(1, 'rgba(254, 240, 138, 0)');
            ctx.fillStyle = lamp;
            ctx.beginPath(); ctx.arc(p.x, p.y - 2, 18, 0, Math.PI * 2); ctx.fill();
          }
        }
        else if (t.type === TILE.TREES) {
          this.drawShadow(ctx, p.x, p.y, w * 0.45, h * 0.45, 0.28);
          ctx.fillStyle = '#3E2723'; ctx.fillRect(p.x - 2, p.y - 12, 4, 12);
          ctx.fillStyle = '#047857'; ctx.beginPath(); ctx.arc(p.x, p.y - 17, 10.5, 0, Math.PI * 2); ctx.fill();
          ctx.fillStyle = '#00DF89'; ctx.beginPath(); ctx.arc(p.x - 4.5, p.y - 13, 6.5, 0, Math.PI * 2); ctx.fill();
          ctx.fillStyle = '#059669'; ctx.beginPath(); ctx.arc(p.x + 4.5, p.y - 13, 6, 0, Math.PI * 2); ctx.fill();
        }
        else if (t.type === TILE.TOWNHALL) {
          const rick = State.platform.townHallSkin === 'rickshaw_hall';
          this.drawShadow(ctx, p.x, p.y, w * 0.92, h * 0.92, 0.42);
          this.drawBox(ctx, p.x, p.y, w * 0.88, h * 0.88, 6, '#334155', '#1E293B', '#0F172A');
          this.drawBox(ctx, p.x, p.y - 6, w * 0.78, h * 0.78, 24,
            rick ? '#E82975' : '#1E293B', rick ? '#00F0FF' : '#334155', rick ? '#F5C518' : '#0F172A', lit);
          ctx.fillStyle = rick ? '#F5C518' : '#00F0FF';
          ctx.beginPath(); ctx.arc(p.x, p.y - 31, 9, Math.PI, 0); ctx.fill();
          ctx.fillStyle = '#F5C518'; ctx.fillRect(p.x - 1, p.y - 45, 2, 6);
          ctx.beginPath(); ctx.arc(p.x, p.y - 46, 2.5, 0, Math.PI * 2); ctx.fill();
        }
        else if (ZONE_TYPES.has(t.type)) {
          const baseCol = t.type === TILE.RES ? '#00DF89' : (t.type === TILE.COM ? '#E82975' : '#F5C518');
          this.traceDiamond(ctx, p.x, p.y, w - 4, h - 2);
          ctx.fillStyle = baseCol + '22'; ctx.fill();
          ctx.strokeStyle = baseCol + 'AA'; ctx.lineWidth = 1.2; ctx.stroke();

          if (t.level > 0) {
            this.drawZoneBuilding(ctx, t, p, w, h, lit, now);
          }
        }
        else if (t.type === TILE.POWER) {
          this.drawShadow(ctx, p.x, p.y, w * 0.8, h * 0.8);
          this.drawBox(ctx, p.x, p.y, w * 0.76, h * 0.76, 18, '#F59E0B', '#B45309', '#78350F', lit);
          ctx.fillStyle = '#FEF08A'; ctx.font = 'bold 12px sans-serif'; ctx.textAlign = 'center'; ctx.fillText('⚡', p.x, p.y - 21);
        }
        else if (t.type === TILE.SOLAR) {
          this.drawShadow(ctx, p.x, p.y, w * 0.8, h * 0.8);
          this.drawBox(ctx, p.x, p.y, w * 0.8, h * 0.8, 8, '#0284C7', '#0369A1', '#075985');
          ctx.strokeStyle = '#38BDF8'; ctx.lineWidth = 1;
          ctx.beginPath(); ctx.moveTo(p.x - 12, p.y - 8); ctx.lineTo(p.x + 12, p.y - 8); ctx.stroke();
        }
        else if (t.type === TILE.WATER_PUMP) {
          this.drawShadow(ctx, p.x, p.y, w * 0.76, h * 0.76);
          this.drawBox(ctx, p.x, p.y, w * 0.72, h * 0.72, 16, '#0EA5E9', '#0369A1', '#0C4A6E');
          ctx.fillStyle = '#00F0FF'; ctx.beginPath(); ctx.arc(p.x, p.y - 21, 7.5, 0, Math.PI * 2); ctx.fill();
        }
        else if (t.type === TILE.BAZAAR) {
          this.drawShadow(ctx, p.x, p.y, w * 0.84, h * 0.84);
          this.drawBox(ctx, p.x, p.y, w * 0.82, h * 0.82, 11, t.bazaarState === 'struggling' ? '#64748B' : '#E82975', '#F5C518', '#0E8A96');
          ctx.fillStyle = '#F5C518';
          ctx.beginPath(); ctx.arc(p.x - 9, p.y - 13, 2.2, 0, Math.PI * 2); ctx.arc(p.x + 9, p.y - 13, 2.2, 0, Math.PI * 2); ctx.fill();
        }
        else if (t.type === TILE.MOSQUE) {
          this.drawShadow(ctx, p.x, p.y, w * 0.82, h * 0.82);
          this.drawBox(ctx, p.x, p.y, w * 0.78, h * 0.78, 16, '#F2F5F9', '#CBD5E1', '#94A3B8', lit);
          ctx.fillStyle = '#00DF89'; ctx.beginPath(); ctx.arc(p.x, p.y - 19, 8.5, Math.PI, 0); ctx.fill();
          ctx.fillStyle = '#F2F5F9'; ctx.fillRect(p.x - 15, p.y - 28, 3, 18); ctx.fillRect(p.x + 12, p.y - 28, 3, 18);
        }
        else if (t.type === TILE.SCHOOL) {
          this.drawShadow(ctx, p.x, p.y, w * 0.84, h * 0.84);
          this.drawBox(ctx, p.x, p.y, w * 0.82, h * 0.82, 16, '#FDE68A', '#D97706', '#92400E', lit);
          ctx.fillStyle = '#00DF89'; ctx.fillRect(p.x - 1, p.y - 27, 2, 11);
          ctx.fillStyle = '#E82975'; ctx.fillRect(p.x + 1, p.y - 27, 6, 4);
        }
        else if (t.type === TILE.HOSPITAL) {
          this.drawShadow(ctx, p.x, p.y, w * 0.86, h * 0.86);
          this.drawBox(ctx, p.x, p.y, w * 0.84, h * 0.84, 24, '#F8FAFC', '#CBD5E1', '#94A3B8', lit);
          ctx.fillStyle = '#E82975'; ctx.fillRect(p.x - 6, p.y - 27, 12, 3.5); ctx.fillRect(p.x - 1.75, p.y - 31, 3.5, 12);
        }
        else if (t.type === TILE.RICKSHAW_STAND) {
          this.drawShadow(ctx, p.x, p.y, w * 0.76, h * 0.76);
          this.drawBox(ctx, p.x, p.y, w * 0.74, h * 0.74, 10, '#00F0FF', '#E82975', '#F5C518');
        }
        else if (t.type === TILE.DRAIN) {
          this.traceDiamond(ctx, p.x, p.y, w * 0.62, h * 0.62); ctx.fillStyle = '#334155'; ctx.fill();
          ctx.strokeStyle = '#00F0FF'; ctx.lineWidth = 1; ctx.stroke();
        }
        else if (t.type === TILE.DRAIN_PUMP) {
          this.drawShadow(ctx, p.x, p.y, w * 0.8, h * 0.8);
          this.drawBox(ctx, p.x, p.y, w * 0.78, h * 0.78, 16, '#0E8A96', '#155E75', '#083344');
        }
        else if (t.type === TILE.MRT_TRACK) {
          this.drawShadow(ctx, p.x, p.y, w * 0.44, h * 0.44);
          // Concrete viaduct pier
          this.drawBox(ctx, p.x, p.y, w * 0.22, h * 0.22, 13, '#334155', '#1E293B', '#0F172A');
          // Elevated deck cap
          this.drawBox(ctx, p.x, p.y - 13, w * 0.56, h * 0.56, 4, '#475569', '#1E293B', '#0F172A');
          const isMrt = (nx, ny) => Iso.inBounds(nx, ny) && (State.grid[ny][nx].type === TILE.MRT_TRACK || State.grid[ny][nx].type === TILE.MRT_STATION);
          const conns = [[1, 0], [-1, 0], [0, 1], [0, -1]].filter(([dx, dy]) => isMrt(t.x + dx, t.y + dy));
          if (!conns.length) conns.push([1, 0], [-1, 0]);
          for (const [dx, dy] of conns) {
            const np = Iso.gridToWorld(t.x + dx * 0.5, t.y + dy * 0.5);
            ctx.strokeStyle = '#334155'; ctx.lineWidth = 6;
            ctx.beginPath(); ctx.moveTo(p.x, p.y - 15); ctx.lineTo(np.x, np.y - 15); ctx.stroke();
            ctx.strokeStyle = '#00DF89'; ctx.lineWidth = 2;
            ctx.beginPath(); ctx.moveTo(p.x, p.y - 16); ctx.lineTo(np.x, np.y - 16); ctx.stroke();
            ctx.strokeStyle = '#00F0FF'; ctx.lineWidth = 1;
            ctx.beginPath(); ctx.moveTo(p.x, p.y - 14); ctx.lineTo(np.x, np.y - 14); ctx.stroke();
          }
        }
        else if (t.type === TILE.MRT_STATION) {
          this.drawShadow(ctx, p.x, p.y, w * 0.88, h * 0.88);
          this.drawBox(ctx, p.x, p.y - 7, w * 0.88, h * 0.88, 18, '#00DF89', '#0E8A96', '#0F172A', lit);
          ctx.strokeStyle = '#00F0FF'; ctx.lineWidth = 1.6;
          this.traceDiamond(ctx, p.x, p.y - 25, w * 0.88, h * 0.88); ctx.stroke();
        }

        if (t.flooded) {
          this.traceDiamond(ctx, p.x, p.y, w - 4, h - 2);
          ctx.fillStyle = 'rgba(14, 138, 150, 0.55)';
          ctx.fill();
          const pulse = (Math.sin(now * 0.005 + t.x * 1.3 + t.y * 0.9) + 1) * 0.5;
          ctx.strokeStyle = `rgba(0, 240, 255, ${(0.18 + pulse * 0.35).toFixed(2)})`;
          ctx.lineWidth = 1.1;
          ctx.beginPath();
          ctx.ellipse(p.x, p.y, 6 + pulse * 10, 2.5 + pulse * 4.5, 0, 0, Math.PI * 2);
          ctx.stroke();
        }

        if (ZONE_TYPES.has(t.type) && t.level > 0) {
          if (!t.powered) {
            this.traceDiamond(ctx, p.x, p.y, w - 2, h - 1);
            ctx.fillStyle = 'rgba(20, 14, 29, 0.42)';
            ctx.fill();
            ctx.font = '11px sans-serif'; ctx.textAlign = 'center';
            ctx.fillText('⚡', p.x, p.y - 24 - Math.sin(now * 0.008) * 3);
          } else if (!t.watered) {
            ctx.font = '11px sans-serif'; ctx.textAlign = 'center';
            ctx.fillText('💧', p.x, p.y - 24 - Math.sin(now * 0.008) * 3);
          }
        }
      },

      drawLandmarks(ctx, dusk) {
        const w = Config.TILE_W, h = Config.TILE_H;
        for (const lm of State.platform.landmarks) {
          const p = Iso.gridToWorld(lm.x, lm.y);
          if (lm.id === 'festival_park') {
            this.traceDiamond(ctx, p.x, p.y, w - 4, h - 2); ctx.fillStyle = '#2E9E5B'; ctx.fill();
            ctx.fillStyle = '#F5C518'; ctx.beginPath(); ctx.arc(p.x, p.y - 12, 8, 0, Math.PI * 2); ctx.fill();
            ctx.fillStyle = '#166534'; ctx.beginPath(); ctx.arc(p.x, p.y - 14, 7, 0, Math.PI * 2); ctx.fill();
          } else if (lm.id === 'cultural_plaza') {
            this.traceDiamond(ctx, p.x, p.y, w - 4, h - 2); ctx.fillStyle = '#E5E7EB'; ctx.fill();
            ctx.fillStyle = '#E82975'; ctx.beginPath(); ctx.arc(p.x, p.y - 12, 7, 0, Math.PI * 2); ctx.fill();
            ctx.fillStyle = '#FFFFFF'; ctx.fillRect(p.x - 6, p.y - 24, 3, 20); ctx.fillRect(p.x - 1, p.y - 27, 3, 23); ctx.fillRect(p.x + 4, p.y - 24, 3, 20);
          } else if (lm.id === 'alpana_roundabout') {
            this.traceDiamond(ctx, p.x, p.y, w - 2, h - 1); ctx.fillStyle = '#FDF6E7'; ctx.fill();
            ctx.strokeStyle = '#E82975'; ctx.lineWidth = 2; ctx.beginPath(); ctx.ellipse(p.x, p.y, 13, 6.5, 0, 0, Math.PI * 2); ctx.stroke();
            ctx.fillStyle = '#F5C518'; ctx.beginPath(); ctx.ellipse(p.x, p.y, 6, 3, 0, 0, Math.PI * 2); ctx.fill();
          }
          if (dusk > 0.45) {
            ctx.fillStyle = 'rgba(245,197,24,0.8)';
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

        ctx.fillStyle = dusk > 0.5 ? '#050811' : (season === 'monsoon' ? '#08131E' : (golden > 0.3 ? '#140E1C' : '#070B14'));
        ctx.fillRect(0, 0, this.w, this.h);
        const bgGlow = ctx.createRadialGradient(this.w * 0.5, this.h * 0.5, 40, this.w * 0.5, this.h * 0.5, this.w * 0.65);
        bgGlow.addColorStop(0, golden > 0.25 ? 'rgba(247, 166, 0, 0.10)' : 'rgba(0, 240, 255, 0.08)');
        bgGlow.addColorStop(1, 'rgba(5, 7, 13, 0)');
        ctx.fillStyle = bgGlow;
        ctx.fillRect(0, 0, this.w, this.h);

        ctx.save();
        ctx.translate(this.w * 0.5, this.h * 0.5);
        ctx.scale(State.camera.zoom, State.camera.zoom);
        if (!State.started) {
          // Gentle living-city orbit on Title Screen
          const orbitX = Math.sin(now * 0.00028) * 58;
          const orbitY = Math.cos(now * 0.00022) * 26;
          ctx.translate(-(State.camera.x + orbitX), -(State.camera.y + orbitY));
        } else {
          ctx.translate(-State.camera.x, -State.camera.y);
        }

        for (let y = 0; y < Config.GRID_SIZE; y++) {
          for (let x = 0; x < Config.GRID_SIZE; x++) {
            this.drawTile(ctx, State.grid[y][x], now, dusk, season);
          }
        }

        this.drawLandmarks(ctx, dusk);

        for (const v of TrafficSim.vehicles) {
          this.drawVehicle(ctx, v, dusk);
        }

        if (State.mrtActive && TrafficSim.mrtPath.length >= 2) {
          this.drawMrtTrain(ctx, dusk);
        }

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
                  ctx.fillStyle = 'rgba(0, 240, 255, 0.20)';
                  ctx.fill();
                }
              }
            }
            ctx.save();
            ctx.setLineDash([6, 4]);
            ctx.strokeStyle = 'rgba(0, 240, 255, 0.72)';
            ctx.lineWidth = 1.6;
            ctx.beginPath();
            ctx.ellipse(p.x, p.y, rad * Config.TILE_W * 0.56, rad * Config.TILE_H * 0.56, 0, 0, Math.PI * 2);
            ctx.stroke();
            ctx.restore();
          }

          this.traceDiamond(ctx, p.x, p.y, Config.TILE_W, Config.TILE_H);
          ctx.fillStyle = isBuild ? (check.ok ? 'rgba(245,197,24,0.45)' : 'rgba(232,41,117,0.45)') : 'rgba(245,197,24,0.28)';
          ctx.fill();
          ctx.strokeStyle = isBuild ? (check.ok ? '#F5C518' : '#E82975') : '#F5C518';
          ctx.lineWidth = 2; ctx.stroke();
        }

        if (State.overlays.wards) {
          for (const w of State.wardStats) {
            const p = Iso.gridToWorld(w.cx, w.cy);
            ctx.fillStyle = 'rgba(30,22,43,0.9)';
            ctx.beginPath(); ctx.roundRect(p.x - 46, p.y - 16, 92, 22, 11); ctx.fill();
            ctx.strokeStyle = '#F5C518'; ctx.lineWidth = 1.5; ctx.stroke();
            ctx.fillStyle = '#FDF6E7'; ctx.font = 'bold 10.5px "Baloo 2", sans-serif'; ctx.textAlign = 'center';
            ctx.fillText(`${w.name} • ${w.mood}%`, p.x, p.y - 2);
          }
        }

        for (const d of FX.dust) {
          ctx.fillStyle = `rgba(253,246,231,${Math.max(0, d.life)})`;
          ctx.beginPath(); ctx.arc(d.x, d.y, d.r, 0, Math.PI * 2); ctx.fill();
        }

        ctx.font = 'bold 12px "Baloo 2", sans-serif'; ctx.textAlign = 'center';
        for (const pop of FX.popups) {
          ctx.fillStyle = '#1E162B'; ctx.fillText(pop.text, pop.x + 1, pop.y + 1);
          ctx.fillStyle = pop.color; ctx.fillText(pop.text, pop.x, pop.y);
        }

        for (const b of FX.bubbles) {
          ctx.save();
          ctx.globalAlpha = Math.max(0.15, Math.min(1, b.life * 1.4));
          ctx.font = 'bold 10.5px "Hind Siliguri", sans-serif';
          const tw = ctx.measureText(b.text).width + 14;
          ctx.fillStyle = 'rgba(253,246,231,0.96)';
          ctx.beginPath(); ctx.roundRect(b.x - tw * 0.5, b.y - 16, tw, 20, 10); ctx.fill();
          ctx.strokeStyle = b.col; ctx.lineWidth = 1.8; ctx.stroke();
          // Speech bubble tail
          ctx.beginPath();
          ctx.moveTo(b.x - 3, b.y + 4); ctx.lineTo(b.x, b.y + 9); ctx.lineTo(b.x + 3, b.y + 4);
          ctx.closePath(); ctx.fill();
          ctx.fillStyle = '#1E162B'; ctx.textAlign = 'center';
          ctx.fillText(b.text, b.x, b.y - 3);
          ctx.restore();
        }

        ctx.restore();

        if (season === 'summer') {
          ctx.fillStyle = 'rgba(247, 166, 0, 0.08)'; ctx.fillRect(0, 0, this.w, this.h);
        } else if (season === 'winter') {
          ctx.fillStyle = 'rgba(186, 230, 253, 0.04)'; ctx.fillRect(0, 0, this.w, this.h);
        } else if (season === 'monsoon') {
          ctx.fillStyle = 'rgba(14, 70, 96, 0.16)'; ctx.fillRect(0, 0, this.w, this.h);
          ctx.strokeStyle = 'rgba(224, 242, 254, 0.55)'; ctx.lineWidth = 1.2;
          ctx.beginPath();
          for (let i = 0; i < FX.rain.length; i++) {
            const r = FX.rain[i];
            const rx = r.x * this.w, ry = r.y * this.h;
            const len = i % 3 === 0 ? 18 : 11;
            ctx.moveTo(rx, ry); ctx.lineTo(rx - 5, ry + len);
          }
          ctx.stroke();
          ctx.strokeStyle = 'rgba(0, 240, 255, 0.24)'; ctx.lineWidth = 1;
          for (let i = 0; i < FX.rain.length; i += 9) {
            const r = FX.rain[i];
            if (r.y > 0.85) {
              ctx.beginPath();
              ctx.ellipse(r.x * this.w, r.y * this.h, 5, 2, 0, 0, Math.PI * 2);
              ctx.stroke();
            }
          }
        }
        if (golden > 0.03) {
          ctx.fillStyle = `rgba(247, 166, 0, ${(golden * 0.13).toFixed(3)})`;
          ctx.fillRect(0, 0, this.w, this.h);
        }
        if (dusk > 0.02) {
          ctx.fillStyle = `rgba(18, 16, 46, ${(dusk * 0.28).toFixed(3)})`;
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
        // Left-hand lane offset (Bangladesh traffic)
        const px = base.x + (-fy) * 3.2;
        const py = base.y + fx * 3.2 - 1.5;

        ctx.save();
        ctx.translate(px, py);
        const angle = Math.atan2(fy, fx);
        ctx.rotate(angle);

        // Soft drop shadow
        ctx.fillStyle = 'rgba(0, 0, 0, 0.35)';
        const bw = v.kind === 'bus' ? 11 : (v.kind === 'car' ? 7.5 : 6);
        const bh = v.kind === 'bus' ? 4.8 : 3.6;
        ctx.beginPath(); ctx.ellipse(0, 1.5, bw * 0.55, bh * 0.55, 0, 0, Math.PI * 2); ctx.fill();

        // Directional headlight cone
        const coneAlpha = 0.18 + dusk * 0.32;
        ctx.fillStyle = `rgba(254, 240, 138, ${coneAlpha.toFixed(2)})`;
        ctx.beginPath();
        ctx.moveTo(bw * 0.45, -1);
        ctx.lineTo(bw * 0.45 + 9, -4.2);
        ctx.lineTo(bw * 0.45 + 9, 2.2);
        ctx.closePath();
        ctx.fill();

        if (v.kind === 'rickshaw') {
          // Cycle rickshaw: colorful rear hood + slim front frame
          ctx.fillStyle = '#334155';
          ctx.fillRect(-1, -1.2, 4.5, 2.4);
          ctx.fillStyle = v.color;
          ctx.beginPath(); ctx.roundRect(-3.6, -2.1, 3.8, 4.2, 1.2); ctx.fill();
          ctx.strokeStyle = '#F5C518'; ctx.lineWidth = 0.8; ctx.stroke();
          ctx.fillStyle = '#FEF08A';
          ctx.beginPath(); ctx.arc(3.4, 0, 0.9, 0, Math.PI * 2); ctx.fill();
        } else if (v.kind === 'cng') {
          // Green CNG auto-rickshaw with yellow roof strip
          ctx.fillStyle = '#16A34A';
          ctx.beginPath(); ctx.roundRect(-3.2, -2, 6.4, 4, 1.4); ctx.fill();
          ctx.fillStyle = '#FACC15';
          ctx.fillRect(-1.2, -1.8, 2.4, 3.6);
          ctx.fillStyle = '#99F6E4';
          ctx.fillRect(1.8, -1.3, 1.1, 2.6);
        } else if (v.kind === 'bus') {
          // BRTC Double-Decker Bus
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
          // Sedan
          ctx.fillStyle = v.color;
          ctx.beginPath(); ctx.roundRect(-3.8, -1.9, 7.6, 3.8, 1.1); ctx.fill();
          ctx.fillStyle = '#1E293B';
          ctx.fillRect(-1.2, -1.4, 3.2, 2.8);
          ctx.fillStyle = '#FEF08A';
          ctx.fillRect(3.2, -1.4, 0.8, 1);
          ctx.fillRect(3.2, 0.4, 0.8, 1);
        }

        // Red congestion brake lights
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
          // Elevated car body
          this.drawBox(ctx, p.x, p.y - 16, 16, 8, 6.5, '#F8FAFC', '#00DF89', '#0E8A96', true);
          // Cyan roof accent + lit passenger windows
          ctx.strokeStyle = '#00F0FF'; ctx.lineWidth = 1.2;
          this.traceDiamond(ctx, p.x, p.y - 22.5, 13, 6.5); ctx.stroke();
          ctx.fillStyle = '#FEF08A';
          ctx.fillRect(p.x - 4, p.y - 19.5, 2.5, 1.6);
          ctx.fillRect(p.x + 1.5, p.y - 19.5, 2.5, 1.6);
          if (isLead) {
            const rawFx = (pose.dx - pose.dy) * TrafficSim.mrtDir;
            const rawFy = (pose.dx + pose.dy) * TrafficSim.mrtDir;
            const len = Math.hypot(rawFx, rawFy) || 1;
            const hx = p.x + (rawFx / len) * 10;
            const hy = p.y - 18 + (rawFy / len) * 5;
            ctx.fillStyle = `rgba(0, 240, 255, ${(0.22 + dusk * 0.25).toFixed(2)})`;
            ctx.beginPath(); ctx.arc(hx, hy, 7, 0, Math.PI * 2); ctx.fill();
          }
        }
      }
    };

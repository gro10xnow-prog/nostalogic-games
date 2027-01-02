/* -------------------------------------------------------------------------
   MAYOR OF DHAKA — 9:16 ELECTION NIGHT SHARE CARD GENERATOR (1080×1920)
   ------------------------------------------------------------------------- */
const MayorShareCard = {
  renderDataUrl(payload = {}) {
    const W = 1080, H = 1920;
    const canvas = document.createElement('canvas');
    canvas.width = W;
    canvas.height = H;
    const ctx = canvas.getContext('2d');

    const won = !!payload.won;
    const vote = Number(payload.vote ?? ElectionSys.getOverallVote()).toFixed(1);
    const cityName = payload.cityName || State.cityName || 'Dhaka North';
    const term = payload.term ?? State.election.termNumber;
    const pop = Number(payload.population ?? State.population).toLocaleString();
    const treasury = Math.round(payload.treasury ?? State.treasury).toLocaleString();
    const grades = payload.grades || [];
    const quote = payload.quote || '"Dhaka votes on your city!"';
    const wards = payload.wards || State.wardStats || [];

    // 1. Midnight Dhaka obsidian background gradient
    const bg = ctx.createLinearGradient(0, 0, 0, H);
    bg.addColorStop(0, '#050814');
    bg.addColorStop(0.38, won ? '#08202D' : '#240B1D');
    bg.addColorStop(0.76, '#070B14');
    bg.addColorStop(1, '#04060D');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, W, H);

    // Subtle radial festival glow
    const glow = ctx.createRadialGradient(W * 0.5, 520, 60, W * 0.5, 520, 680);
    glow.addColorStop(0, won ? 'rgba(0, 240, 255, 0.25)' : 'rgba(232, 41, 117, 0.26)');
    glow.addColorStop(0.55, won ? 'rgba(245, 197, 24, 0.08)' : 'rgba(139, 92, 246, 0.08)');
    glow.addColorStop(1, 'rgba(5, 8, 20, 0)');
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, W, H);

    // Festive diagonal border frame
    ctx.strokeStyle = won ? '#00F0FF' : '#E82975';
    ctx.lineWidth = 6;
    ctx.strokeRect(36, 36, W - 72, H - 72);
    ctx.strokeStyle = 'rgba(245, 197, 24, 0.45)';
    ctx.lineWidth = 2;
    ctx.strokeRect(52, 52, W - 104, H - 104);

    // Top brand badge
    ctx.fillStyle = 'rgba(232, 41, 117, 0.2)';
    this._roundRect(ctx, W * 0.5 - 245, 112, 490, 58, 29);
    ctx.fill();
    ctx.strokeStyle = '#E82975';
    ctx.lineWidth = 3;
    ctx.stroke();

    ctx.fillStyle = '#FBCFE8';
    ctx.font = '800 28px "Baloo 2", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('NOSTALOGIC GAMES  •  MAYOR OF DHAKA', W * 0.5, 151);

    // City + Term header
    ctx.fillStyle = '#00F0FF';
    ctx.font = '800 42px "Baloo 2", sans-serif';
    ctx.fillText(`${cityName.toUpperCase()}  •  TERM ${term}`, W * 0.5, 250);

    // Stylized skyline silhouette divider
    ctx.save();
    ctx.fillStyle = 'rgba(0, 240, 255, 0.14)';
    const bars = [
      [110, 62], [180, 110], [250, 78], [320, 145], [405, 92],
      [485, 168], [565, 128], [645, 152], [725, 96], [805, 120], [885, 74]
    ];
    bars.forEach(([x, h]) => ctx.fillRect(x, 470 - h, 56, h));
    ctx.strokeStyle = '#F5C518';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(95, 472);
    ctx.quadraticCurveTo(W * 0.5, 410, W - 95, 472);
    ctx.stroke();
    ctx.restore();

    // Big Verdict headline
    ctx.fillStyle = won ? '#00DF89' : '#E82975';
    ctx.font = '800 92px "Baloo 2", sans-serif';
    ctx.fillText(won ? 'RE-ELECTED!' : 'RE-MATCH TIME', W * 0.5, 595);

    // Vote share giant stat
    ctx.fillStyle = '#F5C518';
    ctx.font = '800 156px "Baloo 2", sans-serif';
    ctx.fillText(`${vote}%`, W * 0.5, 755);
    ctx.fillStyle = '#CBD5E1';
    ctx.font = '700 32px "Hind Siliguri", sans-serif';
    ctx.fillText('POPULAR VOTE ACROSS 5 WARDS', W * 0.5, 808);

    // Key stats strip
    this._statPill(ctx, 110, 868, 410, 130, 'CITIZENS', pop, '#00F0FF');
    this._statPill(ctx, 560, 868, 410, 130, 'TREASURY', `৳ ${treasury}`, '#F5C518');

    // Ward bars card
    ctx.fillStyle = 'rgba(13, 21, 36, 0.88)';
    this._roundRect(ctx, 96, 1042, W - 192, 342, 24);
    ctx.fill();
    ctx.strokeStyle = 'rgba(0, 240, 255, 0.35)';
    ctx.lineWidth = 3;
    ctx.stroke();

    ctx.fillStyle = '#F5C518';
    ctx.font = '800 30px "Baloo 2", sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText('WARD-BY-WARD RESULTS', 136, 1094);

    wards.slice(0, 5).forEach((w, idx) => {
      const y = 1138 + idx * 46;
      ctx.fillStyle = '#F2F5F9';
      ctx.font = '700 25px "Baloo 2", sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText(w.name, 136, y);

      ctx.fillStyle = 'rgba(255,255,255,0.1)';
      this._roundRect(ctx, 360, y - 22, 470, 24, 12);
      ctx.fill();

      const fillW = Math.max(16, (Math.min(100, w.vote) / 100) * 470);
      ctx.fillStyle = w.vote >= 50 ? '#00DF89' : '#E82975';
      this._roundRect(ctx, 360, y - 22, fillW, 24, 12);
      ctx.fill();

      ctx.fillStyle = '#FDE68A';
      ctx.textAlign = 'right';
      ctx.fillText(`${w.vote}%`, W - 136, y);
    });

    // 4 Grade badges
    if (grades.length) {
      const gw = 200;
      const gap = 24;
      const startX = (W - (gw * 4 + gap * 3)) * 0.5;
      grades.slice(0, 4).forEach((g, idx) => {
        const x = startX + idx * (gw + gap);
        ctx.fillStyle = 'rgba(13, 21, 36, 0.92)';
        this._roundRect(ctx, x, 1426, gw, 150, 20);
        ctx.fill();
        ctx.strokeStyle = g.c || '#00F0FF';
        ctx.lineWidth = 3;
        ctx.stroke();

        ctx.fillStyle = g.c || '#00F0FF';
        ctx.font = '800 66px "Baloo 2", sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(g.g, x + gw * 0.5, 1508);

        ctx.fillStyle = '#CBD5E1';
        ctx.font = '700 20px "Hind Siliguri", sans-serif';
        ctx.fillText(g.lbl, x + gw * 0.5, 1552);
      });
    }

    // Voter quote
    ctx.fillStyle = '#E2E8F0';
    ctx.font = 'italic 600 32px "Hind Siliguri", sans-serif';
    ctx.textAlign = 'center';
    this._wrapText(ctx, quote, W * 0.5, 1656, W - 200, 42);

    // Footer stamp
    ctx.fillStyle = '#00F0FF';
    ctx.font = '800 28px "Baloo 2", sans-serif';
    ctx.fillText('PLAY FREE  •  nostalogic-games.vercel.app/mayor-of-dhaka', W * 0.5, 1824);

    return canvas.toDataURL('image/png');
  },

  download(payload = {}) {
    const dataUrl = this.renderDataUrl(payload);
    const a = document.createElement('a');
    a.href = dataUrl;
    const slug = (payload.cityName || State.cityName || 'dhaka').toLowerCase().replace(/\s+/g, '-');
    a.download = `mayor-of-${slug}-term${payload.term ?? State.election.termNumber}.png`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    if (typeof UI !== 'undefined') UI.showToast('📸 9:16 Election Share Card downloaded!');
    return dataUrl;
  },

  _statPill(ctx, x, y, w, h, label, value, accent) {
    ctx.fillStyle = 'rgba(13, 21, 36, 0.9)';
    this._roundRect(ctx, x, y, w, h, 20);
    ctx.fill();
    ctx.strokeStyle = accent;
    ctx.lineWidth = 3;
    ctx.stroke();

    ctx.fillStyle = '#9FB0C3';
    ctx.font = '700 24px "Baloo 2", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(label, x + w * 0.5, y + 42);

    ctx.fillStyle = '#FFFFFF';
    ctx.font = '800 44px "Baloo 2", sans-serif';
    ctx.fillText(value, x + w * 0.5, y + 98);
  },

  _roundRect(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  },

  _wrapText(ctx, text, cx, y, maxWidth, lineHeight) {
    const words = String(text).split(' ');
    let line = '';
    let curY = y;
    for (let i = 0; i < words.length; i++) {
      const test = line ? `${line} ${words[i]}` : words[i];
      if (ctx.measureText(test).width > maxWidth && line) {
        ctx.fillText(line, cx, curY);
        line = words[i];
        curY += lineHeight;
      } else {
        line = test;
      }
    }
    if (line) ctx.fillText(line, cx, curY);
  }
};

if (typeof window !== 'undefined') {
  window.MayorShareCard = MayorShareCard;
}

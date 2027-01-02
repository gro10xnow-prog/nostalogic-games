/* -------------------------------------------------------------------------
   CORPORATE: INTERN TO CEO — 9:16 CERTIFICATE OF CEO-SHIP PNG (1080×1920)
   Warm cream / teal / marigold / rickshaw-pink Dhaka editorial certificate
   ------------------------------------------------------------------------- */
(function (global) {
  function roundRect(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  function wrapText(ctx, text, cx, y, maxWidth, lineHeight) {
    const words = String(text || '').split(' ');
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

  function renderDataUrl(payload) {
    const data = payload || {};
    const W = 1080;
    const H = 1920;
    const canvas = document.createElement('canvas');
    canvas.width = W;
    canvas.height = H;
    const ctx = canvas.getContext('2d');

    const name = data.name || 'Tanvir';
    const title = data.title || '🏆 Complete CEO';
    const summary = data.text || 'Survived Dhaka traffic, load shedding, and office politics to earn the CEO chair.';
    const kaj = Math.round(data.kaj || 0);
    const tel = Math.round(data.tel || 0);
    const pop = Math.round(data.pop || 0);
    const pat = Math.round(data.pat || 0);
    const streak = Math.round(data.bestStreak || 0);
    const badges = Array.isArray(data.badges) ? data.badges.slice(0, 6) : ['CEO'];

    // Warm cream background with subtle dot texture
    const bg = ctx.createLinearGradient(0, 0, 0, H);
    bg.addColorStop(0, '#FFF6E5');
    bg.addColorStop(0.55, '#FFEDCC');
    bg.addColorStop(1, '#FFE2B3');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, W, H);

    ctx.fillStyle = 'rgba(36, 30, 51, 0.06)';
    for (let y = 24; y < H; y += 44) {
      for (let x = 24; x < W; x += 44) {
        ctx.beginPath();
        ctx.arc(x, y, 2.2, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Neo-brutalist double editorial border
    ctx.fillStyle = '#FFFBF2';
    ctx.strokeStyle = '#241E33';
    ctx.lineWidth = 10;
    roundRect(ctx, 56, 56, W - 112, H - 112, 36);
    ctx.fill();
    ctx.stroke();

    ctx.strokeStyle = '#0E7C7B';
    ctx.lineWidth = 4;
    roundRect(ctx, 84, 84, W - 168, H - 168, 26);
    ctx.stroke();

    // Top pink pill badge
    ctx.fillStyle = '#FFE3EE';
    ctx.strokeStyle = '#E93A7D';
    ctx.lineWidth = 4;
    roundRect(ctx, W * 0.5 - 265, 134, 530, 64, 32);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#E93A7D';
    ctx.font = '800 28px "Baloo 2", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('NOSTALOGIC GAMES  •  DHAKA EDITION', W * 0.5, 176);

    // Company Header
    ctx.fillStyle = '#241E33';
    ctx.font = '800 44px "Baloo 2", sans-serif';
    ctx.fillText('CERTIFICATE OF CEO-SHIP', W * 0.5, 290);

    ctx.fillStyle = '#0E7C7B';
    ctx.font = '700 30px "Hind Siliguri", sans-serif';
    ctx.fillText('Cha & Co. Bangladesh Ltd.', W * 0.5, 340);

    // Marigold accent rule
    ctx.fillStyle = '#FF9F1C';
    ctx.fillRect(W * 0.5 - 150, 372, 300, 8);

    // Trophy emblem circle
    ctx.fillStyle = '#FFF3DC';
    ctx.strokeStyle = '#241E33';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.arc(W * 0.5, 515, 96, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.font = '96px sans-serif';
    ctx.fillText('🏆', W * 0.5, 548);

    // Player Name
    ctx.fillStyle = '#241E33';
    ctx.font = '800 84px "Baloo 2", sans-serif';
    ctx.fillText(name, W * 0.5, 704);

    // Archetype badge
    ctx.fillStyle = '#0E7C7B';
    ctx.strokeStyle = '#241E33';
    ctx.lineWidth = 5;
    roundRect(ctx, 130, 750, W - 260, 96, 24);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#FFFFFF';
    ctx.font = '800 42px "Baloo 2", sans-serif';
    ctx.fillText(title.replace(/^[^\w\s]+\s*/, ''), W * 0.5, 813);

    // Flavor quote
    ctx.fillStyle = '#4A425C';
    ctx.font = '600 30px "Hind Siliguri", sans-serif';
    wrapText(ctx, summary, W * 0.5, 922, W - 230, 42);

    // 4 Stat Bars Card
    ctx.fillStyle = '#241E33';
    roundRect(ctx, 118, 1084, W - 236, 356, 26);
    ctx.fill();

    ctx.fillStyle = '#F5B301';
    ctx.font = '800 30px "Baloo 2", sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText('FINAL CAREER SCORECARD', 162, 1142);

    const rows = [
      { label: '💼 Kaj (Work)', val: kaj, col: '#2ECC71' },
      { label: '🛢️ Tel & Network', val: tel, col: '#FFB81C' },
      { label: '❤️ Janapriyata', val: pop, col: '#E93A7D' },
      { label: '🔋 Dhoirjo', val: pat, col: '#5EC8D8' },
    ];
    rows.forEach(function (r, idx) {
      const y = 1198 + idx * 58;
      ctx.fillStyle = '#FFF3DC';
      ctx.font = '700 26px "Baloo 2", sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText(r.label, 162, y);

      ctx.fillStyle = 'rgba(255,255,255,0.16)';
      roundRect(ctx, 430, y - 22, 410, 26, 13);
      ctx.fill();

      const fillW = Math.max(18, (Math.min(100, Math.max(0, r.val)) / 100) * 410);
      ctx.fillStyle = r.col;
      roundRect(ctx, 430, y - 22, fillW, 26, 13);
      ctx.fill();

      ctx.fillStyle = '#FFFFFF';
      ctx.textAlign = 'right';
      ctx.fillText(String(r.val), W - 162, y);
    });

    // Badges row
    ctx.textAlign = 'center';
    ctx.fillStyle = '#241E33';
    ctx.font = '800 28px "Baloo 2", sans-serif';
    ctx.fillText('BADGES EARNED  •  BEST STREAK: ' + streak, W * 0.5, 1510);

    const shown = badges.length ? badges : ['CEO'];
    const cols = Math.min(3, shown.length);
    const bw = 270;
    const gap = 22;
    const totalRowW = cols * bw + (cols - 1) * gap;
    shown.forEach(function (b, idx) {
      const col = idx % cols;
      const row = Math.floor(idx / cols);
      const bx = (W - totalRowW) * 0.5 + col * (bw + gap);
      const by = 1546 + row * 72;
      ctx.fillStyle = '#2FA84F';
      ctx.strokeStyle = '#241E33';
      ctx.lineWidth = 4;
      roundRect(ctx, bx, by, bw, 56, 28);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#FFFFFF';
      ctx.font = '700 22px "Baloo 2", sans-serif';
      ctx.fillText('🏅 ' + b, bx + bw * 0.5, by + 36);
    });

    // Official red ink seal
    ctx.save();
    ctx.translate(W - 210, 1742);
    ctx.rotate(-0.14);
    ctx.strokeStyle = '#E93A7D';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.arc(0, 0, 74, 0, Math.PI * 2);
    ctx.stroke();
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(0, 0, 62, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = '#E93A7D';
    ctx.font = '800 20px "Baloo 2", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('APPROVED', 0, -4);
    ctx.fillText('MD SIR', 0, 22);
    ctx.restore();

    // Footer link
    ctx.fillStyle = '#0E7C7B';
    ctx.font = '800 28px "Baloo 2", sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText('nostalogic-games.vercel.app/intern-to-ceo', 122, 1756);

    return canvas.toDataURL('image/png');
  }

  function download(payload) {
    const url = renderDataUrl(payload);
    const a = document.createElement('a');
    a.href = url;
    const slug = String((payload && payload.name) || 'ceo').toLowerCase().replace(/[^a-z0-9]+/g, '-');
    a.download = `intern-to-ceo-${slug}.png`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    return url;
  }

  global.CorporateShareCard = {
    renderDataUrl: renderDataUrl,
    download: download,
  };
})(window);

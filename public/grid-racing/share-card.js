/* -------------------------------------------------------------------------
   GRID RACING — 9:16 NIGHT CIRCUIT TELEMETRY SHARE CARD (1080×1920)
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

  function fmt(ms) {
    if (ms == null || !isFinite(ms)) return '—';
    const m = Math.floor(ms / 60000);
    const s = Math.floor((ms % 60000) / 1000);
    const t = Math.floor(ms % 1000);
    return m + ':' + (s < 10 ? '0' : '') + s + '.' + (t < 100 ? '0' : '') + (t < 10 ? '0' : '') + t;
  }

  function rankFor(totalMs) {
    if (!totalMs || !isFinite(totalMs)) return { g: 'B', c: '#00F0FF', label: 'ROOKIE RUN' };
    if (totalMs < 54000) return { g: 'S+', c: '#F5C518', label: 'TRACK LEGEND' };
    if (totalMs < 62000) return { g: 'S', c: '#00DF89', label: 'PRO DRIVER' };
    if (totalMs < 75000) return { g: 'A', c: '#00F0FF', label: 'NIGHT RACER' };
    return { g: 'B', c: '#FF2A3C', label: 'TIME ATTACK' };
  }

  function renderDataUrl(payload) {
    const d = payload || {};
    const W = 1080;
    const H = 1920;
    const canvas = document.createElement('canvas');
    canvas.width = W;
    canvas.height = H;
    const ctx = canvas.getContext('2d');

    const driver = String(d.driver || 'DRIVER').toUpperCase().slice(0, 14);
    const totalMs = Number(d.totalMs || 0);
    const bestLapMs = Number(d.bestLapMs || 0);
    const topKmh = Math.round(d.topKmh || 0);
    const boosts = Math.round(d.boosts || 0);
    const rk = rankFor(totalMs);

    // Dark carbon obsidian backdrop
    const bg = ctx.createLinearGradient(0, 0, 0, H);
    bg.addColorStop(0, '#04060D');
    bg.addColorStop(0.45, '#091121');
    bg.addColorStop(1, '#04060B');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, W, H);

    // Red/cyan speed glow
    const g1 = ctx.createRadialGradient(W * 0.25, 420, 40, W * 0.25, 420, 560);
    g1.addColorStop(0, 'rgba(255, 42, 60, 0.28)');
    g1.addColorStop(1, 'rgba(255, 42, 60, 0)');
    ctx.fillStyle = g1;
    ctx.fillRect(0, 0, W, H);

    const g2 = ctx.createRadialGradient(W * 0.8, 1280, 40, W * 0.8, 1280, 580);
    g2.addColorStop(0, 'rgba(0, 240, 255, 0.22)');
    g2.addColorStop(1, 'rgba(0, 240, 255, 0)');
    ctx.fillStyle = g2;
    ctx.fillRect(0, 0, W, H);

    // Diagonal speed lines
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.045)';
    ctx.lineWidth = 3;
    for (let i = -200; i < H + 200; i += 68) {
      ctx.beginPath();
      ctx.moveTo(0, i);
      ctx.lineTo(W, i - 260);
      ctx.stroke();
    }

    // Double cyber frame
    ctx.strokeStyle = '#FF2A3C';
    ctx.lineWidth = 8;
    roundRect(ctx, 44, 44, W - 88, H - 88, 28);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(0, 240, 255, 0.5)';
    ctx.lineWidth = 2.5;
    roundRect(ctx, 64, 64, W - 128, H - 128, 20);
    ctx.stroke();

    // Header badge
    ctx.fillStyle = 'rgba(255, 42, 60, 0.18)';
    ctx.strokeStyle = '#FF2A3C';
    ctx.lineWidth = 3;
    roundRect(ctx, W * 0.5 - 265, 118, 530, 58, 29);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#FFFFFF';
    ctx.font = '900 26px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('NOSTALOGIC GAMES  •  GRID NIGHT CIRCUIT', W * 0.5, 156);

    // Wordmark
    ctx.font = 'italic 900 108px system-ui, sans-serif';
    ctx.fillStyle = '#FFFFFF';
    ctx.fillText('GRID', W * 0.5 - 92, 310);
    ctx.fillStyle = '#FF2A3C';
    ctx.fillText('26', W * 0.5 + 148, 310);

    ctx.fillStyle = '#00F0FF';
    ctx.font = '800 30px system-ui, sans-serif';
    ctx.fillText('COURTSIDE GO KART  •  DHAKA TIME TRIAL', W * 0.5, 368);

    // Driver + Rank Box
    ctx.fillStyle = 'rgba(13, 21, 36, 0.92)';
    roundRect(ctx, 104, 448, W - 208, 250, 24);
    ctx.fill();
    ctx.strokeStyle = rk.c;
    ctx.lineWidth = 5;
    ctx.stroke();

    ctx.fillStyle = '#9FB0C3';
    ctx.font = '800 24px system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText('DRIVER', 152, 514);
    ctx.fillStyle = '#FFFFFF';
    ctx.font = '900 62px system-ui, sans-serif';
    ctx.fillText(driver, 152, 594);
    ctx.fillStyle = rk.c;
    ctx.font = '800 28px system-ui, sans-serif';
    ctx.fillText(rk.label, 152, 650);

    ctx.textAlign = 'center';
    ctx.fillStyle = rk.c;
    ctx.font = 'italic 900 124px system-ui, sans-serif';
    ctx.fillText(rk.g, W - 220, 616);

    // Giant Total Time
    ctx.fillStyle = '#9FB0C3';
    ctx.font = '800 28px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('3-LAP TOTAL TIME', W * 0.5, 818);
    ctx.fillStyle = '#00F0FF';
    ctx.font = '900 132px system-ui, sans-serif';
    ctx.fillText(fmt(totalMs), W * 0.5, 962);

    // Telemetry cards
    function statCard(x, y, w, h, lbl, val, col) {
      ctx.fillStyle = 'rgba(13, 21, 36, 0.9)';
      roundRect(ctx, x, y, w, h, 20);
      ctx.fill();
      ctx.strokeStyle = col;
      ctx.lineWidth = 3.5;
      ctx.stroke();
      ctx.fillStyle = '#9FB0C3';
      ctx.font = '800 24px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(lbl, x + w * 0.5, y + 52);
      ctx.fillStyle = '#FFFFFF';
      ctx.font = '900 54px system-ui, sans-serif';
      ctx.fillText(val, x + w * 0.5, y + 126);
    }

    statCard(104, 1054, 420, 176, 'BEST LAP', fmt(bestLapMs), '#00DF89');
    statCard(556, 1054, 420, 176, 'TOP SPEED', topKmh + ' KM/H', '#FF2A3C');
    statCard(104, 1268, 420, 176, 'BOOST PADS', String(boosts), '#F5C518');
    statCard(556, 1268, 420, 176, 'LAPS', '3 / 3', '#00F0FF');

    // Track badge footer strip
    ctx.fillStyle = 'rgba(0, 223, 137, 0.12)';
    roundRect(ctx, 104, 1528, W - 208, 120, 20);
    ctx.fill();
    ctx.strokeStyle = 'rgba(0, 223, 137, 0.45)';
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.fillStyle = '#00DF89';
    ctx.font = '800 32px system-ui, sans-serif';
    ctx.fillText('BEAT MY TIME ON THE NIGHT CIRCUIT', W * 0.5, 1600);

    // URL
    ctx.fillStyle = '#FFFFFF';
    ctx.font = '800 28px system-ui, sans-serif';
    ctx.fillText('nostalogic-games.vercel.app/grid-racing', W * 0.5, 1776);

    return canvas.toDataURL('image/png');
  }

  function download(payload) {
    const url = renderDataUrl(payload);
    const a = document.createElement('a');
    a.href = url;
    const slug = String((payload && payload.driver) || 'driver').toLowerCase().replace(/[^a-z0-9]+/g, '-');
    a.download = `grid-racing-${slug}.png`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    return url;
  }

  global.GridShareCard = {
    renderDataUrl: renderDataUrl,
    download: download,
    rankFor: rankFor,
  };
})(window);

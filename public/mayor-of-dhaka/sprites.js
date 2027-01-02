/* -------------------------------------------------------------------------
   MAYOR OF DHAKA — PAINTERLY ISOMETRIC HERO SPRITE BANK
   Graceful fallback: if a WebP hasn't loaded yet, returns false so renderer
   draws sunlit procedural architecture seamlessly with zero blank tiles.
   ------------------------------------------------------------------------- */
const SpriteBank = {
  basePath: 'images/sprites/',
  manifest: {
    townhall:          { file: 'townhall.webp',          scale: 1.38, yOff: 0.48 },
    townhall_rickshaw: { file: 'townhall_rickshaw.webp', scale: 1.40, yOff: 0.48 },
    mosque:            { file: 'mosque.webp',            scale: 1.32, yOff: 0.48 },
    bazaar:            { file: 'bazaar.webp',            scale: 1.24, yOff: 0.48 },
    hospital:          { file: 'hospital.webp',          scale: 1.36, yOff: 0.48 },
    school:            { file: 'school.webp',            scale: 1.32, yOff: 0.48 },
    res_lv3:           { file: 'res_lv3.webp',           scale: 1.34, yOff: 0.49 },
    com_lv3:           { file: 'com_lv3.webp',           scale: 1.38, yOff: 0.49 },
    ind_lv2:           { file: 'ind_lv2.webp',           scale: 1.32, yOff: 0.48 },
    mrt_station:       { file: 'mrt_station.webp',       scale: 1.42, yOff: 0.48 }
  },
  images: {},
  loadedCount: 0,

  init() {
    if (typeof Image === 'undefined') return;
    for (const [key, meta] of Object.entries(this.manifest)) {
      const img = new Image();
      img.decoding = 'async';
      img.onload = () => {
        meta.ready = true;
        this.loadedCount++;
      };
      img.onerror = () => {
        meta.ready = false;
      };
      img.src = this.basePath + meta.file;
      this.images[key] = img;
    }
  },

  isReady(key) {
    return !!(this.manifest[key]?.ready && this.images[key]?.naturalWidth > 0);
  },

  countLoaded() {
    return this.loadedCount;
  },

  draw(ctx, key, cx, cy, tileW, tileH, opts = {}) {
    if (!this.isReady(key)) return false;
    const meta = this.manifest[key];
    const img = this.images[key];
    const bounce = opts.bounce || 1;
    const targetW = tileW * (opts.scale || meta.scale) * bounce;
    const ratio = img.naturalHeight / Math.max(1, img.naturalWidth);
    const targetH = targetW * ratio;
    const anchorY = cy + tileH * (opts.yOff ?? meta.yOff);

    ctx.save();
    if (opts.alpha !== undefined) ctx.globalAlpha = opts.alpha;
    ctx.drawImage(img, cx - targetW * 0.5, anchorY - targetH, targetW, targetH);
    ctx.restore();
    return true;
  }
};

if (typeof window !== 'undefined') {
  window.SpriteBank = SpriteBank;
}

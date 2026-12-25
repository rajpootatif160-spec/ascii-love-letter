const CHARSET = (() => {
  let s = "";
  for (let i = 32; i < 127; i++) s += String.fromCharCode(i);
  return s;
})();

export class GlyphAtlas {
  constructor() {
    this.ready = false;
    this.cellW = 8;
    this.cellH = 12;
    this.fontPx = 12;
    this.dpr = 1;
    this.index = new Map();
    for (let i = 0; i < CHARSET.length; i++) this.index.set(CHARSET[i], i);
    this.masks = [];
    this.bw = 0;
    this.bh = 0;
    this.image = null;
    this.buf = null;
    this.alpha = 1;
  }

  async load(fontPx, dpr) {
    this.fontPx = fontPx;
    this.dpr = dpr;
    const px = Math.max(6, fontPx * dpr);
    await document.fonts.load(`500 ${Math.max(8, fontPx)}px "JetBrains Mono"`);
    const probe = document.createElement("canvas").getContext("2d");
    probe.font = `500 ${px}px "JetBrains Mono"`;
    const metrics = probe.measureText("M");
    this.cellW = Math.max(2, Math.round(metrics.width * 0.92));
    const ascent = metrics.actualBoundingBoxAscent || px * 0.78;
    const descent = metrics.actualBoundingBoxDescent || px * 0.22;
    this.cellH = Math.max(3, Math.round((ascent + descent) * 0.92));

    const canvas = document.createElement("canvas");
    canvas.width = this.cellW;
    canvas.height = this.cellH;
    const ctx = canvas.getContext("2d", { willReadFrequently: true });
    ctx.font = `500 ${px}px "JetBrains Mono"`;
    ctx.textBaseline = "middle";
    ctx.textAlign = "center";
    ctx.fillStyle = "#fff";

    this.masks = new Array(CHARSET.length);
    for (let i = 0; i < CHARSET.length; i++) {
      ctx.clearRect(0, 0, this.cellW, this.cellH);
      ctx.fillText(CHARSET[i], this.cellW / 2, this.cellH / 2 + dpr * 0.05);
      const data = ctx.getImageData(0, 0, this.cellW, this.cellH).data;
      const mask = new Uint8Array(this.cellW * this.cellH);
      for (let p = 0, j = 0; p < data.length; p += 4, j++) mask[j] = data[p + 3];
      this.masks[i] = mask;
    }
    this.ready = true;
  }

  resizeBuffer(width, height) {
    this.bw = width;
    this.bh = height;
    this.image = new ImageData(width, height);
    this.buf = new Uint32Array(this.image.data.buffer);
  }

  clear() {
    if (this.buf) this.buf.fill(0);
  }

  blit(ch, color, x, y, alpha = 1) {
    const idx = this.index.get(ch);
    if (idx === undefined || !this.buf) return;
    const mask = this.masks[idx];
    const cw = this.cellW;
    const chh = this.cellH;
    const dx = Math.round(x * this.dpr);
    const dy = Math.round(y * this.dpr);
    if (dx >= this.bw || dy >= this.bh || dx + cw <= 0 || dy + chh <= 0) return;

    const cr = color & 255;
    const cg = (color >> 8) & 255;
    const cb = (color >> 16) & 255;
    const buf = this.buf;
    const bw = this.bw;
    const bh = this.bh;
    const aMul = alpha >= 0.999 ? 255 : Math.max(0, Math.min(255, (alpha * 255) | 0));

    for (let yy = 0; yy < chh; yy++) {
      const py = dy + yy;
      if (py < 0 || py >= bh) continue;
      const row = yy * cw;
      let dst = py * bw + dx;
      for (let xx = 0; xx < cw; xx++, dst++) {
        const px = dx + xx;
        if (px < 0 || px >= bw) continue;
        let a = mask[row + xx];
        if (!a) continue;
        if (aMul !== 255) a = (a * aMul) >> 8;
        if (a < 8) continue;
        if (a > 246) {
          buf[dst] = (255 << 24) | (cb << 16) | (cg << 8) | cr;
          continue;
        }
        const d = buf[dst];
        const ia = 255 - a;
        const da = d >>> 24;
        const outA = a + ((da * ia) >> 8);
        const or = (cr * a + (d & 255) * ia) >> 8;
        const og = (cg * a + ((d >> 8) & 255) * ia) >> 8;
        const ob = (cb * a + ((d >> 16) & 255) * ia) >> 8;
        buf[dst] = (outA << 24) | (ob << 16) | (og << 8) | or;
      }
    }
  }

  flush(ctx) {
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, this.bw, this.bh);
    ctx.putImageData(this.image, 0, 0);
  }
}

export function rgb(r, g, b) {
  const q = (v) => Math.max(0, Math.min(255, v | 0));
  return (255 << 24) | (q(b) << 16) | (q(g) << 8) | q(r);
}

export function shadeRamp(lum) {
  const ramp = ".:-=+*#%@";
  const i = Math.max(0, Math.min(ramp.length - 1, Math.floor(clampLum(lum) * (ramp.length - 1))));
  return ramp[i];
}

function clampLum(lum) {
  return Math.max(0, Math.min(1, lum));
}

export function hash2(x, y, seed = 1) {
  let n = Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263) + Math.imul(seed | 0, 1274126177);
  n = Math.imul(n ^ (n >>> 13), 1274126177);
  return (n ^ (n >>> 16)) >>> 0;
}

const FILL = "abcdefghijkmnopqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ0123456789@#$%&*+=?/|<>";
const DENSE = "abcdefhkmnopqrstuvwxyzABCDEFGHKMNOPQRSTUVWXYZ023456789@#$%&*+=";
const SOFT = ".:;+*=-~";
const RAMP = " .'`^\",:;Il!i~+_-?][}{1)(|/tfjrxnuvczXYUJCLQ0OZmwqpdbkhao*#MW&8%B@$";

export function fillChar(x, y, seed = 1) {
  return FILL[hash2(x, y, seed) % FILL.length];
}

export function denseChar(x, y, seed = 1) {
  return DENSE[hash2(x, y, seed) % DENSE.length];
}

export function softChar(x, y, seed = 1) {
  return SOFT[hash2(x, y, seed) % SOFT.length];
}

// Fast pixel-accurate monospace glyph atlas with O(1) ASCII lookup.
// Renders crisp anti-aliased glyphs into a RGBA Uint32Array framebuffer.

export const RAMP_ROSE = " .,:;i1tfLCG08@#";
export const RAMP_FULL = " .,:;-~=+<>i!lI?/|()1{}[]rcvunxzjftLCJUYXZO0Qoahkbdpqwm*WMB8&%$#@";
export const ENV_CHARS = "0123456789abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ#%&*+=<>/\\|";

export class GlyphAtlas {
  constructor() {
    this.masks = new Array(128).fill(null);
    this.cellW = 5;
    this.cellH = 8;
    this.fontPx = 8;
    this.dpr = 1;
    this.ready = false;
    this.bw = 0;
    this.bh = 0;
    this.image = null;
    this.buf = null;
  }

  async load(fontPxCss, dpr, weight = 500) {
    this.dpr = dpr;
    const px = Math.max(6, Math.round(fontPxCss * dpr));
    this.fontPx = px;
    this.cellW = Math.max(4, Math.round(px * 0.6));
    this.cellH = Math.max(6, Math.round(px * 1.0));
    this.masks.fill(null);

    try {
      await document.fonts.load(`${weight} ${px}px "JetBrains Mono"`);
    } catch {
      // Fallback to monospace if font load fails
    }

    const cw = this.cellW;
    const ch = this.cellH;
    const c = document.createElement("canvas");
    c.width = cw;
    c.height = ch;
    const ctx = c.getContext("2d", { willReadFrequently: true });
    ctx.font = `${weight} ${px}px "JetBrains Mono", ui-monospace, monospace`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillStyle = "#fff";

    // Pre-render printable ASCII 32..126
    for (let code = 32; code < 127; code++) {
      ctx.clearRect(0, 0, cw, ch);
      if (code !== 32) {
        ctx.fillText(String.fromCharCode(code), cw * 0.5, ch * 0.53);
      }
      const data = ctx.getImageData(0, 0, cw, ch).data;
      const mask = new Uint8Array(cw * ch);
      let any = false;
      for (let i = 0; i < cw * ch; i++) {
        const a = data[i * 4 + 3];
        if (a > 6) {
          // Slight contrast boost keeps tiny 4-6px glyphs razor sharp on black
          const boosted = a > 200 ? 255 : Math.min(255, (a * 310) >> 8);
          mask[i] = boosted;
          any = true;
        }
      }
      this.masks[code] = any ? mask : null;
    }
    this.ready = true;
  }

  resizeBuffer(w, h) {
    if (this.bw === w && this.bh === h && this.image) return;
    this.bw = w;
    this.bh = h;
    this.image = new ImageData(w, h);
    this.buf = new Uint32Array(this.image.data.buffer);
  }

  clear() {
    if (this.buf) this.buf.fill(0);
  }

  // Blit glyph by ASCII charCode at physical pixel (x0, y0)
  blitCode(code, color32, x0, y0, alpha = 1) {
    if (code < 33 || code > 126 || !this.buf) return;
    const mask = this.masks[code];
    if (!mask) return;
    const cw = this.cellW;
    const ch = this.cellH;
    const bw = this.bw;
    const bh = this.bh;
    const ix = x0 | 0;
    const iy = y0 | 0;
    if (ix + cw <= 0 || ix >= bw || iy + ch <= 0 || iy >= bh) return;

    const cr = color32 & 255;
    const cg = (color32 >> 8) & 255;
    const cb = (color32 >> 16) & 255;
    const aMul = alpha >= 0.996 ? 255 : Math.max(0, Math.min(255, (alpha * 255) | 0));
    if (aMul < 4) return;

    const buf = this.buf;
    const yStart = iy < 0 ? -iy : 0;
    const yEnd = iy + ch > bh ? bh - iy : ch;
    const xStart = ix < 0 ? -ix : 0;
    const xEnd = ix + cw > bw ? bw - ix : cw;

    for (let yy = yStart; yy < yEnd; yy++) {
      const dstRow = (iy + yy) * bw + ix;
      const srcRow = yy * cw;
      for (let xx = xStart; xx < xEnd; xx++) {
        let a = mask[srcRow + xx];
        if (!a) continue;
        if (aMul !== 255) a = (a * aMul) >> 8;
        if (a < 8) continue;
        const dst = dstRow + xx;
        if (a > 246) {
          buf[dst] = (255 << 24) | (cb << 16) | (cg << 8) | cr;
        } else {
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
  }

  blit(ch, color32, x0, y0, alpha = 1) {
    if (!ch) return;
    this.blitCode(ch.charCodeAt(0), color32, x0, y0, alpha);
  }

  flush(ctx) {
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, this.bw, this.bh);
    ctx.putImageData(this.image, 0, 0);
  }
}

export function rgb(r, g, b) {
  const cr = r < 0 ? 0 : r > 255 ? 255 : r | 0;
  const cg = g < 0 ? 0 : g > 255 ? 255 : g | 0;
  const cb = b < 0 ? 0 : b > 255 ? 255 : b | 0;
  return (255 << 24) | (cb << 16) | (cg << 8) | cr;
}

export function hash2(x, y, seed = 1) {
  let n = Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263) + Math.imul(seed | 0, 1274126177);
  n = Math.imul(n ^ (n >>> 13), 1274126177);
  return (n ^ (n >>> 16)) >>> 0;
}

export function envCharCode(x, y, seed = 1) {
  return ENV_CHARS.charCodeAt(hash2(x, y, seed) % ENV_CHARS.length);
}

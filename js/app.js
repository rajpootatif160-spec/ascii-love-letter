import { GlyphAtlas, RAMP_ROSE, RAMP_FULL, ENV_CHARS, rgb, hash2, envCharCode } from "./atlas.js";
import { buildHeart, buildRoseRig } from "./geometry.js";

const DEFAULTS = {
  1: {
    caption: "coded a love letter in Python.",
    msg: "If I could give you one thing,\nI'd let you see yourself\nthe way I do.",
  },
  2: {
    caption: "",
    msg: "My dear,\nsome words fade,\nbut a rose\nblooms for you.",
  },
};

const CODE_1 = [
  "love_letter.py",
  "# a sealed envelope, written in characters",
  "",
  "WIDTH, HEIGHT = 180, 192",
  'RAMP = " .,:;i1tfLCG08@#"',
  "",
  "def envelope(t):",
  '    """Grey paper, a folded flap, a wax heart."""',
  "    flap = smooth(t, 2.2, 3.2)",
  "    paper = smooth(t, 3.2, 4.6)",
  "    return flap, paper",
  "",
  "def heart(x, y, z):",
  "    a = x*x + 2.25*y*y + z*z - 1",
  "    return a*a*a - x*x*z*z*z - 0.1125*y*y*z*z*z",
  "",
  "def petal(L, W, pitch, curl, cup):",
  "    ang = pitch + curl * clamp((u - 0.45) / 0.55) ** 1.6",
  "    cx = cumsum(sin(ang) * ds)",
  "    cz = cumsum(cos(ang) * ds)",
  "    return curve(cx, cz, cup * W * v * v)",
  "",
  "def build_rose(bloom=1.0):",
  "    golden = radians(137.507)",
  "    for layer in LAYERS:",
  "        place(petal(layer, bloom), k * golden)",
  "",
  "def shade(normal, light, edge):",
  "    lum = 0.12 + 0.64 * abs(dot(normal, light)) + 0.36 * spec",
  "    return lum * 0.22 if edge else lum",
  "",
  "for frame in range(10_000):",
  "    t = frame / 60",
  "    draw_rose(bloom(t), yaw(t))",
  "    # some feelings stay.",
];

const CODE_2 = [
  "def envelope(t):",
  '    """Sealed letter with a wax heart."""',
  "    flap = -1 + 1.25 * np.cos(angle)",
  "    seal = np.hypot(x - cx, y - tip) < 54",
  "    lum[seal] = 0.68 + 0.2 * glow",
  "",
  "def paper(rise):",
  "    top = cy + 10 - 520 * rise",
  "    lum[inside] = 0.62",
  '    ink = "My dear, a rose blooms for you"',
  "",
  "def rose(bloom):",
  "    for k in range(7):",
  "        edge = r[k] * (1 + 0.09 * np.cos(m[k] * theta))",
  "        petal = rho <= edge",
  "        lum[petal] = 0.10 + 0.82 * (rho / edge) ** 2.65",
  "        lum[rho < 0.22] += 0.25 * np.sin(2 * theta + 17 * rho)",
  "",
  "for frame in range(510):",
  "    render(frame / 30)",
];

const LIGHT = (() => {
  const x = -0.35, y = 0.65, z = 0.68;
  const l = Math.hypot(x, y, z);
  return [x / l, y / l, z / l];
})();
const HALF = (() => {
  const x = LIGHT[0], y = LIGHT[1], z = LIGHT[2] + 1.0;
  const l = Math.hypot(x, y, z);
  return [x / l, y / l, z / l];
})();

function clamp(v, lo = 0, hi = 1) {
  return v < lo ? lo : v > hi ? hi : v;
}
function smoothstep(a, b, x) {
  const t = clamp((x - a) / (b - a));
  return t * t * (3 - 2 * t);
}
function easeOutCubic(x) {
  const t = clamp(x);
  return 1 - (1 - t) * (1 - t) * (1 - t);
}
function easeInOut(x) {
  const t = clamp(x);
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
}
function cleanText(value, max) {
  return String(value || "")
    .replace(/\r/g, "")
    .replace(/[\x00-\x08\x0b\x0c\x0e-\x1f]/g, "")
    .trim()
    .slice(0, max);
}
function escapeHtml(text) {
  return text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}
function highlight(line) {
  if (/^\s*#/.test(line) || /^\s*"""/.test(line)) {
    return `<span class="tok-cm">${escapeHtml(line)}</span>`;
  }
  const kw = new Set(["def", "for", "in", "return", "range", "if", "else"]);
  let out = "";
  let i = 0;
  while (i < line.length) {
    const ch = line[i];
    if (ch === '"' || ch === "'") {
      let j = i + 1;
      while (j < line.length && line[j] !== ch) j++;
      if (j < line.length) j++;
      out += `<span class="tok-str">${escapeHtml(line.slice(i, j))}</span>`;
      i = j;
      continue;
    }
    if (/[0-9]/.test(ch)) {
      let j = i + 1;
      while (j < line.length && /[0-9._]/.test(line[j])) j++;
      out += `<span class="tok-num">${escapeHtml(line.slice(i, j))}</span>`;
      i = j;
      continue;
    }
    if (/[A-Za-z_]/.test(ch)) {
      let j = i + 1;
      while (j < line.length && /[A-Za-z0-9_]/.test(line[j])) j++;
      const word = line.slice(i, j);
      if (kw.has(word)) out += `<span class="tok-kw">${word}</span>`;
      else if (line[j] === "(") out += `<span class="tok-fn">${word}</span>`;
      else out += escapeHtml(word);
      i = j;
      continue;
    }
    if ("=+-*/<>:".includes(ch)) {
      out += `<span class="tok-op">${escapeHtml(ch)}</span>`;
      i++;
      continue;
    }
    out += escapeHtml(ch);
    i++;
  }
  return out;
}

function distToSeg(px, py, ax, ay, bx, by) {
  const vx = bx - ax;
  const vy = by - ay;
  const l2 = vx * vx + vy * vy || 1e-6;
  const t = clamp(((px - ax) * vx + (py - ay) * vy) / l2);
  return Math.hypot(px - (ax + t * vx), py - (ay + t * vy));
}

export class LoveLetterApp {
  constructor() {
    this.canvas = document.getElementById("stage");
    this.ctx = this.canvas.getContext("2d", { alpha: false });
    this.art = document.createElement("canvas");
    this.artCtx = this.art.getContext("2d", { alpha: true });
    this.glow = document.createElement("canvas");
    this.glowCtx = this.glow.getContext("2d");
    this.glowWide = document.createElement("canvas");
    this.glowWideCtx = this.glowWide.getContext("2d");
    this.atlas = new GlyphAtlas();
    this.heart = buildHeart();
    this.roseRig = buildRoseRig();

    this.scene = 2;
    this.time = 0;
    this.playing = true;
    this.freeze = false;
    this.msg = DEFAULTS[2].msg;
    this.caption = "";
    this.letterCount = 0;
    this.fps = 60;
    this.fpsAccum = 0;
    this.fpsFrames = 0;
    this.last = 0;

    this.particles = [];
    this.sparkles = [];
    this.petals = [];
    this.scene2Petals = [];
    this.stars = [];

    this.layout = null;
    this.dpr = 1;
    this.gridCols = 0;
    this.gridRows = 0;
    this.zBuf = null;
    this.lumBuf = null;
    this.colBuf = null;
    this.glyphBuf = null;
    this.hitBuf = null;

    this.sealAura = null;
    this.roseAura = null;
    this.pendingPaper = null;
    this.paperTex = null;
  }

  async start() {
    this.readUrl();
    this.bindUi();
    await document.fonts.load('16px "JetBrains Mono"');
    await document.fonts.load('italic 18px "Letter Serif"');
    await document.fonts.load('18px "Letter Serif"');
    await this.resize();
    this.seedAmbient();
    this.renderCodeShell();
    this.applyChrome();
    this.last = performance.now();
    const loop = (now) => {
      const dt = Math.min(0.05, (now - this.last) / 1000);
      this.last = now;
      if (this.playing && !this.freeze) this.time += dt;
      this.frame(dt);
      requestAnimationFrame(loop);
    };
    requestAnimationFrame(loop);
    window.__loveLetter = this;
    document.body.dataset.ready = "1";
  }

  readUrl() {
    const q = new URLSearchParams(location.search);
    const scene = q.get("scene") === "1" ? 1 : q.get("scene") === "2" ? 2 : 2;
    this.scene = scene;
    const msg = cleanText(q.get("msg") || "", 320);
    const caption = cleanText(q.get("caption") || "", 80);
    this.msg = msg || DEFAULTS[scene].msg;
    this.caption = caption || (scene === 1 ? DEFAULTS[1].caption : "");
    this.shared = q.has("msg") || q.has("caption");
    if (q.has("t")) {
      this.time = Math.max(0, Number(q.get("t")) || 0);
      this.freeze = q.get("freeze") !== "0";
    }
    document.body.classList.toggle("presentation", this.shared);
    document.body.classList.toggle("scene-2", this.scene === 2);
    document.body.classList.toggle("scene-1", this.scene === 1);
  }

  bindUi() {
    const $ = (id) => document.getElementById(id);
    $("btn-scene1").onclick = () => this.setScene(1, false);
    $("btn-scene2").onclick = () => this.setScene(2, false);
    $("btn-replay").onclick = () => this.replay();
    $("btn-customize").onclick = () => this.openSheet();
    $("btn-close").onclick = () => this.closeSheet();
    $("btn-apply").onclick = () => this.applyCustom();
    $("btn-share").onclick = () => this.copyShare();
    $("sheet").addEventListener("click", (e) => {
      if (e.target.id === "sheet") this.closeSheet();
    });
    window.addEventListener("resize", () => this.resize());
    window.addEventListener("keydown", (e) => {
      if (e.key === "Escape") this.closeSheet();
    });
    let revealTimer = 0;
    const reveal = () => {
      if (!this.shared) return;
      document.body.classList.add("reveal");
      clearTimeout(revealTimer);
      revealTimer = setTimeout(() => document.body.classList.remove("reveal"), 2800);
    };
    window.addEventListener("pointerdown", reveal);
  }

  setScene(scene, keepMessage) {
    this.scene = scene;
    if (!keepMessage) {
      const q = new URLSearchParams(location.search);
      if (!q.has("msg")) this.msg = DEFAULTS[scene].msg;
      if (!q.has("caption")) this.caption = scene === 1 ? DEFAULTS[1].caption : "";
    }
    this.replay();
    this.applyChrome();
    this.renderCodeShell();
    this.resize();
  }

  replay() {
    this.time = 0;
    this.freeze = false;
    this.playing = true;
    this.particles = [];
    this.sparkles = [];
    this._lastTyped = -1;
    this._hudState = "";
    this._hudCount = "";
    this._hudFps = "";
    this.seedAmbient();
  }

  openSheet() {
    document.getElementById("input-msg").value = this.msg;
    document.getElementById("input-caption").value = this.caption;
    document.getElementById("sheet").hidden = false;
    document.body.classList.add("reveal");
  }

  closeSheet() {
    document.getElementById("sheet").hidden = true;
  }

  applyCustom() {
    const msg = cleanText(document.getElementById("input-msg").value, 320);
    const caption = cleanText(document.getElementById("input-caption").value, 80);
    this.msg = msg || DEFAULTS[this.scene].msg;
    this.caption = caption;
    this.closeSheet();
    this.replay();
    this.applyChrome();
  }

  shareUrl() {
    const url = new URL(location.origin + location.pathname);
    url.searchParams.set("scene", String(this.scene));
    url.searchParams.set("msg", this.msg);
    if (this.caption) url.searchParams.set("caption", this.caption);
    return url.toString();
  }

  async copyShare() {
    const link = this.shareUrl();
    try {
      await navigator.clipboard.writeText(link);
    } catch {
      const ta = document.createElement("textarea");
      ta.value = link;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand("copy");
      ta.remove();
    }
    const toast = document.getElementById("toast");
    toast.hidden = false;
    clearTimeout(this.toastTimer);
    this.toastTimer = setTimeout(() => {
      toast.hidden = true;
    }, 1600);
    document.getElementById("share-note").textContent = link;
  }

  applyChrome() {
    document.body.classList.toggle("scene-2", this.scene === 2);
    document.body.classList.toggle("scene-1", this.scene === 1);
    document.getElementById("btn-scene1").classList.toggle("active", this.scene === 1);
    document.getElementById("btn-scene2").classList.toggle("active", this.scene === 2);
    const caption = document.getElementById("caption");
    if (this.caption) {
      caption.hidden = false;
      caption.textContent = this.caption;
    } else {
      caption.hidden = true;
      caption.textContent = "";
    }
    document.getElementById("hud").hidden = this.scene !== 2;
    document.getElementById("hud-kicker").textContent = "letter.py · 2026";
    document.getElementById("hud-file").textContent = "py letter.py";
  }

  renderCodeShell() {
    const scroll = document.getElementById("code-scroll");
    const live = document.getElementById("code-live");
    if (this.scene === 1) {
      scroll.hidden = false;
      live.hidden = true;
      const lines = CODE_1.concat(CODE_1);
      scroll.innerHTML = `<div class="code-scroll-inner" id="code-inner">${lines
        .map((line, i) => {
          const n = 2110 + (i % CODE_1.length);
          return `<div class="code-line"><span class="ln">${n}</span><span>${highlight(line)}</span></div>`;
        })
        .join("")}</div>`;
    } else {
      scroll.hidden = true;
      live.hidden = false;
      live.innerHTML = "";
    }
  }

  async resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, window.innerWidth > 900 ? 1.5 : 2);
    const w = window.innerWidth;
    const h = window.innerHeight;
    this.dpr = dpr;
    this.viewW = w;
    this.viewH = h;
    for (const c of [this.canvas, this.art]) {
      c.width = Math.floor(w * dpr);
      c.height = Math.floor(h * dpr);
    }
    this.canvas.style.width = w + "px";
    this.canvas.style.height = h + "px";

    // Quarter-res bloom buffers for fast real Gaussian blur
    this.glow.width = Math.max(4, Math.floor(w * dpr * 0.25));
    this.glow.height = Math.max(4, Math.floor(h * dpr * 0.25));
    this.glowWide.width = Math.max(4, Math.floor(w * dpr * 0.16));
    this.glowWide.height = Math.max(4, Math.floor(h * dpr * 0.16));
    this.atlas.resizeBuffer(this.art.width, this.art.height);

    const portrait = h >= w * 1.05;
    const codeH =
      this.scene === 2
        ? Math.round(h * (portrait ? 0.165 : 0.20))
        : Math.round(h * (portrait ? 0.245 : 0.26));
    document.documentElement.style.setProperty("--code-h", codeH + "px");

    const topPad = this.scene === 1 ? (portrait ? 82 : 84) : (portrait ? 56 : 64);
    const stageBottom = h - codeH - (this.scene === 2 ? 92 : 8);
    const stageTop = topPad;
    const stageH = Math.max(200, stageBottom - stageTop);
    const stageW = portrait ? w : Math.min(w * 0.62, 740);
    const stageX = (w - stageW) / 2;
    this.layout = { w, h, codeH, stageX, stageTop, stageW, stageH, portrait };

    // Dense, silky ASCII grid matching render_rose.py (180 cols) & render_letter.py (154 cols)
    const targetCols = this.scene === 1 ? (portrait ? 162 : 176) : (portrait ? 150 : 168);
    const fontPxCss = clamp(stageW / targetCols / 0.6, 3.6, 5.2);
    await this.atlas.load(fontPxCss, dpr, this.scene === 1 ? 500 : 400);
    this.cellW = this.atlas.cellW / dpr;
    this.cellH = this.atlas.cellH / dpr;

    this.gridCols = Math.ceil(this.art.width / this.atlas.cellW);
    this.gridRows = Math.ceil(this.art.height / this.atlas.cellH);
    const n = this.gridCols * this.gridRows;
    this.zBuf = new Float32Array(n);
    this.lumBuf = new Float32Array(n);
    this.colBuf = new Uint32Array(n);
    this.glyphBuf = new Uint8Array(n);
    this.hitBuf = new Uint8Array(n);
    this.particles = [];
    this.sparkles = [];
  }

  seedAmbient() {
    this.petals = [];
    for (let i = 0; i < 20; i++) {
      const h = hash2(i, 7, 13);
      const r = 6 + (h % 9);
      this.petals.push({
        x: (h % 1000) / 1000,
        y: ((h >>> 10) % 1000) / 1000,
        sp: 0.032 + ((h >>> 20) % 100) / 2200,
        r,
        blur: 1.4 + ((h >>> 6) % 30) / 12,
        rot: ((h >>> 14) % 628) / 100,
        a: 0.42 + ((h >>> 4) % 35) / 100,
      });
    }
    this.stars = [];
    for (let i = 0; i < 95; i++) {
      const h = hash2(i, 29, 91);
      this.stars.push({
        x: (h % 1000) / 1000,
        y: ((h >>> 10) % 1000) / 1000,
        s: 0.6 + ((h >>> 20) % 10) / 9,
        p: ((h >>> 5) % 628) / 100,
      });
    }
    this.scene2Petals = [];
    for (let i = 0; i < 16; i++) {
      const h = hash2(i, 53, 211);
      this.scene2Petals.push({
        ox: (((h % 1000) / 1000) - 0.5) * 1.15,
        oy: (((h >>> 10) % 1000) / 1000 - 0.45) * 0.75,
        vy: 0.14 + ((h >>> 18) % 100) / 500,
        amp: 0.04 + ((h >>> 6) % 100) / 1400,
        freq: 1.4 + ((h >>> 12) % 100) / 60,
        delay: ((h >>> 22) % 100) / 18,
        rx: 3.5 + (h % 4),
        ry: 2.0 + ((h >>> 3) % 3),
        rot: ((h >>> 8) % 628) / 100,
        rotSp: (((h >>> 15) % 200) - 100) / 80,
      });
    }
  }

  clearGrid() {
    this.zBuf.fill(-1e9);
    this.hitBuf.fill(0);
  }

  flushGridToAtlas(alpha = 1) {
    const cw = this.atlas.cellW;
    const ch = this.atlas.cellH;
    const cols = this.gridCols;
    const rows = this.gridRows;
    const hit = this.hitBuf;
    const gbuf = this.glyphBuf;
    const cbuf = this.colBuf;
    let count = 0;
    for (let r = 0; r < rows; r++) {
      const py = r * ch;
      const rowOff = r * cols;
      for (let c = 0; c < cols; c++) {
        const idx = rowOff + c;
        if (!hit[idx]) continue;
        const code = gbuf[idx];
        if (code > 32) {
          this.atlas.blitCode(code, cbuf[idx], c * cw, py, alpha);
          count++;
        }
      }
    }
    this.letterCount += count;
  }

  frame(dt) {
    if (!this.atlas.ready || !this.layout) return;
    this.fpsAccum += dt;
    this.fpsFrames++;
    if (this.fpsAccum > 0.35) {
      this.fps = Math.round(this.fpsFrames / this.fpsAccum);
      this.fpsAccum = 0;
      this.fpsFrames = 0;
    }

    this.atlas.clear();
    this.letterCount = 0;
    this.pendingPaper = null;
    this.sealAura = null;
    this.roseAura = null;

    if (this.scene === 1) this.drawScene1(this.time);
    else this.drawScene2(this.time);

    this.atlas.flush(this.artCtx);

    // Draw crisp letter card onto art layer (with front pocket mask if Scene 1)
    if (this.pendingPaper) {
      this.drawPaperOverlay(this.artCtx, this.pendingPaper);
    }

    this.composite();
    this.updateDom();
  }

  composite() {
    const { glowCtx, glowWideCtx, ctx } = this;
    const gw = this.glow.width;
    const gh = this.glow.height;
    const gww = this.glowWide.width;
    const gwh = this.glowWide.height;

    // Tight Gaussian bloom pass
    glowCtx.setTransform(1, 0, 0, 1, 0, 0);
    glowCtx.clearRect(0, 0, gw, gh);
    glowCtx.filter = this.scene === 2 ? "blur(3px)" : "blur(2.5px)";
    glowCtx.drawImage(this.art, 0, 0, gw, gh);
    glowCtx.filter = "none";

    // Wide atmospheric bloom pass
    glowWideCtx.setTransform(1, 0, 0, 1, 0, 0);
    glowWideCtx.clearRect(0, 0, gww, gwh);
    glowWideCtx.filter = this.scene === 2 ? "blur(10px)" : "blur(9px)";
    glowWideCtx.drawImage(this.glow, 0, 0, gww, gwh);
    glowWideCtx.filter = "none";

    // Base black background
    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    ctx.imageSmoothingEnabled = true;
    ctx.fillStyle = "#000000";
    ctx.fillRect(0, 0, this.viewW, this.viewH);

    // Background ambience
    if (this.scene === 1) {
      const pStrength = smoothstep(1.0, 2.4, this.time);
      if (pStrength > 0.01) this.drawFallingPetals1(ctx, this.time, pStrength);
    } else {
      this.drawStars(ctx, this.time);
    }

    // Soft ambient radial auras behind wax seal or rose bloom
    if (this.sealAura) {
      const { x, y, r, a } = this.sealAura;
      const g = ctx.createRadialGradient(x, y, 2, x, y, r);
      g.addColorStop(0, `rgba(255, 36, 68, ${0.34 * a})`);
      g.addColorStop(0.55, `rgba(180, 16, 44, ${0.14 * a})`);
      g.addColorStop(1, "rgba(180, 16, 44, 0)");
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    }
    if (this.roseAura) {
      const { x, y, r, a } = this.roseAura;
      const g = ctx.createRadialGradient(x, y, 4, x, y, r);
      g.addColorStop(0, `rgba(255, 52, 92, ${0.32 * a})`);
      g.addColorStop(0.5, `rgba(165, 14, 42, ${0.16 * a})`);
      g.addColorStop(1, "rgba(120, 8, 28, 0)");
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    }

    // Additive multi-pass bloom glow
    ctx.globalCompositeOperation = "lighter";
    ctx.globalAlpha = this.scene === 2 ? 0.72 : 0.52;
    ctx.drawImage(this.glow, 0, 0, this.viewW, this.viewH);
    ctx.globalAlpha = this.scene === 2 ? 0.54 : 0.36;
    ctx.drawImage(this.glowWide, 0, 0, this.viewW, this.viewH);
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = "source-over";

    // Crisp foreground ASCII art
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(this.art, 0, 0, this.viewW, this.viewH);

    // Scene 2 floating crimson rose petals over the bloomed rose
    if (this.scene === 2 && this.time > 9.1 && this.roseAura) {
      this.drawFallingPetals2(ctx, this.time, this.roseAura.x, this.roseAura.y, this.roseAura.r * 0.68);
    }

    // Subtle edge vignette
    const vg = ctx.createRadialGradient(
      this.viewW / 2,
      this.viewH * 0.38,
      this.viewW * 0.14,
      this.viewW / 2,
      this.viewH * 0.46,
      this.viewH * 0.85
    );
    vg.addColorStop(0, "rgba(0,0,0,0)");
    vg.addColorStop(1, "rgba(0,0,0,0.32)");
    ctx.fillStyle = vg;
    ctx.fillRect(0, 0, this.viewW, this.viewH);
  }

  drawStars(ctx, t) {
    for (const s of this.stars) {
      const x = ((s.x + t * 0.0022) % 1) * this.viewW;
      const y = ((s.y + t * 0.0011 + Math.sin(t * 0.18 + s.p) * 0.005) % 1) * this.viewH * 0.80;
      const tw = 0.32 + 0.68 * (0.5 + 0.5 * Math.sin(t * 1.4 + s.p * 7));
      ctx.fillStyle = `rgba(255, 240, 218, ${0.52 * tw * s.s})`;
      ctx.beginPath();
      ctx.arc(x, y, s.s * 0.9, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  petalSprite(p) {
    if (p.sprite) return p.sprite;
    const pad = Math.ceil(p.blur * 3 + 4);
    const w = Math.ceil(p.r * 1.5 + pad * 2);
    const h = Math.ceil(p.r * 2.2 + pad * 2);
    const canvas = document.createElement("canvas");
    canvas.width = w;
    canvas.height = h;
    const c = canvas.getContext("2d");
    c.filter = `blur(${p.blur}px)`;
    c.fillStyle = `rgba(150, 18, 38, ${p.a})`;
    c.beginPath();
    c.ellipse(w / 2, h / 2, p.r * 0.52, p.r, 0, 0, Math.PI * 2);
    c.fill();
    p.sprite = canvas;
    p.sw = w;
    p.sh = h;
    return canvas;
  }

  drawFallingPetals1(ctx, t, strength) {
    ctx.save();
    ctx.globalAlpha = strength;
    for (const p of this.petals) {
      const x = ((p.x + Math.sin(t * 0.32 + p.rot) * 0.04) % 1) * this.viewW;
      const y = ((p.y + t * p.sp) % 1.08 - 0.04) * this.viewH;
      const sprite = this.petalSprite(p);
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(p.rot + t * 0.28);
      ctx.drawImage(sprite, -p.sw / 2, -p.sh / 2);
      ctx.restore();
    }
    ctx.restore();
  }

  drawFallingPetals2(ctx, t, rcx, rcy, span) {
    const fadeAll = smoothstep(9.1, 10.3, t);
    ctx.save();
    for (let i = 0; i < this.scene2Petals.length; i++) {
      const p = this.scene2Petals[i];
      const pt = t - 9.1 - p.delay;
      if (pt <= 0) continue;
      const cycle = 5.4;
      const ct = pt % cycle;
      const a = smoothstep(0, 0.45, ct) * (1 - smoothstep(cycle - 0.9, cycle, ct)) * fadeAll;
      if (a < 0.04) continue;
      const px = rcx + (p.ox + Math.sin(ct * p.freq + i) * p.amp) * span;
      const py = rcy + (p.oy + ct * p.vy) * span;
      ctx.save();
      ctx.translate(px, py);
      ctx.rotate(p.rot + ct * p.rotSp);
      // Soft glow
      ctx.fillStyle = `rgba(255, 42, 74, ${0.32 * a})`;
      ctx.beginPath();
      ctx.ellipse(0, 0, p.rx * 1.9, p.ry * 1.9, 0, 0, Math.PI * 2);
      ctx.fill();
      // Crisp bright crimson petal
      ctx.fillStyle = `rgba(255, 58, 88, ${0.92 * a})`;
      ctx.beginPath();
      ctx.ellipse(0, 0, p.rx, p.ry, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
    ctx.restore();
  }

  envelopeBox(golden = false) {
    const L = this.layout;
    const w = Math.min(L.stageW * (L.portrait ? 0.72 : 0.62), golden ? 420 : 390);
    const h = w * (golden ? 0.60 : 0.63);
    const cx = L.stageX + L.stageW * 0.5;
    const cy = L.stageTop + L.stageH * (golden ? 0.52 : 0.50);
    return { x: cx - w / 2, y: cy - h / 2, w, h, cx, cy };
  }

  // =========================================================================
  // SCENE 1: 3D ASCII ROSE (faithful port of render_rose.py)
  // =========================================================================
  drawScene1(t) {
    const box = this.envelopeBox(false);
    const sealAlpha = 1 - smoothstep(2.0, 2.65, t);
    const flapOpen = easeInOut((t - 2.2) / 0.95);
    const slide = easeInOut((t - 3.15) / 1.35);

    // Phase 1: Sealed & opening grey ASCII envelope + rising letter card
    if (t < 6.05) {
      this.clearGrid();
      this.paintEnvelope1(box, flapOpen, sealAlpha, 1.0, slide);
      this.flushGridToAtlas(1.0);

      if (t >= 3.15) {
        const total = this.msg.length;
        const typed = Math.floor(clamp((t - 3.65) / 1.35) * total + 0.001);
        this.pendingPaper = {
          box,
          slide,
          typed,
          golden: false,
          alpha: 1 - smoothstep(5.65, 6.05, t),
          cursor: Math.floor(t * 3) % 2 === 0 && typed < total,
        };
      }
    }

    // Phase 2: Swirling ASCII particles morphing envelope -> rose
    if (t >= 5.75 && t <= 8.45) {
      this.drawMorphParticles1(t, box);
    }

    // Phase 3: Blooming & rotating 31-petal 3D ASCII Rose
    if (t >= 7.55) {
      const appear = smoothstep(7.55, 8.25, t);
      const bloom = 0.36 + 0.48 * easeInOut((t - 7.55) / 4.0);
      const yaw = 0.35 + Math.max(0, t - 7.6) * 0.42;
      this.drawRose3D(bloom, yaw, appear);
    }
  }

  paintEnvelope1(box, flapOpen, sealAlpha, alpha, slide = 0) {
    const dpr = this.dpr;
    const cw = this.atlas.cellW;
    const ch = this.atlas.cellH;
    const x0 = box.x * dpr;
    const y0 = box.y * dpr;
    const w = box.w * dpr;
    const h = box.h * dpr;
    const cx = x0 + w * 0.5;
    const cy = y0 + h * 0.5;

    const c0 = Math.max(0, Math.floor(x0 / cw));
    const c1 = Math.min(this.gridCols - 1, Math.ceil((x0 + w) / cw));
    const r0 = Math.max(0, Math.floor((y0 - h * 0.65) / ch));
    const r1 = Math.min(this.gridRows - 1, Math.ceil((y0 + h) / ch));

    const tipX = cx;
    const tipY = y0 + h * 0.54;
    const cols = this.gridCols;
    const zBuf = this.zBuf;
    const colBuf = this.colBuf;
    const glyphBuf = this.glyphBuf;
    const hitBuf = this.hitBuf;

    // 1. Envelope body
    for (let r = Math.max(0, Math.floor(y0 / ch)); r <= r1; r++) {
      const py = (r + 0.5) * ch;
      if (py < y0 || py > y0 + h) continue;
      for (let c = c0; c <= c1; c++) {
        const px = (c + 0.5) * cw;
        if (px < x0 || px > x0 + w) continue;

        const u = (px - x0) / w;
        const v = (py - y0) / h;

        // Distance to diagonal fold lines & outer border
        const dTopL = distToSeg(px, py, x0, y0, tipX, tipY);
        const dTopR = distToSeg(px, py, x0 + w, y0, tipX, tipY);
        const dBotL = distToSeg(px, py, x0, y0 + h, cx - w * 0.10, tipY - h * 0.03);
        const dBotR = distToSeg(px, py, x0 + w, y0 + h, cx + w * 0.10, tipY - h * 0.03);
        const dEdge = Math.min(px - x0, x0 + w - px, py - y0, y0 + h - py);

        const inClosedFlap = py <= tipY && Math.abs(px - cx) <= (w * 0.5) * Math.max(0, (tipY - py) / (tipY - y0));
        let lum = 0.68 - 0.12 * v + 0.06 * Math.sin(u * Math.PI);
        if (inClosedFlap && flapOpen < 0.05) {
          lum += 0.08 * (1 - v);
        } else if (inClosedFlap && flapOpen >= 0.05 && slide < 0.05) {
          // Dark envelope interior revealed as flap opens, then covered by front pocket
          lum *= 0.24 + 0.76 * (1 - Math.min(1, flapOpen * 1.4));
        }

        // Crisp dark diagonal creases
        const creaseW = Math.max(cw * 1.4, 6);
        const dFold = Math.min(dBotL, dBotR, flapOpen < 0.15 ? Math.min(dTopL, dTopR) : 1e6);
        if (dFold < creaseW) {
          lum *= 0.28 + 0.72 * (dFold / creaseW);
        }
        // Subtle bright edge highlight
        if (dEdge < cw * 1.2) lum = Math.min(1, lum + 0.16);

        // Subtle paper grain
        const grain = ((hash2(c, r, 17) & 255) / 255 - 0.5) * 0.16;
        lum = clamp(lum + grain, 0.12, 0.96) * alpha;

        const idx = r * cols + c;
        zBuf[idx] = 1.0;
        hitBuf[idx] = 1;
        glyphBuf[idx] = envCharCode(c, r, 11);
        const rv = 216 * lum;
        const gv = 208 * lum;
        const bv = 196 * lum;
        colBuf[idx] = rgb(rv, gv, bv);
      }
    }

    // 2. Open top flap folded upward behind the letter
    if (flapOpen > 0.02 && slide < 0.35) {
      const ang = flapOpen * Math.PI;
      const flapTipY = y0 + Math.cos(ang) * (tipY - y0);
      const fyMin = Math.min(y0, flapTipY);
      const fyMax = Math.max(y0, flapTipY);
      const fr0 = Math.max(0, Math.floor(fyMin / ch));
      const fr1 = Math.min(this.gridRows - 1, Math.ceil(fyMax / ch));
      const span = Math.max(1, Math.abs(flapTipY - y0));
      for (let r = fr0; r <= fr1; r++) {
        const py = (r + 0.5) * ch;
        const frac = clamp(Math.abs(flapTipY - py) / span);
        const halfW = (w * 0.5) * frac;
        for (let c = c0; c <= c1; c++) {
          const px = (c + 0.5) * cw;
          if (Math.abs(px - cx) > halfW) continue;
          const idx = r * cols + c;
          const z = flapOpen < 0.5 ? 2.0 : 0.4;
          if (z <= zBuf[idx]) continue;
          const lum = (0.58 + 0.16 * (1 - frac)) * alpha;
          zBuf[idx] = z;
          hitBuf[idx] = 1;
          glyphBuf[idx] = envCharCode(c, r, 23);
          colBuf[idx] = rgb(210 * lum, 202 * lum, 190 * lum);
        }
      }
    }

    // 3. 3D Shaded Crimson Heart Wax Seal
    if (sealAlpha > 0.02) {
      const pulse = 1 + 0.028 * Math.sin(this.time * 3.4);
      const hScale = Math.min(w, h) * 0.22 * pulse;
      const scx = cx;
      const scy = tipY - h * 0.03;
      const gleam = 0.5 + 0.5 * Math.sin(this.time * 2.8);
      for (let i = 0; i < this.heart.length; i++) {
        const p = this.heart[i];
        const px = scx + p.x * hScale;
        const py = scy - p.y * hScale;
        const c = Math.floor(px / cw);
        const r = Math.floor(py / ch);
        if (c < 0 || c >= cols || r < 0 || r >= this.gridRows) continue;
        const idx = r * cols + c;
        const z = 5.0 + p.z;
        if (z <= zBuf[idx]) continue;
        const d = Math.max(0, p.nx * LIGHT[0] + p.ny * LIGHT[1] + p.nz * LIGHT[2]);
        const sp = Math.pow(Math.max(0, p.nx * HALF[0] + p.ny * HALF[1] + p.nz * HALF[2]), 22);
        let lum = clamp(0.16 + 0.68 * d + (0.35 + 0.18 * gleam) * sp, 0.08, 1.0);
        if (p.edge > 0.84) lum *= 0.35; // Crisp dark rim around heart
        lum *= sealAlpha * alpha;
        zBuf[idx] = z;
        hitBuf[idx] = 1;
        const ri = Math.min(RAMP_ROSE.length - 1, Math.max(1, Math.floor(lum * (RAMP_ROSE.length - 1) + 0.5)));
        glyphBuf[idx] = RAMP_ROSE.charCodeAt(ri);
        const cr = (0.36 + 0.64 * Math.pow(lum, 0.62)) * 255;
        const cg = (0.02 + 0.34 * Math.pow(lum, 2.1)) * 255;
        const cb = (0.06 + 0.38 * Math.pow(lum, 2.0)) * 255;
        colBuf[idx] = rgb(cr, cg, cb);
      }
      this.sealAura = {
        x: box.cx,
        y: box.y + box.h * 0.51,
        r: box.w * 0.24,
        a: sealAlpha * 0.75,
      };
    }
  }

  drawMorphParticles1(t, box) {
    const L = this.layout;
    const dpr = this.dpr;
    if (!this.particles.length) {
      // Sample source points from envelope & target points from 3D rose
      const rig = this.roseRig.c0;
      const count = 420;
      const roseCx = (L.stageX + L.stageW * 0.5) * dpr;
      const roseCy = (L.stageTop + L.stageH * 0.34) * dpr;
      const roseScale = Math.min(L.stageW * 0.36, L.stageH * 0.265) * dpr;
      for (let i = 0; i < count; i++) {
        const h = hash2(i, 41, 77);
        const sx = (box.x + ((h % 1000) / 1000) * box.w) * dpr;
        const sy = (box.y + (((h >>> 10) % 1000) / 1000) * box.h) * dpr;
        const ri = (hash2(i, 99, 13) % rig.count) * 3;
        const dx = roseCx + rig.pos[ri] * roseScale;
        const dy = roseCy - rig.pos[ri + 2] * roseScale;
        const isPetal = rig.kind[ri / 3] === 0;
        this.particles.push({
          sx,
          sy,
          dx,
          dy,
          swirl: (((h >>> 18) % 200) - 100) / 100,
          delay: ((h >>> 6) % 100) / 420,
          code: ENV_CHARS.charCodeAt(h % ENV_CHARS.length),
          isPetal,
        });
      }
    }

    const pGlobal = clamp((t - 5.75) / 2.55);
    for (let i = 0; i < this.particles.length; i++) {
      const p = this.particles[i];
      const prog = clamp((pGlobal - p.delay) / (1 - p.delay));
      if (prog <= 0.01 || prog >= 0.99) continue;
      const e = easeInOut(prog);
      const arc = Math.sin(prog * Math.PI);
      const sw = arc * 65 * dpr * p.swirl;
      const x = p.sx + (p.dx - p.sx) * e + sw * Math.cos(prog * 5 + i);
      const y = p.sy + (p.dy - p.sy) * e + sw * Math.sin(prog * 5 + i) * 0.65;
      const a = Math.sin(prog * Math.PI) * 0.95;
      const cr = 210 * (1 - e) + (p.isPetal ? 245 : 70) * e;
      const cg = 200 * (1 - e) + (p.isPetal ? 55 : 195) * e;
      const cb = 188 * (1 - e) + (p.isPetal ? 88 : 90) * e;
      this.atlas.blitCode(p.code, rgb(cr, cg, cb), x, y, a);
      this.letterCount++;
    }
  }

  drawRose3D(bloom, yaw, alpha) {
    const L = this.layout;
    const dpr = this.dpr;
    const cw = this.atlas.cellW;
    const ch = this.atlas.cellH;
    const cols = this.gridCols;
    const rows = this.gridRows;

    // Pick keyframe pair & blend weight
    const rig = this.roseRig;
    let cA, cB, wB;
    if (bloom <= rig.b1) {
      cA = rig.c0;
      cB = rig.c1;
      wB = clamp((bloom - rig.b0) / (rig.b1 - rig.b0));
    } else {
      cA = rig.c1;
      cB = rig.c2;
      wB = clamp((bloom - rig.b1) / (rig.b2 - rig.b1));
    }
    const wA = 1 - wB;

    const tilt = 0.58;
    const cy = Math.cos(yaw);
    const sy = Math.sin(yaw);
    const ct = Math.cos(tilt);
    const st = Math.sin(tilt);

    const roseScale = Math.min(L.stageW * 0.36, L.stageH * 0.275) * dpr;
    const roseCx = (L.stageX + L.stageW * 0.5) * dpr;
    const roseCy = (L.stageTop + L.stageH * 0.31) * dpr;

    this.roseAura = {
      x: roseCx / dpr,
      y: roseCy / dpr,
      r: (roseScale * 1.18) / dpr,
      a: alpha * (0.65 + 0.35 * bloom),
    };

    const count = cA.count;
    const posA = cA.pos;
    const posB = cB.pos;
    const nrmA = cA.nrm;
    const nrmB = cB.nrm;
    const kind = cA.kind;
    const edge = cA.edge;
    const vein = cA.vein;

    // First pass: project to z-buffer & track depth range
    this.clearGrid();
    const zBuf = this.zBuf;
    const colBuf = this.colBuf;
    const glyphBuf = this.glyphBuf;
    const hitBuf = this.hitBuf;

    const lx = LIGHT[0], ly = LIGHT[1], lz = LIGHT[2];
    const hx = HALF[0], hy = HALF[1], hz = HALF[2];
    const zMin = -1.25;
    const zSpan = 2.55;
    const rampLen = RAMP_ROSE.length - 1;

    for (let i = 0; i < count; i++) {
      const o = i * 3;
      // Model space: x right, y depth, z up -> swap to (x, z_up, y_depth)
      const mx = posA[o] * wA + posB[o] * wB;
      const my = posA[o + 1] * wA + posB[o + 1] * wB;
      const mz = posA[o + 2] * wA + posB[o + 2] * wB;

      // Rotate around vertical axis by yaw, then tilt toward camera
      const X = mx * cy + my * sy;
      const Z1 = -mx * sy + my * cy;
      const Y2 = mz * ct - Z1 * st;
      const Z2 = mz * st + Z1 * ct;

      const px = roseCx + X * roseScale;
      const py = roseCy - Y2 * roseScale;
      const col = Math.floor(px / cw);
      const row = Math.floor(py / ch);
      if (col < 0 || col >= cols || row < 0 || row >= rows) continue;

      const idx = row * cols + col;
      if (Z2 <= zBuf[idx]) continue;

      // Normal transform
      const nmx = nrmA[o] * wA + nrmB[o] * wB;
      const nmy = nrmA[o + 1] * wA + nrmB[o + 1] * wB;
      const nmz = nrmA[o + 2] * wA + nrmB[o + 2] * wB;
      const nx = nmx * cy + nmy * sy;
      const nz1 = -nmx * sy + nmy * cy;
      const ny2 = nmz * ct - nz1 * st;
      const nz2 = nmz * st + nz1 * ct;

      const d = Math.abs(nx * lx + ny2 * ly + nz2 * lz);
      const hdot = Math.abs(nx * hx + ny2 * hy + nz2 * hz);
      // Fast pow(hdot, 24)
      const h2 = hdot * hdot;
      const h4 = h2 * h2;
      const h8 = h4 * h4;
      const spec = h8 * h8 * h8;

      const depth = clamp((Z2 - zMin) / zSpan);
      let lum, cr, cg, cb;

      if (kind[i] === 0) {
        // Rose petal: deep velvet base AO + Phong + curled rim highlight + crisp dark edge crease
        const rimBase = 1 - Math.min(1, Math.abs(nz2));
        const rim = rimBase * rimBase * Math.sqrt(rimBase);
        const uPetal = vein[i];
        const ao = 0.42 + 0.58 * Math.pow(uPetal, 0.75);
        lum = clamp((0.10 + 0.62 * d + 0.34 * spec + 0.18 * rim) * ao);
        if (edge[i]) lum *= 0.16;

        const df = (0.58 + 0.42 * depth) * 1.28;
        if (lum < 0.58) {
          const u = lum / 0.58;
          cr = (0.30 + 0.60 * u) * df;
          cg = (0.0 + 0.05 * u) * df;
          cb = (0.05 + 0.12 * u) * df;
        } else {
          const u = (lum - 0.58) / 0.42;
          cr = (0.90 + 0.10 * u) * df;
          cg = (0.05 + 0.46 * u) * df;
          cb = (0.17 + 0.46 * u) * df;
        }
      } else {
        // Stem, compound leaves & sepals
        lum = clamp(0.16 + 0.70 * d + 0.22 * spec);
        if (kind[i] === 2) {
          lum *= 1 - 0.35 * vein[i];
          if (edge[i]) lum = Math.min(1, lum + 0.24);
        }
        const df = (0.62 + 0.38 * depth) * 1.55;
        if (lum < 0.55) {
          const u = lum / 0.55;
          cr = (0.02 + 0.08 * u) * df;
          cg = (0.16 + 0.36 * u) * df;
          cb = (0.05 + 0.11 * u) * df;
        } else {
          const u = (lum - 0.55) / 0.45;
          cr = (0.10 + 0.40 * u) * df;
          cg = (0.52 + 0.40 * u) * df;
          cb = (0.16 + 0.24 * u) * df;
        }
      }

      zBuf[idx] = Z2;
      hitBuf[idx] = 1;
      const ri = Math.min(rampLen, Math.max(1, Math.floor(lum * rampLen + 0.5)));
      glyphBuf[idx] = RAMP_ROSE.charCodeAt(ri);
      colBuf[idx] = rgb(cr * 255, cg * 255, cb * 255);
    }

    this.flushGridToAtlas(alpha);
  }

  // =========================================================================
  // SCENE 2: GOLDEN LETTER & SCULPTURAL BLOOMING ROSE (port of render_letter.py)
  // =========================================================================
  drawScene2(t) {
    const box = this.envelopeBox(true);
    this.clearGrid();

    // Envelope + rising paper (0s -> 8.2s)
    if (t < 8.2) {
      this.evalEnvelope2(t, box);
    }

    // Sculptural 7-layer blooming ASCII rose (7.15s -> forever)
    if (t >= 7.15) {
      this.evalRose2(t);
    }

    // Dissolve / coalesce golden-to-crimson sparkle particles (6.15s -> 9.25s)
    if (t >= 6.15 && t <= 9.25) {
      this.evalSparkles2(t, box);
    }

    this.flushGridToAtlas(1.0);
  }

  evalEnvelope2(t, box) {
    const dpr = this.dpr;
    const cw = this.atlas.cellW;
    const ch = this.atlas.cellH;
    const cols = this.gridCols;
    const rows = this.gridRows;

    const x0 = box.x * dpr;
    const y0 = box.y * dpr;
    const w = box.w * dpr;
    const h = box.h * dpr;
    const cx = x0 + w * 0.5;
    const cy = y0 + h * 0.5;

    const flapOpen = easeInOut((t - 2.6) / 1.55);
    const paperRise = easeOutCubic((t - 3.65) / 1.75);
    const dissolve = smoothstep(6.2, 8.05, t);
    const alpha = 1 - dissolve;
    if (alpha <= 0.01) return;

    const sealAlpha = (1 - smoothstep(2.4, 3.1, t)) * alpha;
    const poemAlpha = smoothstep(4.35, 5.55, t) * (1 - smoothstep(6.25, 7.25, t));

    const zBuf = this.zBuf;
    const colBuf = this.colBuf;
    const glyphBuf = this.glyphBuf;
    const hitBuf = this.hitBuf;
    const rampLen = RAMP_FULL.length - 1;

    const tipY = y0 + h * 0.54;
    const paperW = w * 0.80;
    const paperH = h * 0.92;
    const paperX0 = cx - paperW * 0.5;
    const paperTop = y0 + h * 0.14 - paperRise * h * 0.68;

    const minY = Math.min(y0 - h * 0.55, paperTop - ch * 2);
    const c0 = Math.max(0, Math.floor((x0 - cw) / cw));
    const c1 = Math.min(cols - 1, Math.ceil((x0 + w + cw) / cw));
    const r0 = Math.max(0, Math.floor(minY / ch));
    const r1 = Math.min(rows - 1, Math.ceil((y0 + h + ch) / ch));

    const flapAng = flapOpen * Math.PI;
    const flapTipY = y0 + Math.cos(flapAng) * (tipY - y0);
    const flapSpan = Math.max(1, Math.abs(flapTipY - y0));

    for (let r = r0; r <= r1; r++) {
      const py = (r + 0.5) * ch;
      for (let c = c0; c <= c1; c++) {
        const px = (c + 0.5) * cw;

        // Upward dissolve mask
        if (dissolve > 0.01) {
          const hval = (hash2(c, r, 71) & 255) / 255;
          const vNorm = clamp((y0 + h - py) / (h * 1.6));
          if (dissolve * 1.25 - vNorm * 0.35 > hval) continue;
        }

        const inEnv = px >= x0 && px <= x0 + w && py >= y0 && py <= y0 + h;
        const inPaper =
          paperRise > 0.02 &&
          px >= paperX0 &&
          px <= paperX0 + paperW &&
          py >= paperTop &&
          py <= y0 + h * 0.94;
        const inOpenFlap =
          flapOpen > 0.02 &&
          py >= Math.min(y0, flapTipY) &&
          py <= Math.max(y0, flapTipY) &&
          Math.abs(px - cx) <= (w * 0.5) * clamp(Math.abs(flapTipY - py) / flapSpan);

        let lum = 0;
        let isPaper = false;
        let isSeal = false;

        // Back layer: opened flap when swung above envelope
        if (inOpenFlap && flapOpen >= 0.5) {
          const frac = clamp(Math.abs(flapTipY - py) / flapSpan);
          lum = 0.42 + 0.22 * (1 - frac);
        }

        // Rising ivory/gold ASCII letter paper (sits in front of open flap, behind pocket lip)
        if (inPaper && (py < y0 + h * 0.14 || !inEnv)) {
          const dP = Math.min(px - paperX0, paperX0 + paperW - px, py - paperTop);
          const isBorder = dP < cw * 1.6;
          lum = isBorder ? 0.88 : 0.34 + 0.08 * Math.sin((px - paperX0) / paperW * Math.PI);
          isPaper = !isBorder;
        }

        // Envelope body
        if (inEnv) {
          const u = (px - x0) / w;
          const v = (py - y0) / h;
          const inV = py <= tipY && Math.abs(px - cx) <= (w * 0.5) * clamp((tipY - py) / (tipY - y0));

          if (inPaper && inV && flapOpen > 0.35 && py < tipY - h * 0.04) {
            // Letter paper is visible inside the open V-cutout!
            const dP = Math.min(px - paperX0, paperX0 + paperW - px, py - paperTop);
            const isBorder = dP < cw * 1.6;
            lum = isBorder ? 0.88 : 0.32;
            isPaper = !isBorder;
          } else {
            isPaper = false;
            let el = 0.54 + 0.20 * (1 - Math.abs(u - 0.5) * 1.3) + 0.10 * (1 - v);
            const dTopL = distToSeg(px, py, x0, y0, cx, tipY);
            const dTopR = distToSeg(px, py, x0 + w, y0, cx, tipY);
            const dBotL = distToSeg(px, py, x0, y0 + h, cx - w * 0.08, tipY);
            const dBotR = distToSeg(px, py, x0 + w, y0 + h, cx + w * 0.08, tipY);
            const dEdge = Math.min(px - x0, x0 + w - px, py - y0, y0 + h - py);

            if (inV && flapOpen > 0.35) {
              // Dark interior behind pocket
              el *= 0.22;
            }
            const creaseW = Math.max(cw * 1.5, 6);
            const dFold = Math.min(dBotL, dBotR, flapOpen < 0.35 ? Math.min(dTopL, dTopR) : 1e6);
            if (dFold < creaseW) el *= 0.20 + 0.80 * (dFold / creaseW);
            if (dEdge < cw * 1.5) el = Math.min(1, el + 0.26);
            lum = el;
          }
        }

        // Front closed flap when swinging open < 90 deg
        if (inOpenFlap && flapOpen < 0.5) {
          const frac = clamp(Math.abs(flapTipY - py) / flapSpan);
          lum = 0.58 + 0.24 * (1 - frac);
          isPaper = false;
        }

        // Glowing crimson wax seal at flap tip
        if (sealAlpha > 0.02) {
          const sr = Math.min(w, h) * 0.145;
          const dist = Math.hypot(px - cx, py - (tipY - h * 0.02));
          if (dist <= sr) {
            const u = dist / sr;
            const pulse = 0.85 + 0.15 * Math.sin(t * 4.2);
            lum = (0.35 + 0.62 * (1 - u * u) + 0.18 * Math.exp(-Math.pow((u - 0.82) / 0.12, 2))) * pulse * sealAlpha;
            isSeal = true;
            isPaper = false;
          }
        }

        if (lum <= 0.08) continue;
        lum = clamp(lum) * alpha;
        const idx = r * cols + c;
        zBuf[idx] = 1.0;
        hitBuf[idx] = 1;

        const jitter = (hash2(c, r, 31) % 5) - 2;
        const ci = Math.max(1, Math.min(rampLen, Math.floor(lum * rampLen) + jitter));
        glyphBuf[idx] = RAMP_FULL.charCodeAt(ci);

        if (isSeal) {
          const cr = (0.62 + 0.38 * Math.pow(lum, 0.55)) * 255;
          const cg = (0.06 + 0.38 * Math.pow(lum, 2.0)) * 255;
          const cb = (0.12 + 0.42 * Math.pow(lum, 2.0)) * 255;
          colBuf[idx] = rgb(cr, cg, cb);
        } else if (isPaper) {
          const cr = (0.76 + 0.20 * lum) * 255 * (0.45 + 0.55 * lum);
          const cg = (0.68 + 0.22 * lum) * 255 * (0.45 + 0.55 * lum);
          const cb = (0.56 + 0.20 * lum) * 255 * (0.45 + 0.55 * lum);
          colBuf[idx] = rgb(cr, cg, cb);
        } else {
          // Luminous warm metallic gold
          const f = 0.28 + 0.86 * lum;
          colBuf[idx] = rgb(
            (0.95 + 0.05 * lum) * f * 255,
            (0.70 + 0.18 * lum) * f * 255,
            (0.22 + 0.20 * lum) * f * 255
          );
        }
      }
    }

    if (sealAlpha > 0.02) {
      this.sealAura = {
        x: box.cx,
        y: box.y + box.h * 0.52,
        r: box.w * 0.24,
        a: sealAlpha,
      };
    }

    if (poemAlpha > 0.02) {
      this.pendingPaper = {
        box,
        paperTopCss: paperTop / dpr,
        paperWCss: paperW / dpr,
        golden: true,
        alpha: poemAlpha,
      };
    }
  }

  evalRose2(t) {
    // Exact port of render_letter.py's eval_rose()!
    const L = this.layout;
    const dpr = this.dpr;
    const cw = this.atlas.cellW;
    const ch = this.atlas.cellH;
    const cols = this.gridCols;
    const rows = this.gridRows;

    const stemP = easeOutCubic((t - 7.20) / 1.15);
    const leafP = easeOutCubic((t - 7.85) / 0.95);
    const bloomP = easeOutCubic((t - 7.75) / 1.45);

    const swayAmp = smoothstep(8.6, 9.6, t);
    const swayX = 6.5 * Math.sin(t * 0.95) * swayAmp;
    const breathe = 1 + 0.018 * Math.sin(t * 1.75) * swayAmp;

    // Scale virtual 1080x1460 rose coordinates into current stage
    const scale = Math.min((L.stageW * 0.86) / 620, (L.stageH * 0.92) / 960) * dpr;
    const rcx = (L.stageX + L.stageW * 0.5 + swayX) * dpr;
    const rcy = (L.stageTop + L.stageH * 0.36 + 3.0 * Math.sin(t * 1.35) * swayAmp) * dpr;

    if (bloomP > 0.02) {
      this.roseAura = {
        x: rcx / dpr,
        y: rcy / dpr,
        r: (290 * bloomP + 45) * (scale / dpr),
        a: bloomP * (0.88 + 0.12 * Math.sin(t * 1.8)),
      };
    }

    const stemBot = rcy + 695 * scale;
    const stemTopFull = rcy + 205 * scale;
    const stemCurTop = stemBot - (stemBot - stemTopFull) * stemP;

    const layers = [
      // r0, petals_m, amp, phase, ox, oy, delay
      [254, 5, 0.085, 0.42, 2, -10, 0.22],
      [220, 5, 0.090, 1.08, -8, 5, 0.18],
      [186, 6, 0.085, 0.22, 7, -4, 0.14],
      [150, 5, 0.095, 0.94, -5, 4, 0.10],
      [116, 4, 0.095, 0.30, 4, -4, 0.06],
      [84, 3, 0.090, 1.20, -3, 2, 0.02],
      [54, 3, 0.080, 0.45, 0, 0, 0.0],
    ];

    // Precompute per-layer animated params
    const activeLayers = [];
    for (let idx = 0; idx < layers.length; idx++) {
      const [r0, m, amp, phase, ox, oy, delay] = layers[idx];
      const lp = easeOutCubic((bloomP - delay) / Math.max(1 - delay, 0.1));
      if (lp <= 0.01) continue;
      activeLayers.push({
        idx,
        rk: r0 * lp * breathe * scale,
        m,
        amp,
        ph: phase + 0.05 * Math.sin(t * 0.8 + idx * 0.7) * swayAmp,
        cx: rcx + ox * lp * scale,
        cy: rcy + oy * lp * scale,
        shW: 24 * lp * scale,
      });
    }

    const leafSpecs = [
      [365, -1, 155 * leafP, 58 * leafP, 0.56],
      [305, 1, 138 * leafP, 52 * leafP, -0.50],
    ];

    // Bounding box in grid cells
    const padX = 310 * scale;
    const c0 = Math.max(0, Math.floor((rcx - padX) / cw));
    const c1 = Math.min(cols - 1, Math.ceil((rcx + padX) / cw));
    const r0 = Math.max(0, Math.floor((rcy - 310 * scale) / ch));
    const r1 = Math.min(rows - 1, Math.ceil((stemBot + 20 * scale) / ch));

    const zBuf = this.zBuf;
    const colBuf = this.colBuf;
    const glyphBuf = this.glyphBuf;
    const hitBuf = this.hitBuf;
    const rampLen = RAMP_FULL.length - 1;
    const budR = 62 * bloomP * breathe * scale;
    const calyxY = rcy + 205 * bloomP * scale;

    for (let r = r0; r <= r1; r++) {
      const py = (r + 0.5) * ch;
      for (let c = c0; c <= c1; c++) {
        const px = (c + 0.5) * cw;

        let lum = 0;
        let isGreen = false;

        // A. Curved green ASCII stem
        if (stemP > 0.01 && py >= stemCurTop && py <= stemBot) {
          const stU = clamp((py - stemTopFull) / (stemBot - stemTopFull));
          const stemCx =
            (L.stageX + L.stageW * 0.5) * dpr +
            swayX * dpr * Math.pow(1 - stU, 1.4) +
            22 * scale * Math.sin(stU * Math.PI * 0.95);
          const stemHW = 14.5 * scale * (1 - 0.55 * stU);
          const dxs = px - stemCx;
          if (Math.abs(dxs) <= stemHW) {
            const nx = dxs / Math.max(stemHW, 1);
            let sl = 0.34 + 0.50 * Math.sqrt(Math.max(0, 1 - nx * nx)) * (0.85 - 0.25 * nx);
            sl *= clamp((stemBot - py) / (45 * scale), 0.25, 1);
            lum = sl;
            isGreen = true;
          }
        }

        // B. Two lush arched green leaves + calyx
        if (leafP > 0.01) {
          for (let li = 0; li < leafSpecs.length; li++) {
            const [ayOff, dirX, len, wid, tilt] = leafSpecs[li];
            if (len < 8) continue;
            const ay = rcy + ayOff * scale;
            const stU0 = clamp((ay - stemTopFull) / (stemBot - stemTopFull));
            const ax =
              (L.stageX + L.stageW * 0.5) * dpr +
              swayX * dpr * Math.pow(1 - stU0, 1.4) +
              22 * scale * Math.sin(stU0 * Math.PI * 0.95);
            const lx = (px - ax) * dirX;
            const ly = py - ay;
            const ctL = Math.cos(tilt);
            const stL = Math.sin(tilt);
            const lu = lx * ctL + ly * stL * dirX;
            const lv = -lx * stL * dirX + ly * ctL;
            const tl = lu / Math.max(len * scale, 1);
            if (tl >= 0 && tl <= 1) {
              const sinT = Math.max(0, Math.sin(tl * Math.PI));
              const lvC = lv - 14 * scale * sinT;
              const hw = wid * scale * Math.pow(sinT, 0.82) * (1 + 0.04 * Math.sin(tl * 24));
              if (Math.abs(lvC) <= hw) {
                const vn = Math.exp(-Math.abs(lvC) / (7 * scale));
                const ed = Math.abs(lvC) / Math.max(hw, 1);
                let ll = 0.28 + 0.42 * (1 - 0.55 * ed) + 0.28 * vn;
                ll *= clamp(1 - 0.22 * tl, 0.4, 1);
                if (ll > lum) {
                  lum = ll;
                  isGreen = true;
                }
              }
            }
          }

          const dyC = py - calyxY;
          const dxC = px - rcx;
          if (dyC >= -22 * scale && dyC <= 52 * scale) {
            const cwLim = (56 * scale - 0.68 * dyC) * leafP;
            if (Math.abs(dxC) <= cwLim) {
              const cl = 0.38 + 0.38 * (1 - Math.abs(dxC) / (60 * scale));
              if (cl > lum) {
                lum = cl;
                isGreen = true;
              }
            }
          }
        }

        // C. Sculptural 7-layer rose head with deep dark crevices + spiral heart
        let inRose = false;
        let roseLum = 0;
        if (activeLayers.length > 0) {
          for (let k = 0; k < activeLayers.length; k++) {
            const la = activeLayers[k];
            const lx = px - la.cx;
            const ly = (py - la.cy) * 0.94;
            const rho = Math.hypot(lx, ly);
            if (rho > la.rk * 1.25 + la.shW) continue;
            const theta = Math.atan2(ly, lx);
            let edge =
              la.rk *
              (1 +
                la.amp * Math.cos(la.m * theta + la.ph) +
                0.03 * Math.sin((la.m - 1) * theta - 0.5 + la.idx));
            edge *= 1 - 0.04 * Math.sin(theta + 0.35);

            // Deep dark crevice shadow cast onto layer behind
            if (la.idx > 0 && inRose && rho > edge && rho < edge + la.shW) {
              const tSh = (rho - edge) / la.shW;
              roseLum *= 0.10 + 0.90 * Math.pow(tSh, 0.7);
            }

            if (rho <= edge) {
              const uR = clamp(rho / Math.max(edge, 1));
              let pl = 0.10 + 0.82 * Math.pow(uR, 2.65);
              const lightDir = 0.12 * Math.cos(theta + 2.35) * Math.pow(uR, 1.3);
              const lipT = (1 - uR) / 0.065;
              const lip = 0.24 * Math.exp(-(lipT * lipT));
              const notch = 0.5 + 0.5 * Math.cos(la.m * theta + la.ph);
              pl = clamp(pl * (0.78 + 0.22 * notch) + lightDir + lip, 0.06, 1.0);
              roseLum = pl;
              inRose = true;
            }
          }

          // Tight spiral rose heart in center
          if (inRose && budR > 1) {
            const dx0 = px - rcx;
            const dy0 = (py - rcy) * 0.94;
            const rho0 = Math.hypot(dx0, dy0);
            if (rho0 < budR) {
              const theta0 = Math.atan2(dy0, dx0);
              const uB = rho0 / budR;
              const spiral = 0.5 + 0.5 * Math.sin(2 * theta0 + 17 * uB - 0.6);
              const budL = 0.08 + 0.86 * Math.pow(spiral, 1.8) * (0.40 + 0.60 * uB);
              const wB = 1 - clamp((uB - 0.72) / 0.28);
              roseLum = roseLum * (1 - wB) + budL * wB;
            }
          }
        }

        if (inRose) {
          lum = roseLum;
          isGreen = false;
        }

        if (lum <= 0.075) continue;

        const idx = r * cols + c;
        if (zBuf[idx] > 2.0) continue;
        zBuf[idx] = 2.0;
        hitBuf[idx] = 1;

        const jitter = (hash2(c, r, 43) % 5) - 2;
        const ci = Math.max(1, Math.min(rampLen, Math.floor(lum * rampLen) + jitter));
        glyphBuf[idx] = RAMP_FULL.charCodeAt(ci);

        const gain = 0.28 + 0.92 * lum;
        if (isGreen) {
          colBuf[idx] = rgb(
            (0.14 + 0.18 * lum) * gain * 255,
            (0.60 + 0.36 * lum) * gain * 255,
            (0.28 + 0.22 * lum) * gain * 255
          );
        } else {
          // Deep velvet burgundy -> rich crimson -> bright blush-pink curled rims
          colBuf[idx] = rgb(
            clamp(0.54 + 0.46 * Math.pow(lum, 0.65)) * gain * 255,
            clamp(0.03 + 0.46 * Math.pow(lum, 2.2)) * gain * 255,
            clamp(0.09 + 0.50 * Math.pow(lum, 2.1)) * gain * 255
          );
        }
      }
    }
  }

  evalSparkles2(t, box) {
    const L = this.layout;
    const dpr = this.dpr;
    const cw = this.atlas.cellW;
    const ch = this.atlas.cellH;
    const cols = this.gridCols;
    const rows = this.gridRows;

    if (!this.sparkles.length) {
      const rcx = (L.stageX + L.stageW * 0.5) * dpr;
      const rcy = (L.stageTop + L.stageH * 0.36) * dpr;
      const rad = Math.min(L.stageW, L.stageH) * 0.28 * dpr;
      for (let i = 0; i < 240; i++) {
        const h = hash2(i, 61, 139);
        const ang = ((h % 628) / 100);
        const rr = Math.sqrt(((h >>> 10) % 1000) / 1000) * rad;
        this.sparkles.push({
          sx: (box.x + ((h % 1000) / 1000) * box.w) * dpr,
          sy: (box.y + (((h >>> 8) % 1000) / 1000) * box.h) * dpr,
          dx: rcx + Math.cos(ang) * rr,
          dy: rcy + Math.sin(ang) * rr,
          swirl: (((h >>> 16) % 200) - 100) / 100,
          delay: ((h >>> 4) % 100) / 220,
          lum: 0.65 + ((h >>> 20) % 35) / 100,
        });
      }
    }

    const pGlobal = (t - 6.15) / 2.85;
    const rampLen = RAMP_FULL.length - 1;
    for (let i = 0; i < this.sparkles.length; i++) {
      const sp = this.sparkles[i];
      const prog = (pGlobal - sp.delay) / (1 - sp.delay);
      if (prog <= 0 || prog >= 1) continue;
      const fade = Math.sin(prog * Math.PI);
      const e = easeInOut(prog);
      const sw = fade * 52 * dpr * sp.swirl;
      const px = sp.sx * (1 - e) + sp.dx * e + sw * Math.cos(prog * 5 + i);
      const py = sp.sy * (1 - e) + sp.dy * e + sw * Math.sin(prog * 5 + i) * 0.65;
      const c = Math.floor(px / cw);
      const r = Math.floor(py / ch);
      if (c < 0 || c >= cols || r < 0 || r >= rows) continue;
      const idx = r * cols + c;
      const val = sp.lum * fade;
      if (val < 0.12) continue;
      this.zBuf[idx] = 4.0;
      this.hitBuf[idx] = 1;
      this.glyphBuf[idx] = RAMP_FULL.charCodeAt(Math.max(1, Math.min(rampLen, Math.floor(val * rampLen))));
      this.colBuf[idx] = rgb(
        250 * val,
        (200 * (1 - e) + 68 * e) * val,
        (74 * (1 - e) + 112 * e) * val
      );
    }
  }

  // =========================================================================
  // LETTER CARD / POEM OVERLAY
  // =========================================================================
  drawPaperOverlay(ctx, info) {
    const dpr = this.dpr;
    ctx.save();
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.globalAlpha = info.alpha;

    if (!info.golden) {
      // Scene 1: Cream paper card rising from envelope pocket
      const { box, slide, typed, cursor } = info;
      const pw = box.w * 0.88;
      const ph = box.h * 0.82;
      const px = box.cx - pw * 0.5;
      const py = box.y + box.h * 0.16 - slide * box.h * 0.58;
      const pocketLip = box.y + box.h * 0.04;

      // Clip so letter bottom stays tucked inside the envelope front pocket
      ctx.beginPath();
      ctx.rect(px - 2, py - 2, pw + 4, Math.max(0, pocketLip - py + 4));
      ctx.clip();

      // Warm cream card with subtle border
      ctx.fillStyle = "#ece3d3";
      ctx.fillRect(px, py, pw, ph);
      ctx.strokeStyle = "rgba(110, 96, 78, 0.45)";
      ctx.lineWidth = 1.5;
      ctx.strokeRect(px + 4, py + 4, pw - 8, ph - 8);

      // Typewriter monospace lines
      const fontSize = clamp(pw * 0.046, 11, 15);
      ctx.font = `400 ${fontSize}px "JetBrains Mono", monospace`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";

      const rawLines = this.wrapLines(ctx, this.msg, pw - 28);
      const lineH = fontSize * 1.65;
      const totalH = rawLines.length * lineH;
      const startY = py + Math.min(ph * 0.42, (pocketLip - py) * 0.52) - totalH * 0.5 + lineH * 0.5;

      let rem = typed;
      for (let i = 0; i < rawLines.length; i++) {
        const full = rawLines[i];
        const show = full.slice(0, Math.max(0, rem));
        rem -= full.length + 1;
        const isLast = i === rawLines.length - 1;
        ctx.fillStyle = isLast ? "#b83242" : "#2e2824";
        const y = startY + i * lineH;
        const txt = cursor && rem <= 0 && rem > -(full.length + 2) ? show + "|" : show;
        ctx.fillText(txt, box.cx, y);
      }
    } else {
      // Scene 2: Crisp italic serif poem floating cleanly over the rising ASCII paper
      const { box, paperTopCss, paperWCss } = info;
      const fontSize = clamp(paperWCss * 0.095, 16, 26);
      ctx.font = `italic 400 ${fontSize}px "Letter Serif", Georgia, serif`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      const lines = this.wrapLines(ctx, this.msg, paperWCss - 20);
      const lineH = fontSize * 1.48;
      const startY = paperTopCss + lineH * 1.05;

      ctx.shadowColor = "rgba(0, 0, 0, 0.92)";
      ctx.shadowBlur = 12;
      ctx.fillStyle = "#fff4e6";
      for (let i = 0; i < lines.length; i++) {
        ctx.fillText(lines[i], box.cx, startY + i * lineH);
      }
      ctx.shadowBlur = 0;
    }

    ctx.restore();
  }

  wrapLines(ctx, text, maxW) {
    const out = [];
    for (const para of text.split("\n")) {
      const words = para.split(/\s+/).filter(Boolean);
      if (!words.length) {
        out.push("");
        continue;
      }
      let cur = words[0];
      for (let i = 1; i < words.length; i++) {
        const next = cur + " " + words[i];
        if (ctx.measureText(next).width <= maxW) cur = next;
        else {
          out.push(cur);
          cur = words[i];
        }
      }
      out.push(cur);
    }
    return out;
  }

  stateName() {
    if (this.scene === 2) {
      if (this.time < 2.8) return "sealed";
      if (this.time < 6.2) return "opening";
      if (this.time < 9.2) return "blooming";
      return "bloomed";
    }
    if (this.time < 2.2) return "sealed";
    if (this.time < 5.8) return "opening";
    if (this.time < 11.2) return "blooming";
    return "bloomed";
  }

  updateDom() {
    if (this.scene === 1) {
      const inner = document.getElementById("code-inner");
      if (inner) {
        const half = inner.scrollHeight * 0.5 || 1;
        const y = (this.time * 22) % half;
        inner.style.transform = `translate3d(0, ${-y.toFixed(1)}px, 0)`;
      }
      return;
    }

    const st = this.stateName();
    if (st !== this._hudState) {
      this._hudState = st;
      document.getElementById("hud-state").textContent = st;
    }
    const cnt = this.letterCount.toLocaleString();
    if (cnt !== this._hudCount) {
      this._hudCount = cnt;
      document.getElementById("hud-count").textContent = cnt;
    }
    const fpsStr = String(this.fps);
    if (fpsStr !== this._hudFps) {
      this._hudFps = fpsStr;
      document.getElementById("hud-fps").textContent = fpsStr;
    }

    // Live-typing Python terminal in Scene 2
    const totalChars = CODE_2.reduce((s, l) => s + l.length + 1, 0);
    const typed = Math.min(totalChars, Math.floor(this.time * 32));
    if (typed !== this._lastTyped) {
      this._lastTyped = typed;
      let rem = typed;
      const visible = [];
      for (let i = 0; i < CODE_2.length; i++) {
        const line = CODE_2[i];
        if (rem <= 0) break;
        const take = Math.min(line.length, rem);
        visible.push({ ln: 48 + i, text: line.slice(0, take), active: rem <= line.length });
        rem -= line.length + 1;
      }
      const tail = visible.slice(-6);
      const live = document.getElementById("code-live");
      live.innerHTML = tail
        .map(
          (row) =>
            `<div class="code-line"><span class="ln">${row.ln}</span><span>${highlight(row.text)}${
              row.active ? '<span class="cursor"></span>' : ""
            }</span></div>`
        )
        .join("");
    }
  }
}

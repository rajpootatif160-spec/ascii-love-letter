import { GlyphAtlas, rgb, hash2, fillChar, denseChar, softChar } from "./atlas.js";
import { buildHeart, buildRose3D, rotateY, sampleFrontRose } from "./geometry.js";

const DEFAULTS = {
  1: {
    msg: "If I could give you one thing,\nI'd let you see yourself\nthe way I do.",
    caption: "coded a love letter in Python.",
  },
  2: {
    msg: "My dear,\nsome words fade,\nbut a rose\nblooms for you.",
    caption: "",
  },
};

const CODE_1 = `love_letter.py
# a sealed envelope, written in characters

WIDTH, HEIGHT = 96, 52
RAMP = " .:-=+*#%@"

def envelope(t):
    """Grey paper, a folded flap, a wax heart."""
    flap = smooth(t, 2.2, 3.6)
    paper = smooth(t, 3.6, 5.2)
    return flap, paper

def heart(x, y, z):
    a = x*x + 2.25*y*y + z*z - 1
    return a*a*a - x*x*z*z*z - 0.1125*y*y*z*z*z

def type_letter(text, t):
    shown = int(len(text) * smooth(t, 5.2, 8.4))
    return text[:shown]

def rose(theta, petal, layer):
    rad = petal.radius * (0.2 + 0.8 * theta)
    curl = theta ** 1.35 * petal.open
    return rad, curl, layer.shade

def bloom(points, t):
    swirl = smooth(t, 9.6, 12.2)
    gather = smooth(t, 12.2, 15.0)
    return mix(explode(points, swirl), rose_cloud, gather)

def shade(normal, light):
    lum = 0.22 + 0.78 * max(0, dot(normal, light))
    return RAMP[int(lum * (len(RAMP) - 1))]

for frame in range(10_000):
    t = frame / 60
    draw_petals(t)
    if t < 9.6:
        draw_envelope(envelope(t))
        draw_letter(type_letter(WORDS, t))
    else:
        draw_ascii(bloom(cloud, t), spin=t * 0.35)
    glow = blur(frame_buffer, radius=8)
    present(frame_buffer, glow)

# some feelings stay.
`.split("\n");

const CODE_2 = `letter.py
# sealed, then opened, then bloomed

def envelope(t):
    """Sealed letter with a wax heart."""
    u = (x - cx) / hw
    v = (y - cy) / hh
    flap = -1 + 1.25 * cos(angle)
    seal = hypot(x - cx, y - tip) < 7

def letter(t):
    paper = smooth(t, 3.4, 5.0)
    typed = poem[:int(len(poem) * smooth(t, 5.0, 8.2))]
    return paper, typed

def dissolve(glyphs, t):
    for g in glyphs:
        g.x += g.vx * 0.016
        g.y += g.vy * 0.016
        g.life -= 0.012

def stalk(t):
    grow = smooth(t, 11.2, 13.2)
    return grow

def rose(k, theta):
    edge = r[k] * (1 + 0.1 * cos(m[k] * theta))
    petal = rho <= edge
    lum = 0.3 + 0.55 * (rho / edge) ** 2
    return petal, lum

for frame in range(10_000):
    t = frame / 60
    stars(t)
    if state == "sealed":
        draw_gold_envelope(pulse=sin(t * 2.2))
    elif state == "opening":
        open_flap(t)
        slide_paper(t)
    elif state == "blooming":
        grow_stalk(t)
        gather_bloom(t)
    else:
        breathe(rose, t)
        drift_letters(t)
    glow()
`.split("\n");

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;
const smooth = (t) => {
  t = clamp(t, 0, 1);
  return t * t * (3 - 2 * t);
};
const phase = (t, a, b) => smooth((t - a) / (b - a));

function cleanText(value, max) {
  return String(value ?? "")
    .replace(/\r/g, "")
    .replace(/[^\S\n]+/g, " ")
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, "")
    .slice(0, max)
    .trim();
}

function escapeHtml(text) {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

function highlight(line) {
  if (/^\s*#/.test(line) || /^\s*"""/.test(line)) {
    return `<span class="tok-cm">${escapeHtml(line)}</span>`;
  }
  const keywords = new Set(["def", "return", "for", "in", "if", "else", "elif", "import", "from", "class", "while", "and", "or", "not"]);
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
      while (j < line.length && /[0-9.]/.test(line[j])) j++;
      out += `<span class="tok-num">${escapeHtml(line.slice(i, j))}</span>`;
      i = j;
      continue;
    }
    if (/[A-Za-z_]/.test(ch)) {
      let j = i + 1;
      while (j < line.length && /[A-Za-z0-9_]/.test(line[j])) j++;
      const word = line.slice(i, j);
      const next = line.slice(j).match(/^\s*\(/);
      if (keywords.has(word)) out += `<span class="tok-kw">${word}</span>`;
      else if (next) out += `<span class="tok-fn">${word}</span>`;
      else out += escapeHtml(word);
      i = j;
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
  const wx = px - ax;
  const wy = py - ay;
  const c1 = vx * wx + vy * wy;
  if (c1 <= 0) return Math.hypot(px - ax, py - ay);
  const c2 = vx * vx + vy * vy;
  if (c2 <= c1) return Math.hypot(px - bx, py - by);
  const t = c1 / c2;
  return Math.hypot(px - (ax + t * vx), py - (ay + t * vy));
}

function foldAmount(u, v) {
  const tipY = 0.5;
  const d = Math.min(
    distToSeg(u, v, 0.02, 0.02, 0.5, tipY),
    distToSeg(u, v, 0.98, 0.02, 0.5, tipY),
    distToSeg(u, v, 0.02, 0.98, 0.5, tipY),
    distToSeg(u, v, 0.98, 0.98, 0.5, tipY)
  );
  return d;
}

function lumHeart(c, r) {
  return (c + r) % 3 === 0 ? "+" : denseChar(c, r, 6);
}

function inFlap(u, v) {
  if (v >= 0.5) return false;
  const edge = 0.5 - Math.abs(u - 0.5);
  return v < edge * 0.98;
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
    this.rose3d = buildRose3D();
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
    this.petals = [];
    this.stars = [];
    this.drifters = [];
    this.codeTyped = 0;
    this.scroll = 0;
    this.layout = null;
    this.dpr = 1;
    this.roseBuf = null;
    this.drawAlpha = 1;
    this.pendingPaper = null;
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
    this.drifters = [];
    this.codeTyped = 0;
    this.scroll = 0;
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
          const n = (i % CODE_1.length) + 1;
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
    this.glow.width = Math.max(2, Math.floor(w * dpr * 0.5));
    this.glow.height = Math.max(2, Math.floor(h * dpr * 0.5));
    this.glowWide.width = Math.max(2, Math.floor(w * dpr * 0.22));
    this.glowWide.height = Math.max(2, Math.floor(h * dpr * 0.22));
    this.atlas.resizeBuffer(this.art.width, this.art.height);

    const portrait = h >= w * 1.05;
    const codeH = this.scene === 2 ? Math.round(h * (portrait ? 0.2 : 0.24)) : Math.round(h * (portrait ? 0.3 : 0.3));
    document.documentElement.style.setProperty("--code-h", codeH + "px");
    const topPad = portrait ? 108 : 98;
    const stageBottom = h - codeH - (this.scene === 2 ? 102 : 10);
    const stageTop = topPad;
    const stageH = Math.max(180, stageBottom - stageTop);
    const stageW = portrait ? w : Math.min(w * 0.62, 780);
    const stageX = (w - stageW) / 2;
    this.layout = { w, h, codeH, stageX, stageTop, stageW, stageH, portrait };

    const boxGuess = Math.min(stageW * (portrait ? 0.78 : 0.7), 540);
    const targetCols = portrait ? 92 : 112;
    const fontPx = clamp(boxGuess / targetCols / 0.6, 4.2, 6.8);
    await this.atlas.load(fontPx, dpr);
    this.cellW = this.atlas.cellW / dpr;
    this.cellH = this.atlas.cellH / dpr;
    this.roseBuf = null;
  }

  seedAmbient() {
    this.stars = Array.from({ length: 78 }, (_, i) => ({
      x: hash2(i, 3, 9) / 4294967295,
      y: hash2(i, 7, 4) / 4294967295,
      s: 0.3 + (hash2(i, 1, 2) % 100) / 180,
      p: (hash2(i, 5, 8) % 1000) / 1000,
    }));
    this.petals = Array.from({ length: 26 }, (_, i) => ({
      x: hash2(i, 2, 11) / 4294967295,
      y: hash2(i, 4, 6) / 4294967295,
      r: 8 + (hash2(i, 8, 1) % 18),
      sp: 0.01 + (hash2(i, 9, 3) % 40) / 2200,
      rot: (hash2(i, 6, 5) % 628) / 100,
      blur: 1.6 + (hash2(i, 3, 7) % 8),
      a: 0.18 + (hash2(i, 1, 9) % 34) / 100,
    }));
  }

  frame(dt) {
    if (!this.atlas.ready || !this.layout) return;
    this.fpsAccum += dt;
    this.fpsFrames += 1;
    if (this.fpsAccum >= 0.4) {
      this.fps = Math.round(this.fpsFrames / this.fpsAccum);
      this.fpsAccum = 0;
      this.fpsFrames = 0;
    }

    this.atlas.clear();
    this.letterCount = 0;
    this.drawAlpha = 1;
    this.pendingPaper = null;

    if (this.scene === 1) this.drawScene1(this.time);
    else this.drawScene2(this.time);

    this.atlas.flush(this.artCtx);
    if (this.pendingPaper) {
      const p = this.pendingPaper;
      this.artCtx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
      this.artCtx.globalAlpha = p.alpha;
      this.drawPaperFace(this.artCtx, p.box, p.paper, p.typed, p.golden);
      this.drawPaperBorder(this.artCtx, p.box, p.paper, p.golden);
      this.artCtx.globalAlpha = 1;
    }

    this.composite();
    this.updateDom();
  }

  composite() {
    const { glowCtx, glowWideCtx, ctx } = this;
    glowCtx.setTransform(1, 0, 0, 1, 0, 0);
    glowCtx.imageSmoothingEnabled = true;
    glowCtx.clearRect(0, 0, this.glow.width, this.glow.height);
    glowCtx.drawImage(this.art, 0, 0, this.glow.width, this.glow.height);

    glowWideCtx.setTransform(1, 0, 0, 1, 0, 0);
    glowWideCtx.imageSmoothingEnabled = true;
    glowWideCtx.clearRect(0, 0, this.glowWide.width, this.glowWide.height);
    glowWideCtx.drawImage(this.glow, 0, 0, this.glowWide.width, this.glowWide.height);

    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    ctx.imageSmoothingEnabled = true;
    ctx.fillStyle = "#000";
    ctx.fillRect(0, 0, this.viewW, this.viewH);

    if (this.scene === 1) this.drawFallingPetals(ctx, this.time);
    else this.drawStars(ctx, this.time);

    if (this.scene === 2 && this.time > 11.2) this.drawBloomHalo(ctx, this.time);

    ctx.globalCompositeOperation = "lighter";
    ctx.globalAlpha = this.scene === 2 ? 1 : 0.78;
    ctx.drawImage(this.glow, 0, 0, this.viewW, this.viewH);
    ctx.globalAlpha = this.scene === 2 ? 0.62 : 0.38;
    ctx.drawImage(this.glowWide, 0, 0, this.viewW, this.viewH);
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = "source-over";
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(this.art, 0, 0, this.viewW, this.viewH);

    const g = ctx.createRadialGradient(
      this.viewW / 2,
      this.viewH * 0.38,
      this.viewW * 0.1,
      this.viewW / 2,
      this.viewH * 0.46,
      this.viewH * 0.8
    );
    g.addColorStop(0, "rgba(0,0,0,0)");
    g.addColorStop(1, "rgba(0,0,0,0.38)");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, this.viewW, this.viewH);
  }

  drawBloomHalo(ctx, t) {
    const L = this.layout;
    const grow = phase(t, 11.2, 14.0);
    const scale = Math.min(L.stageW * 0.4, L.stageH * 0.34);
    const cx = L.stageX + L.stageW / 2;
    const cy = L.stageTop + L.stageH * 0.38;
    const glowR = scale * (0.35 + grow * 1.05);
    const g = ctx.createRadialGradient(cx, cy, 4, cx, cy, glowR);
    g.addColorStop(0, `rgba(255, 86, 128, ${0.42 * grow})`);
    g.addColorStop(0.5, `rgba(190, 24, 62, ${0.22 * grow})`);
    g.addColorStop(1, "rgba(255, 40, 70, 0)");
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(cx, cy, glowR, 0, Math.PI * 2);
    ctx.fill();
  }

  drawStars(ctx, t) {
    for (const s of this.stars) {
      const x = ((s.x + t * 0.0026) % 1) * this.viewW;
      const y = ((s.y + t * 0.0014 + Math.sin(t * 0.18 + s.p) * 0.006) % 1) * this.viewH * 0.78;
      const tw = 0.35 + 0.65 * (0.5 + 0.5 * Math.sin(t * 1.3 + s.p * 8));
      ctx.fillStyle = `rgba(255, 236, 210, ${0.55 * tw * s.s})`;
      ctx.beginPath();
      ctx.arc(x, y, s.s, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  petalSprite(p) {
    if (p.sprite) return p.sprite;
    const pad = Math.ceil(p.blur * 3 + 4);
    const w = Math.ceil(p.r * 1.2 + pad * 2);
    const h = Math.ceil(p.r * 2.2 + pad * 2);
    const canvas = document.createElement("canvas");
    canvas.width = w;
    canvas.height = h;
    const c = canvas.getContext("2d");
    c.filter = `blur(${p.blur}px)`;
    c.fillStyle = `rgba(128, 16, 32, ${p.a})`;
    c.beginPath();
    c.ellipse(w / 2, h / 2, p.r * 0.46, p.r, 0, 0, Math.PI * 2);
    c.fill();
    p.sprite = canvas;
    p.sw = w;
    p.sh = h;
    return canvas;
  }

  drawFallingPetals(ctx, t) {
    for (const p of this.petals) {
      const x = ((p.x + Math.sin(t * 0.28 + p.rot) * 0.035) % 1) * this.viewW;
      const y = ((p.y + t * p.sp) % 1.05) * this.viewH;
      const sprite = this.petalSprite(p);
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(p.rot + t * 0.22);
      ctx.drawImage(sprite, -p.sw / 2, -p.sh / 2);
      ctx.restore();
    }
  }

  glyph(ch, color, x, y) {
    this.atlas.blit(ch, color, x, y, this.drawAlpha);
    this.letterCount += 1;
  }

  envelopeBox() {
    const L = this.layout;
    const ew = Math.min(L.stageW * (L.portrait ? 0.78 : 0.7), 540);
    const eh = ew * 0.62;
    const x = L.stageX + (L.stageW - ew) / 2;
    const y = L.stageTop + L.stageH * (L.portrait ? 0.48 : 0.46) - eh / 2;
    return { x, y, ew, eh, cx: x + ew / 2, cy: y + eh / 2 };
  }

  drawScene1(t) {
    const box = this.envelopeBox();
    const open = phase(t, 2.2, 3.6);
    const paper = phase(t, 3.6, 5.2);
    const typed = phase(t, 5.2, 8.4);
    const explode = phase(t, 9.6, 12.2);
    const gather = phase(t, 12.2, 15.0);
    const roseOn = t >= 12.0;

    if (t < 10.8) {
      const fade = 1 - phase(t, 9.4, 10.6);
      if (fade > 0.02) {
        this.drawAlpha = fade;
        this.drawEnvelope1(box, open, t);
        if (paper > 0) this.queuePaper(box, paper, typed, false, fade);
        this.drawAlpha = 1;
      }
    }

    if (explode > 0 && gather < 1) {
      this.drawMorph(t, explode, gather, box, false);
    }

    if (roseOn) {
      this.drawAlpha = phase(t, 13.4, 15.2);
      this.drawRose3D(t);
      this.drawAlpha = 1;
    }
  }

  drawEnvelope1(box, open, t) {
    const cols = Math.max(48, Math.floor(box.ew / this.cellW));
    const rows = Math.max(24, Math.floor(box.eh / this.cellH));
    const ox = box.cx - (cols * this.cellW) / 2;
    const oy = box.cy - (rows * this.cellH) / 2;

    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const u = c / (cols - 1);
        const v = r / (rows - 1);
        const edge = c === 0 || r === 0 || c === cols - 1 || r === rows - 1;
        const fold = foldAmount(u, v) < 0.028;
        const flap = inFlap(u, v);
        let yy = oy + r * this.cellH;
        let lum = edge ? 1 : fold ? 0.12 : flap ? 0.42 : 0.78 + (1 - v) * 0.16;
        if (flap && open > 0) {
          const inner = 0.34 + (1 - v) * 0.1;
          const ig = 70 + inner * 80;
          this.glyph(denseChar(c, r, 14), rgb(ig, ig - 2, ig - 8), ox + c * this.cellW, yy);
          if (open > 0.96) continue;
          yy -= open * (0.5 - v) * rows * this.cellH * 1.35;
          lum *= 1 - open * 0.18;
        }
        const g = 118 + lum * 132;
        const ch = edge ? (c === 0 || c === cols - 1 ? "|" : "-") : fold ? "+" : denseChar(c, r, 4);
        this.glyph(ch, rgb(g, g, g - 6), ox + c * this.cellW, yy);
      }
    }

    if (open < 0.9) {
      const prev = this.drawAlpha;
      this.drawAlpha = prev * (1 - open);
      this.drawHeartSeal(box.cx, box.cy + box.eh * 0.01, Math.min(box.ew, box.eh) * 0.2, t);
      this.drawAlpha = prev;
    }
  }

  drawHeartSeal(cx, cy, scale, t) {
    const pulse = 1 + Math.sin(t * 2.4) * 0.025;
    const s = scale * pulse;
    const cols = Math.ceil((s * 2.35) / this.cellW);
    const rows = Math.ceil((s * 2.25) / this.cellH);
    const ox = cx - (cols * this.cellW) / 2;
    const oy = cy - (rows * this.cellH) / 2;
    const spin = Math.sin(t * 0.7) * 0.08;

    for (let rr = 0; rr < rows; rr++) {
      for (let c = 0; c < cols; c++) {
        const x = ox + c * this.cellW + this.cellW / 2;
        const y = oy + rr * this.cellH + this.cellH / 2;
        const nx = ((x - cx) / s) * 1.02;
        const ny = -((y - cy) / s) * 1.02 + 0.06;
        const rx = nx * Math.cos(spin) - ny * Math.sin(spin) * 0.15;
        const a = rx * rx + ny * ny - 1;
        if (a * a * a - rx * rx * ny * ny * ny > 0) continue;
        const edge = Math.min(1, Math.hypot(rx * 0.92, (ny - 0.04) * 0.86));
        const z = Math.sqrt(Math.max(0, 1 - edge * edge));
        const highlight = Math.max(0, 1 - Math.hypot(rx + 0.28, ny - 0.34) * 1.85);
        const rim = edge > 0.8;
        const lum = clamp(0.28 + 0.46 * z + highlight * 0.62, 0.18, 1);
        const ch = rim ? "#" : lum > 0.78 ? denseChar(c, rr, 7) : denseChar(c, rr, 4);
        const color = rim
          ? rgb(78, 6, 12)
          : rgb(118 + lum * 137, 8 + lum * 52 + highlight * 48, 16 + lum * 42);
        this.glyph(ch, color, x - this.cellW / 2, y - this.cellH / 2);
      }
    }
  }

  queuePaper(box, paper, typed, golden, alpha) {
    this.pendingPaper = { box, paper, typed, golden, alpha };
  }


  paperRect(box, paper) {
    const pw = Math.min(box.ew * 0.84, this.layout.w - 28);
    const ph = Math.min(box.eh * 0.92, this.layout.stageH * 0.48);
    const x = clamp(box.cx - pw / 2, 14, this.layout.w - pw - 14);
    let y = box.y - ph * paper + box.eh * 0.1;
    y = Math.max(this.layout.stageTop + 6, y);
    return { x, y, pw, ph };
  }

  drawPaperBorder(ctx, box, paper, golden) {
    const { x, y, pw, ph } = this.paperRect(box, paper);
    const cols = Math.max(18, Math.floor(pw / this.cellW));
    const rows = Math.max(8, Math.floor(ph / this.cellH));
    ctx.font = `${Math.max(8, this.atlas.fontPx)}px "JetBrains Mono"`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillStyle = golden ? "rgb(156, 112, 58)" : "rgb(92, 84, 74)";
    for (let c = 0; c < cols; c++) {
      const ch = c % 2 ? "." : ":";
      ctx.fillText(ch, x + c * this.cellW + this.cellW / 2, y + this.cellH / 2);
      ctx.fillText(ch, x + c * this.cellW + this.cellW / 2, y + (rows - 1) * this.cellH + this.cellH / 2);
    }
    for (let r = 1; r < rows - 1; r++) {
      ctx.fillText(":", x + this.cellW / 2, y + r * this.cellH + this.cellH / 2);
      ctx.fillText(":", x + (cols - 1) * this.cellW + this.cellW / 2, y + r * this.cellH + this.cellH / 2);
    }
    ctx.textAlign = "left";
  }

  drawPaperFace(ctx, box, paper, typed, golden) {
    const { x, y, pw, ph } = this.paperRect(box, paper);
    ctx.fillStyle = golden ? "rgba(246, 234, 208, 0.98)" : "rgba(240, 234, 224, 0.98)";
    ctx.fillRect(x, y, pw, ph);
    ctx.strokeStyle = golden ? "rgba(168, 124, 64, 0.45)" : "rgba(90, 82, 72, 0.32)";
    ctx.strokeRect(x + 0.5, y + 0.5, pw - 1, ph - 1);

    let fontSize = golden ? clamp(pw / 14.5, 16, 26) : clamp(pw / 16.5, 15, 22);
    let lines = this.wrapMessage(ctx, pw - 40, golden, fontSize);
    while (lines.length > 7 && fontSize > 12) {
      fontSize -= 1;
      lines = this.wrapMessage(ctx, pw - 40, golden, fontSize);
    }
    const shown = Math.floor(this.msg.length * typed);
    let remaining = shown;
    ctx.font = golden ? `italic ${fontSize}px "Letter Serif"` : `${fontSize}px "Letter Serif"`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    const lineH = fontSize * 1.46;
    const totalH = lines.length * lineH;
    let ty = y + ph / 2 - totalH / 2 + lineH / 2;
    for (let i = 0; i < lines.length; i++) {
      const line = lines[i];
      const take = Math.max(0, Math.min(line.length, remaining));
      remaining -= line.length + 1;
      const text = line.slice(0, take);
      const last = lines.length > 1 && i === lines.length - 1;
      ctx.fillStyle = golden ? (last ? "#8a3a42" : "#3a2a22") : last ? "#a33b48" : "#2c2824";
      ctx.fillText(text, box.cx, ty);
      if (take < line.length && typed < 1) {
        const w = ctx.measureText(text).width;
        ctx.fillStyle = golden ? "#8a3a42" : "#a33b48";
        ctx.fillRect(box.cx + w / 2 + 2, ty - fontSize * 0.42, 1.5, fontSize * 0.84);
      }
      ty += lineH;
      if (remaining < 0) break;
    }
    ctx.textAlign = "left";
  }

  wrapMessage(ctx, maxWidth, golden, fontSize) {
    ctx.font = golden ? `italic ${fontSize}px "Letter Serif"` : `${fontSize}px "Letter Serif"`;
    const out = [];
    for (const para of this.msg.split("\n")) {
      const words = para.split(" ");
      let line = "";
      for (const word of words) {
        const next = line ? line + " " + word : word;
        if (ctx.measureText(next).width > maxWidth && line) {
          out.push(line);
          line = word;
        } else line = next;
      }
      out.push(line || " ");
    }
    return out.slice(0, 8);
  }

  drawMorph(t, explode, gather, box, golden) {
    if (this.particles.length === 0 || this.particlesScene !== this.scene) {
      this.spawnParticles(box, golden);
    }
    const L = this.layout;
    const scale = L.portrait
      ? Math.min(L.stageW * 0.46, L.stageH * 0.38)
      : Math.min(L.stageW * 0.42, L.stageH * 0.42);
    const cx = L.stageX + L.stageW / 2;
    const cy = L.stageTop + L.stageH * 0.38;
    const spin = golden ? 0 : t * 0.18;

    for (let i = 0; i < this.particles.length; i++) {
      const p = this.particles[i];
      let tx;
      let ty;
      if (golden) {
        const hit = p.target;
        tx = cx + hit.x * scale;
        ty = cy - hit.y * scale;
      } else {
        const r = rotateY(p.target, spin, 0.38);
        const persp = 2.8 / (2.8 + r.z);
        tx = cx + r.x * scale * persp;
        ty = cy - (r.y + 0.18) * scale * persp;
      }
      const swirlA = explode * (1 - gather);
      const ang = p.a + t * 1.55 + explode * 3.4;
      const burst = explode * (1 - gather);
      const sx = p.x + Math.cos(p.a + t * 0.8) * burst * (22 + p.rad * 92) + Math.cos(ang) * burst * 18;
      const sy = p.y + Math.sin(p.a * 1.4 + t) * burst * (16 + p.rad * 64) - burst * 18;
      const x = lerp(sx, tx, gather);
      const y = lerp(sy, ty, gather);
      const col = gather > 0.5 ? p.tc : p.c;
      this.glyph(p.ch, col, x, y);
    }
  }

  spawnParticles(box, golden) {
    this.particlesScene = this.scene;
    this.particles = [];
    const n = golden ? 3400 : 4200;
    const targets = golden ? this.frontTargets() : this.rose3d;
    for (let i = 0; i < n; i++) {
      const u = hash2(i, 1, 3) / 4294967295;
      const v = hash2(i, 2, 5) / 4294967295;
      const x = box.x + u * box.ew;
      const y = box.y + v * box.eh;
      const heartish = Math.hypot(u - 0.5, v - 0.52) < 0.16;
      const c = golden
        ? heartish
          ? rgb(230, 48, 68)
          : rgb(228, 180, 86)
        : heartish
          ? rgb(214, 38, 56)
          : rgb(220, 220, 214);
      const target = targets[i % targets.length];
      const tc = golden
        ? target.kind === "stem" || target.kind === "leaf"
          ? rgb(64, 176, 86)
          : rgb(236, 58 + (i % 46), 104)
        : target.kind === "stem" || target.kind === "leaf"
          ? rgb(52, 168, 78)
          : rgb(220, 40 + (i % 40), 70);
      this.particles.push({
        x,
        y,
        a: u * Math.PI * 2,
        rad: 0.35 + v,
        ch: denseChar(i, 3, 8),
        c,
        tc,
        target,
      });
    }
  }

  frontTargets() {
    if (this._frontTargets) return this._frontTargets;
    const pts = [];
    for (let i = 0; i < 2200; i++) {
      const x = (hash2(i, 4, 2) / 4294967295) * 2.3 - 1.15;
      const y = (hash2(i, 8, 6) / 4294967295) * 2.7 - 1.35;
      const hit = sampleFrontRose(x, y + 0.12, 0);
      if (!hit) continue;
      pts.push({ x, y: y + 0.12, kind: hit.kind });
    }
    this._frontTargets = pts.length ? pts : [{ x: 0, y: 0.4, kind: "petal" }];
    return this._frontTargets;
  }

  ensureRoseBuf() {
    const L = this.layout;
    const cols = Math.ceil(L.w / this.cellW) + 2;
    const rows = Math.ceil((L.h - L.codeH) / this.cellH) + 2;
    if (this.roseBuf && this.roseBuf.cols === cols && this.roseBuf.rows === rows) return this.roseBuf;
    this.roseBuf = {
      cols,
      rows,
      zbuf: new Float32Array(cols * rows),
      cells: new Array(cols * rows),
    };
    return this.roseBuf;
  }

  drawRose3D(t) {
    const L = this.layout;
    const scale = L.portrait
      ? Math.min(L.stageW * 0.52, L.stageH * 0.42)
      : Math.min(L.stageW * 0.5, L.stageH * 0.48);
    const cx = L.stageX + L.stageW / 2;
    const cy = L.stageTop + L.stageH * 0.4;
    const spin = (t - 15) * 0.28;
    const buf = this.ensureRoseBuf();
    const { cols, rows, zbuf, cells } = buf;
    zbuf.fill(1e9);
    cells.fill(null);
    const light = [0.28, 0.62, 0.72];
    const ox = -this.cellW;
    const oy = -this.cellH;

    const cosA = Math.cos(spin);
    const sinA = Math.sin(spin);
    const tilt = 0.34;
    const cosT = Math.cos(tilt);
    const sinT = Math.sin(tilt);

    for (const p of this.rose3d) {
      const x1 = p.x * cosA + p.z * sinA;
      const z1 = -p.x * sinA + p.z * cosA;
      const y2 = p.y * cosT - z1 * sinT;
      const z2 = p.y * sinT + z1 * cosT;
      const nx1 = p.nx * cosA + p.nz * sinA;
      const nz1 = -p.nx * sinA + p.nz * cosA;
      const ny2 = p.ny * cosT - nz1 * sinT;
      const nz2 = p.ny * sinT + nz1 * cosT;
      const persp = 3.1 / (3.1 + z2);
      const x = cx + x1 * scale * persp;
      const y = cy - (y2 + 0.18) * scale * persp;
      const c = Math.floor((x - ox) / this.cellW);
      const rr = Math.floor((y - oy) / this.cellH);
      if (c < 1 || rr < 1 || c >= cols - 1 || rr >= rows - 1) continue;
      const idx = rr * cols + c;
      if (z2 >= zbuf[idx]) continue;
      zbuf[idx] = z2;
      const nd = Math.max(0, nx1 * light[0] + ny2 * light[1] + nz2 * light[2]);
      const rim = Math.pow(1 - Math.max(0, nz2), 1.2) * 0.5;
      let lum = clamp(0.1 + 0.72 * nd + rim, 0.06, 1);
      let color;
      if (p.kind === "stem" || p.kind === "leaf") {
        lum = clamp(0.26 + 0.58 * nd + (p.kind === "leaf" ? p.u * 0.32 : 0), 0.18, 1);
        color = rgb(14 + lum * 46, 102 + lum * 132, 28 + lum * 38);
      } else if (p.kind === "bud") {
        lum = clamp(0.42 + nd * 0.5, 0.3, 1);
        color = rgb(176 + lum * 74, 22 + lum * 52, 52 + lum * 58);
      } else {
        const edge = p.u;
        lum = clamp(0.12 + nd * 0.58 + rim * 0.62 - edge * 0.34, 0.08, 1);
        const pink = clamp(lum * 0.7 + rim * 0.45, 0, 1);
        color = rgb(62 + lum * 188, 4 + pink * 92, 22 + pink * 86);
      }
      const ch = lum < 0.22 ? softChar(c, rr, 5) : denseChar(c, rr, p.kind === "leaf" ? 2 : 9);
      cells[idx] = { ch, color, z: z2 };
    }

    for (let rr = 0; rr < rows; rr++) {
      for (let c = 0; c < cols; c++) {
        const cell = cells[rr * cols + c];
        if (!cell) continue;
        this.glyph(cell.ch, cell.color, ox + c * this.cellW, oy + rr * this.cellH);
      }
    }
  }

  drawRoseStemOverlay(cx, cy, scale, cosA, sinA, cosT, sinT) {
    const project = (x, y, z) => {
      const x1 = x * cosA + z * sinA;
      const z1 = -x * sinA + z * cosA;
      const y2 = y * cosT - z1 * sinT;
      const z2 = y * sinT + z1 * cosT;
      const persp = 2.85 / (2.85 + z2);
      return {
        x: cx + x1 * scale * persp,
        y: cy - (y2 - 0.08) * scale * persp,
      };
    };

    for (let i = 0; i <= 110; i++) {
      const t = i / 110;
      const y = 0.28 - t * 1.72;
      const sx = Math.sin(t * 1.7) * 0.04;
      const sz = Math.cos(t * 1.2) * 0.018;
      const p = project(sx, y, sz);
      const shade = 0.58 + 0.32 * (1 - t);
      for (let k = -1; k <= 1; k++) {
        const lum = shade - Math.abs(k) * 0.14;
        this.glyph(denseChar(i, k + 3, 4), rgb(28 + lum * 40, 112 + lum * 108, 40 + lum * 30), p.x + k * this.cellW - this.cellW * 0.5, p.y);
      }
    }

    const leaves = [
      { y: -0.04, ang: 2.42, len: 0.48 },
      { y: -0.3, ang: 0.48, len: 0.54 },
      { y: -0.56, ang: 2.92, len: 0.42 },
      { y: -0.82, ang: 0.88, len: 0.46 },
    ];
    for (const leaf of leaves) {
      for (let u = 0; u <= 1; u += 0.06) {
        const w = Math.sin(Math.pow(u, 0.85) * Math.PI) * 0.14;
        for (let v = -1; v <= 1; v += 0.22) {
          const along = u * leaf.len;
          const side = v * w;
          const x = Math.cos(leaf.ang) * along + Math.cos(leaf.ang + Math.PI / 2) * side;
          const z = Math.sin(leaf.ang) * along * 0.55;
          const y = leaf.y - u * 0.06;
          const p = project(x, y, z);
          const lum = 0.48 + 0.4 * (1 - Math.abs(v));
          this.glyph(denseChar(Math.round(u * 24), Math.round(v * 10), 2), rgb(26 + lum * 42, 110 + lum * 108, 38 + lum * 28), p.x, p.y);
        }
      }
    }
  }

  drawScene2(t) {
    const box = this.envelopeBox();
    const open = phase(t, 2.0, 3.4);
    const paper = phase(t, 3.4, 5.0);
    const typed = phase(t, 5.0, 8.2);
    const dissolve = phase(t, 9.4, 11.2);
    const grow = phase(t, 11.2, 14.0);
    const bloomed = t >= 13.6;

    if (t < 11.4) {
      const fade = 1 - phase(t, 9.4, 11.2);
      this.drawAlpha = fade;
      this.drawEnvelope2(box, open, t);
      if (paper > 0) this.queuePaper(box, paper, typed, true, fade);
      this.drawAlpha = 1;
    }

    if (dissolve > 0 && grow < 0.2) {
      this.drawDissolve(box, dissolve, t);
    }

    if (grow > 0) {
      this.drawRoseFront(t, grow, bloomed);
    }
  }

  drawEnvelope2(box, open, t) {
    const cols = Math.max(52, Math.floor(box.ew / this.cellW));
    const rows = Math.max(26, Math.floor(box.eh / this.cellH));
    const ox = box.cx - (cols * this.cellW) / 2;
    const oy = box.cy - (rows * this.cellH) / 2;
    const pulse = 0.5 + 0.5 * Math.sin(t * 2.1);

    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const u = c / (cols - 1);
        const v = r / (rows - 1);
        const edge = c < 1 || r < 1 || c > cols - 2 || r > rows - 2;
        const fold = foldAmount(u, v) < 0.024;
        const flap = inFlap(u, v);
        let yy = oy + r * this.cellH;
        let lum = edge ? 1 : fold ? 0.16 : flap ? 0.58 : 0.82 + pulse * 0.12;
        if (flap && open > 0) {
          const inner = 0.34;
          this.glyph(denseChar(c, r, 15), rgb(92 + inner * 40, 58 + inner * 28, 16), ox + c * this.cellW, yy);
          if (open > 0.97) continue;
          yy -= open * (0.5 - v) * rows * this.cellH * 1.28;
          lum *= 1 - open * 0.18;
        }
        const color = rgb(168 + lum * 87, 118 + lum * 92, 28 + lum * 52);
        const ch = edge ? (r === 0 || r === rows - 1 ? "=" : "#") : fold ? "+" : denseChar(c, r, 11);
        this.glyph(ch, color, ox + c * this.cellW, yy);
      }
    }

    if (open < 0.94) {
      const sealR = Math.min(box.ew, box.eh) * 0.168;
      const pulseS = 1 + Math.sin(t * 2.6) * 0.035;
      this.drawWaxSeal(box.cx, box.cy + box.eh * 0.015, sealR * pulseS, t, 1 - open);
    }
  }

  drawWaxSeal(cx, cy, radius, t, alpha) {
    const prev = this.drawAlpha;
    this.drawAlpha = prev * alpha;
    const cols = Math.ceil((radius * 2.35) / this.cellW);
    const rows = Math.ceil((radius * 2.35) / this.cellH);
    const ox = cx - (cols * this.cellW) / 2;
    const oy = cy - (rows * this.cellH) / 2;
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const px = ox + c * this.cellW + this.cellW / 2 - cx;
        const py = oy + r * this.cellH + this.cellH / 2 - cy;
        const d = Math.hypot(px, py) / radius;
        if (d > 1.04) continue;
        const rim = d > 0.78;
        const lum = 0.42 + 0.5 * (1 - d) + 0.1 * Math.sin(t * 3 + d * 8);
        const ch = rim ? "#" : denseChar(c, r, 2);
        const color = rim
          ? rgb(176 + lum * 50, 22 + lum * 18, 32 + lum * 16)
          : rgb(168 + lum * 87, 16 + lum * 34, 28 + lum * 28);
        this.glyph(ch, color, ox + c * this.cellW, oy + r * this.cellH);
      }
    }

    const hs = radius * 0.58;
    const stepX = this.cellW;
    const stepY = this.cellH;
    for (let y = -hs; y <= hs; y += stepY) {
      for (let x = -hs; x <= hs * 1.05; x += stepX) {
        const nx = x / (hs * 0.78);
        const ny = -y / (hs * 0.78) + 0.08;
        const a = nx * nx + ny * ny - 1;
        if (a * a * a - nx * nx * ny * ny * ny > 0) continue;
        const c = Math.round((cx + x) / this.cellW);
        const r = Math.round((cy + y) / this.cellH);
        this.glyph(denseChar(c, r, 1), rgb(255, 248, 242), cx + x - this.cellW / 2, cy + y - this.cellH / 2);
      }
    }
    this.drawAlpha = prev;
  }

  drawDissolve(box, dissolve, t) {
    if (this.particles.length === 0 || this.particlesScene !== 2) this.spawnParticles(box, true);
    const prev = this.drawAlpha;
    this.drawAlpha = 1 - dissolve * 0.2;
    for (const p of this.particles) {
      const x = p.x + Math.cos(p.a + t) * dissolve * 90;
      const y = p.y + Math.sin(p.a * 1.3) * dissolve * 50 - dissolve * 28;
      this.glyph(p.ch, p.c, x, y);
    }
    this.drawAlpha = prev;
  }

  drawRoseFront(t, grow, bloomed) {
    const L = this.layout;
    const scale = Math.min(L.stageW * (L.portrait ? 0.46 : 0.4), L.stageH * 0.38);
    const cx = L.stageX + L.stageW / 2;
    const cy = L.stageTop + L.stageH * 0.36;
    const breath = bloomed ? 1 + Math.sin(t * 1.7) * 0.028 : 1;
    const stemGrow = clamp(grow / 0.38, 0, 1);
    const bloomGrow = clamp((grow - 0.18) / 0.82, 0, 1);

    const x0 = cx - scale * 1.2;
    const x1 = cx + scale * 1.2;
    const y0 = cy - scale * 1.15;
    const y1 = cy + scale * 1.45;
    let col = 0;
    for (let y = y0; y <= y1; y += this.cellH) {
      let row = 0;
      for (let x = x0; x <= x1; x += this.cellW) {
        const nx = (x - cx) / (scale * breath);
        const ny = (cy - y) / (scale * breath);
        const hit = sampleFrontRose(nx, ny, t);
        row++;
        if (!hit) continue;
        if (hit.kind === "stem" && hit.u > stemGrow) continue;
        if (hit.kind === "leaf" && stemGrow < 0.42) continue;
        if (hit.kind === "petal") {
          if (bloomGrow < 0.04) continue;
          const rho = Math.hypot(nx, ny - 0.46);
          if (rho > 0.08 + bloomGrow * 1.12) continue;
        }
        let color;
        let ch;
        if (hit.kind === "stem" || hit.kind === "leaf") {
          color = rgb(22 + hit.lum * 62, 128 + hit.lum * 110, 40 + hit.lum * 40);
          ch = denseChar(col, row, 5);
        } else {
          const glow = bloomed ? 0.5 + 0.5 * Math.sin(t * 1.7) : 1;
          color = rgb(
            132 + hit.lum * 123,
            8 + hit.pink * 86 + hit.lum * 42 * glow,
            36 + hit.pink * 108
          );
          ch = hit.lum < 0.22 ? softChar(col, row, 4) : denseChar(col, row, 8);
        }
        this.glyph(ch, color, x, y);
      }
      col++;
    }

    if (bloomed) this.drawDrifters(t, cx, cy, scale);
  }

  sampleFrontRose(x, y, t) {
    const sway = Math.sin((0.08 - y) * 2.8) * 0.01;
    if (y < 0.02 && y > -1.28 && Math.abs(x - sway) < 0.042) {
      const u = clamp((0.02 - y) / 1.3, 0, 1);
      const ridge = 1 - Math.abs(x - sway) / 0.042;
      return { kind: "stem", lum: 0.42 + 0.5 * ridge, u, depth: 1, pink: 0 };
    }

    const leaves = [
      { x: -0.015, y: -0.2, dir: -1, len: 0.3 },
      { x: 0.015, y: -0.46, dir: 1, len: 0.34 },
      { x: -0.01, y: -0.74, dir: -1, len: 0.26 },
    ];
    for (const leaf of leaves) {
      const lx = (x - leaf.x) * leaf.dir;
      const ly = y - leaf.y;
      if (lx < 0 || lx > leaf.len) continue;
      const u = lx / leaf.len;
      const half = Math.sin(Math.pow(Math.max(0.02, u), 0.8) * Math.PI) * 0.09;
      if (Math.abs(ly + u * 0.04) > half) continue;
      const mid = 1 - Math.abs(ly) / (half + 0.001);
      return { kind: "leaf", lum: 0.38 + 0.52 * mid, u, depth: 1.2, pink: 0 };
    }

    const cy = 0.42;
    const layers = [
      { n: 8, rot: 0.12, len: 0.96, wid: 0.4, pink: 0.06 },
      { n: 7, rot: 0.58, len: 0.78, wid: 0.36, pink: 0.26 },
      { n: 6, rot: 0.16, len: 0.6, wid: 0.32, pink: 0.48 },
      { n: 6, rot: 0.72, len: 0.44, wid: 0.28, pink: 0.68 },
      { n: 5, rot: 0.28, len: 0.3, wid: 0.22, pink: 0.88 },
    ];
    let best = null;
    for (let li = 0; li < layers.length; li++) {
      const layer = layers[li];
      for (let p = 0; p < layer.n; p++) {
        const ang = (p / layer.n) * Math.PI * 2 + layer.rot + Math.sin(t * 0.4) * 0.012;
        const ca = Math.cos(-ang);
        const sa = Math.sin(-ang);
        const dx = x;
        const dy = y - cy;
        const lx = dx * ca - dy * sa;
        const ly = dx * sa + dy * ca;
        if (ly < 0.02 || ly > layer.len) continue;
        const u = clamp(ly / layer.len, 0, 1);
        const half = layer.wid * Math.sin(Math.pow(Math.max(0.03, u), 0.62) * Math.PI) * (1.05 - 0.12 * u);
        if (Math.abs(lx) > half) continue;
        const edge = Math.abs(lx) / (half + 0.0001);
        let lum = 0.26 + 0.34 * (1 - edge) + 0.28 * Math.sin(u * Math.PI);
        if (edge > 0.72) lum *= 0.48;
        if (u > 0.9) lum = Math.min(1, lum + 0.18);
        lum += 0.05 * Math.sin(u * 10 + p);
        const depth = 2 + li + (1 - edge) * 0.2;
        if (!best || depth >= best.depth) {
          best = {
            kind: "petal",
            lum: clamp(lum, 0.16, 1),
            u: li / layers.length,
            depth,
            pink: layer.pink + (1 - edge) * 0.08,
          };
        }
      }
    }

    const rho = Math.hypot(x, y - cy);
    if (!best && rho < 0.9) {
      best = {
        kind: "petal",
        lum: clamp(0.34 + 0.3 * rho, 0.24, 0.7),
        u: 0.2,
        depth: 1,
        pink: 0.35,
      };
    }
    if (rho < 0.16) {
      const theta = Math.atan2(y - cy, x);
      const spiral = 0.5 + 0.5 * Math.sin(theta * 5.5 + rho * 40);
      best = {
        kind: "petal",
        lum: clamp(0.48 + 0.42 * spiral, 0.34, 1),
        u: 0,
        depth: 12,
        pink: 1,
      };
    }
    return best;
  }

  drawDrifters(t, cx, cy, scale) {
    if (this.drifters.length < 26 && Math.floor(t * 8) !== this._driftTick) {
      this._driftTick = Math.floor(t * 8);
      this.drifters.push({
        x: cx + (Math.random() - 0.5) * scale * 1.55,
        y: cy - scale * 0.1 + (Math.random() - 0.5) * scale * 0.75,
        vy: 18 + Math.random() * 28,
        vx: (Math.random() - 0.5) * 16,
        ch: denseChar(this.drifters.length, 4, 9),
        life: 1,
      });
    }
    const prev = this.drawAlpha;
    for (const d of this.drifters) {
      d.x += d.vx * 0.016;
      d.y += d.vy * 0.016;
      d.life -= 0.005;
      if (d.life <= 0) continue;
      this.drawAlpha = d.life * 0.92;
      this.glyph(d.ch, rgb(236, 62, 88), d.x, d.y);
    }
    this.drawAlpha = prev;
    this.drifters = this.drifters.filter((d) => d.life > 0 && d.y < this.viewH);
  }

  stateName() {
    const t = this.time;
    if (this.scene === 2) {
      if (t < 2.0) return "sealed";
      if (t < 9.4) return "opening";
      if (t < 13.6) return "blooming";
      return "bloomed";
    }
    if (t < 2.2) return "sealed";
    if (t < 9.6) return "opening";
    if (t < 15) return "blooming";
    return "bloomed";
  }

  updateDom() {
    if (this.scene === 1) {
      this.scroll = this.time * 16;
      const inner = document.getElementById("code-inner");
      if (inner) {
        const half = inner.scrollHeight / 2;
        const y = half ? this.scroll % half : 0;
        inner.style.transform = `translateY(${-y}px)`;
      }
      return;
    }

    const state = this.stateName();
    const count = this.letterCount.toLocaleString("en-US");
    const fps = String(this.fps || 60);
    if (state !== this._hudState) {
      document.getElementById("hud-state").textContent = state;
      this._hudState = state;
    }
    if (count !== this._hudCount) {
      document.getElementById("hud-count").textContent = count;
      this._hudCount = count;
    }
    if (fps !== this._hudFps) {
      document.getElementById("hud-fps").textContent = fps;
      this._hudFps = fps;
    }

    this.codeTyped = Math.min(CODE_2.join("\n").length, this.time * 32);
    const typed = Math.floor(this.codeTyped);
    if (typed === this._lastTyped) return;
    this._lastTyped = typed;
    const live = document.getElementById("code-live");
    const text = CODE_2.join("\n").slice(0, typed);
    const lines = text.split("\n");
    const start = Math.max(0, lines.length - 7);
    live.innerHTML =
      lines
        .slice(start)
        .map((line, i) => {
          const n = start + i + 1;
          return `<div class="code-line"><span class="ln">${n}</span><span>${highlight(line)}</span></div>`;
        })
        .join("") + `<div class="code-line"><span class="ln">${lines.length + 1}</span><span><i class="cursor"></i></span></div>`;
  }
}

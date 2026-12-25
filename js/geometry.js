function push(pts, x, y, z, nx, ny, nz, kind, u = 0) {
  pts.push({ x, y, z, nx, ny, nz, kind, u });
}

function norm(x, y, z) {
  const l = Math.hypot(x, y, z) || 1;
  return [x / l, y / l, z / l];
}

export function buildHeart() {
  const pts = [];
  for (let y = -1.15; y <= 1.22; y += 0.028) {
    for (let x = -1.28; x <= 1.28; x += 0.028) {
      const a = x * x + y * y - 1;
      const f = a * a * a - x * x * y * y * y;
      if (f > 0.02) continue;
      const edge = Math.min(1, Math.hypot(x * 0.9, (y - 0.05) * 0.82));
      const z = Math.sqrt(Math.max(0, 1 - edge * edge)) * 0.55;
      const [nx, ny, nz] = norm(x * 0.85, y * 0.7, 0.7 + z);
      push(pts, x * 0.92, y * 0.9, z, nx, ny, nz, "heart", (y + 1.15) / 2.37);
    }
  }
  return pts;
}

function petalPoint(u, v, layer) {
  const belly = Math.sin(Math.PI * Math.pow(Math.max(0.001, u), 0.72));
  const half = layer.wid * belly * (1.04 - 0.18 * u);
  const across = v * half;
  const curl = layer.curl * Math.pow(u, 1.85);
  const phi = layer.open + curl;
  let radial = layer.r0 + u * layer.len * Math.sin(phi);
  let rise = u * layer.len * Math.cos(phi);
  const cup = layer.cup * (1 - v * v) * Math.sin(Math.PI * u);
  rise += cup;
  radial -= cup * 0.35;
  radial += 0.012 * Math.sin(u * 11 + v * 5) * Math.abs(v);
  const tip = u > 0.82 ? (u - 0.82) / 0.18 : 0;
  rise -= tip * tip * layer.len * 0.06;
  radial += tip * layer.len * 0.04;
  return { x: across, y: layer.y0 + rise, z: radial };
}

export function buildRose3D() {
  const pts = [];
  const layers = [
    { n: 5, open: 0.12, len: 0.36, wid: 0.18, y0: 0.5, curl: 0.28, cup: 0.08, twist: 0.2, r0: 0.015 },
    { n: 6, open: 0.34, len: 0.5, wid: 0.22, y0: 0.44, curl: 0.48, cup: 0.08, twist: 0.64, r0: 0.025 },
    { n: 7, open: 0.56, len: 0.62, wid: 0.25, y0: 0.38, curl: 0.62, cup: 0.07, twist: 0.1, r0: 0.03 },
    { n: 8, open: 0.78, len: 0.74, wid: 0.26, y0: 0.32, curl: 0.7, cup: 0.05, twist: 0.5, r0: 0.04 },
    { n: 7, open: 1.02, len: 0.82, wid: 0.25, y0: 0.26, curl: 0.55, cup: 0.03, twist: 0.06, r0: 0.05 },
  ];

  for (const layer of layers) {
    for (let p = 0; p < layer.n; p++) {
      const ang = (p / layer.n) * Math.PI * 2 + layer.twist;
      const ca = Math.cos(ang);
      const sa = Math.sin(ang);
      const su = 36;
      const sv = 14;
      const grid = [];
      for (let iu = 0; iu <= su; iu++) {
        grid[iu] = [];
        for (let iv = 0; iv <= sv; iv++) {
          grid[iu][iv] = petalPoint(iu / su, (iv / sv) * 2 - 1, layer);
        }
      }
      for (let iu = 1; iu <= su; iu++) {
        for (let iv = 0; iv <= sv; iv++) {
          const loc = grid[iu][iv];
          const a = grid[Math.min(su, iu + 1)][iv];
          const b = grid[iu][Math.min(sv, iv + 1)];
          const ux = a.x - loc.x;
          const uy = a.y - loc.y;
          const uz = a.z - loc.z;
          const vx = b.x - loc.x;
          const vy = b.y - loc.y;
          const vz = b.z - loc.z;
          let nx = uy * vz - uz * vy;
          let ny = uz * vx - ux * vz;
          let nz = ux * vy - uy * vx;
          const wx = ca * loc.z - sa * loc.x;
          const wz = sa * loc.z + ca * loc.x;
          const wy = loc.y;
          let wnx = ca * nz - sa * nx;
          let wnz = sa * nz + ca * nx;
          let wny = ny;
          const outward = wnx * Math.cos(ang) + wnz * Math.sin(ang);
          if (outward < 0 && wny < 0.2) {
            wnx = -wnx;
            wny = -wny;
            wnz = -wnz;
          }
          const [nnx, nny, nnz] = norm(wnx, wny + 0.18, wnz);
          const edge = Math.abs((iv / sv) * 2 - 1);
          const u = iu / su;
          push(pts, wx, wy, wz, nnx, nny, nnz, "petal", edge * 0.72 + u * 0.28);
        }
      }
    }
  }

  for (let i = 0; i < 640; i++) {
    const t = i / 639;
    const a = t * Math.PI * 14;
    const rad = 0.075 * (1 - t * 0.82);
    const y = 0.58 + t * 0.16;
    push(pts, Math.cos(a) * rad, y, Math.sin(a) * rad, Math.cos(a), 0.75, Math.sin(a), "bud", t);
  }

  for (let i = 0; i <= 200; i++) {
    const t = i / 200;
    const y = 0.02 - t * 1.7;
    const cx = Math.sin(t * 1.7) * 0.045;
    const cz = Math.cos(t * 1.2) * 0.02;
    const rad = 0.022 + (1 - t) * 0.008;
    for (let k = 0; k < 10; k++) {
      const a = (k / 10) * Math.PI * 2;
      push(pts, cx + Math.cos(a) * rad, y, cz + Math.sin(a) * rad, Math.cos(a), 0.05, Math.sin(a), "stem", t);
    }
  }

  const leaves = [
    { y: -0.18, ang: 2.45, len: 0.46, droop: 0.2, wid: 0.15 },
    { y: -0.46, ang: 0.42, len: 0.52, droop: 0.22, wid: 0.16 },
    { y: -0.78, ang: 2.95, len: 0.42, droop: 0.18, wid: 0.14 },
    { y: -1.08, ang: 0.62, len: 0.46, droop: 0.2, wid: 0.145 },
    { y: -1.36, ang: 2.2, len: 0.34, droop: 0.14, wid: 0.12 },
  ];
  for (const leaf of leaves) {
    for (let u = 0; u <= 1.0001; u += 0.016) {
      const taper = Math.sin(Math.pow(u, 0.7) * Math.PI);
      const serr = 1 + 0.08 * Math.sin(u * 38);
      const w = taper * leaf.wid * serr * (u < 0.08 ? u / 0.08 : 1);
      for (let v = -1; v <= 1.0001; v += 0.045) {
        const along = u * leaf.len;
        const side = v * w;
        const x = Math.cos(leaf.ang) * along + Math.cos(leaf.ang + Math.PI / 2) * side;
        const z = Math.sin(leaf.ang) * along * 0.7 + Math.sin(leaf.ang + Math.PI / 2) * side * 0.42;
        const y = leaf.y + Math.sin(u * Math.PI) * 0.04 - u * leaf.droop - Math.abs(v) * 0.025;
        const vein = Math.abs(v) < 0.08 ? 1 : 1 - Math.abs(v);
        push(pts, x, y, z, Math.cos(leaf.ang) * 0.15, 0.92, Math.sin(leaf.ang) * 0.15, "leaf", vein);
      }
    }
  }
  return pts;
}

export function rotateY(p, ang, tilt = 0.42) {
  const cy = Math.cos(ang);
  const sy = Math.sin(ang);
  const x = p.x * cy + p.z * sy;
  const z = -p.x * sy + p.z * cy;
  const y = p.y;
  const ct = Math.cos(tilt);
  const st = Math.sin(tilt);
  const y2 = y * ct - z * st;
  const z2 = y * st + z * ct;
  const nx = p.nx * cy + p.nz * sy;
  const nz = -p.nx * sy + p.nz * cy;
  const ny2 = p.ny * ct - nz * st;
  const nz2 = p.ny * st + nz * ct;
  return { x, y: y2, z: z2, nx, ny: ny2, nz: nz2, kind: p.kind, u: p.u };
}

const FRONT_LAYERS = [
  { n: 8, rot: 0.1, r0: 0.1, r1: 1.02, wid: 0.48, pink: 0.04, curl: 0.12 },
  { n: 7, rot: 0.48, r0: 0.08, r1: 0.82, wid: 0.44, pink: 0.24, curl: 0.16 },
  { n: 7, rot: 0.18, r0: 0.05, r1: 0.62, wid: 0.4, pink: 0.46, curl: 0.18 },
  { n: 6, rot: 0.58, r0: 0.03, r1: 0.44, wid: 0.36, pink: 0.68, curl: 0.2 },
  { n: 5, rot: 0.3, r0: 0.01, r1: 0.28, wid: 0.32, pink: 0.9, curl: 0.22 },
];

export function sampleFrontRose(x, y, t = 0) {
  const cy = 0.5;
  const breath = Math.sin(t * 0.45) * 0.008;
  const px = x;
  const py = y;
  const dx0 = px;
  const dy0 = py - cy;
  const rho = Math.hypot(dx0, dy0);
  let best = null;

  if (rho < 1.12) {
    const spin = Math.sin(t * 0.35) * 0.012;
    const theta = Math.atan2(dy0, dx0);
    for (let li = 0; li < FRONT_LAYERS.length; li++) {
      const layer = FRONT_LAYERS[li];
      if (rho > layer.r1 + 0.06 || rho < layer.r0 - 0.04) continue;
      const step = (Math.PI * 2) / layer.n;
      const base = layer.rot + spin + li * 0.04;
      const nearest = Math.round((theta - base) / step);
      for (let k = -1; k <= 1; k++) {
        const p = nearest + k;
        const ang = p * step + base;
        const wobble = 1 + 0.045 * Math.sin(p * 2.3 + li);
        const ca = Math.cos(-ang);
        const sa = Math.sin(-ang);
        const lx = dx0 * ca - dy0 * sa;
        let ly = dx0 * sa + dy0 * ca;
        ly += layer.curl * Math.max(0, ly) * 0.08 * Math.sin(lx * 8);
        if (ly < layer.r0 || ly > layer.r1 * wobble) continue;
        const u = Math.max(0, Math.min(1, (ly - layer.r0) / (layer.r1 * wobble - layer.r0)));
        const half = layer.wid * Math.sin(Math.PI * Math.pow(Math.max(0.04, u), 0.58)) * (1.04 - 0.08 * u);
        if (Math.abs(lx) > half) continue;
        const edge = Math.abs(lx) / (half + 0.0001);
        const ridge = 0.5 + 0.5 * Math.cos((lx / (half + 0.001)) * Math.PI);
        let lum = 0.28 + 0.26 * (1 - edge) + 0.16 * Math.sin(u * Math.PI) + 0.18 * ridge;
        lum += 0.06 * Math.sin(u * 14 + p * 1.7);
        if (edge > 0.86) lum *= 0.4;
        else if (edge > 0.7) lum *= 0.68;
        if (u > 0.9) lum = Math.min(1, lum + 0.16);
        if (u < 0.12) lum *= 0.72;
        const depth = 2 + li * 1.4 + (1 - edge) * 0.35 + u * 0.1;
        if (!best || depth >= best.depth) {
          best = {
            kind: "petal",
            lum: Math.max(0.14, Math.min(1, lum)),
            u: li / (FRONT_LAYERS.length - 1),
            depth,
            pink: layer.pink + (1 - edge) * 0.16 + ridge * 0.08,
            edge,
          };
        }
      }
    }
  }

  if (rho < 0.15) {
    const spiral = 0.5 + 0.5 * Math.sin(Math.atan2(dy0, dx0) * 5.5 + rho * 52 + t * 0.4);
    best = {
      kind: "petal",
      lum: Math.max(0.36, Math.min(1, 0.5 + 0.46 * spiral)),
      u: 0,
      depth: 16,
      pink: 1,
      edge: rho / 0.15,
    };
  }

  if (best) return best;

  const sway = Math.sin((0.02 - y) * 2.6) * 0.014 + breath;
  if (y < 0.02 && y > -1.28 && Math.abs(x - sway) < 0.028) {
    const u = Math.max(0, Math.min(1, (0.02 - y) / 1.3));
    const ridge = 1 - Math.abs(x - sway) / 0.028;
    return { kind: "stem", lum: 0.4 + 0.52 * ridge, u, depth: 0.4, pink: 0 };
  }

  const leaves = [
    { x: -0.01, y: -0.18, dir: -1, len: 0.4, tilt: 0.22 },
    { x: 0.012, y: -0.5, dir: 1, len: 0.44, tilt: 0.18 },
    { x: -0.008, y: -0.82, dir: -1, len: 0.34, tilt: 0.2 },
    { x: 0.01, y: -1.1, dir: 1, len: 0.28, tilt: 0.16 },
  ];
  for (const leaf of leaves) {
    const lx = (x - leaf.x) * leaf.dir;
    const ly = y - leaf.y + lx * leaf.tilt;
    if (lx < 0.01 || lx > leaf.len) continue;
    const u = lx / leaf.len;
    const half = Math.sin(Math.pow(Math.max(0.03, u), 0.78) * Math.PI) * 0.11 * (0.5 + 0.5 * u) * (1 + 0.06 * Math.sin(u * 28));
    if (Math.abs(ly) > half) continue;
    const mid = 1 - Math.abs(ly) / (half + 0.001);
    const vein = Math.abs(ly) < half * 0.16 ? 1 : mid;
    return { kind: "leaf", lum: 0.34 + 0.58 * vein, u, depth: 0.6, pink: 0 };
  }

  return null;
}

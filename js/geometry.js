// Faithful 3D botanical rose & heart geometry ported from render_rose.py.
// Model space: x right, y depth, z up.
// Uses flat TypedArrays for fast 60fps mobile projection & z-buffering.

const DEG = Math.PI / 180;
const GOLDEN = 137.507 * DEG;

// 5 layers, 31 overlapping petals in golden-angle phyllotaxis
const LAYERS = [
  // count, length, width, pitch, curl, cup, baseRadius
  [3, 0.42, 0.30, 0.05, 0.9, 0.35, 0.02],
  [5, 0.55, 0.42, 0.18, 1.2, 0.30, 0.05],
  [6, 0.68, 0.55, 0.35, 1.5, 0.25, 0.09],
  [8, 0.80, 0.68, 0.55, 1.8, 0.20, 0.14],
  [9, 0.90, 0.78, 0.80, 2.0, 0.12, 0.20],
];

function computeGridNormals(grid, nu, nv) {
  const nrm = new Float32Array(nu * nv * 3);
  for (let i = 0; i < nu; i++) {
    const i0 = Math.max(0, i - 1);
    const i1 = Math.min(nu - 1, i + 1);
    for (let j = 0; j < nv; j++) {
      const j0 = Math.max(0, j - 1);
      const j1 = Math.min(nv - 1, j + 1);
      const a0 = (i0 * nv + j) * 3;
      const a1 = (i1 * nv + j) * 3;
      const b0 = (i * nv + j0) * 3;
      const b1 = (i * nv + j1) * 3;
      const dux = grid[a1] - grid[a0];
      const duy = grid[a1 + 1] - grid[a0 + 1];
      const duz = grid[a1 + 2] - grid[a0 + 2];
      const dvx = grid[b1] - grid[b0];
      const dvy = grid[b1 + 1] - grid[b0 + 1];
      const dvz = grid[b1 + 2] - grid[b0 + 2];
      let nx = duy * dvz - duz * dvy;
      let ny = duz * dvx - dux * dvz;
      let nz = dux * dvy - duy * dvx;
      const len = Math.hypot(nx, ny, nz) || 1e-9;
      const o = (i * nv + j) * 3;
      nrm[o] = nx / len;
      nrm[o + 1] = ny / len;
      nrm[o + 2] = nz / len;
    }
  }
  return nrm;
}

function buildPetalGrid(L, Wd, pitch, curl, cup, az, r0, z0, nu, nv, bendStart = 0.45) {
  const steps = 160;
  const cxArr = new Float32Array(steps);
  const czArr = new Float32Array(steps);
  const ds = L / (steps - 1);
  let sx = 0;
  let sz = 0;
  for (let s = 1; s < steps; s++) {
    const uu = (s - 1) / (steps - 1);
    const b = uu > bendStart ? Math.min(1, (uu - bendStart) / (1 - bendStart)) : 0;
    const ang = pitch + curl * Math.pow(b, 1.6);
    sx += Math.sin(ang) * ds;
    sz += Math.cos(ang) * ds;
    cxArr[s] = sx;
    czArr[s] = sz;
  }

  // Precompute wp(u) and normalize
  const wpArr = new Float32Array(nu);
  let wpMax = 1e-6;
  for (let i = 0; i < nu; i++) {
    const u = i / (nu - 1);
    const w = Math.pow(Math.max(0, Math.sin(Math.PI * Math.pow(u, 0.75))), 0.8) * (0.55 + 0.45 * u);
    wpArr[i] = w;
    if (w > wpMax) wpMax = w;
  }
  for (let i = 0; i < nu; i++) wpArr[i] /= wpMax;

  const grid = new Float32Array(nu * nv * 3);
  const ca = Math.cos(az);
  const sa = Math.sin(az);

  for (let i = 0; i < nu; i++) {
    const u = i / (nu - 1);
    const wp = wpArr[i];
    const b = u > bendStart ? Math.min(1, (u - bendStart) / (1 - bendStart)) : 0;
    const a = pitch + curl * Math.pow(b, 1.6);
    const cosA = Math.cos(a);
    const sinA = Math.sin(a);
    const fIdx = u * (steps - 1);
    const idx0 = Math.min(steps - 2, fIdx | 0);
    const frac = fIdx - idx0;
    const Cx = cxArr[idx0] + (cxArr[idx0 + 1] - cxArr[idx0]) * frac;
    const Cz = czArr[idx0] + (czArr[idx0 + 1] - czArr[idx0]) * frac;

    for (let j = 0; j < nv; j++) {
      const v = (j / (nv - 1)) * 2 - 1;
      const cupoff = cup * Wd * v * v * wp;
      const lx = Cx + cupoff * cosA + r0;
      const ly = (v * Wd * wp) * 0.5;
      const lz = Cz - cupoff * sinA + z0;
      const o = (i * nv + j) * 3;
      grid[o] = lx * ca - ly * sa;
      grid[o + 1] = lx * sa + ly * ca;
      grid[o + 2] = lz;
    }
  }
  const nrm = computeGridNormals(grid, nu, nv);
  return { grid, nrm };
}

function stemPoint(t, top = -0.20, bottom = -2.45) {
  const y = top + (bottom - top) * t;
  const x = 0.07 * Math.sin(t * Math.PI * 1.15);
  const z = 0.03 * Math.sin(t * Math.PI * 2.0);
  // Model space: (x, y_depth, z_up)
  return [x, z, y];
}

function buildLeafletGrid(L, Wd, nu, nv, curl, pitchY, yawZ, offX, offY, offZ) {
  const grid = new Float32Array(nu * nv * 3);
  const vein = new Float32Array(nu * nv);
  const cy = Math.cos(pitchY);
  const sy = Math.sin(pitchY);
  const cz = Math.cos(yawZ);
  const sz = Math.sin(yawZ);

  for (let i = 0; i < nu; i++) {
    const u = i / (nu - 1);
    const wp = Math.pow(Math.max(0, Math.sin(Math.PI * Math.pow(u, 0.85))), 0.85);
    const sinU = Math.sin(Math.PI * u);
    const sgn = Math.sin(u * Math.PI * 16) >= 0 ? 1 : -1;
    for (let j = 0; j < nv; j++) {
      const v = (j / (nv - 1)) * 2 - 1;
      const av = Math.abs(v);
      const av8 = Math.pow(av, 8);
      const serr = 1 + 0.08 * sgn * av8;
      const x0 = u * L;
      const y0 = v * (Wd * 0.5) * wp * serr;
      const v7 = v * 7;
      const z0 = curl * L * v * v * wp * 0.5 - 0.10 * L * sinU - 0.02 * L * Math.exp(-v7 * v7);
      // rot_y(pitchY)
      const x1 = x0 * cy + z0 * sy;
      const y1 = y0;
      const z1 = -x0 * sy + z0 * cy;
      // rot_z(yawZ) + offset
      const o = (i * nv + j) * 3;
      grid[o] = x1 * cz - y1 * sz + offX;
      grid[o + 1] = x1 * sz + y1 * cz + offY;
      grid[o + 2] = z1 + offZ;
      const v9 = v * 9;
      vein[i * nv + j] = Math.exp(-v9 * v9);
    }
  }
  const nrm = computeGridNormals(grid, nu, nv);
  return { grid, nrm, vein };
}

// Build a complete rose point cloud at a specific bloom amount (0.35 .. 1.0)
export function buildRoseCloud(bloom = 0.82) {
  const nuP = 42;
  const nvP = 26;
  const ntS = 140;
  const naS = 18;
  const nuL = 34;
  const nvL = 22;
  const nuSep = 22;
  const nvSep = 12;

  const petalCount = 31;
  const totalPts =
    petalCount * nuP * nvP +
    ntS * naS +
    6 * nuL * nvL +
    5 * nuSep * nvSep;

  const pos = new Float32Array(totalPts * 3);
  const nrm = new Float32Array(totalPts * 3);
  const kind = new Uint8Array(totalPts); // 0=petal, 1=stem, 2=leaf
  const edge = new Uint8Array(totalPts);
  const vein = new Float32Array(totalPts);

  let ptr = 0;
  let k = 0;
  for (let li = 0; li < LAYERS.length; li++) {
    const [cnt, L, Wd, pitch, curl, cup, r0] = LAYERS[li];
    for (let c = 0; c < cnt; c++) {
      const az = k * GOLDEN;
      const { grid, nrm: gn } = buildPetalGrid(
        L,
        Wd,
        pitch * (0.5 + 0.5 * bloom),
        curl * bloom,
        cup,
        az,
        r0,
        -0.02 * li,
        nuP,
        nvP
      );
      for (let i = 0; i < nuP; i++) {
        const u = i / (nuP - 1);
        for (let j = 0; j < nvP; j++) {
          const v = (j / (nvP - 1)) * 2 - 1;
          const src = (i * nvP + j) * 3;
          const dst = ptr * 3;
          pos[dst] = grid[src];
          pos[dst + 1] = grid[src + 1];
          pos[dst + 2] = grid[src + 2];
          nrm[dst] = gn[src];
          nrm[dst + 1] = gn[src + 1];
          nrm[dst + 2] = gn[src + 2];
          kind[ptr] = 0;
          edge[ptr] = Math.abs(v) > 0.91 || u > 0.955 ? 1 : 0;
          vein[ptr] = u;
          ptr++;
        }
      }
      k++;
    }
  }

  // Stem
  const stemGrid = new Float32Array(ntS * naS * 3);
  const radius = 0.050;
  for (let i = 0; i < ntS; i++) {
    const t = i / (ntS - 1);
    const [cx, cy, cz] = stemPoint(t);
    for (let j = 0; j < naS; j++) {
      const a = (j / (naS - 1)) * Math.PI * 2;
      const o = (i * naS + j) * 3;
      stemGrid[o] = cx + radius * Math.cos(a);
      stemGrid[o + 1] = cy + radius * Math.sin(a);
      stemGrid[o + 2] = cz;
    }
  }
  const stemNrm = computeGridNormals(stemGrid, ntS, naS);
  for (let i = 0; i < ntS * naS; i++) {
    const src = i * 3;
    const dst = ptr * 3;
    pos[dst] = stemGrid[src];
    pos[dst + 1] = stemGrid[src + 1];
    pos[dst + 2] = stemGrid[src + 2];
    nrm[dst] = stemNrm[src];
    nrm[dst + 1] = stemNrm[src + 1];
    nrm[dst + 2] = stemNrm[src + 2];
    kind[ptr] = 1;
    ptr++;
  }

  // Two compound rose leaves (each with 3 serrated leaflets)
  const clusters = [
    [0.42, 200 * DEG],
    [0.62, 20 * DEG],
  ];
  const leafSpecs = [
    [0.0, 0.60, 0.34, 0.34],
    [0.70, 0.38, 0.24, 0.20],
    [-0.70, 0.38, 0.24, 0.20],
  ];
  for (const [t0, az] of clusters) {
    const [bx, by, bz] = stemPoint(t0);
    for (const [angOff, L, Wd, back] of leafSpecs) {
      const dir = az + angOff * 0.9;
      const ox = bx + Math.cos(dir) * back;
      const oy = by + Math.sin(dir) * back;
      const oz = bz - 0.06 * back;
      const { grid, nrm: gn, vein: gv } = buildLeafletGrid(
        L,
        Wd,
        nuL,
        nvL,
        0.22,
        -28 * DEG,
        az + angOff,
        ox,
        oy,
        oz
      );
      for (let i = 0; i < nuL; i++) {
        for (let j = 0; j < nvL; j++) {
          const v = (j / (nvL - 1)) * 2 - 1;
          const idx = i * nvL + j;
          const src = idx * 3;
          const dst = ptr * 3;
          pos[dst] = grid[src];
          pos[dst + 1] = grid[src + 1];
          pos[dst + 2] = grid[src + 2];
          nrm[dst] = gn[src];
          nrm[dst + 1] = gn[src + 1];
          nrm[dst + 2] = gn[src + 2];
          kind[ptr] = 2;
          edge[ptr] = Math.abs(v) > 0.90 ? 1 : 0;
          vein[ptr] = gv[idx];
          ptr++;
        }
      }
    }
  }

  // 5 sepals under the bloom
  const [s0x, s0y, s0z] = stemPoint(0.0);
  for (let s = 0; s < 5; s++) {
    const az = (s * 2 * Math.PI) / 5 + 0.4;
    const { grid, nrm: gn, vein: gv } = buildLeafletGrid(
      0.42,
      0.13,
      nuSep,
      nvSep,
      0.10,
      -62 * DEG,
      az,
      s0x,
      s0y,
      s0z - 0.02
    );
    for (let i = 0; i < nuSep; i++) {
      for (let j = 0; j < nvSep; j++) {
        const v = (j / (nvSep - 1)) * 2 - 1;
        const idx = i * nvSep + j;
        const src = idx * 3;
        const dst = ptr * 3;
        pos[dst] = grid[src];
        pos[dst + 1] = grid[src + 1];
        pos[dst + 2] = grid[src + 2];
        nrm[dst] = gn[src];
        nrm[dst + 1] = gn[src + 1];
        nrm[dst + 2] = gn[src + 2];
        kind[ptr] = 2;
        edge[ptr] = Math.abs(v) > 0.90 ? 1 : 0;
        vein[ptr] = gv[idx];
        ptr++;
      }
    }
  }

  return { count: ptr, pos, nrm, kind, edge, vein };
}

// Precompute 3 bloom keyframes (tight bud -> mid bloom -> lush bloom) for smooth 60fps morphing
export function buildRoseRig() {
  const b0 = 0.36;
  const b1 = 0.60;
  const b2 = 0.84;
  return {
    b0,
    b1,
    b2,
    c0: buildRoseCloud(b0),
    c1: buildRoseCloud(b1),
    c2: buildRoseCloud(b2),
  };
}

// Smooth 3D heart seal surface
export function buildHeart() {
  const pts = [];
  for (let y = -1.12; y <= 1.18; y += 0.022) {
    for (let x = -1.25; x <= 1.25; x += 0.022) {
      const a = x * x + y * y - 1;
      const f = a * a * a - x * x * y * y * y;
      if (f > 0.0) continue;
      // Smooth pillowed dome thickness based on distance inside heart
      const inside = Math.min(1, Math.pow(Math.max(0, -f), 0.36));
      const z = inside * 0.58;
      // Approximate normal from gradient of f + dome
      const gx = 6 * x * a * a - 2 * x * y * y * y;
      const gy = 6 * y * a * a - 3 * x * x * y * y;
      const gl = Math.hypot(gx, gy) || 1;
      const tilt = (1 - inside) * 0.85;
      let nx = (gx / gl) * tilt;
      let ny = (gy / gl) * tilt;
      let nz = 0.65 + inside * 0.65;
      const nl = Math.hypot(nx, ny, nz) || 1;
      pts.push({
        x: x * 0.88,
        y: y * 0.88,
        z,
        nx: nx / nl,
        ny: ny / nl,
        nz: nz / nl,
        edge: 1 - inside,
      });
    }
  }
  return pts;
}

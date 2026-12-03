import { createPainter, seedRandom } from './island-geometry.js';
import { makeBuildings, buildingSpecs } from './island-buildings.js';

const TAU = Math.PI * 2;
const shoreline = (a) =>
  1 + 0.089 * Math.cos(3 * a + 0.5) + 0.059 * Math.sin(5 * a - 0.1) + 0.032 * Math.cos(9 * a + 0.65);
function coastalPoint(a, r = 1) {
  const radius = shoreline(a) * r;
  return [13.05 * Math.cos(a) * radius, 8.07 * Math.sin(a) * radius];
}
function relativeRadius(x, z) {
  const a = Math.atan2(z / 8.07, x / 13.05);
  return Math.hypot(x / 13.05, z / 8.07) / shoreline(a);
}
function ground(x, z) {
  const r = relativeRadius(x, z);
  let h =
    1.82 + 0.41 * Math.sin(x * 0.35 - 0.4) - 0.52 * Math.sin(z * 0.49) + 0.27 * Math.cos((x + z) * 0.65);
  h += 0.72 * Math.max(0, -z / 8);
  h -= Math.max(0, r - 0.68) * 2.04;
  for (const s of Object.values(buildingSpecs)) {
    const dx = x - s.x,
      dz = z - s.z;
    const err = Math.max(Math.abs(dx) - (s.w / 2 + 0.52), Math.abs(dz) - (s.d / 2 + 0.62), 0);
    const blend = Math.max(0, 1 - err / 1.22);
    h += (s.y - h) * blend * blend * (3 - 2 * blend);
  }
  return Math.max(0.7, h);
}
const routes = [
  [
    [-4.8, 4.2],
    [-4.8, 5.35],
    [-5.7, 5.7],
    [-7.45, 5.67],
    [-8.5, 6.6],
  ],
  [
    [-4.8, 5.35],
    [-2.5, 5.38],
    [-0.9, 4.24],
    [0.36, 3.21],
    [1.36, 2.06],
    [2.45, 0.73],
    [3.64, -0.56],
    [5.16, -1.19],
    [5.17, -2.11],
  ],
  [
    [1.36, 2.06],
    [3.2, 3.33],
    [4.74, 4.2],
    [6.4, 4.72],
    [8.15, 4.74],
  ],
  [
    [-5.7, 5.7],
    [-7.66, 4.3],
    [-8.04, 2.74],
    [-8.52, 0.96],
    [-9.68, -0.58],
    [-10.86, -2.04],
    [-11.25, -3.11],
  ],
];
function pointLineDistance(x, z, a, b) {
  const dx = b[0] - a[0],
    dz = b[1] - a[1],
    n = dx * dx + dz * dz;
  const t = Math.min(1, Math.max(0, ((x - a[0]) * dx + (z - a[1]) * dz) / n));
  return Math.hypot(x - a[0] - t * dx, z - a[1] - t * dz);
}
function onPath(x, z, pad) {
  return routes.some((line) => line.some((p, i) => i > 0 && pointLineDistance(x, z, line[i - 1], p) < pad));
}
function nearHouse(x, z, pad) {
  return Object.values(buildingSpecs).some((s) => {
    const dx = x - s.x,
      dz = z - s.z;
    const lx = dx * Math.cos(s.rotation) - dz * Math.sin(s.rotation),
      lz = dx * Math.sin(s.rotation) + dz * Math.cos(s.rotation);
    return Math.abs(lx) < s.w / 2 + pad && Math.abs(lz) < s.d / 2 + pad + 0.22;
  });
}

function islandTerrain(p, rng, pick) {
  const grasses = ['#728453', '#7d8b59', '#758355', '#6c8052', '#788956', '#758354', '#808a58'];
  const cliff = [
    '#879084',
    '#76847e',
    '#7b807d',
    '#8a8a7d',
    '#9d9984',
    '#8b8c81',
    '#a39c87',
    '#758078',
    '#737978',
  ];
  const shadowCliff = ['#596765', '#697471', '#76817b', '#66726d', '#718078', '#798078'];
  const samples = 64,
    tiers = 15;
  let previous;
  for (let ring = 0; ring <= tiers; ring++) {
    const points = [];
    for (let i = 0; i < samples; i++) {
      const a = (i * TAU) / samples;
      const rr = ring === 0 ? 0 : ring === tiers ? 1 : (ring + (rng() - 0.5) * 0.39) / tiers;
      const [x, z] = coastalPoint(a + (ring > 0 && ring < tiers ? (rng() - 0.5) * 0.064 : 0), rr);
      points.push([x, ground(x, z), z]);
    }
    if (previous)
      for (let i = 0; i < samples; i++) {
        const next = (i + 1) % samples;
        p.tri(previous[i], points[next], points[i], pick(grasses));
        if (ring > 1) p.tri(previous[i], previous[next], points[next], pick(grasses));
      }
    previous = points;
  }
  const edge = previous;
  const rims = [edge];
  for (let level = 1; level <= 3; level++) {
    const rim = [];
    for (let i = 0; i < samples; i++) {
      const a = (i * TAU) / samples + Math.sin(i * 1.35 + level) * 0.025;
      const [x, z] = coastalPoint(
        a,
        level === 1 ? 1.018 + rng() * 0.022 : level === 2 ? 1.046 + rng() * 0.034 : 1.06 + rng() * 0.056,
      );
      const y =
        level === 1
          ? edge[i][1] - 0.19 - rng() * 0.15
          : level === 2
            ? 0.22 + rng() * 0.37
            : -0.3 - rng() * 0.17;
      rim.push([x, y, z]);
    }
    const prev = rims[level - 1];
    for (let i = 0; i < samples; i++) {
      const j = (i + 1) % samples,
        palette = level === 1 ? ['#79805c', '#8a896b', '#777d62'] : level === 2 ? cliff : shadowCliff;
      p.tri(prev[i], prev[j], rim[j], pick(palette));
      p.tri(prev[i], rim[j], rim[i], pick(palette));
    }
    rims.push(rim);
  }
  // Distinct tide-worn stones break up the angular shoreline at water level.
  for (let i = 0; i < 138; i++) {
    const a = rng() * TAU,
      [x, z] = coastalPoint(a, 1.008 + rng() * 0.104);
    const size = 0.17 + rng() ** 2 * 0.75;
    p.rock(
      x,
      0.035 + rng() * 0.17,
      z,
      size * (1 + rng() * 0.6),
      size * (0.26 + rng() * 0.21),
      size * (0.65 + rng() * 0.49),
      pick(cliff),
      rng() * 0.24,
      rng() * TAU,
      rng() * 0.13,
    );
  }
  for (let i = 0; i < 45; i++) {
    const a = rng() * TAU,
      [x, z] = coastalPoint(a, 0.91 + rng() * 0.1),
      s = 0.21 + rng() * 0.54;
    if (nearHouse(x, z, 0.22) || onPath(x, z, 0.4)) continue;
    p.rock(x, ground(x, z) - 0.05, z, s, s * 0.47, s * 0.8, pick(cliff), 0.12, rng() * TAU, 0.05);
  }
}
function layPaths(p, rng, pick) {
  const colors = ['#baab85', '#b6a181', '#c6b287', '#aa9c7b', '#c7b693', '#c1b18c'];
  for (const route of routes) {
    for (let seg = 1; seg < route.length; seg++) {
      const a = route[seg - 1],
        b = route[seg],
        dx = b[0] - a[0],
        dz = b[1] - a[1];
      const l = Math.hypot(dx, dz),
        n = Math.ceil(l / 0.46),
        nx = -dz / l,
        nz = dx / l,
        yaw = Math.atan2(dx, dz);
      for (let i = 0; i < n; i++) {
        const t = i / n,
          u = (i + 1) / n;
        const x = a[0] + dx * t,
          z = a[1] + dz * t,
          xx = a[0] + dx * u,
          zz = a[1] + dz * u;
        const ww = 0.44;
        const pt = (x, z, side) => [
          x + side * ww * nx,
          ground(x + side * ww * nx, z + side * ww * nz) + 0.055,
          z + side * ww * nz,
        ];
        p.quad(pt(x, z, -1), pt(x, z, 1), pt(xx, zz, 1), pt(xx, zz, -1), pick(colors));
        const mx = (x + xx) / 2,
          mz = (z + zz) / 2;
        p.box(
          mx,
          ground(mx, mz) + 0.08,
          mz,
          0.49 + rng() * 0.22,
          0.075,
          (l / n) * 0.7,
          pick(colors),
          0,
          yaw + (rng() - 0.5) * 0.19,
          0,
        );
      }
    }
  }
}
function lantern(p, x, y, z, h = 0.81) {
  p.taper(x, y + h / 2, z, 0.044, 0.072, h, 6, '#755b3d');
  p.box(x, y + h + 0.1, z, 0.146, 0.22, 0.146, '#ffd788', 0, 0, 0, 'light');
  p.taper(x, y + h + 0.245, z, 0.026, 0.174, 0.095, 4, '#76623e', Math.PI / 4);
  p.taper(x, y + h - 0.022, z, 0.116, 0.081, 0.06, 4, '#876c49', Math.PI / 4);
}
function treesAndGroundCover(p, rng, pick) {
  const trees = [];
  const canopies = [
    ['#214e49', '#2d5d52', '#406c5c', '#58796a'],
    ['#1d4746', '#265751', '#38645b', '#4a7367'],
    ['#244f49', '#336050', '#426b56', '#597a64'],
    ['#2b5149', '#386455', '#47715c', '#60816a'],
  ];
  function pine(x, z, height) {
    const y = ground(x, z) - 0.045,
      spin = rng() * TAU,
      span = height * (0.177 + rng() * 0.077),
      cols = pick(canopies);
    p.taper(
      x,
      y + height * 0.27,
      z,
      0.07,
      0.13,
      height * 0.57,
      6,
      '#735a40',
      spin,
      height * 0.36,
      height * 0.36,
    );
    for (let k = 0; k < 5; k++) {
      const bottom = [0.14, 0.3, 0.46, 0.61, 0.74][k],
        top = [0.51, 0.64, 0.77, 0.9, 1][k],
        width = span * [0.96, 1, 0.83, 0.62, 0.39][k];
      const count = k < 3 ? 9 : 7,
        bend = (k - 1) * height * 0.012,
        angle = spin + k * 0.49,
        ring = [];
      for (let i = 0; i < count * 2; i++) {
        const a = angle + (i * Math.PI) / count,
          r = width * (i % 2 ? 0.46 + rng() * 0.13 : 0.81 + rng() * 0.25);
        const lift = i % 2 ? 0.07 + rng() * 0.04 : -0.03 - rng() * 0.028;
        ring.push([x + bend + Math.cos(a) * r, y + height * (bottom + lift), z + Math.sin(a) * r * 0.95]);
      }
      const core = [x + bend + height * 0.012, y + height * top, z],
        under = [x + bend, y + height * (bottom + 0.052), z];
      for (let i = 0; i < ring.length; i++) {
        const a = ring[i],
          b = ring[(i + 1) % ring.length];
        p.tri(core, b, a, cols[Math.min(3, k + (i % 2 ? 0 : 1))]);
        p.tri(under, a, b, cols[0]);
      }
    }
  }
  function leafy(x, z, h) {
    const y = ground(x, z),
      col = pick(['#6c8353', '#859351', '#8b9457', '#a99a5f']);
    p.taper(x, y + h * 0.29, z, 0.065, 0.12, h * 0.59, 6, '#7e6244');
    for (let i = 0; i < 4; i++) {
      const a = (i * TAU) / 3.5;
      p.rock(
        x + Math.cos(a) * h * 0.16,
        y + h * (0.62 + i * 0.045),
        z + Math.sin(a) * h * 0.15,
        h * 0.3,
        h * 0.32,
        h * 0.3,
        col,
        0.2,
        a,
        0.08,
      );
    }
  }
  // Forest density increases north of the village, preserving open views across the front gardens.
  for (let i = 0; i < 1650 && trees.length < 120; i++) {
    const x = rng() * 27 - 13.5,
      z = rng() * 17 - 8.5;
    if (relativeRadius(x, z) > 0.97 || nearHouse(x, z, 0.65) || onPath(x, z, 0.8)) continue;
    if (x < -9.15 && z > -3.32 && z < 3.05) continue;
    if (x > 5.6 && x < 8.3 && z < -0.12 && z > -5.6) continue;
    if (x > 2.1 && x < 6.0 && z > -2.75 && z < 0.7) continue;
    if (x < -4.65 && x > -8 && z > 1 && z < 3.44) continue;
    if (z > 1 && Math.sin(x * 0.56 + z * 0.7) > 0.04 && rng() < 0.83) continue;
    const h = (z < 0.8 ? 2.2 : 1.36) + rng() * (z < 0.8 ? 3.1 : 1.78);
    const radius = 0.44 + h * 0.1;
    if (trees.some((t) => Math.hypot(t.x - x, t.z - z) < t.radius + radius)) continue;
    if (z > 1.7 && x > -4.8 && x < -1.0 && h > 2.8) continue;
    trees.push({ x, z, radius });
    if (rng() < 0.036 && z < 1.5) leafy(x, z, h * 0.78);
    else pine(x, z, h);
  }
  for (let i = 0; i < 830; i++) {
    const x = rng() * 27 - 13.5,
      z = rng() * 17 - 8.5;
    if (relativeRadius(x, z) > 0.98 || nearHouse(x, z, 0.05) || onPath(x, z, 0.48)) continue;
    const y = ground(x, z),
      size = 0.08 + rng() * 0.24;
    if (rng() < 0.28) {
      p.rock(
        x,
        y + 0.065,
        z,
        size,
        0.11 + rng() * 0.12,
        size * 0.75,
        pick(['#63794f', '#819055', '#7b8950', '#928b54']),
        0.3,
        rng() * TAU,
        0.11,
      );
    } else {
      const col = pick(['#8e985c', '#94a167', '#9c9b60', '#6b8256']);
      for (let k = 0; k < 2; k++) {
        const ox = x + k * 0.044;
        p.tri(
          [ox, y, z],
          [ox + 0.07, y, z + 0.04],
          [ox + (rng() - 0.5) * 0.12, y + 0.09 + rng() * 0.11, z],
          col,
        );
      }
      if (rng() > 0.9) p.rock(x, y + 0.14, z, 0.051, 0.045, 0.048, pick(['#f0d391', '#d8b582', '#d5d4a5']));
    }
  }
}
function lighthouse(p, rng, pick) {
  const x = -14.01,
    z = -2.65;
  // Rocky offshore platform on the port side of the island.
  p.taper(x, 0.04, z, 1.12, 1.64, 0.91, 9, '#838a7e', 0.22, 1.1, 1);
  p.taper(x, 0.51, z, 1.01, 1.19, 0.18, 9, '#89906e', 0.22, 1.1, 1);
  for (let i = 0; i < 12; i++) {
    const angle = rng() * TAU,
      rad = 1.1 + rng() * 0.58,
      s = 0.18 + rng() * 0.52;
    p.rock(
      x + Math.cos(angle) * rad,
      0.04,
      z + Math.sin(angle) * rad,
      s,
      s * 0.62,
      s * 0.85,
      pick(['#76817e', '#86908a', '#7d8984']),
      0.2,
      angle,
      0.15,
    );
  }
  const bottom = 0.6;
  p.taper(x, bottom + 0.1, z, 0.69, 0.78, 0.2, 12, '#9e9b84');
  let y = bottom + 0.2;
  const segments = [
    [1.02, 0.64, 0.55, '#dbd0b1'],
    [0.64, 0.55, 0.49, '#ac6852'],
    [0.78, 0.49, 0.41, '#dcd1b3'],
    [0.4, 0.41, 0.38, '#ae6652'],
  ];
  for (const [h, b, t, c] of segments) {
    p.taper(x, y + h / 2, z, t, b, h, 14, c);
    y += h;
  }
  for (const [cy, rr] of [
    [1.34, 0.63],
    [2.48, 0.48],
  ]) {
    p.box(x, cy, z + rr, 0.175, 0.3, 0.045, '#514537');
    p.box(x, cy, z + rr + 0.025, 0.108, 0.21, 0.016, '#ffcf79', 0, 0, 0, 'light');
  }
  p.taper(x, y + 0.07, z, 0.69, 0.62, 0.14, 12, '#5d6054');
  const deck = y + 0.14;
  for (let i = 0; i < 10; i++) {
    const a = (i * TAU) / 10,
      b = ((i + 1) * TAU) / 10;
    const pt = (a, y, r) => [x + Math.cos(a) * r, y, z + Math.sin(a) * r];
    p.beam(pt(a, deck, 0.59), pt(a, deck + 0.31, 0.59), 0.035, '#6e6651');
    p.beam(pt(a, deck + 0.29, 0.59), pt(b, deck + 0.29, 0.59), 0.035, '#726b55');
    if (i % 2 === 0) p.beam(pt(a, deck, 0.37), pt(a, deck + 0.71, 0.37), 0.055, '#605541');
  }
  p.taper(x, deck + 0.36, z, 0.34, 0.36, 0.64, 10, '#ffe0a1', 0, 1, 1, 0, 0, 'light');
  p.taper(x, deck + 0.92, z, 0, 0.58, 0.46, 10, '#758273', 0.15);
  p.taper(x, deck + 1.23, z, 0.015, 0.038, 0.21, 6, '#c0a477');

  // A slim footbridge connects the promontory and its light.
  const a = [-10.75, -2.13],
    b = [x + 0.42, z + 0.2];
  const dx = b[0] - a[0],
    dz = b[1] - a[1],
    len = Math.hypot(dx, dz),
    yaw = Math.atan2(dx, dz);
  const ay = ground(...a) + 0.09,
    by = 0.69;
  for (let i = 0; i < 14; i++) {
    const t = i / 13,
      mx = a[0] + dx * t,
      mz = a[1] + dz * t,
      my = ay + (by - ay) * t;
    p.box(mx, my, mz, 0.73, 0.095, (len / 13) * 0.94, '#a38760', 0, yaw);
    if (i % 4 === 0) p.box(mx, my / 2 - 0.1, mz, 0.2, my + 0.28, 0.2, '#76674f');
  }
}
function waterfront(p, rng, pick) {
  const plank = ['#a48962', '#a78b60', '#ad9067', '#b2966f', '#9b805c'];
  const route = [
    [-8.46, 6.43],
    [-8.91, 7.3],
    [-10.28, 8.93],
    [-11.22, 10.01],
  ];
  const startH = ground(...route[0]) + 0.1;
  const boards = [];
  let travelled = 0;
  for (let seg = 1; seg < route.length; seg++) {
    const a = route[seg - 1],
      b = route[seg],
      dx = b[0] - a[0],
      dz = b[1] - a[1],
      len = Math.hypot(dx, dz);
    const yaw = Math.atan2(dx, dz),
      n = Math.ceil(len / 0.255);
    for (let i = 0; i < n; i++) {
      const t = i / n,
        l = travelled + len * t;
      const y = Math.max(0.59, startH - l * 0.51);
      const x = a[0] + dx * t,
        z = a[1] + dz * t;
      p.box(x, y, z, 1.04, 0.12, len / n - 0.025, pick(plank), 0, yaw);
      if (i % 4 === 0 || (i === n - 1 && seg === route.length - 1)) {
        for (const sign of [-1, 1]) {
          const px = x + (sign * 0.49 * dz) / len,
            pz = z - (sign * 0.49 * dx) / len;
          p.taper(px, (y + 0.48 - 0.25) / 2, pz, 0.093, 0.101, y + 0.73, 7, '#6d5d47');
          p.taper(px, y + 0.34, pz, 0.103, 0.103, 0.06, 7, '#a58d67');
          if (sign === 1) boards.push([px, y + 0.32, pz]);
        }
      }
    }
    travelled += len;
  }
  for (let i = 1; i < boards.length; i++) {
    const a = boards[i - 1],
      b = boards[i],
      mid = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2 - 0.1, (a[2] + b[2]) / 2];
    p.beam(a, mid, 0.028, '#b8a37c');
    p.beam(mid, b, 0.028, '#b8a37c');
  }
  const x = -9.55,
    z = 9.85,
    yaw = -0.54;
  const pt = (xx, yy, zz) => [
    x + xx * Math.cos(yaw) + zz * Math.sin(yaw),
    yy,
    z - xx * Math.sin(yaw) + zz * Math.cos(yaw),
  ];
  const outline = [
    [0, 1.05],
    [0.4, 0.55],
    [0.47, -0.21],
    [0.34, -0.82],
    [0, -1.0],
    [-0.34, -0.82],
    [-0.47, -0.21],
    [-0.4, 0.55],
  ];
  for (let i = 0; i < outline.length; i++) {
    const a = outline[i],
      b = outline[(i + 1) % outline.length];
    const topA = pt(a[0], 0.35, a[1]),
      topB = pt(b[0], 0.35, b[1]);
    p.quad(
      topA,
      topB,
      pt(b[0] * 0.53, 0.01, b[1] * 0.82),
      pt(a[0] * 0.53, 0.01, a[1] * 0.82),
      i % 2 ? '#975c40' : '#a56c49',
    );
    p.beam(topA, topB, 0.047, '#d3ae79');
    p.tri(pt(0, 0.07, 0), pt(a[0] * 0.87, 0.19, a[1] * 0.9), pt(b[0] * 0.87, 0.19, b[1] * 0.9), '#97754e');
  }
  for (const zz of [-0.44, 0.18, 0.56]) {
    const a = pt(-0.34, 0.3, zz),
      b = pt(0.34, 0.3, zz);
    p.beam(a, b, 0.105, '#b59562', 0.16);
  }
  p.beam(pt(-0.39, 0.37, -0.64), pt(0.4, 0.4, 0.72), 0.041, '#bd996a');
  p.beam(pt(-0.35, 0.37, 0.61), pt(0.42, 0.4, -0.63), 0.041, '#bd996a');
  const dockEnd = boards[boards.length - 1];
  p.beam(pt(0, 0.37, 1), [dockEnd[0], dockEnd[1] - 0.09, dockEnd[2]], 0.024, '#a7956c');
}
function villageDetails(p, rng) {
  for (const [x, z] of [
    [-7.76, 5.9],
    [-3.01, 5.77],
    [-0.48, 4.25],
    [2.28, 1.54],
    [4.34, -0.62],
    [4.8, 4.73],
    [8.71, 4.71],
    [-8.47, 2.66],
  ]) {
    lantern(p, x, ground(x, z), z, 0.61 + rng() * 0.23);
  }
  function fencing(points) {
    for (let i = 0; i < points.length; i++) {
      const [x, z] = points[i],
        y = ground(x, z);
      p.box(x, y + 0.33, z, 0.12, 0.68, 0.12, '#a18258');
      p.taper(x, y + 0.7, z, 0, 0.093, 0.09, 4, '#bba178', Math.PI / 4);
      if (!i) continue;
      const [px, pz] = points[i - 1],
        py = ground(px, pz);
      for (const offset of [0.23, 0.48]) p.beam([px, py + offset, pz], [x, y + offset, z], 0.09, '#b1986d');
    }
  }
  fencing([
    [-5.89, 5.02],
    [-6.58, 4.84],
    [-7.19, 4.52],
  ]);
  fencing([
    [6.05, 5.11],
    [6.78, 5.42],
    [7.51, 5.54],
  ]);
  fencing([
    [2.31, -2.27],
    [1.65, -2.13],
    [1.22, -1.75],
  ]);
  const x = -7.55,
    z = 5.35,
    y = ground(x, z);
  p.box(x, y + 0.5, z, 0.11, 1.02, 0.11, '#896d4d');
  p.box(x - 0.09, y + 0.78, z, 0.61, 0.18, 0.1, '#c5a477', 0, -0.2);
}

export function createIsland(THREE) {
  const group = new THREE.Group();
  group.name = '浮光岛';
  const landscape = new THREE.Group();
  const painter = createPainter(THREE, landscape);
  const rng = seedRandom(126719),
    pick = (items) => items[Math.floor(rng() * items.length)];
  islandTerrain(painter, rng, pick);
  layPaths(painter, rng, pick);
  treesAndGroundCover(painter, rng, pick);
  lighthouse(painter, rng, pick);
  waterfront(painter, rng, pick);
  villageDetails(painter, rng);
  painter.finish();
  group.add(landscape);
  const buildings = makeBuildings(THREE);
  for (const house of Object.values(buildings)) group.add(house);
  return { group, buildings };
}

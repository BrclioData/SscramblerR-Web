import { createPainter, seedRandom } from './island-geometry.js';

const wood = '#70472e',
  woodShadow = '#483626',
  endGrain = '#ad8252',
  dark = '#3e342c';
const stone = ['#8f8c79', '#a89c83', '#85887a', '#b5a48a', '#777a70'];
const glass = ['#ffd271', '#ffc56a', '#ffe5a0', '#ffb653', '#f2a74b'];
const specs = {
  library: {
    x: -4,
    y: 2.3,
    z: 2,
    rotation: -0.1,
    w: 5.1,
    d: 3.2,
    h: 2.63,
    rise: 1.79,
    pin: 5.02,
    wall: '#d0b891',
    roof: ['#42656c', '#476d72', '#3b575e', '#547577', '#587d7c'],
  },
  studio: {
    x: 4,
    y: 3.2,
    z: -4,
    rotation: 0.08,
    w: 4.25,
    d: 2.92,
    h: 2.47,
    rise: 1.58,
    pin: 4.65,
    wall: '#d3b082',
    roof: ['#96634b', '#986448', '#ad7652', '#8c5945', '#ab7050'],
  },
  cottage: {
    x: 7.8,
    y: 1.6,
    z: 3,
    rotation: -0.29,
    w: 3.45,
    d: 2.45,
    h: 1.76,
    rise: 1.31,
    pin: 3.67,
    wall: '#cead80',
    roof: ['#825246', '#946448', '#ae7450', '#a1694d', '#8c5b46'],
  },
};
export { specs as buildingSpecs };

function buildHouse(T, name, s) {
  const group = new T.Group(),
    p = createPainter(T, group);
  const rng = seedRandom(name.length * 31 + s.h * 100);
  const choose = (a) => a[Math.floor(rng() * a.length)];
  const { w, d, h, rise } = s,
    base = 0.36,
    eaves = base + h,
    front = d / 2;
  const { box, beam, tri, quad, taper } = p;
  group.name = name;
  group.position.set(s.x, s.y, s.z);
  group.rotation.y = s.rotation;
  group.userData = { place: name, pinHeight: s.pin };

  function tileRoof(cx, y, cz, span, depth, peak, alongZ = false, shingles = true) {
    const transform = (a, b, c) => (alongZ ? [cx + c, y + b, cz + a] : [cx + a, y + b, cz + c]);
    const len = span / 2,
      run = depth / 2,
      thick = 0.105;
    const slopeY = (v) => peak * (1 - v / run);
    for (const sign of [-1, 1]) {
      const v = sign * run;
      quad(
        transform(-len, -thick, v),
        transform(len, -thick, v),
        transform(len, 0, v),
        transform(-len, 0, v),
        dark,
      );
      quad(
        transform(-len, 0.002, v),
        transform(len, 0.002, v),
        transform(len, peak, 0),
        transform(-len, peak, 0),
        s.roof[0],
      );
      if (shingles) {
        const rows = Math.max(3, Math.round(run / 0.32));
        for (let row = 0; row < rows; row++) {
          const a = (run * row) / rows,
            b = (run * (row + 1)) / rows;
          const width = 0.48,
            offset = ((row % 2) * width) / 2;
          for (let col = -len - offset; col < len; col += width) {
            const u = Math.max(col, -len),
              v2 = Math.min(col + width - 0.012, len);
            if (v2 <= u) continue;
            const edge = 0.017 + rng() * 0.012;
            quad(
              transform(u, slopeY(a) + 0.009, sign * a),
              transform(v2, slopeY(a) + 0.009, sign * a),
              transform(v2, slopeY(b) + edge, sign * b),
              transform(u, slopeY(b) + edge, sign * b),
              choose(s.roof),
            );
          }
        }
      }
    }
    for (const u of [-len, len]) {
      tri(transform(u, 0.005, -run), transform(u, 0.005, run), transform(u, peak, 0), wood);
      for (const sign of [-1, 1]) {
        beam(transform(u, peak + 0.035, 0), transform(u, 0.005, sign * run), 0.105, endGrain, 0.12);
      }
    }
    beam(
      transform(-len - 0.03, peak + 0.045, 0),
      transform(len + 0.03, peak + 0.045, 0),
      0.12,
      s.roof[3],
      0.14,
    );
  }
  function pane(cx, cy, cz, width, height, face = 'front', shutters = false) {
    const side = face === 'right' || face === 'left',
      dir = face === 'left' || face === 'back' ? -1 : 1;
    const frame = (u, y, z, a, b, c, col, channel) => {
      if (side) box(cx + z * dir, cy + y, cz + u, c, b, a, col, 0, 0, 0, channel);
      else box(cx + u, cy + y, cz + z * dir, a, b, c, col, 0, 0, 0, channel);
    };
    frame(0, 0, 0, width + 0.14, height + 0.14, 0.1, woodShadow);
    frame(0, 0, 0.056, width, height, 0.03, choose(glass), 'light');
    frame(0, 0, 0.078, 0.052, height, 0.047, wood);
    frame(0, 0.08 * height, 0.084, width, 0.056, 0.046, wood);
    frame(0, -height * 0.51, 0.073, width + 0.22, 0.1, 0.16, endGrain);
    frame(0, height * 0.52, 0.056, width + 0.18, 0.095, 0.13, wood);
    if (shutters)
      for (const sign of [-1, 1]) {
        frame(sign * (width * 0.5 + 0.12), 0, 0.012, 0.16, height, 0.083, '#58726c');
        for (const k of [-0.32, 0, 0.32])
          frame(sign * (width * 0.5 + 0.12), k * height, 0.063, 0.16, 0.025, 0.025, '#394e49');
      }
  }
  function chimney(x, z, top) {
    box(x, top - 0.55, z, 0.38, 1.1, 0.46, '#95917d');
    for (let i = 0; i < 6; i++) {
      const cy = top - i * 0.18 - 0.09;
      box(x, cy, z + 0.235, 0.37, 0.022, 0.013, '#6f7369');
      box(x + (i % 2 === 0 ? -0.06 : 0.08), cy + 0.084, z + 0.238, 0.02, 0.145, 0.012, '#76756c');
    }
    box(x, top, z, 0.49, 0.14, 0.55, '#796f60');
    box(x, top + 0.07, z, 0.31, 0.03, 0.33, '#483e37');
  }
  function door(x, z, width, height) {
    box(x, base + height / 2, z, width + 0.17, height + 0.12, 0.13, woodShadow);
    box(x, base + height / 2, z + 0.08, width, height, 0.055, '#8f6843');
    for (let i = 1; i < 5; i++)
      box(x - width / 2 + (width * i) / 5, base + height / 2, z + 0.112, 0.017, height, 0.015, wood);
    const cy = base + height * 0.7;
    pane(x, cy, z + 0.105, width * 0.57, height * 0.33, 'front', false);
    box(x + width * 0.31, base + height * 0.43, z + 0.14, 0.075, 0.075, 0.06, '#d1aa6b');
    for (let i = 0; i < 3; i++)
      box(x, base - i * 0.115 - 0.055, z + 0.2 + i * 0.18, width + 0.35, 0.13, 0.37, stone[2 + (i % 2)]);
  }
  function lantern(x, y, z) {
    box(x, y + 0.25, z - 0.12, 0.07, 0.09, 0.28, dark);
    box(x, y + 0.13, z, 0.055, 0.19, 0.055, dark);
    taper(x, y, z, 0.089, 0.105, 0.225, 4, '#ffd174', Math.PI / 4, 1, 1, 0, 0, 'light');
    taper(x, y + 0.137, z, 0.045, 0.17, 0.105, 4, dark, Math.PI / 4);
    taper(x, y - 0.12, z, 0.13, 0.08, 0.055, 4, woodShadow, Math.PI / 4);
  }
  function turret() {
    const x = -2.42,
      z = 1.54,
      r = 0.83,
      count = 8,
      turn = Math.PI / count;
    const block = '#b9ad91',
      cornice = '#d9c4a1',
      copper = '#466c71';
    taper(x, 1.96, z, r, r * 1.1, 3.92, count, block, turn);
    for (const y of [0.2, 0.76, 2.63, 3.93]) taper(x, y, z, r * 1.12, r * 1.13, 0.12, count, cornice, turn);
    taper(x, 4.06, z, r * 1.05, r * 1.13, 0.18, count, '#897c66', turn);
    // Round-headed glazed openings are built on each facet of the octagonal stair tower.
    for (let i = 0; i < count; i++) {
      const a = (i * Math.PI * 2) / count,
        tx = Math.cos(a),
        tz = -Math.sin(a),
        nx = Math.sin(a),
        nz = Math.cos(a);
      const pt = (u, y, depth) => [x + tx * u + nx * depth, y, z + tz * u + nz * depth];
      const depth = r * 0.95,
        half = 0.22,
        spring = 3.44,
        sill = 2.83;
      quad(
        pt(-half, sill, depth),
        pt(half, sill, depth),
        pt(half, spring, depth),
        pt(-half, spring, depth),
        glass[i % 5],
        'light',
      );
      for (let j = 0; j < 8; j++) {
        const b = (j * Math.PI) / 8,
          c = ((j + 1) * Math.PI) / 8;
        const arc = (a, r, d) => pt(Math.cos(a) * r, spring + Math.sin(a) * r, d);
        tri(pt(0, spring, depth), arc(b, half, depth), arc(c, half, depth), glass[i % 5], 'light');
        quad(
          arc(b, half, depth + 0.018),
          arc(b, half + 0.072, depth + 0.018),
          arc(c, half + 0.072, depth + 0.018),
          arc(c, half, depth + 0.018),
          j % 2 ? cornice : '#cfb995',
        );
      }
      for (const sign of [-1, 1])
        beam(
          pt(sign * (half + 0.025), sill, depth + 0.018),
          pt(sign * (half + 0.025), spring, depth + 0.018),
          0.055,
          cornice,
        );
      beam(pt(0, sill, depth + 0.025), pt(0, spring + half, depth + 0.025), 0.034, wood);
      beam(pt(-half, spring - 0.07, depth + 0.025), pt(half, spring - 0.07, depth + 0.025), 0.034, wood);
    }
    taper(x, 4.23, z, 0.83, 1.01, 0.2, count, '#647e7b', turn);
    taper(x, 4.66, z, 0.39, 0.83, 0.67, count, copper, turn);
    taper(x, 5.14, z, 0.12, 0.39, 0.29, count, '#63877f', turn);
    taper(x, 5.44, z, 0.03, 0.12, 0.34, count, copper, turn);
    taper(x, 5.69, z, 0.012, 0.025, 0.17, 6, endGrain);
    p.rock(x, 5.65, z, 0.074, 0.087, 0.074, '#b79a64');
  }
  function glassWorkshop() {
    const left = w / 2 - 0.1,
      right = w / 2 + 1.49,
      back = -1.11,
      front = 2.2;
    const upper = (x) => 2.33 + ((right - x) / (right - left)) * 0.98;
    box(
      (left + right) / 2,
      0.22,
      (front + back) / 2,
      right - left + 0.16,
      0.44,
      front - back + 0.19,
      '#997c64',
    );
    box((left + right) / 2, 0.47, (front + back) / 2, right - left, 0.08, front - back, '#a88962');
    const mullion = '#556b62',
      cream = '#c9ba8b';
    for (let i = 0; i < 5; i++) {
      const a = back + ((front - back) * i) / 5,
        b = back + ((front - back) * (i + 1)) / 5;
      quad(
        [right, 0.53, a],
        [right, upper(right), a],
        [right, upper(right), b],
        [right, 0.53, b],
        i % 2 ? '#c0bc80' : '#8fa88a',
        'glass',
      );
      for (let j = 0; j < 2; j++) {
        const x = left + ((right - left) * j) / 2,
          xx = left + ((right - left) * (j + 1)) / 2;
        quad(
          [x, upper(x), a],
          [xx, upper(xx), a],
          [xx, upper(xx), b],
          [x, upper(x), b],
          (j + i) % 2 ? '#aac4af' : '#809f98',
          'glass',
        );
      }
    }
    for (const z of [back, front])
      for (let i = 0; i < 3; i++) {
        const x = left + ((right - left) * i) / 3,
          xx = left + ((right - left) * (i + 1)) / 3;
        quad(
          [x, 0.53, z],
          [x, upper(x), z],
          [xx, upper(xx), z],
          [xx, 0.53, z],
          i % 2 ? '#d7b67b' : '#d1c18a',
          'glass',
        );
      }
    for (let i = 0; i <= 5; i++) {
      const z = back + ((front - back) * i) / 5;
      beam([right, 0.47, z], [right, upper(right) + 0.03, z], 0.061, mullion);
      beam([left, upper(left) + 0.02, z], [right + 0.035, upper(right) + 0.02, z], 0.062, mullion);
    }
    for (const z of [front, back]) {
      for (let i = 0; i <= 3; i++) {
        const x = left + ((right - left) * i) / 3;
        beam([x, 0.46, z], [x, upper(x), z], 0.073, mullion);
      }
      for (const y of [0.55, 1.14, 1.93]) beam([left, y, z], [right, y, z], 0.06, mullion);
      beam([left, upper(left), z], [right, upper(right), z], 0.081, cream);
    }
    for (const frac of [0, 0.5, 1]) {
      const x = left + (right - left) * frac;
      beam([x, upper(x) + 0.025, back], [x, upper(x) + 0.025, front], 0.071, mullion);
    }
    for (const y of [0.54, 1.14, 1.93, upper(right)])
      beam([right, y, front], [right, y, back], 0.06, mullion);
    box(left + 0.62, 1.01, 0.54, 0.92, 0.12, 2.27, '#ad8c61');
    for (const z of [-0.17, 0.68, 1.34]) {
      taper(left + 0.65, 1.18, z, 0.18, 0.12, 0.28, 7, '#b98158');
      p.rock(left + 0.65, 1.46, z, 0.25, 0.26, 0.23, '#7f915d');
    }
    for (const z of [-0.44, 0.73, 1.7]) {
      beam([left + 0.58, 2.67, z], [left + 0.58, 2.42, z], 0.025, mullion);
      taper(left + 0.58, 2.36, z, 0.094, 0.13, 0.14, 6, '#ffd17c', 0, 1, 1, 0, 0, 'light');
    }
  }
  function brickFlue() {
    const x = 1.19,
      z = -0.54,
      top = eaves + rise + 1.36;
    box(x, top - 1.28, z, 0.43, 2.56, 0.5, '#9e6751');
    for (let i = 0; i < 12; i++) {
      const y = top - 0.13 - i * 0.18;
      box(x, y, z + 0.252, 0.43, 0.027, 0.014, '#c29e80');
      box(x + 0.218, y, z, 0.014, 0.027, 0.5, '#bb997e');
      box(x + (i % 2 ? 0.11 : -0.07), y + 0.084, z + 0.255, 0.022, 0.15, 0.012, '#c29e80');
    }
    box(x, top - 0.08, z, 0.54, 0.2, 0.6, '#936653');
    for (const sx of [-0.14, 0.14]) {
      taper(x + sx, top + 0.18, z, 0.11, 0.13, 0.36, 8, '#ab795c');
      taper(x + sx, top + 0.37, z, 0.137, 0.137, 0.07, 8, '#c7956c');
      taper(x + sx, top + 0.409, z, 0.085, 0.085, 0.012, 8, '#3c3f3a');
    }
  }

  box(0, base / 2 - 0.07, 0, w + 0.24, base + 0.14, d + 0.22, stone[1]);
  for (let j = 0; j < 2; j++) {
    const step = 0.46;
    for (let x = -w / 2 - 0.09 - ((j % 2) * step) / 2; x < w / 2 + 0.08; x += step) {
      const start = Math.max(x, -w / 2 - 0.09),
        end = Math.min(x + step - 0.024, w / 2 + 0.09);
      if (end > start)
        box((start + end) / 2, 0.04 + j * 0.16, front + 0.125, end - start, 0.14, 0.065, choose(stone));
    }
  }
  box(0, base + h / 2, 0, w, h, d, s.wall);
  // Exposed half-timbering wraps each side, including the elevations seen when orbiting.
  for (const sign of [-1, 1]) {
    for (let i = 0; i <= 4; i++)
      box(-w / 2 + (i * w) / 4, base + h / 2, sign * (front + 0.025), 0.105, h + 0.03, 0.1, wood);
    for (const y of [base + 0.1, base + h * 0.57, eaves - 0.05])
      box(0, y, sign * (front + 0.04), w + 0.13, 0.11, 0.12, wood);
    for (let i = 0; i <= 2; i++)
      box(sign * (w / 2 + 0.03), base + h / 2, -d / 2 + (i * d) / 2, 0.1, h + 0.03, 0.11, wood);
    for (const y of [base + 0.1, base + h * 0.57, eaves - 0.05])
      box(sign * (w / 2 + 0.04), y, 0, 0.12, 0.11, d + 0.12, wood);
    for (const side of [-1, 1]) {
      const sideX = (side * w) / 2;
      tri([sideX, eaves, -front], [sideX, eaves, front], [sideX, eaves + rise * 0.91, 0], s.wall);
      beam([sideX, eaves, 0], [sideX, eaves + rise * 0.9, 0], 0.1, wood);
    }
  }
  tileRoof(0, eaves + 0.025, 0, w + 0.58, d + 0.65, rise);
  pane(w / 2 + 0.09, base + h * 0.54, d * 0.25, 0.62, h * 0.44, 'right', false);
  pane(w / 2 + 0.09, base + h * 0.54, -d * 0.25, 0.58, h * 0.44, 'right', false);
  pane(-w / 2 - 0.09, base + h * 0.52, 0, 0.8, h * 0.48, 'left', true);
  for (const x of [-w * 0.27, w * 0.27])
    pane(x, base + h * 0.56, -front - 0.07, 0.66, h * 0.45, 'back', false);

  if (name === 'library') {
    // A projecting gabled reading room and a pair of high clerestory dormers.
    const wingWidth = 1.71,
      wingW = 2.0,
      wingZ = front + 0.14;
    box(-0.53, base + h * 0.47, wingZ, wingWidth, h * 0.94, 0.93, s.wall);
    for (const x of [-0.53 - wingWidth / 2, -0.53 + wingWidth / 2])
      box(x, base + h * 0.47, wingZ + 0.46, 0.1, h * 0.95, 0.1, wood);
    tileRoof(-0.53, eaves - 0.12, wingZ - 0.22, 1.84, wingW, 1.12, true);
    tri(
      [-1.4, eaves - 0.12, wingZ + 0.51],
      [0.34, eaves - 0.12, wingZ + 0.51],
      [-0.53, eaves + 0.91, wingZ + 0.51],
      s.wall,
    );
    pane(-0.53, eaves + 0.2, wingZ + 0.58, 0.44, 0.39, 'front');
    door(-0.53, wingZ + 0.49, 0.81, 1.8);
    lantern(0.1, 1.84, wingZ + 0.74);
    for (const x of [-w * 0.365, w * 0.29])
      pane(x, base + h * 0.53, front + 0.075, 0.83, 1.12, 'front', true);
    const dormerX = 1.29,
      dormerZ = 0.83,
      y = eaves + 0.63;
    box(dormerX, y + 0.24, dormerZ, 0.86, 0.54, 0.72, '#c5b18b');
    pane(dormerX, y + 0.25, dormerZ + 0.37, 0.55, 0.39);
    tileRoof(dormerX, y + 0.52, dormerZ, 1.02, 1.08, 0.56, true);
    turret();
    chimney(-1.1, -0.57, eaves + rise + 0.31);
    box(1.47, 0.56, front + 0.55, 1.12, 0.11, 0.34, endGrain);
    for (const x of [1.08, 1.85]) box(x, 0.31, front + 0.55, 0.09, 0.48, 0.23, wood);
  } else if (name === 'studio') {
    for (const x of [-1.24, -0.23]) pane(x, 1.68, front + 0.08, 0.76, 1.13, 'front', false);
    door(1.23, front + 0.09, 0.72, 1.65);
    lantern(1.82, 1.73, front + 0.32);
    // A raised copper-roofed lookout above the workroom.
    const cx = -1.1,
      cz = -0.48,
      cy = eaves + 1.18;
    box(cx, cy + 0.37, cz, 0.91, 0.74, 0.92, wood);
    pane(cx, cy + 0.39, cz + 0.49, 0.64, 0.47, 'front');
    pane(cx + 0.47, cy + 0.39, cz, 0.58, 0.47, 'right');
    taper(cx, cy + 1.06, cz, 0, 0.96, 0.67, 4, '#5b7772', Math.PI / 4);
    taper(cx, cy + 1.56, cz, 0.022, 0.043, 0.38, 6, endGrain);
    // Flush glazing above the drafting tables breaks the copper roof into a distinct studio silhouette.
    const roofAt = (z) => eaves + 0.025 + rise * (1 - z / ((d + 0.65) / 2)) + 0.075;
    for (let i = 0; i < 3; i++)
      for (let j = 0; j < 2; j++) {
        const x = -1.72 + i * 0.48,
          z = 0.37 + j * 0.47,
          xx = x + 0.46,
          zz = z + 0.45;
        quad(
          [x, roofAt(z), z],
          [xx, roofAt(z), z],
          [xx, roofAt(zz), zz],
          [x, roofAt(zz), zz],
          j ? '#96a9a0' : '#829a96',
        );
      }
    for (let i = 0; i <= 3; i++) {
      const x = -1.73 + i * 0.48;
      beam([x, roofAt(0.35) + 0.022, 0.35], [x, roofAt(1.3) + 0.022, 1.3], 0.056, '#61766c');
    }
    for (const zz of [0.35, 0.82, 1.3])
      beam([-1.77, roofAt(zz) + 0.025, zz], [-0.25, roofAt(zz) + 0.025, zz], 0.063, '#6c7f73');
    glassWorkshop();
    brickFlue();
    for (let i = 0; i < 3; i++)
      box(
        -1.1 + i * 0.33,
        0.65,
        front + 0.52,
        0.27,
        0.55,
        0.42,
        i === 1 ? '#9e7653' : '#a38862',
        0,
        0.13 * i,
      );
  } else {
    pane(-0.82, 1.31, front + 0.07, 0.73, 0.78, 'front', true);
    door(0.53, front + 0.08, 0.69, 1.39);
    lantern(1.15, 1.52, front + 0.3);
    const porchZ = front + 0.57,
      porchFront = front + 1.14;
    for (let i = 0; i < 16; i++)
      box(-1.07 + i * 0.172, 0.26, porchZ, 0.16, 0.15, 1.21, i % 3 === 0 ? '#b29568' : endGrain);
    for (const x of [-1.08, 1.51]) {
      box(x, 1.02, porchFront, 0.118, 1.54, 0.118, '#b39567');
      box(x, 0.43, porchFront, 0.19, 0.29, 0.19, '#c4ae83');
      beam([x, 1.3, porchFront], [x + Math.sign(-x) * 0.36, 1.72, porchFront], 0.081, endGrain);
    }
    for (let i = 0; i < 12; i++) {
      const x = -1.13 + i * 0.24;
      box(x, 1.88, porchZ, 0.244, 0.106, 1.42, i % 4 === 0 ? '#a9a580' : '#709080', 0.19);
      taper(x, 1.72, porchFront + 0.11, 0.13, 0.112, 0.1, 6, i % 4 === 0 ? '#c1b894' : '#86a18d');
    }
    box(0.17, 1.76, porchFront - 0.005, 2.72, 0.105, 0.11, wood);
    for (const x of [-1.04, -0.76, -0.48, -0.2]) box(x, 0.52, porchFront, 0.06, 0.44, 0.06, '#b8986d');
    box(-0.6, 0.76, porchFront, 1.0, 0.081, 0.081, endGrain);
    box(-0.61, 0.54, porchZ, 0.5, 0.075, 0.45, '#aa8457');
    box(-0.61, 0.74, porchZ - 0.2, 0.5, 0.39, 0.06, '#b08e63', -0.12);
    for (const x of [-0.79, -0.44])
      for (const z of [-0.15, 0.15]) box(x, 0.39, porchZ + z, 0.06, 0.25, 0.06, wood);
    for (let i = 0; i < 2; i++)
      box(0.55, 0.13 - i * 0.09, porchFront + 0.15 + i * 0.15, 0.94, 0.1, 0.31, stone[1 + i]);
    chimney(-1.05, -0.18, eaves + rise + 0.36);
    for (let i = 0; i < 5; i++) {
      const x = -1.2 + i * 0.15;
      taper(x, 0.66, front + 0.32, 0.093, 0.059, 0.16, 6, '#a96c50');
      p.rock(x, 0.83, front + 0.32, 0.135, 0.15, 0.105, i % 2 ? '#8b9a58' : '#ad8d5a');
    }
  }
  p.finish();
  return group;
}
export function makeBuildings(T) {
  return Object.fromEntries(Object.entries(specs).map(([name, s]) => [name, buildHouse(T, name, s)]));
}

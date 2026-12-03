import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const TAU = Math.PI * 2;
const V = (x, y, z) => new THREE.Vector3(x, y, z);

function randomSource(seed) {
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}

function paintedTexture(width, height, draw) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  draw(canvas.getContext('2d'), width, height);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
}

function woodGrain() {
  return paintedTexture(256, 160, (ctx, w, h) => {
    const random = randomSource(48);
    ctx.fillStyle = '#ead7b8';
    ctx.fillRect(0, 0, w, h);
    for (let i = 0; i < 270; i++) {
      const y = random() * h;
      ctx.strokeStyle = random() > 0.28 ? 'rgba(86,53,35,.21)' : 'rgba(255,255,245,.27)';
      ctx.lineWidth = 0.35 + random() * 1.2;
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.bezierCurveTo(w * 0.28, y - random() * 9, w * 0.72, y + random() * 8, w, y - 1);
      ctx.stroke();
    }
  });
}

function harborView() {
  return paintedTexture(2048, 768, (ctx, w, h) => {
    const random = randomSource(13);
    const horizon = h * 0.55;
    const sky = ctx.createLinearGradient(0, 0, 0, horizon);
    sky.addColorStop(0, '#203950');
    sky.addColorStop(0.55, '#73939f');
    sky.addColorStop(1, '#deb296');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, w, horizon + 1);
    const glow = ctx.createRadialGradient(w * 0.565, h * 0.36, 0, w * 0.565, h * 0.36, h * 0.45);
    glow.addColorStop(0, '#fce1a675');
    glow.addColorStop(1, '#fce1a600');
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, w, horizon + 1);
    ctx.fillStyle = '#fff1c8';
    ctx.beginPath();
    ctx.arc(w * 0.565, h * 0.36, h * 0.033, 0, TAU);
    ctx.fill();
    for (let layer = 0; layer < 2; layer++) {
      ctx.fillStyle = layer ? '#526f78' : '#80949a';
      ctx.beginPath();
      ctx.moveTo(0, horizon);
      for (let x = 0; x <= w; x += 12) {
        const ridge = Math.max(0, Math.sin(x * 0.006 + layer * 3) + 0.6 * Math.cos(x * 0.014 + layer));
        ctx.lineTo(x, horizon - 8 - ridge * (32 - layer * 13) - random() * 3);
      }
      ctx.lineTo(w, horizon + 3);
      ctx.lineTo(0, horizon + 3);
      ctx.fill();
    }
    const sea = ctx.createLinearGradient(0, horizon, 0, h);
    sea.addColorStop(0, '#82a6ab');
    sea.addColorStop(1, '#294e62');
    ctx.fillStyle = sea;
    ctx.fillRect(0, horizon, w, h - horizon);
    for (let i = 0; i < 2600; i++) {
      const x = random() * w;
      const y = horizon + random() * (h - horizon);
      ctx.fillStyle = Math.abs(x / w - 0.565) < 0.09 * ((y - horizon) / h + 0.28) ? '#ffe6b886' : '#c0d8d633';
      ctx.fillRect(x, y, 1 + random() * (1 + (y - horizon) * 0.22), 0.5 + random() * 1.6);
    }
  });
}

function paperTexture(type) {
  return paintedTexture(384, 280, (ctx, w, h) => {
    const blue = type === 'plan';
    const random = randomSource(blue ? 74 : 7);
    ctx.fillStyle = blue ? '#457482' : '#dbcbb0';
    ctx.fillRect(0, 0, w, h);
    if (!blue) {
      for (let row = 0; row < 13; row++) {
        ctx.fillStyle = 'rgba(69,64,57,.58)';
        ctx.fillRect(28, 28 + row * 17, w * (0.4 + random() * 0.45), 2);
      }
      return;
    }
    ctx.lineWidth = 1;
    ctx.strokeStyle = '#d1e2d83b';
    for (let x = 0; x < w; x += 18) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, h);
      ctx.stroke();
    }
    for (let y = 0; y < h; y += 18) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(w, y);
      ctx.stroke();
    }
    ctx.strokeStyle = '#eee8c9';
    ctx.lineWidth = 3;
    ctx.strokeRect(34, 37, 175, 116);
    ctx.strokeRect(48, 51, 68, 88);
    ctx.strokeRect(125, 51, 69, 40);
    ctx.strokeRect(125, 102, 69, 36);
    ctx.beginPath();
    ctx.moveTo(240, 117);
    ctx.lineTo(285, 70);
    ctx.lineTo(344, 117);
    ctx.lineTo(240, 117);
    ctx.moveTo(249, 117);
    ctx.lineTo(249, 163);
    ctx.lineTo(336, 163);
    ctx.lineTo(336, 117);
    ctx.stroke();
    ctx.lineWidth = 1.3;
    ctx.strokeRect(15, 14, w - 30, h - 28);
    for (let i = 0; i < 5; i++) {
      ctx.fillStyle = '#eee8c9bc';
      ctx.fillRect(34, 181 + i * 11, 50 + random() * 102, 2);
    }
  });
}

function coastalPrint(dark) {
  return paintedTexture(360, 480, (ctx, w, h) => {
    const bg = dark ? '#2d494c' : '#bca982';
    const ink = dark ? '#d5b988' : '#41666c';
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = ink;
    ctx.fillStyle = ink;
    ctx.lineWidth = 2;
    ctx.strokeRect(17, 17, w - 34, h - 34);
    ctx.font = '18px Georgia';
    ctx.fillText(dark ? 'TIDAL ATLAS' : 'COASTAL SURVEY', 32, 53);
    const random = randomSource(dark ? 172 : 419);
    for (let contour = 0; contour < 9; contour++) {
      ctx.beginPath();
      for (let i = 0; i <= 180; i++) {
        const a = (i * TAU) / 180;
        const r =
          (1 - contour / 13) *
          (78 + Math.sin(a * 3 + 0.7) * 17 + Math.cos(a * 5 - 1) * 10 + Math.sin(a * 9) * 5);
        const x = 170 + Math.cos(a) * r;
        const y = 237 + Math.sin(a) * r * 1.49;
        if (!i) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();
    }
    ctx.lineWidth = 1;
    for (let i = 0; i < 40; i++) {
      const x = 33 + random() * 293,
        y = 82 + random() * 306;
      if (Math.abs(x - 170) < 106 && Math.abs(y - 237) < 132) continue;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.quadraticCurveTo(x + 5, y - 4, x + 10, y);
      ctx.stroke();
    }
    ctx.beginPath();
    ctx.arc(282, 93, 21, 0, TAU);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(282, 63);
    ctx.lineTo(283, 120);
    ctx.moveTo(250, 93);
    ctx.lineTo(311, 93);
    ctx.stroke();
    ctx.fillRect(31, 411, 110, 2);
    ctx.fillRect(31, 421, 78, 2);
    ctx.fillRect(31, 430, 91, 2);
  });
}
function rugWeave() {
  return paintedTexture(660, 360, (ctx, w, h) => {
    const random = randomSource(214);
    ctx.fillStyle = '#decdb3';
    ctx.fillRect(0, 0, w, h);
    for (let row = 0; row < 7; row++)
      for (let col = 0; col < 12; col++) {
        const x = 32 + col * 54 + (row % 2) * 23,
          y = 27 + row * 51;
        ctx.strokeStyle = '#8f76634c';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(x - 7, y);
        ctx.lineTo(x, y - 5);
        ctx.lineTo(x + 7, y);
        ctx.lineTo(x, y + 5);
        ctx.closePath();
        ctx.stroke();
      }
    for (let i = 0; i < 6400; i++) {
      ctx.fillStyle = random() > 0.5 ? '#453b2e18' : '#ffffff21';
      ctx.fillRect(random() * w, random() * h, 2 + random() * 3, 0.7);
    }
  });
}

function buildRoom(place) {
  const root = new THREE.Group();
  const random = randomSource({ library: 47, studio: 123, cottage: 53 }[place]);
  const maps = [
    woodGrain(),
    harborView(),
    paperTexture('plan'),
    paperTexture('page'),
    coastalPrint(true),
    coastalPrint(false),
    rugWeave(),
  ];
  const material = (color, options = {}) =>
    new THREE.MeshStandardMaterial({ color, roughness: 0.77, ...options });
  const wood = (color) => material(color, { map: maps[0] });
  const oak = wood('#946d50'),
    lightOak = wood('#c6a478'),
    darkWood = wood('#604936');
  const walnut = wood('#71513d'),
    trim = wood('#796044'),
    cream = material('#d5c4a7');
  const brass = material('#c19854', { metalness: 0.63, roughness: 0.38 });
  const iron = material('#394246', { metalness: 0.44, roughness: 0.54 });
  const leaf = material('#637a57'),
    darkLeaf = material('#405c4e'),
    clay = material('#ae7251');
  const wall = material({ library: '#42545b', studio: '#68716d', cottage: '#526b6c' }[place]);
  const panels = material({ library: '#34423c', studio: '#4a5149', cottage: '#354e4d' }[place]);
  const lampShade = material('#cbac76', { emissive: '#ffb65e', emissiveIntensity: 0.46 });
  const lampBulb = material('#ffe2ac', { emissive: '#ffca7d', emissiveIntensity: 2.6 });
  const page = material('#ffffff', { map: maps[3] }),
    blueprint = material('#ffffff', { map: maps[2] });
  const chart = material('#ffffff', { map: maps[4] }),
    print = material('#ffffff', { map: maps[5] });
  const anchor = {};
  const lightLocations = [];
  let recordDeck;

  const cube = new THREE.BoxGeometry(1, 1, 1);
  function group(parent, x = 0, y = 0, z = 0, action) {
    const g = new THREE.Group();
    g.position.set(x, y, z);
    if (action) g.userData.action = action;
    parent.add(g);
    return g;
  }
  function mesh(parent, geometry, mat, x, y, z) {
    const m = new THREE.Mesh(geometry, mat);
    m.position.set(x, y, z);
    parent.add(m);
    return m;
  }
  function box(parent, x, y, z, w, h, d, mat) {
    const m = mesh(parent, cube, mat, x, y, z);
    m.scale.set(w, h, d);
    return m;
  }
  function rounded(parent, x, y, z, w, h, d, mat, radius = 0.07) {
    return mesh(parent, new RoundedBoxGeometry(w, h, d, 2, radius), mat, x, y, z);
  }
  function cylinder(parent, x, y, z, top, bottom, height, mat, sides = 20) {
    return mesh(parent, new THREE.CylinderGeometry(top, bottom, height, sides), mat, x, y, z);
  }
  function ball(parent, x, y, z, sx, sy, sz, mat) {
    const m = mesh(parent, new THREE.SphereGeometry(1, 16, 12), mat, x, y, z);
    m.scale.set(sx, sy, sz);
    return m;
  }
  function rod(parent, from, to, radius, mat) {
    const dir = to.clone().sub(from);
    const pos = from.clone().add(to).multiplyScalar(0.5);
    const m = cylinder(parent, pos.x, pos.y, pos.z, radius, radius, dir.length(), mat, 10);
    m.quaternion.setFromUnitVectors(V(0, 1, 0), dir.normalize());
    return m;
  }
  function setAnchor(name, parent, x, y, z) {
    parent.updateWorldMatrix(true, false);
    anchor[name] = parent.localToWorld(V(x, y, z));
  }
  function lampAt(parent, x, surface, z, scale = 1, interactive = true) {
    const g = group(parent, x, surface, z, interactive ? 'light' : undefined);
    g.scale.setScalar(scale);
    cylinder(g, 0, 0.04, 0, 0.24, 0.29, 0.08, brass);
    cylinder(g, 0, 0.31, 0, 0.038, 0.05, 0.52, brass);
    ball(g, 0, 0.26, 0, 0.1, 0.15, 0.1, brass);
    cylinder(g, 0, 0.71, 0, 0.18, 0.4, 0.43, lampShade, 32);
    cylinder(g, 0, 0.499, 0, 0.392, 0.392, 0.012, lampBulb, 32);
    for (let i = 0; i < 16; i++) {
      const angle = (i * TAU) / 16;
      rod(
        g,
        V(Math.cos(angle) * 0.4, 0.5, Math.sin(angle) * 0.4),
        V(Math.cos(angle) * 0.18, 0.925, Math.sin(angle) * 0.18),
        0.005,
        brass,
      );
    }
    ball(g, 0, 0.954, 0, 0.04, 0.045, 0.04, brass);
    g.updateWorldMatrix(true, false);
    lightLocations.push(g.localToWorld(V(0, 0.58, 0.28)));
    if (interactive) setAnchor('light', g, 0, 0.9, 0);
  }
  function plant(parent, x, z, size = 1, y = 0) {
    const g = group(parent, x, y, z);
    g.scale.setScalar(size);
    cylinder(g, 0, 0.28, 0, 0.34, 0.24, 0.55, clay);
    cylinder(g, 0, 0.55, 0, 0.35, 0.34, 0.07, clay);
    for (let i = 0; i < 12; i++) {
      const a = i * 2.4;
      const reach = 0.25 + random() * 0.29;
      const high = 0.85 + random() * 0.65;
      const end = V(Math.sin(a) * reach, high, Math.cos(a) * reach);
      rod(g, V(0, 0.53, 0), end, 0.013, darkLeaf);
      const l = ball(g, end.x, end.y, end.z, 0.1, 0.26, 0.036, i % 3 ? leaf : darkLeaf);
      l.rotation.y = a;
      l.rotation.z = Math.sin(a) * 0.67;
    }
  }
  function table(parent, w, d, h, top = oak) {
    rounded(parent, 0, h - 0.07, 0, w, 0.14, d, top, 0.035);
    for (const x of [-1, 1])
      for (const z of [-1, 1]) {
        box(parent, x * (w / 2 - 0.17), (h - 0.14) / 2, z * (d / 2 - 0.14), 0.14, h - 0.14, 0.14, darkWood);
      }
    box(parent, 0, h - 0.22, d / 2 - 0.17, w - 0.27, 0.21, 0.095, walnut);
  }
  function framed(parent, x, y, z, w, h, mat) {
    box(parent, x, y, z, w + 0.12, h + 0.12, 0.095, trim);
    box(parent, x, y, z + 0.055, w, h, 0.025, mat);
  }

  const back = -4.8,
    width = 5.4,
    height = 4.85;
  const windowX = place === 'cottage' ? 1.85 : 0.6;
  const windowW = place === 'studio' ? 3.45 : 3.1;
  const lower = 1.28,
    upper = 4;
  function backPanel(left, right, bottom, top) {
    box(root, (left + right) / 2, (top + bottom) / 2, back, right - left, top - bottom, 0.18, wall);
  }
  const leftEdge = windowX - windowW / 2,
    rightEdge = windowX + windowW / 2;
  backPanel(-width, leftEdge, 0, height);
  backPanel(rightEdge, width, 0, height);
  backPanel(leftEdge, rightEdge, 0, lower);
  backPanel(leftEdge, rightEdge, upper, height);
  for (const side of [-1, 1]) {
    box(root, side * width, height / 2, 1.6, 0.2, height, 12.8, wall);
    box(root, side * (width - 0.12), 0.57, 1.6, 0.1, 1.13, 12.8, panels);
    box(root, side * (width - 0.14), 1.14, 1.6, 0.15, 0.075, 12.8, trim);
  }
  box(root, 0, 0.56, back + 0.12, 10.8, 1.12, 0.1, panels);
  for (let x = -5; x <= 5; x += 0.65) box(root, x, 0.56, back + 0.19, 0.038, 1.1, 0.025, trim);
  box(root, 0, 1.14, back + 0.15, 10.78, 0.075, 0.14, trim);
  box(root, 0, 0.11, back + 0.15, 10.78, 0.19, 0.15, walnut);
  const floors = ['#9c8061', '#897052', '#ac8b66', '#977758', '#b29270'].map(wood);
  for (let row = 0; row < 36; row++) {
    const z = back + row * 0.36;
    const divide = ((row % 3) - 1) * 2.1;
    box(
      root,
      (-width + divide) / 2,
      -0.04,
      z,
      width + divide - 0.015,
      0.075,
      0.353,
      floors[row % floors.length],
    );
    box(
      root,
      (width + divide) / 2,
      -0.04,
      z,
      width - divide - 0.015,
      0.075,
      0.353,
      floors[(row + 3) % floors.length],
    );
  }
  box(root, 0, height + 0.08, 1.3, width * 2 + 0.2, 0.19, 12.8, darkWood);
  for (let z = back; z < 8; z += 1.6) box(root, 0, height - 0.08, z, width * 2, 0.2, 0.19, trim);
  for (const x of [-3.8, 3.8]) box(root, x, height - 0.22, 1, 0.24, 0.25, 12.1, darkWood);

  const frameZ = back + 0.13;
  for (const x of [leftEdge, rightEdge])
    box(root, x, (upper + lower) / 2, frameZ, 0.13, upper - lower + 0.16, 0.21, lightOak);
  for (const y of [lower, upper]) box(root, windowX, y, frameZ, windowW + 0.2, 0.13, 0.22, lightOak);
  box(root, windowX, lower - 0.08, frameZ + 0.12, windowW + 0.39, 0.11, 0.49, oak);
  for (const frac of [1 / 3, 2 / 3])
    box(root, leftEdge + windowW * frac, (upper + lower) / 2, frameZ, 0.055, upper - lower, 0.085, trim);
  box(root, windowX, upper - 0.7, frameZ, windowW, 0.06, 0.085, trim);
  const vista = new THREE.MeshBasicMaterial({ map: maps[1], toneMapped: false });
  mesh(root, new THREE.PlaneGeometry(35, 12), vista, -0.4, 3.05, -14);

  const rugColor = place === 'library' ? '#875a48' : place === 'studio' ? '#657875' : '#987450';
  const rug = material(rugColor, { map: maps[6], roughness: 1 }),
    rugLine = material('#cdad77'),
    rugDark = material('#465857');
  const rugZ = 0.6;
  box(root, 0, 0.013, rugZ, 7.5, 0.022, 4.2, rug);
  for (const side of [-1, 1]) {
    box(root, side * 3.52, 0.028, rugZ, 0.1, 0.014, 3.85, rugLine);
    box(root, side * 3.4, 0.028, rugZ, 0.035, 0.014, 3.66, rugDark);
    box(root, 0, 0.028, rugZ + side * 1.9, 7.14, 0.014, 0.085, rugLine);
    for (let i = -17; i <= 17; i++)
      box(root, i * 0.208, 0.012, rugZ + side * 2.15, 0.029, 0.014, 0.18, rugLine);
  }
  for (let i = -5; i <= 5; i++) {
    const motif = box(root, i * 0.55, 0.031, rugZ + 1.66, 0.13, 0.009, 0.13, rugDark);
    motif.rotation.y = Math.PI / 4;
  }

  const bookColors = ['#99564b', '#65756c', '#a28152', '#48565c', '#805e53', '#697d83', '#aa8e60'].map((c) =>
    material(c),
  );
  function book(parent, x, y, z, w, h, d, i) {
    const cover = bookColors[i % bookColors.length];
    box(parent, x, y + h / 2, z, w, h, d, cover);
    for (const factor of [0.18, 0.77])
      box(parent, x, y + h * factor, z + d / 2 + 0.003, w * 0.78, 0.015, 0.008, brass);
    if (w > 0.1) box(parent, x, y + h * 0.6, z + d / 2 + 0.004, w * 0.52, h * 0.1, 0.009, cream);
  }
  function shelf(g, w = 3.4, rows = 4) {
    const h = 3.67,
      d = 0.72,
      first = 0.84;
    box(g, 0, h / 2, -0.31, w, h, 0.11, darkWood);
    for (const sign of [-1, 1]) box(g, sign * (w / 2 - 0.05), h / 2, 0, 0.1, h, d, oak);
    box(g, 0, h + 0.04, 0, w + 0.2, 0.18, d + 0.13, oak);
    box(g, 0, 0.39, 0, w - 0.12, 0.76, d, walnut);
    for (const sign of [-1, 1]) {
      box(g, (sign * w) / 4, 0.39, 0.375, w / 2 - 0.15, 0.56, 0.034, oak);
      ball(g, sign * 0.16, 0.43, 0.425, 0.04, 0.04, 0.04, brass);
    }
    for (let row = 0; row < rows; row++) {
      const bottom = first + row * ((h - first) / rows);
      box(g, 0, bottom, 0.01, w, 0.075, d, oak);
      let cursor = -w / 2 + 0.13,
        n = 0;
      while (cursor < w / 2 - 0.2) {
        const bw = 0.08 + random() * 0.09,
          bh = 0.37 + random() * 0.23;
        book(
          g,
          cursor + bw / 2,
          bottom + 0.04,
          0.055 + random() * 0.055,
          bw,
          bh,
          0.35,
          Math.floor(random() * 7),
        );
        cursor += bw + 0.016 + (n++ % 7 === 0 ? 0.063 : 0);
      }
    }
  }
  function chair(parent, x, z, yaw) {
    const g = group(parent, x, 0, z);
    g.rotation.y = yaw;
    for (const xx of [-0.35, 0.35])
      for (const zz of [-0.36, 0.36]) cylinder(g, xx, 0.31, zz, 0.047, 0.038, 0.59, darkWood);
    rounded(g, 0, 0.68, 0, 0.95, 0.21, 0.92, darkLeaf);
    for (const xx of [-0.38, 0.38]) box(g, xx, 1.03, -0.39, 0.072, 0.7, 0.075, oak);
    rounded(g, 0, 1.29, -0.4, 0.85, 0.4, 0.13, oak);
  }

  if (place === 'library') {
    const shelves = group(root, -2.88, 0.02, -4.12, 'bookshelf');
    shelf(shelves, 3.7);
    setAnchor('bookshelf', shelves, -0.28, 2.04, 0.42);
    const desk = group(root, 1.53, 0.02, -0.97, 'note');
    desk.rotation.y = -0.12;
    table(desk, 3.3, 1.45, 1.02);
    const blotter = material('#4d6659');
    rounded(desk, -0.23, 1.045, 0.04, 1.8, 0.035, 0.88, blotter, 0.03);
    const open = group(desk, -0.22, 1.11, 0.08);
    open.rotation.y = 0.13;
    for (const side of [-1, 1]) {
      const leaf = box(open, side * 0.277, 0.005, 0, 0.55, 0.07, 0.72, page);
      leaf.rotation.z = side * -0.075;
    }
    rod(open, V(-0.03, 0.044, -0.35), V(-0.03, 0.044, 0.35), 0.009, brass);
    for (let i = 0; i < 3; i++)
      box(desk, -0.99, 1.08 + i * 0.09, -0.26, 0.58 - i * 0.03, 0.075, 0.39, bookColors[i]);
    lampAt(desk, 1.05, 1.04, -0.18, 1.25);
    setAnchor('note', desk, -0.24, 1.15, 0.2);
    chair(root, 0.77, 0.47, -2.75);
    plant(root, 4.17, -3.47, 1.23);
    framed(root, 3.76, 2.83, -4.66, 1.05, 1.28, chart);
  } else if (place === 'studio') {
    const drafting = group(root, -2.17, 0.025, -1.27, 'palette');
    drafting.rotation.y = 0.13;
    table(drafting, 2.9, 1.28, 0.99, darkWood);
    const board = group(drafting, 0, 1.33, -0.1);
    board.rotation.x = 0.27;
    box(board, 0, 0, 0, 3.02, 0.13, 1.83, lightOak);
    box(board, -0.17, 0.073, 0.02, 2.25, 0.012, 1.42, blueprint);
    for (const x of [-1.18, 0.84]) box(board, x, 0.083, -0.65, 0.16, 0.012, 0.088, cream);
    box(board, 0.18, 0.099, 0.49, 1.55, 0.023, 0.09, brass).rotation.y = -0.21;
    for (let n = 0; n < 3; n++)
      rod(board, V(0.98 + n * 0.058, 0.1, -0.24), V(1.01 + n * 0.058, 0.1, 0.44), 0.015, bookColors[n]);
    setAnchor('palette', drafting, -0.22, 1.46, -0.03);
    const taskLamp = group(drafting, -1.3, 1.18, -0.62, 'light');
    cylinder(taskLamp, 0, 0.04, 0, 0.19, 0.22, 0.08, iron);
    rod(taskLamp, V(0, 0.08, 0), V(-0.25, 0.79, 0), 0.035, brass);
    rod(taskLamp, V(-0.25, 0.79, 0), V(0.16, 1.16, 0.1), 0.034, brass);
    ball(taskLamp, -0.25, 0.79, 0, 0.075, 0.075, 0.075, iron);
    cylinder(taskLamp, 0.16, 1.06, 0.1, 0.09, 0.25, 0.22, lampShade);
    cylinder(taskLamp, 0.16, 0.947, 0.1, 0.24, 0.24, 0.013, lampBulb);
    setAnchor('light', taskLamp, 0.16, 1.11, 0.1);
    taskLamp.updateWorldMatrix(true, false);
    lightLocations.push(taskLamp.localToWorld(V(0.16, 0.87, 0.2)));
    const model = group(root, 2.19, 0.02, -0.94, 'model');
    model.rotation.y = -0.19;
    table(model, 2.75, 1.49, 1.02);
    box(model, 0, 1.07, 0.02, 1.89, 0.1, 1.13, lightOak);
    const house = group(model, -0.03, 1.12, 0.04);
    house.rotation.y = -0.22;
    box(house, 0, 0.36, 0, 1.05, 0.72, 0.7, cream);
    for (const side of [-1, 1]) {
      const roof = box(house, 0, 0.9, side * 0.23, 1.22, 0.065, 0.61, darkWood);
      roof.rotation.x = side * 0.58;
      box(house, side * 0.29, 0.4, 0.359, 0.17, 0.28, 0.03, panels);
    }
    box(house, 0, 0.21, 0.375, 0.17, 0.42, 0.034, walnut);
    for (let i = 0; i < 2; i++) {
      cylinder(model, 0.62 + i * 0.2, 1.24, -0.18, 0.025, 0.025, 0.26, trim);
      mesh(model, new THREE.ConeGeometry(0.135, 0.42, 7), leaf, 0.62 + i * 0.2, 1.47, -0.18);
    }
    setAnchor('model', model, 0.03, 1.78, -0.04);
    framed(root, -2.86, 2.93, -4.66, 1.6, 1.1, blueprint);
    framed(root, 3.61, 2.63, -4.66, 1.14, 1.46, page);
    const drawer = group(root, -3.49, 0.03, -4.08);
    box(drawer, 0, 0.57, 0, 1.75, 1.14, 0.72, walnut);
    for (let i = 0; i < 4; i++) {
      box(drawer, 0, 0.18 + i * 0.26, 0.38, 1.58, 0.21, 0.04, oak);
      for (const x of [-0.44, 0.44]) box(drawer, x, 0.18 + i * 0.26, 0.417, 0.21, 0.035, 0.047, brass);
    }
    plant(root, 4.22, -3.38, 1.03);
    const stool = group(root, -1.93, 0.01, 0.51);
    cylinder(stool, 0, 0.72, 0, 0.39, 0.39, 0.13, oak);
    for (const a of [0, TAU / 3, (TAU * 2) / 3])
      rod(
        stool,
        V(Math.cos(a) * 0.3, 0.04, Math.sin(a) * 0.3),
        V(Math.cos(a) * 0.21, 0.67, Math.sin(a) * 0.21),
        0.05,
        darkWood,
      );
  } else {
    const fabric = material('#718373'),
      pillow = material('#c6a477');
    const sofa = group(root, -0.15, 0.02, -3.0);
    table(sofa, 2.64, 1.05, 0.52, walnut);
    rounded(sofa, 0, 0.66, 0, 2.55, 0.35, 1.08, fabric, 0.15);
    rounded(sofa, 0, 1.03, -0.44, 2.54, 0.92, 0.3, fabric, 0.15);
    for (const x of [-1.23, 1.23]) rounded(sofa, x, 0.87, 0.01, 0.25, 0.57, 1.14, fabric, 0.11);
    const cushion = rounded(sofa, -0.62, 1.02, -0.13, 0.64, 0.57, 0.22, pillow, 0.09);
    cushion.rotation.z = 0.15;
    const cabinet = group(root, -2.84, 0.02, -1.26, 'record');
    cabinet.rotation.y = 0.22;
    table(cabinet, 1.77, 0.91, 1.0, oak);
    box(cabinet, 0, 0.65, 0, 1.67, 0.55, 0.79, walnut);
    for (let i = 0; i < 12; i++) box(cabinet, -0.7 + i * 0.125, 0.65, 0.403, 0.035, 0.47, 0.026, lightOak);
    const player = group(cabinet, 0, 1.03, 0.01);
    rounded(player, 0, 0.07, 0, 1.28, 0.14, 0.7, darkWood, 0.025);
    player.updateWorldMatrix(true, false);
    recordDeck = player.localToWorld(V(-0.12, 0.193, 0.005));
    cylinder(player, -0.12, 0.16, 0.005, 0.27, 0.27, 0.023, iron, 48);
    cylinder(player, -0.12, 0.177, 0.005, 0.08, 0.08, 0.012, clay, 32);
    cylinder(player, -0.12, 0.19, 0.005, 0.016, 0.016, 0.02, brass);
    rod(player, V(0.4, 0.23, -0.22), V(0.15, 0.23, 0.11), 0.023, brass);
    box(player, 0.14, 0.21, 0.12, 0.08, 0.05, 0.07, iron);
    cylinder(player, 0.47, 0.165, 0.22, 0.048, 0.05, 0.045, brass, 12);
    setAnchor('record', cabinet, 0, 1.2, 0.12);
    const tea = group(root, 1.13, 0.02, -0.24, 'tea');
    tea.rotation.y = -0.17;
    table(tea, 2.0, 1.17, 0.67);
    const glaze = material('#a9b7a0', { roughness: 0.3 });
    rounded(tea, 0.1, 0.7, 0.02, 1.13, 0.045, 0.72, darkWood, 0.05);
    ball(tea, 0.19, 0.94, 0.01, 0.23, 0.21, 0.2, glaze);
    cylinder(tea, 0.19, 1.13, 0.01, 0.13, 0.16, 0.045, glaze);
    ball(tea, 0.19, 1.175, 0.01, 0.045, 0.04, 0.045, brass);
    rod(tea, V(-0.01, 0.92, 0.01), V(-0.19, 1.035, 0.01), 0.051, glaze);
    const handle = mesh(tea, new THREE.TorusGeometry(0.145, 0.032, 10, 24), glaze, 0.41, 0.99, 0.01);
    handle.scale.x = 0.7;
    for (const xx of [-0.32, 0.48]) {
      cylinder(tea, xx, 0.796, 0.26, 0.092, 0.069, 0.15, glaze);
      cylinder(tea, xx, 0.87, 0.26, 0.072, 0.072, 0.008, darkWood);
    }
    setAnchor('tea', tea, 0.1, 1.04, 0.07);
    const sidetable = group(root, -2.44, 0.02, -3.48);
    table(sidetable, 1.04, 0.72, 0.82);
    lampAt(sidetable, 0, 0.84, 0, 1.38);
    plant(root, 3.6, -3.55, 1.4);
    framed(root, -3.29, 2.85, -4.65, 1.05, 1.38, print);
  }

  // The near walls are visible as the visitor turns away from the window.
  const leftWall = group(root, -5.22, 0, -0.95);
  leftWall.rotation.y = Math.PI / 2;
  const rightWall = group(root, 5.22, 0, -0.8);
  rightWall.rotation.y = -Math.PI / 2;
  if (place === 'library') {
    const stacks = group(leftWall, -0.6, 0, 0.31, 'bookshelf');
    shelf(stacks, 3.53, 4);
    framed(rightWall, -0.75, 2.82, 0.02, 1.01, 1.28, print);
    framed(rightWall, 0.61, 2.82, 0.02, 0.96, 1.28, chart);
  } else if (place === 'studio') {
    framed(leftWall, 0.6, 2.73, 0.02, 1.32, 1.08, blueprint);
    framed(leftWall, -1.02, 2.73, 0.02, 1.17, 1.08, print);
    const peg = group(rightWall, -0.08, 2.66, 0.03);
    box(peg, 0, 0, 0, 2.48, 1.32, 0.095, oak);
    for (let row = 0; row < 7; row++)
      for (let col = 0; col < 15; col++) {
        box(peg, -1.12 + col * 0.159, -0.51 + row * 0.17, 0.052, 0.024, 0.024, 0.015, darkWood);
      }
    for (let i = 0; i < 4; i++) {
      const x = -0.74 + i * 0.44;
      box(peg, x, 0.13, 0.1, 0.06, 0.55, 0.06, brass);
      box(peg, x, -0.22, 0.11, i % 2 ? 0.24 : 0.1, 0.3, 0.09, i % 2 ? iron : walnut);
    }
    const drafts = group(root, 3.79, 0.01, -2.45);
    cylinder(drafts, 0, 0.35, 0, 0.29, 0.25, 0.68, darkWood);
    for (let i = 0; i < 5; i++) {
      const a = (i * TAU) / 5;
      const roll = cylinder(
        drafts,
        Math.sin(a) * 0.15,
        0.72 + random() * 0.18,
        Math.cos(a) * 0.15,
        0.061,
        0.061,
        0.88,
        cream,
      );
      roll.rotation.z = Math.sin(a) * 0.12;
    }
  } else {
    framed(leftWall, 0, 2.72, 0.03, 1.28, 1.65, chart);
    const ledge = group(rightWall, -0.36, 2.28, 0.23);
    box(ledge, 0, 0, 0, 2.7, 0.1, 0.45, oak);
    for (const x of [-0.87, 0.87]) {
      box(ledge, x, -0.15, -0.1, 0.11, 0.27, 0.1, brass);
      rod(ledge, V(x, -0.34, -0.14), V(x, -0.04, 0.16), 0.035, brass);
    }
    framed(ledge, -0.1, 0.49, -0.12, 0.65, 0.8, print);
    for (let i = 0; i < 3; i++) cylinder(ledge, -0.77 + i * 0.14, 0.17, 0, 0.055, 0.069, 0.24, bookColors[i]);
    plant(ledge, 0.82, 0, 0.44, 0.055);
    const sleeves = group(root, -3.86, 0.04, -0.91);
    sleeves.rotation.y = 0.19;
    box(sleeves, 0, 0.29, 0, 0.66, 0.55, 0.72, oak);
    for (let i = 0; i < 6; i++) {
      const sleeve = box(
        sleeves,
        0,
        0.58,
        -0.2 + i * 0.082,
        0.55,
        0.54,
        0.035,
        i % 3 === 0 ? print : bookColors[i % 7],
      );
      sleeve.rotation.x = -0.18;
    }
  }
  if (place !== 'studio') {
    const fabric = material(place === 'library' ? '#756f55' : '#a7a58b', {
      side: THREE.DoubleSide,
      roughness: 1,
    });
    rod(
      root,
      V(leftEdge - 0.32, upper + 0.18, frameZ + 0.26),
      V(rightEdge + 0.32, upper + 0.18, frameZ + 0.26),
      0.034,
      brass,
    );
    for (const side of [-1, 1]) {
      const curtain = group(root, side < 0 ? leftEdge : rightEdge, lower - 0.28, frameZ + 0.22);
      const h = upper - lower + 0.37;
      const verts = [],
        indices = [];
      for (let j = 0; j <= 12; j++) {
        const v = j / 12;
        for (let i = 0; i <= 30; i++) {
          const u = i / 30,
            breadth = 0.56 - 0.2 * Math.exp(-Math.pow((v - 0.36) / 0.16, 2));
          const x = side * (0.17 - u * breadth);
          verts.push(x, v * h, 0.045 + Math.sin(u * Math.PI * 9) * (0.09 + 0.016 * Math.cos(v * Math.PI)));
          if (j < 12 && i < 30) {
            const n = j * 31 + i;
            indices.push(n, n + 1, n + 31, n + 1, n + 32, n + 31);
          }
        }
      }
      const geom = new THREE.BufferGeometry();
      geom.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3));
      geom.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array((verts.length / 3) * 2), 2));
      geom.setIndex(indices);
      geom.computeVertexNormals();
      mesh(curtain, geom, fabric, 0, 0, 0);
      for (let i = 0; i < 4; i++) {
        const ring = mesh(
          curtain,
          new THREE.TorusGeometry(0.064, 0.012, 8, 18),
          brass,
          side * (0.13 - i * 0.14),
          h + 0.05,
          0.04,
        );
        ring.rotation.y = Math.PI / 2;
      }
      box(curtain, -side * 0.015, h * 0.36, 0.12, 0.37, 0.047, 0.035, brass);
    }
  } else {
    box(root, windowX, upper - 0.06, frameZ + 0.18, windowW + 0.13, 0.15, 0.18, trim);
    for (let i = 0; i < 4; i++)
      box(
        root,
        windowX,
        upper - 0.18 - i * 0.083,
        frameZ + 0.18,
        windowW - 0.06,
        0.032,
        0.14,
        lightOak,
      ).rotation.x = 0.37;
  }
  const hanging = group(root, place === 'studio' ? 2.64 : -1.42, 3.76, -2.71, 'light');
  rod(hanging, V(0, 0.3, 0), V(0, 1.1, 0), 0.018, iron);
  cylinder(hanging, 0, 0.23, 0, 0.055, 0.12, 0.17, brass);
  cylinder(hanging, 0, 0.044, 0, 0.15, 0.4, 0.25, place === 'studio' ? darkLeaf : lampShade, 32);
  cylinder(hanging, 0, -0.084, 0, 0.385, 0.385, 0.012, lampBulb, 32);

  // Static geometry is grouped by material and interaction so a bookshelf full of
  // individual volumes still draws in a small number of calls.
  root.updateMatrixWorld(true);
  const buckets = new Map();
  const originalGeometries = new Set();
  root.traverse((part) => {
    if (!part.isMesh) return;
    let owner = part;
    while (owner && !owner.userData.action) owner = owner.parent;
    const action = owner?.userData.action || '';
    const key = part.material.uuid + action;
    if (!buckets.has(key)) buckets.set(key, { parts: [], mat: part.material, action });
    let geom = part.geometry.clone();
    if (geom.index) {
      const expanded = geom.toNonIndexed();
      geom.dispose();
      geom = expanded;
    }
    geom.applyMatrix4(part.matrixWorld);
    buckets.get(key).parts.push(geom);
    originalGeometries.add(part.geometry);
  });
  const room = new THREE.Group();
  for (const { parts, mat, action } of buckets.values()) {
    const merged = new THREE.Mesh(mergeGeometries(parts), mat);
    merged.castShadow = !mat.isMeshBasicMaterial;
    merged.receiveShadow = !mat.isMeshBasicMaterial;
    if (action) merged.userData.action = action;
    room.add(merged);
    parts.forEach((g) => g.dispose());
  }
  originalGeometries.forEach((g) => g.dispose());
  return { room, anchor, lightLocations, lampShade, lampBulb, maps, recordDeck };
}

export function createRoomScene({ host, place, lit, activate, project, onLost }) {
  const renderer = new THREE.WebGLRenderer({
    antialias: true,
    alpha: false,
    powerPreference: 'high-performance',
  });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.65));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.shadowMap.autoUpdate = false;
  renderer.shadowMap.needsUpdate = true;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.12;
  const canvas = renderer.domElement;
  canvas.className = 'room-canvas';
  canvas.tabIndex = 0;
  canvas.setAttribute('aria-label', '三维室内场景。可拖动或使用方向键环顾，Home 键恢复视角。');
  const scene = new THREE.Scene();
  scene.background = new THREE.Color('#54636b');
  const { room, anchor, lightLocations, lampShade, lampBulb, maps, recordDeck } = buildRoom(place);
  scene.add(room);
  let record,
    playing = false,
    frame = 0,
    previousTime = 0;
  if (recordDeck) {
    const groove = paintedTexture(256, 256, (ctx) => {
      const mid = 128;
      ctx.fillStyle = '#1c242a';
      ctx.fillRect(0, 0, 256, 256);
      for (let r = 44; r < 126; r += 3) {
        ctx.strokeStyle = r % 2 ? '#3f4a4d' : '#303a3f';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.arc(mid, mid, r, 0, TAU);
        ctx.stroke();
      }
      for (const a of [0, Math.PI]) {
        ctx.lineWidth = 14;
        ctx.strokeStyle = '#a8bbaf2b';
        ctx.beginPath();
        ctx.arc(mid, mid, 88, a + 0.25, a + 1.1);
        ctx.stroke();
      }
      ctx.fillStyle = '#b98358';
      ctx.beginPath();
      ctx.arc(mid, mid, 40, 0, TAU);
      ctx.fill();
      ctx.fillStyle = '#ead4ae';
      ctx.fillRect(107, 111, 42, 3);
      ctx.fillRect(113, 117, 30, 2);
      ctx.fillStyle = '#333d3d';
      ctx.beginPath();
      ctx.arc(mid, mid, 5, 0, TAU);
      ctx.fill();
    });
    maps.push(groove);
    record = new THREE.Mesh(
      new THREE.CircleGeometry(0.27, 48),
      new THREE.MeshStandardMaterial({ map: groove, roughness: 0.58 }),
    );
    record.position.copy(recordDeck);
    record.rotation.x = -Math.PI / 2;
    record.userData.action = 'record';
    room.add(record);
  }
  const camera = new THREE.PerspectiveCamera(48, 1, 0.1, 65);
  const controls = new OrbitControls(camera, canvas);
  controls.target.set(0, 1.78, -1.8);
  camera.position.set(0.25, 2.68, 5.35);
  controls.enablePan = false;
  controls.enableZoom = false;
  controls.enableDamping = false;
  controls.rotateSpeed = 0.47;
  controls.minAzimuthAngle = -0.68;
  controls.maxAzimuthAngle = 0.68;
  controls.minPolarAngle = 1.18;
  controls.maxPolarAngle = 1.57;
  controls.update();
  controls.saveState();
  const fill = new THREE.HemisphereLight('#f4e3c7', '#999481', 1.16);
  scene.add(fill);
  const windowLight = new THREE.DirectionalLight('#b9d7e5', 1.19);
  windowLight.position.set(0.6, 3.65, -4.43);
  windowLight.target.position.set(-1.4, 0.6, 1.85);
  scene.add(windowLight, windowLight.target);
  const indoor = new THREE.SpotLight('#ffe1ab', 135, 22, 1.1, 0.77, 2);
  indoor.position.set(0.79, 4.5, 2.0);
  indoor.target.position.set(0, 0.5, -2.4);
  indoor.castShadow = true;
  indoor.shadow.mapSize.set(1024, 1024);
  indoor.shadow.camera.near = 0.3;
  indoor.shadow.normalBias = 0.018;
  indoor.shadow.bias = -0.0004;
  scene.add(indoor, indoor.target);
  const bulbs = lightLocations.map((pos) => {
    const light = new THREE.PointLight('#ffc080', 12, 7.5, 2);
    light.position.copy(pos);
    scene.add(light);
    return light;
  });

  function draw() {
    camera.updateMatrixWorld();
    for (const [name, world] of Object.entries(anchor)) {
      const p = world.clone().project(camera);
      project(name, (p.x + 1) * 0.5, (1 - p.y) * 0.5, p.z > -1 && p.z < 1);
    }
    renderer.render(scene, camera);
  }

  function setRecordPlaying(enabled) {
    playing = Boolean(record && enabled);
    cancelAnimationFrame(frame);
    previousTime = 0;
    if (!playing) return;
    function animate(time) {
      if (!playing) return;
      if (!previousTime || time - previousTime >= 40) {
        record.rotation.z -= previousTime ? (time - previousTime) * 0.0035 : 0;
        previousTime = time;
        draw();
      }
      frame = requestAnimationFrame(animate);
    }
    frame = requestAnimationFrame(animate);
  }

  function resize() {
    const { width, height } = host.getBoundingClientRect();
    if (width < 2 || height < 2) return;
    camera.aspect = width / height;
    camera.fov = camera.aspect < 1.65 ? 53 : 48;
    camera.updateProjectionMatrix();
    renderer.setSize(width, height, false);
    draw();
  }

  function setLight(enabled) {
    fill.intensity = enabled ? 1.16 : 0.42;
    indoor.intensity = enabled ? 135 : 0;
    windowLight.intensity = enabled ? 1.19 : 0.83;
    bulbs.forEach((bulb) => {
      bulb.intensity = enabled ? 12 : 0;
    });
    lampShade.emissiveIntensity = enabled ? 0.46 : 0;
    lampBulb.emissiveIntensity = enabled ? 2.6 : 0;
    draw();
  }

  const raycaster = new THREE.Raycaster();
  const pointer = new THREE.Vector2();
  let pointerStart;
  function hit(event) {
    const box = canvas.getBoundingClientRect();
    pointer.set(
      ((event.clientX - box.left) / box.width) * 2 - 1,
      1 - ((event.clientY - box.top) / box.height) * 2,
    );
    raycaster.setFromCamera(pointer, camera);
    return raycaster.intersectObjects(room.children, false)[0]?.object.userData.action;
  }
  canvas.addEventListener('pointerdown', (event) => {
    if (event.isPrimary && event.button === 0) pointerStart = { x: event.clientX, y: event.clientY };
  });
  canvas.addEventListener('pointermove', (event) => {
    if (pointerStart && Math.hypot(event.clientX - pointerStart.x, event.clientY - pointerStart.y) > 5)
      pointerStart = null;
    if (event.pointerType === 'mouse')
      canvas.style.cursor = event.buttons ? 'grabbing' : hit(event) ? 'pointer' : 'grab';
  });
  canvas.addEventListener('pointerup', (event) => {
    if (pointerStart && event.isPrimary && event.button === 0) {
      const action = hit(event);
      if (action) activate(action);
    }
    pointerStart = null;
    canvas.style.cursor = 'grab';
  });
  canvas.addEventListener('pointercancel', () => {
    pointerStart = null;
  });
  canvas.addEventListener('keydown', (event) => {
    if (event.key === 'Home') {
      event.preventDefault();
      controls.reset();
      return;
    }
    const step = 0.08;
    const direction = {
      ArrowLeft: [-step, 0],
      ArrowRight: [step, 0],
      ArrowUp: [0, -step],
      ArrowDown: [0, step],
    }[event.key];
    if (!direction) return;
    event.preventDefault();
    const angle = new THREE.Spherical().setFromVector3(camera.position.clone().sub(controls.target));
    angle.theta = THREE.MathUtils.clamp(
      angle.theta + direction[0],
      controls.minAzimuthAngle,
      controls.maxAzimuthAngle,
    );
    angle.phi = THREE.MathUtils.clamp(
      angle.phi + direction[1],
      controls.minPolarAngle,
      controls.maxPolarAngle,
    );
    camera.position.setFromSpherical(angle).add(controls.target);
    controls.update();
  });

  host.prepend(canvas);
  controls.addEventListener('change', draw);
  const observer = new ResizeObserver(resize);
  observer.observe(host);
  resize();
  setLight(lit);

  function dispose() {
    setRecordPlaying(false);
    controls.removeEventListener('change', draw);
    observer.disconnect();
    controls.dispose();
    const materials = new Set();
    room.traverse((part) => {
      if (part.isMesh) {
        part.geometry.dispose();
        materials.add(part.material);
      }
    });
    maps.forEach((t) => t.dispose());
    materials.forEach((m) => m.dispose());
    indoor.shadow.dispose();
    renderer.dispose();
    canvas.remove();
  }
  canvas.addEventListener(
    'webglcontextlost',
    (event) => {
      event.preventDefault();
      dispose();
      onLost();
    },
    { once: true },
  );
  return {
    setLight,
    setRecordPlaying,
    reset() {
      controls.reset();
    },
    dispose,
  };
}

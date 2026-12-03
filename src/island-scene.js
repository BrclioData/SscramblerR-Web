import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { createIsland } from './island-model.js';
import { createOcean } from './ocean.js';

const hero = document.querySelector('.hero');
const layer = document.querySelector('#map-layer');
const canvas = document.querySelector('#island-canvas');
const pins = [...document.querySelectorAll('.pin')];
const compact = matchMedia('(max-width:720px)');
const reduced = matchMedia('(prefers-reduced-motion:reduce)');
const hint = document.querySelector('#hint');

function mapFallback() {
  hero.classList.remove('is-3d');
  hero.dataset.view = 'illustration';
  canvas.hidden = true;
  for (const pin of pins) {
    pin.style.removeProperty('left');
    pin.style.removeProperty('top');
    pin.hidden = false;
  }
  hint.textContent = '当前设备使用静态导览 · 点击地标入屋';
  document.querySelector('.map-tools').hidden = true;
  document.querySelector('#explore').textContent = '查看岛屿导览';
  document.querySelector('#explore').addEventListener(
    'click',
    (e) => {
      e.stopImmediatePropagation();
      document.querySelector('#places').scrollIntoView({ behavior: reduced.matches ? 'instant' : 'smooth' });
    },
    true,
  );
}

function initialiseMap() {
  const renderer = new THREE.WebGLRenderer({
    canvas,
    antialias: true,
    alpha: true,
    powerPreference: 'high-performance',
  });
  renderer.setClearColor(0x000000, 0);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.0;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.shadowMap.autoUpdate = false;
  renderer.shadowMap.needsUpdate = true;
  const scene = new THREE.Scene();
  scene.fog = new THREE.FogExp2(0x395b72, 0.0055);
  const camera = new THREE.PerspectiveCamera(32, 1, 0.18, 410);
  const controls = new OrbitControls(camera, canvas);
  controls.enablePan = false;
  controls.enableDamping = true;
  controls.dampingFactor = 0.11;
  controls.rotateSpeed = 0.6;
  // Wheel scrolling remains available for reading the rest of the page until map exploration is activated.
  controls.enableZoom = false;
  controls.minPolarAngle = Math.PI * 0.14;
  controls.maxPolarAngle = Math.PI * 0.425;
  controls.touches.ONE = THREE.TOUCH.ROTATE;
  controls.touches.TWO = THREE.TOUCH.DOLLY_ROTATE;
  const { group, buildings } = createIsland(THREE);
  scene.add(group);
  const ocean = createOcean(THREE);
  scene.add(ocean.group);
  scene.add(new THREE.HemisphereLight(0xa4cdff, 0x434459, 0.85));
  const moonlight = new THREE.DirectionalLight(0xadcfff, 1.35);
  moonlight.position.set(-16, 25, 11);
  moonlight.castShadow = true;
  moonlight.shadow.mapSize.set(2048, 2048);
  Object.assign(moonlight.shadow.camera, { left: -22, right: 22, top: 19, bottom: -19, near: 0.2, far: 80 });
  moonlight.shadow.normalBias = 0.055;
  moonlight.shadow.bias = -0.00025;
  scene.add(moonlight);
  const edge = new THREE.DirectionalLight(0x76b4e7, 1.25);
  edge.position.set(10, 12, -17);
  scene.add(edge);

  const glowCanvas = document.createElement('canvas');
  glowCanvas.width = glowCanvas.height = 128;
  const ctx = glowCanvas.getContext('2d');
  const halo = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
  halo.addColorStop(0, 'rgba(255,236,159,.97)');
  halo.addColorStop(0.1, 'rgba(255,189,74,.73)');
  halo.addColorStop(0.36, 'rgba(252,147,39,.22)');
  halo.addColorStop(1, 'rgba(255,132,29,0)');
  ctx.fillStyle = halo;
  ctx.fillRect(0, 0, 128, 128);
  const glowTex = new THREE.CanvasTexture(glowCanvas);
  glowTex.colorSpace = THREE.SRGBColorSpace;
  function glowAt(x, y, z, size, opacity, parent = scene) {
    const mesh = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: glowTex,
        transparent: true,
        opacity,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        toneMapped: false,
      }),
    );
    mesh.position.set(x, y, z);
    mesh.scale.setScalar(size);
    parent.add(mesh);
    return mesh;
  }
  const houseLights = new Map();
  for (const [key, w, d] of [
    ['library', 5.1, 3.2],
    ['studio', 4.25, 2.92],
    ['cottage', 3.45, 2.45],
  ]) {
    const house = buildings[key];
    const lamp = new THREE.PointLight(0xffac48, 16, 8, 2);
    lamp.position.set(0, 1.65, d * 0.5 + 1.15);
    house.add(lamp);
    const halos = [-1, 1].map((side) => glowAt(side * w * 0.31, 1.75, d * 0.5 + 0.12, 2.1, 0.42, house));
    const glass = house.children.find((m) => m.material?.isMeshBasicMaterial);
    houseLights.set(key, { lamp, halos, glass });
  }
  for (const [x, y, z] of [
    [-7.76, 2.28, 5.9],
    [-3.01, 2.54, 5.77],
    [-0.48, 2.54, 4.25],
    [2.28, 2.42, 1.54],
    [4.34, 3.12, -0.62],
    [4.8, 2.33, 4.73],
    [8.71, 2.43, 4.71],
  ]) {
    glowAt(x, y, z, 0.67, 0.66);
  }
  // The exterior is the same house the visitor just left.
  function syncWindows() {
    const states = [];
    for (const [name, { lamp, halos, glass }] of houseLights) {
      let lit = true;
      try {
        lit = localStorage.getItem('isle:room:' + name + ':light') !== 'off';
      } catch {}
      states.push(lit);
      lamp.visible = lit;
      for (const halo of halos) halo.visible = lit;
      if (glass) glass.material.color.set(lit ? 0xffffff : 0x283c50);
    }
    ocean.setHouseLights?.(...states);
  }
  syncWindows();
  window.addEventListener('pageshow', syncWindows);
  window.addEventListener('storage', syncWindows);

  const lighthouse = new THREE.Group();
  lighthouse.position.set(-14.01, 4.14, -2.65);
  scene.add(lighthouse);
  glowAt(0, 0, 0, 1.22, 0.88, lighthouse);
  const beamGeo = new THREE.ConeGeometry(0.76, 9.4, 28, 1, true);
  beamGeo.translate(0, -4.7, 0);
  beamGeo.rotateZ(Math.PI / 2);
  const beamMaterial = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    vertexShader: `varying float spread; void main(){spread=clamp(position.x/9.4,0.,1.); gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader: `varying float spread; void main(){gl_FragColor=vec4(.98,.8,.49, .052*pow(1.-spread,1.7));}`,
  });
  lighthouse.add(new THREE.Mesh(beamGeo, beamMaterial));
  const raycaster = new THREE.Raycaster();
  const ndc = new THREE.Vector2();
  const models = Object.values(buildings).flatMap((house) => house.children.filter((m) => m.isMesh));
  let width = 1,
    height = 1,
    baseDistance = 30,
    centre = 0.64;
  let visible = true,
    running = false,
    frameId = 0,
    previous = 0,
    elapsed = 0;
  const observer = new IntersectionObserver((entries) => {
    visible = entries[0].isIntersecting;
    if (visible) start();
  });
  const anchor = new THREE.Vector3();
  let first = true;
  function homeDirection() {
    return new THREE.Vector3(0.26, 0.47, 1).normalize();
  }
  function reset() {
    controls.target.set(0, 2.45, 0);
    camera.position.copy(controls.target).addScaledVector(homeDirection(), baseDistance);
    camera.lookAt(controls.target);
    controls.update();
  }
  function alignView() {
    const narrow = compact.matches;
    const exploring = hero.classList.contains('exploring');
    centre = narrow || exploring ? 0.5 : width < 980 ? 0.66 : 0.639;
    camera.setViewOffset(
      width,
      height,
      -width * (centre - 0.5),
      -height * (narrow ? 0.035 : 0.01),
      width,
      height,
    );
    camera.updateProjectionMatrix();
    controls.enableZoom = exploring;
  }
  function resize() {
    const old = baseDistance;
    width = layer.clientWidth;
    height = layer.clientHeight;
    if (!width || !height) return;
    camera.aspect = width / height;
    const desiredWidth = compact.matches ? 34 : width < 980 ? 49 : 49.5;
    const hfov = 2 * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
    baseDistance = desiredWidth / (camera.aspect * hfov);
    controls.minDistance = baseDistance * 0.68;
    controls.maxDistance = baseDistance * 1.65;
    renderer.setPixelRatio(Math.min(devicePixelRatio || 1, compact.matches ? 1.6 : 1.8));
    renderer.setSize(width, height, false);
    alignView();
    if (first) {
      reset();
      first = false;
    } else {
      camera.position
        .sub(controls.target)
        .multiplyScalar(baseDistance / old)
        .add(controls.target);
      controls.update();
    }
    refreshPins();
    start();
  }
  canvas.tabIndex = 0;
  canvas.addEventListener('keydown', (event) => {
    const directions = {
      ArrowLeft: [-0.12, 0],
      ArrowRight: [0.12, 0],
      ArrowUp: [0, -0.09],
      ArrowDown: [0, 0.09],
    };
    if (Object.hasOwn(directions, event.key)) {
      event.preventDefault();
      const [yaw, tilt] = directions[event.key];
      const spherical = new THREE.Spherical().setFromVector3(camera.position.clone().sub(controls.target));
      spherical.theta += yaw;
      spherical.phi = THREE.MathUtils.clamp(
        spherical.phi + tilt,
        controls.minPolarAngle,
        controls.maxPolarAngle,
      );
      camera.position.setFromSpherical(spherical).add(controls.target);
      controls.update();
      refreshPins();
      start();
    } else if (event.key === 'Home') {
      event.preventDefault();
      reset();
      refreshPins();
    }
  });
  const north = document.querySelector('.north svg');
  function refreshPins() {
    camera.updateMatrixWorld();
    const insideOffset = layer.offsetTop;
    for (const pin of pins) {
      const house = buildings[pin.dataset.place];
      house.getWorldPosition(anchor);
      anchor.y += house.userData.pinHeight * 0.94;
      anchor.project(camera);
      const x = (anchor.x * 0.5 + 0.5) * width,
        y = (-anchor.y * 0.5 + 0.5) * height + insideOffset;
      pin.hidden = anchor.z > 1 || x < 20 || x > width - 20 || y < 38 || y > insideOffset + height - 10;
      pin.style.left = x.toFixed(1) + 'px';
      pin.style.top = y.toFixed(1) + 'px';
    }
    north.style.transform = 'rotate(' + (-controls.getAzimuthalAngle() * 180) / Math.PI + 'deg)';
  }
  function zoom(factor) {
    const direction = camera.position.clone().sub(controls.target);
    const length = THREE.MathUtils.clamp(
      direction.length() * factor,
      controls.minDistance,
      controls.maxDistance,
    );
    camera.position.copy(controls.target).add(direction.setLength(length));
    controls.update();
  }
  document.querySelectorAll('[data-view]').forEach((button) =>
    button.addEventListener('click', () => {
      if (button.dataset.view === 'reset') reset();
      else zoom(button.dataset.view === 'in' ? 0.86 : 1 / 0.86);
      refreshPins();
      start();
    }),
  );
  hero.addEventListener('explore-mode', () => {
    alignView();
    refreshPins();
    start();
  });
  const imageObserver = new ResizeObserver(resize);
  imageObserver.observe(layer);
  function hit(event) {
    const rect = canvas.getBoundingClientRect();
    ndc.set(
      ((event.clientX - rect.left) / rect.width) * 2 - 1,
      1 - ((event.clientY - rect.top) / rect.height) * 2,
    );
    raycaster.setFromCamera(ndc, camera);
    const nearest = raycaster.intersectObjects(models, false)[0];
    // A building on the far side of the terrain must be visible to receive a click.
    if (
      nearest &&
      raycaster
        .intersectObjects(group.children[0].children, false)
        .every((v) => v.distance >= nearest.distance - 0.015)
    )
      return nearest.object.parent.userData.place;
  }
  let down = null,
    dragging = false,
    multi = false;
  const pointers = new Set();
  canvas.addEventListener('pointerdown', (e) => {
    pointers.add(e.pointerId);
    if (pointers.size > 1) multi = true;
    if (!down) {
      down = [e.clientX, e.clientY];
      dragging = false;
    }
    canvas.classList.add('dragging');
    start();
  });
  canvas.addEventListener('pointermove', (e) => {
    if (down && Math.hypot(e.clientX - down[0], e.clientY - down[1]) > 5) dragging = true;
    if (!down && e.pointerType === 'mouse') canvas.style.cursor = hit(e) ? 'pointer' : 'grab';
  });
  canvas.addEventListener('pointerup', (e) => {
    pointers.delete(e.pointerId);
    if (!down || pointers.size) return;
    if (!dragging && !multi && e.button === 0) {
      const place = hit(e);
      if (place) location.href = './room.html?place=' + place;
    }
    down = null;
    dragging = false;
    multi = false;
    canvas.classList.remove('dragging');
  });
  canvas.addEventListener('pointercancel', () => {
    down = null;
    multi = false;
    pointers.clear();
    canvas.classList.remove('dragging');
  });
  canvas.addEventListener('webglcontextlost', (e) => {
    e.preventDefault();
    cancelAnimationFrame(frameId);
    running = false;
    mapFallback();
  });
  function frame(now) {
    if (!visible || document.hidden) {
      running = false;
      return;
    }
    frameId = requestAnimationFrame(frame);
    if (now - previous < 1000 / 36 && previous) return;
    const delta = previous ? Math.min(0.09, (now - previous) * 0.001) : 0;
    previous = now;
    if (!reduced.matches) elapsed += delta;
    controls.update();
    ocean.update(elapsed);
    lighthouse.rotation.y = elapsed * 0.19 + 2.5;
    refreshPins();
    renderer.render(scene, camera);
  }
  function start() {
    if (running || !visible || document.hidden) return;
    running = true;
    previous = 0;
    frameId = requestAnimationFrame(frame);
  }
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) start();
  });
  window.addEventListener('pageshow', start);
  hero.classList.add('is-3d');
  hero.dataset.view = 'webgl';
  resize();
  scene.updateMatrixWorld(true);
  refreshPins();
  renderer.render(scene, camera);
  observer.observe(hero);
  start();
}
try {
  initialiseMap();
} catch (error) {
  console.warn('三维地图初始化失败，已显示岛屿导览。', error);
  mapFallback();
}

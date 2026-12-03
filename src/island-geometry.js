// Bake repeated low-poly parts into a handful of draw calls per landmark.
export function createPainter(T, group) {
  const batches = new Map();
  const colors = new Map();
  const matrix = new T.Matrix4();
  const quaternion = new T.Quaternion();
  const euler = new T.Euler();
  const position = new T.Vector3();
  const scale = new T.Vector3();
  const vertex = new T.Vector3();
  const shapeCache = new Map();

  function color(hex) {
    if (!colors.has(hex)) colors.set(hex, new T.Color(hex));
    return colors.get(hex);
  }
  function batch(channel) {
    if (!batches.has(channel)) batches.set(channel, { vertices: [], colors: [] });
    return batches.get(channel);
  }
  function append(target, x, y, z, col) {
    target.vertices.push(x, y, z);
    target.colors.push(col.r, col.g, col.b);
  }
  function geometry(key, build) {
    if (!shapeCache.has(key)) shapeCache.set(key, build());
    return shapeCache.get(key);
  }
  function stamp(shape, x, y, z, sx, sy, sz, hex, rx = 0, ry = 0, rz = 0, channel = 'solid') {
    const col = color(hex),
      dest = batch(channel);
    position.set(x, y, z);
    quaternion.setFromEuler(euler.set(rx, ry, rz));
    matrix.compose(position, quaternion, scale.set(sx, sy, sz));
    const attr = shape.attributes.position,
      indices = shape.index;
    for (let i = 0, n = indices ? indices.count : attr.count; i < n; i++) {
      vertex.fromBufferAttribute(attr, indices ? indices.getX(i) : i).applyMatrix4(matrix);
      append(dest, vertex.x, vertex.y, vertex.z, col);
    }
  }
  function box(x, y, z, w, h, d, hex, rx = 0, ry = 0, rz = 0, channel = 'solid') {
    stamp(
      geometry('box', () => new T.BoxGeometry(1, 1, 1)),
      x,
      y,
      z,
      w,
      h,
      d,
      hex,
      rx,
      ry,
      rz,
      channel,
    );
  }
  function taper(
    x,
    y,
    z,
    top,
    bottom,
    h,
    sides,
    hex,
    ry = 0,
    sx = 1,
    sz = 1,
    rx = 0,
    rz = 0,
    channel = 'solid',
  ) {
    const shape = geometry(
      't' + [top, bottom, sides].join('/'),
      () => new T.CylinderGeometry(top, bottom, 1, sides, 1, false),
    );
    stamp(shape, x, y, z, sx, h, sz, hex, rx, ry, rz, channel);
  }
  function rock(x, y, z, w, h, d, hex, rx = 0, ry = 0, rz = 0) {
    stamp(
      geometry('ico', () => new T.IcosahedronGeometry(1, 0)),
      x,
      y,
      z,
      w,
      h,
      d,
      hex,
      rx,
      ry,
      rz,
    );
  }
  function tri(a, b, c, hex, channel = 'solid') {
    const target = batch(channel),
      col = color(hex);
    for (const p of [a, b, c]) append(target, p[0], p[1], p[2], col);
  }
  function quad(a, b, c, d, hex, channel = 'solid') {
    tri(a, b, c, hex, channel);
    tri(a, c, d, hex, channel);
  }
  function beam(a, b, width, hex, depth = width, channel = 'solid') {
    const axis = new T.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
    const height = axis.length();
    if (!height) return;
    const rotation = new T.Euler().setFromQuaternion(
      new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), axis.normalize()),
    );
    box(
      (a[0] + b[0]) / 2,
      (a[1] + b[1]) / 2,
      (a[2] + b[2]) / 2,
      width,
      height,
      depth,
      hex,
      rotation.x,
      rotation.y,
      rotation.z,
      channel,
    );
  }
  function finish() {
    for (const [channel, data] of batches) {
      const shape = new T.BufferGeometry();
      shape.setAttribute('position', new T.Float32BufferAttribute(data.vertices, 3));
      shape.setAttribute('color', new T.Float32BufferAttribute(data.colors, 3));
      shape.computeVertexNormals();
      shape.computeBoundingSphere();
      const material =
        channel === 'light'
          ? new T.MeshBasicMaterial({ vertexColors: true, side: T.DoubleSide, color: 0xffffff })
          : new T.MeshStandardMaterial({
              vertexColors: true,
              roughness: channel === 'glass' ? 0.34 : 0.94,
              flatShading: true,
              side: T.DoubleSide,
              metalness: 0,
              emissive: 0x161b25,
              emissiveIntensity: 0.18,
              transparent: channel === 'glass',
              opacity: channel === 'glass' ? 0.57 : 1,
              depthWrite: channel !== 'glass',
            });
      const mesh = new T.Mesh(shape, material);
      mesh.name = channel === 'light' ? 'Lit windows and lanterns' : 'Painted geometry';
      mesh.castShadow = channel === 'solid';
      mesh.receiveShadow = channel !== 'light';
      group.add(mesh);
    }
    for (const item of shapeCache.values()) item.dispose();
  }
  return { box, taper, rock, tri, quad, beam, finish };
}
export function seedRandom(seed) {
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}

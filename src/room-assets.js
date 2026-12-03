import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

const roomProps = {
  library: ['rocking-chair', 'ladder', 'volumes', 'vase', 'plant', 'basket', 'lantern'],
  studio: ['drafting-lamp', 'drawers', 'vase', 'plant', 'basket', 'volumes', 'lantern'],
  cottage: ['settee', 'armchair', 'tea-service', 'volumes', 'plant', 'basket', 'vase', 'lantern']
};
const surfaces = {
  timber: ['wood_table_worn', ['color', 'normal', 'rough']],
  floor: ['oak_wood_planks', ['color', 'normal', 'rough']],
  masonry: ['stone_brick_wall_001', ['color', 'normal']],
  linen: ['fabric_pattern_05', ['color', 'normal']]
};

export async function loadRoomAssets(place) {
  const gltf = new GLTFLoader();
  const image = new THREE.TextureLoader();
  const props = new Map();
  const textures = {};
  const jobs = roomProps[place].map(async name => {
    const result = await gltf.loadAsync('./assets/room-props/' + name + '.glb');
    props.set(name, result.scene);
  });
  for (const [surface, [asset, maps]] of Object.entries(surfaces)) {
    textures[surface] = {};
    for (const map of maps) {
      jobs.push((async () => {
        const value = await image.loadAsync('./assets/room-materials/' + asset + '-' + map + '.webp');
        if (map === 'color') value.colorSpace = THREE.SRGBColorSpace;
        value.wrapS = value.wrapT = THREE.RepeatWrapping;
        value.anisotropy = 4;
        textures[surface][map] = value;
      })());
    }
  }
  jobs.push(image.loadAsync('./assets/twilight-sky.webp').then(value => {
    value.colorSpace = THREE.SRGBColorSpace;
    textures.sky = value;
  }));
  await Promise.all(jobs);
  return { props, textures };
}

export function surface(color, maps, size, strength, options = {}) {
  const mat = new THREE.MeshStandardMaterial({
    color, map:maps.color, normalMap:maps.normal, normalScale:new THREE.Vector2(strength,strength),
    roughness: maps.rough ? .89 : .85, roughnessMap:maps.rough || null, ...options
  });
  mat.userData.uvScale = size;
  return mat;
}

// Scale a scanned material in metres on each box face, with grain running along
// the longest visible edge. Small mouldings and entire walls retain the same grain size.
export function fitBoxUV(geometry, part) {
  const scale = part.material.userData.uvScale;
  if (!scale || part.geometry.type !== 'BoxGeometry') return;
  const positions = geometry.attributes.position, normals = geometry.attributes.normal, uv = geometry.attributes.uv;
  const size = part.scale, offset = part.position;
  for (let i = 0; i < positions.count; i++) {
    const nx=Math.abs(normals.getX(i)), ny=Math.abs(normals.getY(i));
    const x=positions.getX(i)*size.x, y=positions.getY(i)*size.y, z=positions.getZ(i)*size.z;
    let u, v;
    if (ny>.9) { u=x; v=-z; }
    else if (nx>.9) { u=z; v=y; }
    else { u=x; v=y; }
    if (part.material.userData.grain && ny<.9 && size.y>Math.max(size.x,size.z)) [u,v]=[v,u];
    uv.setXY(i,u/scale[0]+offset.x*.27+offset.z*.21,v/scale[1]+offset.y*.23);
  }
}

export function makePropPlacer(props, extras) {
  return function prop(parent, name, x, y, z, size, options = {}) {
    const original = props.get(name);
    const part = options.part ? original?.getObjectByName(options.part) : original;
    if (!part) return;
    const model = part.clone(true);
    model.updateMatrixWorld(true);
    const bounds = new THREE.Box3().setFromObject(model, true);
    const dimensions = bounds.getSize(new THREE.Vector3());
    const center = bounds.getCenter(new THREE.Vector3());
    const factor = size / dimensions[options.axis || 'y'];
    const cradle = new THREE.Group();
    model.position.sub(new THREE.Vector3(center.x, bounds.min.y, center.z));
    cradle.add(model);
    cradle.scale.setScalar(factor);
    cradle.position.set(x, y, z);
    cradle.rotation.set(options.pitch || 0, options.yaw || 0, options.roll || 0);
    parent.updateWorldMatrix(true, false);
    cradle.applyMatrix4(parent.matrixWorld);
    let owner = parent;
    while (owner && !owner.userData.action) owner = owner.parent;
    const action = options.action || owner?.userData.action;
    cradle.traverse(node => {
      if (!node.isMesh) return;
      if (action) node.userData.action = action;
      node.castShadow = true;
      node.receiveShadow = true;
    });
    extras.push(cradle);
    return cradle;
  };
}

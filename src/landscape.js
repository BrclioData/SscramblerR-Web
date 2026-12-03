import { seedRandom } from './island-geometry.js';

const TAU = Math.PI * 2;
const lampSites = [
  [-7.76, 5.90], [-3.01, 5.77], [-.48, 4.25], [2.28, 1.54], [4.34,-.62],
  [4.80, 4.73], [8.71, 4.71], [-8.47, 2.66], [-10.6,9.35],
];

function texture(T, name, wrap = true) {
  const map = new T.TextureLoader().load('./assets/' + name);
  map.colorSpace = T.SRGBColorSpace;
  map.anisotropy = 8;
  if (wrap) map.wrapS = map.wrapT = T.RepeatWrapping;
  return map;
}

// The lanterns also illuminate the soil between the stepping stones. A baked radial falloff
// shared by the terrain materials avoids a separate shadow-casting point light at every post.
function lanternLight(material) {
  material.onBeforeCompile = shader => {
    shader.vertexShader = 'varying vec3 landPosition;\n' + shader.vertexShader.replace(
      '#include <begin_vertex>', '#include <begin_vertex>\n landPosition = position;',
    );
    shader.fragmentShader = 'varying vec3 landPosition;\n' + shader.fragmentShader.replace(
      '#include <opaque_fragment>',
      'float lamplight=0.;\n' +
      lampSites.map(([x,z]) => `{vec2 delta=landPosition.xz-vec2(${x.toFixed(3)},${z.toFixed(3)});lamplight+=exp(-dot(delta,delta)*1.52);}`).join('\n') +
      '\n outgoingLight += diffuseColor.rgb*vec3(2.72,1.21,.21)*lamplight;\n#include <opaque_fragment>',
    );
  };
  return material;
}

// Share each terrain material across an entire layer. UVs use a face-aligned projection
// so a vertical face of granite retains the same texel density as the top of its ledge.
class Surface {
  constructor(T, material, scale) {
    this.T = T; this.material = material; this.scale = scale;
    this.positions = []; this.uvs = []; this.colors = [];
  }
  face(a,b,c,color = 1) {
    const ux = b[0]-a[0], uy = b[1]-a[1], uz = b[2]-a[2];
    const vx = c[0]-a[0], vy = c[1]-a[1], vz = c[2]-a[2];
    const nx = Math.abs(uy*vz-uz*vy), ny = Math.abs(uz*vx-ux*vz), nz = Math.abs(ux*vy-uy*vx);
    const wall = ny < Math.max(nx,nz)*.81;
    for (const [x,y,z] of [a,b,c]) {
      this.positions.push(x,y,z);
      if (wall) this.uvs.push((nx>nz ? z+.18*x : x+.18*z)*this.scale, y*this.scale);
      else this.uvs.push((x+.21*z)*this.scale, (z-.21*x)*this.scale);
      if (typeof color === 'number') this.colors.push(color,color,color);
      else this.colors.push(...color);
    }
  }
  quad(a,b,c,d,color) {
    this.face(a,b,d,color); this.face(b,c,d,color);
  }
  add(group,name) {
    const T = this.T, geometry = new T.BufferGeometry();
    geometry.setAttribute('position',new T.Float32BufferAttribute(this.positions,3));
    geometry.setAttribute('uv',new T.Float32BufferAttribute(this.uvs,2));
    geometry.setAttribute('color',new T.Float32BufferAttribute(this.colors,3));
    geometry.computeVertexNormals();
    const mesh = new T.Mesh(geometry,this.material);
    mesh.name = name; mesh.receiveShadow = true; mesh.castShadow = true;
    group.add(mesh);
  }
}

// A stone has a fissured eight-corner footprint, weathered shoulder and a broken, slanted crown.
function stone(surface, rng, x, y, z, length, depth, height, yaw, tint, tilt = 0) {
  const rough = () => rng()-.5;
  const corners = [[-.52,-.26],[-.27,-.52],[.24,-.52],[.52,-.28],[.50,.26],[.28,.52],[-.26,.51],[-.51,.27]];
  const shape = corners.map(([a,b]) => [a+rough()*.13,b+rough()*.13,rough()*.13]);
  const cs = Math.cos(yaw), sn = Math.sin(yaw);
  const pt = (u,v,h) => [x+cs*u-sn*v,y+h+tilt*v,z+sn*u+cs*v];
  let last;
  for (const [scale,rise] of [[.83,-.56],[1,-.19],[.91,.26],[.68,.47]]) {
    const ring = shape.map(([u,v,d]) => pt(u*length*(scale+rough()*.06),v*depth*(scale+rough()*.06),height*(rise+d+rough()*.09)));
    if(last) {
      for(let i=0;i<8;i++) {
        const j=(i+1)%8;
        surface.quad(last[i],ring[i],ring[j],last[j],tint);
      }
    }
    last=ring;
  }
  const top=pt(length*rough()*.24,depth*rough()*.18,height*.53);
  for(let i=0;i<8;i++)surface.face(last[i],top,last[(i+1)%8],tint);
}

function buildGround(T, group, site, groundLayer, rockLayer, rng) {
  const { ground, coastalPoint } = site;
  const outlineSteps=136, rings=28;
  let previous;
  for(let j=0;j<=rings;j++) {
    const ring=[];
    for(let i=0;i<outlineSteps;i++) {
      const a=(i + (j%2)*.31)*TAU/outlineSteps;
      const r=j/rings*(.988+.008*Math.sin(a*21));
      const [x,z]=coastalPoint(a,r);
      ring.push([x,ground(x,z),z]);
    }
    if(previous) {
      for(let i=0;i<outlineSteps;i++) {
        const k=(i+1)%outlineSteps;
        const tone=.86 + .055*Math.sin(ring[i][0]*2.2+ring[i][2]*1.15) + rng()*.065;
        groundLayer.face(previous[i],ring[k],ring[i],tone);
        if(j>1)groundLayer.face(previous[i],previous[k],ring[k],tone);
      }
    }
    previous=ring;
  }
  // Exposed bedrock descends from the meadow to the submerged shelf.
  let rim=previous;
  for(let level=1;level<=9;level++) {
    const t=level/9,next=[];
    for(let i=0;i<outlineSteps;i++) {
      const a=i*TAU/outlineSteps;
      const extent=1.114+.021*Math.sin(a*13)+.023*Math.sin(a*8.1);
      const [x,z]=coastalPoint(a,.978+t*(extent-.978)+.005*Math.sin(i*.7+level));
      const [ex,ez]=coastalPoint(a,.978);
      const h=ground(ex,ez)*(1-t**.82)-t*.36 + Math.sin(i*1.5+level*.5)*.076;
      next.push([x,h,z]);
    }
    for(let i=0;i<outlineSteps;i++){
      const k=(i+1)%outlineSteps;
      rockLayer.quad(rim[i],rim[k],next[k],next[i],.88+rng()*.16);
    }
    rim=next;
  }
  // Individually oriented slabs repeat the island's bedding plane. Separate outcrops
  // interlock across the rim, with rubble and split blocks at their feet.
  for(let band=0;band<3;band++) {
    const count=[95,128,172][band];
    for(let j=0;j<count;j++) {
      const a=(j+rng()*.48)*TAU/count;
      const r=.958+band*.055+(rng()-.5)*.045;
      const [x,z]=coastalPoint(a,r),[ex,ez]=coastalPoint(a,.975);
      const [ax,az]=coastalPoint(a-.012,r), [bx,bz]=coastalPoint(a+.012,r);
      const tangent=Math.atan2(bz-az,bx-ax), h=ground(ex,ez);
      const span=(.46+rng()**1.8*1.32)*(1-band*.12);
      const depth=.79+rng()*.88;
      const elevation=band===0 ? h-.25 : band===1 ? h*.52 : .095+rng()*.10;
      stone(rockLayer,rng,x,elevation,z,span,depth*(1.02-band*.09),.42+rng()*.49,tangent+(rng()-.5)*.68,.73+rng()*.45,.29+rng()*.28);
    }
  }
  for(let j=0;j<188;j++) {
    const a=rng()*TAU, [x,z]=coastalPoint(a,1.09+rng()*.095);
    const w=.08+rng()**1.5*.42;
    stone(rockLayer,rng,x,.019,z,w*(1.3+rng()),w*.98,w*.64,rng()*TAU,.49+rng()*.48);
  }
}

function buildGardenMasonry(T, site, stones, rng) {
  const {ground,routes}=site;
  const paverTone=()=>[1.18+rng()*.20,1.01+rng()*.13,.75+rng()*.17];
  for(const route of routes){
    const curve = new T.CatmullRomCurve3(route.map(([x,z])=>new T.Vector3(x,0,z)),false,'centripetal');
    const count=Math.max(3,Math.round(curve.getLength()/.30));
    const points=curve.getSpacedPoints(count);
    for(let j=0;j<count;j++){
      const a=points[j],b=points[j+1],dx=b.x-a.x,dz=b.z-a.z;
      const len=Math.hypot(dx,dz),yaw=Math.atan2(dz,dx),nx=-dz/len,nz=dx/len;
      const middleX=(a.x+b.x)/2,middleZ=(a.z+b.z)/2;
      const widths=j%3===0?[.98]:[.42+rng()*.19,0];
      if(widths.length===2)widths[1]=.98-widths[0];
      let offset=-.49;
      for(const width of widths){
        const off=offset+width/2,x=middleX+nx*off,z=middleZ+nz*off;
        stone(stones,rng,x,ground(x,z)+.014,z,len*1.15,width*1.08,.13,yaw+(rng()-.5)*.11,paverTone());
        offset+=width;
      }
      for(const side of [-1,1]){
        const off=side*(.56+rng()*.05),x=middleX+nx*off,z=middleZ+nz*off;
        stone(stones,rng,x,ground(x,z)+.03,z,len*.87,.13+rng()*.10,.17,yaw,.76+rng()*.26);
      }
    }
  }
  const segments=[
    [[-7.35,3.75],[-7.2,4.48],[-6.55,4.83],[-5.25,4.91]],
    [[-4.15,4.82],[-2.75,4.74],[-1.91,4.36],[-1.22,3.96]],
    [[5.85,4.70],[6.28,5.28],[7.24,5.40]],
    [[8.66,5.2],[9.57,4.99],[10.15,4.05]],
    [[1.64,-1.48],[2.62,-1.55],[3.55,-1.81],[4.36,-1.82]],
    [[5.94,-1.76],[6.66,-2.19],[6.84,-2.9]],
  ];
  for(const segment of segments){
    const curve=new T.CatmullRomCurve3(segment.map(([x,z])=>new T.Vector3(x,0,z)));
    const len=curve.getLength(),n=Math.ceil(len/.34);
    for(let row=0;row<3;row++){
      for(let j=0;j<n;j++){
        const u=Math.min(.994,(j+.23+(row%2)*.43)/n),pos=curve.getPointAt(u),tan=curve.getTangentAt(u);
        const color=row===2?[1.18,1.09,.88]:.76+rng()*.22;
        stone(stones,rng,pos.x,ground(pos.x,pos.z)+.065+row*.122,pos.z,len/n*(1.16+rng()*.12),row===2?.32:.28,.18,Math.atan2(tan.z,tan.x),color);
      }
    }
  }
}

export function makeGround(T,group,site) {
  const rng=seedRandom(21314);
  const material = (file, color, bumpScale) => {
    const map=texture(T,file);
    return lanternLight(new T.MeshStandardMaterial({map,bumpMap:map,bumpScale,color,
      vertexColors:true,roughness:.89,side:T.DoubleSide}));
  };
  const meadow=new Surface(T,material('land-forest.webp',0xdcdfca,.074),.50);
  const rocks=new Surface(T,material('land-granite.webp',0xe9e8de,.11),.57);
  buildGround(T,group,site,meadow,rocks,rng);
  buildGardenMasonry(T,site,rocks,rng);
  meadow.add(group,'Moss, forest litter and heath');
  rocks.add(group,'Stratified granite, flagstones and garden terraces');
}

export { texture, lanternLight };

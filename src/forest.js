import { seedRandom } from './island-geometry.js';
import { lanternLight, texture } from './landscape.js';

const TAU = Math.PI * 2;

// Each bough is a bent textured surface with a central rib and drooping side sprays.
// The same needle atlas is shared by thousands of differently oriented branch clusters.
export function makeForest(T, group, p, site) {
  const rng=seedRandom(112653), {ground,relativeRadius,nearHouse,onPath}=site;
  const positions=[], uvs=[], colors=[], indices=[];
  const trees=[];
  const vertex=(x,y,z,u,v,color)=>{
    positions.push(x,y,z);uvs.push(u,v);colors.push(color.r,color.g,color.b);
  };
  function branch(cx,cy,cz,angle,length,breadth,drop,shade) {
    const dx=Math.cos(angle),dz=Math.sin(angle),off=positions.length/3;
    const tipLift=length*(rng()*.09+.04), skew=(rng()-.5)*.16;
    for (const u of [0,.38,.70,1]) {
      const reach=length*u,curve=skew*length*u*u;
      const height=cy-drop*u+tipLift*u*u;
      for(const side of [-1,0,1]) {
        const wing=side*breadth*(.66+.34*Math.sin(u*Math.PI));
        const sag=Math.abs(side)*breadth*(.44+.48*u);
        vertex(cx+dx*reach-dz*(curve+wing),height-sag,cz+dz*reach+dx*(curve+wing),u,(side+1)/2,shade);
      }
    }
    for(let col=0;col<3;col++){
      for(let row=0;row<2;row++){
        const n=off+col*3+row;
        indices.push(n,n+1,n+3,n+3,n+1,n+4);
      }
    }
  }
  const tintPalette=[0xb8c4a3,0xc9cfad,0xddd1a3,0xbac9bc,0xadc0b3,0xcbd4ac];
  function pine(x,z,h,slim){
    const y=ground(x,z)-.06, spin=rng()*TAU, radius=h*(slim?.17:.205)*(1+rng()*.19);
    const leanX=(rng()-.5)*h*.105, leanZ=(rng()-.5)*h*.075;
    const leader=(u)=>[x+leanX*u*u,y+h*u,z+leanZ*u*u];
    const trunk=h*(.023+rng()*.009);
    for(let j=0;j<3;j++){
      const a=leader(j/3),b=leader((j+1)/3);
      p.beam(a,b,trunk*(1-j*.25),j===0?'#67503a':'#8b7050');
    }
    const tiers=Math.round(7+h*1.02),tint=new T.Color(tintPalette[Math.floor(rng()*tintPalette.length)]);
    for(let k=0;k<tiers;k++){
      const u=(k+rng()*.21)/(tiers-.08),v=.19+.79*u,base=leader(v);
      const arms=5+Math.floor(rng()*3)+(k<4?1:0),yaw= spin+k*2.386+(rng()-.5)*.42;
      for(let j=0;j<arms;j++) {
        const a=yaw+j*TAU/arms+(rng()-.5)*.29;
        const len=radius*(1-u*.93)**.69*(.76+rng()*.33)*(k===0?.85:1);
        const spread=len*(.33+rng()*.10);
        const drop=h*(.042+rng()*.043)*(1-u*.63);
        const shade=tint.clone().multiplyScalar((.65+.35*u)*(.80+rng()*.34));
        branch(base[0],base[1]+(rng()-.5)*h*.028,base[2],a,len,spread,drop,shade);
      }
    }
    // Small dead branches keep the lower trunk open, as on wind-pruned coastal spruce.
    for(let k=0;k<3;k++){
      const u=.12+rng()*.28,a=rng()*TAU,b=leader(u),l=radius*(.23+rng()*.27);
      p.beam(b,[b[0]+Math.cos(a)*l,b[1]-.13,b[2]+Math.sin(a)*l],trunk*.25,'#6c5742');
    }
  }
  const sightline=(x,z)=>
    (z>.45 && x>-7.2 && x<-.68 && z<5.6) ||
    (x>.4 && x<7.6 && z>-4 && z<.75) ||
    (x>5.1 && x<10.4 && z>2.25 && z<6.6) ||
    (x<-9.3 && z>-3.24 && z<2.6);
  for(let i=0;i<3700&&trees.length<128;i++){
    const x=rng()*27-13.5,z=rng()*17-8.5;
    if(relativeRadius(x,z)>.97||nearHouse(x,z,.59)||onPath(x,z,.72)||sightline(x,z))continue;
    const back=Math.min(1,Math.max(0,(-z+.5)/5));
    const outside=relativeRadius(x,z)>.81;
    const small=z>1.55||outside&&z>-.6;
    const h=small? .72+rng()**1.65*2.12 : 2.62+back*1.10+rng()**1.2*2.86;
    const radius=(small?.22:.32)+h*.086;
    if(trees.some(t=>Math.hypot(t.x-x,t.z-z)<t.radius+radius))continue;
    trees.push({x,z,radius});pine(x,z,h,rng()<.35);
  }
  const geom=new T.BufferGeometry();
  geom.setAttribute('position',new T.Float32BufferAttribute(positions,3));
  geom.setAttribute('uv',new T.Float32BufferAttribute(uvs,2));
  geom.setAttribute('color',new T.Float32BufferAttribute(colors,3));
  geom.setIndex(indices);geom.computeVertexNormals();
  const boughMap=texture(T,'land-spruce.webp',false);
  const material=lanternLight(new T.MeshStandardMaterial({
    map:boughMap,alphaTest:.25,alphaToCoverage:true,side:T.DoubleSide,vertexColors:true,roughness:.91,
    emissive:0x202c24,emissiveIntensity:.11,
  }));
  const forest=new T.Mesh(geom,material);
  forest.castShadow=true;forest.receiveShadow=true;forest.name='Coastal spruce woodland';
  group.add(forest);
  addUnderstory(T,group,site,rng);
}

function addUnderstory(T,group,site,rng) {
  const {ground,relativeRadius,onPath,nearHouse}=site;
  const pos=[],col=[],idx=[];
  const green=[0x6e8449,0x839457,0x475f42,0x809058,0x566b3e,0x748c62,0x98a06b].map(n=>new T.Color(n));
  const flowers=[0xddcfa8,0xba9bc4,0xd29bbe,0xc3b5d7,0xdddab8,0xcdab78].map(n=>new T.Color(n));
  function leaf(x,y,z,a,length,width,lift,c) {
    const off=pos.length/3,cs=Math.cos(a),sn=Math.sin(a),mx=x+cs*length*.52,mz=z+sn*length*.52;
    pos.push(x,y,z,mx-sn*width,y+lift*.66,mz+cs*width,x+cs*length,y+lift,z+sn*length,mx+sn*width,y+lift*.53,mz-cs*width);
    for(let i=0;i<4;i++)col.push(c.r,c.g,c.b);
    idx.push(off,off+1,off+2,off,off+2,off+3);
  }
  function shrub(x,z,h,blossom) {
    const y=ground(x,z)+.023,c=green[Math.floor(rng()*green.length)],curved=Math.floor(12+h*23);
    const petals=flowers[Math.floor(rng()*flowers.length)];
    for(let k=0;k<curved;k++){
      const a=rng()*TAU,rr=Math.sqrt(rng()),w=h*.86;
      const mx=x+Math.cos(a)*w*rr,mz=z+Math.sin(a)*w*rr,hh=h*(1-rr*rr*.64)*(.69+rng()*.34);
      const dy=y+hh,shade=c.clone().multiplyScalar(.81+rng()*.50);
      for(let b=0;b<4;b++){
        const aa=a+b*2.4,r=(.10+rng()*.15)*h+.036;
        leaf(mx,dy-b*.058,mz,aa,r*1.8,r*.43,r*(.45+rng()),shade);
      }
      if(blossom&&rng()<.39){
        const s=.016+h*.045;
        for(let b=0;b<4;b++)leaf(mx,dy+.034,mz,a+b*1.57,s,s*.49,s*.42,petals);
      }
    }
  }
  for(let i=0;i<860;i++){
    const x=rng()*26-13,z=rng()*16-8;
    if(relativeRadius(x,z)>1||nearHouse(x,z,.03)||onPath(x,z,.53))continue;
    const edge=onPath(x,z,1.13),patch=Math.sin(x*.91+z*.81)+Math.sin(z*1.22-x*.51);
    if(!edge&&patch<-.33)continue;
    const size=.065 + rng()**1.5*(edge?.36:.42);
    shrub(x,z,size,(edge||patch>.78)&&rng()<.35);
  }
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setAttribute('color',new T.Float32BufferAttribute(col,3));
  g.setIndex(idx);g.computeVertexNormals();
  const flowersMesh=new T.Mesh(g,lanternLight(new T.MeshStandardMaterial({side:T.DoubleSide,roughness:.88,vertexColors:true})));
  flowersMesh.name='Bilberry, ferns and flower gardens';flowersMesh.receiveShadow=true;
  group.add(flowersMesh);
}

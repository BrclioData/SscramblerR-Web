// Textured timber, stone courses, slate and recessed illuminated interiors.
// Shared bitmap resources are uploaded once; static faces are batched by surface.
const cache = new WeakMap();

function materialTexture(T, name) {
  if (typeof document === 'undefined') return null;
  let textures = cache.get(T);
  if (!textures) { textures = new Map(); cache.set(T, textures); }
  if (!textures.has(name)) {
    const texture = new T.TextureLoader().load(new URL('./assets/arch-' + name + '.webp', document.baseURI).href);
    texture.colorSpace = T.SRGBColorSpace;
    texture.wrapS = texture.wrapT = name.startsWith('window-') ? T.ClampToEdgeWrapping : T.RepeatWrapping;
    texture.anisotropy = 8;
    textures.set(name, texture);
  }
  return textures.get(name);
}

const v=(a,b)=>[b[0]-a[0],b[1]-a[1],b[2]-a[2]];
const normalize=a=>{const n=Math.hypot(...a)||1; return a.map(k=>k/n);};
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];

export function makeSurfaces(T, group, room) {
  const channels=new Map(), palette=new Map(), lightMaterials=[];
  function triangle(key, points, uv, tint='#ffffff') {
    if(!channels.has(key)) channels.set(key,{positions:[],uvs:[],colors:[]});
    if(!palette.has(tint)) palette.set(tint,new T.Color(tint));
    const channel=channels.get(key),c=palette.get(tint);
    for(let i=0;i<3;i++){channel.positions.push(...points[i]);channel.uvs.push(...uv[i]);channel.colors.push(c.r,c.g,c.b);}
  }
  function quad(key,a,b,c,d,repeatX=1,repeatY=1,tint='#ffffff',offsetX=0,offsetY=0) {
    const uv=[[offsetX,offsetY],[offsetX+repeatX,offsetY],[offsetX+repeatX,offsetY+repeatY],[offsetX,offsetY+repeatY]];
    triangle(key,[a,b,c],[uv[0],uv[1],uv[2]],tint);triangle(key,[a,c,d],[uv[0],uv[2],uv[3]],tint);
  }
  function block(x,y,z,w,h,d,key,tint='#ffffff',tile=1.5) {
    const l=x-w/2,r=x+w/2,lo=y-h/2,hi=y+h/2,f=z+d/2,b=z-d/2;
    quad(key,[l,lo,f],[r,lo,f],[r,hi,f],[l,hi,f],w/tile,h/tile,tint);
    quad(key,[r,lo,b],[l,lo,b],[l,hi,b],[r,hi,b],w/tile,h/tile,tint);
    quad(key,[r,lo,f],[r,lo,b],[r,hi,b],[r,hi,f],d/tile,h/tile,tint);
    quad(key,[l,lo,b],[l,lo,f],[l,hi,f],[l,hi,b],d/tile,h/tile,tint);
    quad(key,[l,hi,f],[r,hi,f],[r,hi,b],[l,hi,b],w/tile,d/tile,tint);
  }
  function timber(a,b,width,depth=width,tint='#b1977f') {
    const axis=normalize(v(a,b)),len=Math.hypot(...v(a,b));
    const localX=normalize(cross(axis,Math.abs(axis[2])<.89?[0,0,1]:[0,1,0])),localZ=normalize(cross(localX,axis));
    const corner=(ctr,j)=>ctr.map((n,i)=>n+localX[i]*width*.5*[-1,1,1,-1][j]+localZ[i]*depth*.5*[1,1,-1,-1][j]);
    for(let k=0;k<4;k++) {
      const next=(k+1)%4;
      quad('oak',corner(a,k),corner(b,k),corner(b,next),corner(a,next),len/1.65,(k%2?depth:width)/.83,tint,k*.22,.15+k*.16);
    }
    quad('oak',corner(b,0),corner(b,1),corner(b,2),corner(b,3),width/.60,depth/.60,tint);
    quad('oak',corner(a,3),corner(a,2),corner(a,1),corner(a,0),width/.60,depth/.60,tint);
  }
  function finish() {
    for(const [key,data] of channels) {
      const geo=new T.BufferGeometry();
      geo.setAttribute('position',new T.Float32BufferAttribute(data.positions,3));
      geo.setAttribute('uv',new T.Float32BufferAttribute(data.uvs,2));
      geo.setAttribute('color',new T.Float32BufferAttribute(data.colors,3));
      geo.computeVertexNormals();geo.computeBoundingSphere();
      let mat;
      if(key==='lightView'){
        mat=new T.MeshBasicMaterial({map:materialTexture(T,'window-'+room),vertexColors:true,side:T.DoubleSide,toneMapped:false});
        lightMaterials.push(mat);
      } else if(key==='glass'){
        mat=new T.MeshPhysicalMaterial({vertexColors:true,roughness:.26,metalness:.12,clearcoat:.8,clearcoatRoughness:.22,transparent:true,opacity:.28,side:T.DoubleSide,depthWrite:false});
      } else {
        const tex=materialTexture(T,key);
        mat=new T.MeshStandardMaterial({map:tex,bumpMap:tex,bumpScale:key==='masonry'?.043:key==='oak'?.012:.026,roughness:.88,side:T.DoubleSide,vertexColors:true});
      }
      const mesh=new T.Mesh(geo,mat);
      mesh.name=key==='lightView'?'Illuminated recessed interiors':'Architectural '+key;
      mesh.castShadow=key!=='lightView'&&key!=='glass';mesh.receiveShadow=key!=='lightView'&&key!=='glass';
      group.add(mesh);
    }
    return lightMaterials;
  }
  return {triangle,quad,block,timber,finish};
}

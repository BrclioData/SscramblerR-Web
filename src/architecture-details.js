import {createPainter,seedRandom} from './island-geometry.js';
import {makeSurfaces} from './architecture-surfaces.js';

const TAU=2*Math.PI;
const stone=['#a59983','#b1a28c','#958b78','#b4a78d','#a49c87'];
const timber='#89745b', carved='#ac9678', deep='#5b5145', iron='#4a504a';
export {timber,carved,deep,iron};
export function architecture(T,group,name) {
  const raw=createPainter(T,group),s=makeSurfaces(T,group,name),rng=seedRandom(3102+name.length);
  const pick=list=>list[Math.floor(rng()*list.length)];
  const oak=(a,b,w=.085,d=w,tint=timber)=>s.timber(a,b,w,d,tint);
  const point=(x,z,angle=0)=>(u,y,depth=0)=>[x+u*Math.cos(angle)+depth*Math.sin(angle),y,z-u*Math.sin(angle)+depth*Math.cos(angle)];
  function plinth(x,z,w,d,top,base=-.12) {
    s.block(x,(top+base)/2,z,w,top-base,d,'masonry','#d9d9cc',1.42);
    s.block(x,top+.045,z,w+.09,.10,d+.09,'masonry','#e0d7bf',1.15);
  }
  function plasterBox(x,y,z,w,h,d) {
    raw.box(x,y,z,w,h,d,'#bda98a');
    for(const sign of [-1,1]){
      const lo=y-h/2,hi=y+h/2;
      for(const fy of [lo+.036,hi-.06]) {
        oak([x-w/2-.035,fy,z+sign*(d/2+.035)],[x+w/2+.035,fy,z+sign*(d/2+.035)],.115,.105);
        oak([x+sign*(w/2+.025),fy,z-d/2],[x+sign*(w/2+.025),fy,z+d/2],.11,.11);
      }
      for(let i=0,n=Math.max(2,Math.round(w/.76));i<=n;i++){
        const xx=x-w/2+i*w/n,zz=z+sign*(d/2+.031);
        oak([xx,lo,zz],[xx,hi,zz],.082,.087);
      }
      for(let i=0,n=Math.max(2,Math.round(d/.77));i<=n;i++){
        const xx=x+sign*(w/2+.030),zz=z-d/2+i*d/n;
        oak([xx,lo,zz],[xx,hi,zz],.085,.085);
      }
    }
  }
  // A ridge may run across the façade or toward it. The return frame is also used for gable windows.
  function roof(x,z,w,d,eave,rise,axis='z',tile='slate',opts={}) {
    const transform=(u,y,v)=>axis==='z'?[x+v,y,z+u]:[x+u,y,z+v];
    const run=(axis==='z'?w:d)/2,len=(axis==='z'?d:w)/2;
    const tint=opts.tint||'#d3cfc4';
    for(const sign of [-1,1]) {
      const v=sign*run,edge1=transform(-len,eave,v),edge2=transform(len,eave,v);
      const top1=transform(-len,eave+rise,0),top2=transform(len,eave+rise,0);
      s.quad(tile,edge1,edge2,top2,top1,len*1.64,Math.hypot(run,rise)*.74,tint,.23,.10);
      oak(transform(-len-.04,eave-.035,v),transform(len+.04,eave-.035,v),.100,.111,deep);
      for(let u=-len+.11;u<len;u+=.24) {
        const a=transform(u,eave+.014,v),b=transform(u,eave-.144,v-sign*.083);
        oak(a,b,.048,.064,carved);
      }
    }
    for(const side of [-1,1]) {
      const u=side*len,tip=transform(u,eave+rise,0);
      raw.tri(transform(u,eave,-run),transform(u,eave,run),tip,opts.gableColor||'#b19b78');
      for(const sign of [-1,1]){
        oak(tip,transform(u,eave,vEnd(sign)),.120,.145,deep);
        oak(transform(u+side*.046,eave+rise-.031,0),transform(u+side*.046,eave-.029,sign*(run+.015)),.051,.065,carved);
      }
      if(!opts.bare) {
        const f=(v,h)=>transform(u+side*.028,h,v);
        oak(f(0,eave),f(0,eave+rise-.08),.105,.12);
        for(const t of [.44,.76]) {
          const y=eave+rise*(1-t);
          oak(f(-run*t,y),f(run*t,y),t===.76?.085:.067,.09);
          for(const sign of [-1,1])oak(f(sign*run*t,y),f(sign*run*t*.43,y+(rise*(1-t*.43)-rise*(1-t))*.72),.065,.065);
        }
      }
    }
    function vEnd(sign){return sign*(run+.03);}
    oak(transform(-len-.065,eave+rise+.015,0),transform(len+.065,eave+rise+.015,0),.105,.135,deep);
    for(const sign of [-1,1]) {
      const a=transform(sign*len,eave+rise+.01,0);
      raw.taper(a[0],a[1]+.126,a[2],.018,.042,.25,7,'#766b51');
    }
    return {run,len,transform};
  }
  function arched(x,z,angle,bottom,w,h,opts={}) {
    const pt=point(x,z,angle), half=w/2,arch=opts.rise??Math.min(w*.48,h*.46),spring=bottom+h-arch;
    const face=opts.relief??.17, glass=.014,div=opts.divisions??(w>1.40?5:w>.84?3:2);
    const archHeight=u=>spring+arch*Math.sqrt(Math.max(0,1-(u/half)**2));
    const uvA=opts.crop||[0,0,1,1];
    const tex=(u,y)=>[uvA[0]+(u/w+.5)*(uvA[2]-uvA[0]),uvA[1]+(y-bottom)/h*(uvA[3]-uvA[1])];
    const tri=(a,b,c)=>s.triangle('lightView',[pt(a[0],a[1],glass),pt(b[0],b[1],glass),pt(c[0],c[1],glass)],[tex(...a),tex(...b),tex(...c)]);
    tri([-half,bottom],[half,bottom],[half,spring]);tri([-half,bottom],[half,spring],[-half,spring]);
    const casing=opts.stone ? '#b0a186' : (opts.trim||carved),width=opts.width??Math.min(.115,w*.09);
    for(let i=0;i<20;i++){
      const a=i*Math.PI/20,b=(i+1)*Math.PI/20;
      const arc=(ang,r,depth=face)=>pt(Math.cos(ang)*(half+r),spring+Math.sin(ang)*(arch+r),depth);
      tri([0,spring],[half*Math.cos(a),spring+arch*Math.sin(a)],[half*Math.cos(b),spring+arch*Math.sin(b)]);
      raw.quad(arc(a,0),arc(b,0),arc(b,width),arc(a,width),opts.stone?stone[Math.floor(i/2)%stone.length]:casing);
      raw.quad(arc(a,0,glass),arc(b,0,glass),arc(b,0),arc(a,0),'#685640');
      raw.beam(arc(a,width+.004,face+.01),arc(b,width+.004,face+.01),.035,casing);
    }
    for(const sign of [-1,1]){
      raw.quad(pt(sign*half,bottom,glass),pt(sign*half,spring,glass),pt(sign*half,spring,face),pt(sign*half,bottom,face),'#715d44');
      oak(pt(sign*(half+width*.46),bottom,face),pt(sign*(half+width*.46),spring+.015,face),width,width*.86,casing);
    }
    oak(pt(-half-width,bottom-.018,face),pt(half+width,bottom-.018,face),Math.max(.055,width),.16,casing);
    const mullion=opts.mullion||'#705b40',mw=opts.lead??(w>1.40?.043:.028);
    for(let i=1;i<div;i++){
      const u=-half+w*i/div;
      raw.beam(pt(u,bottom+.012,face-.036),pt(u,archHeight(u)-.012,face-.036),mw,mullion,mw*1.35);
      if(i%2===0&&w>1.40)raw.beam(pt(u+.017,bottom,face-.028),pt(u+.017,archHeight(u)-.027,face-.028),.012,'#b29a6d');
    }
    const levels=opts.rows??(h>2?[.21,.44,.65]:[.45]);
    for(const t of levels){
      const y=bottom+t*(spring-bottom);
      raw.beam(pt(-half,y,face-.032),pt(half,y,face-.032),mw*.86,mullion);
    }
    raw.beam(pt(-half,spring,face-.017),pt(half,spring,face-.017),mw*1.11,mullion);
    if(w>.64)for(let i=1;i<(w>1.35?8:5);i++){
      const a=i*Math.PI/(w>1.35?8:5);
      raw.beam(pt(0,spring,face-.025),pt(Math.cos(a)*half,spring+Math.sin(a)*arch,face-.025),mw*.62,mullion);
    }
  }
  function door(x,z,angle,bottom,w,h) {
    const pt=point(x,z,angle);
    const h1=h*.72;
    s.quad('oak',pt(-w/2,bottom),pt(w/2,bottom),pt(w/2,bottom+h),pt(-w/2,bottom+h),.69,1.65,'#c99b72');
    arched(x+.012*Math.sin(angle),z+.012*Math.cos(angle),angle,bottom+.10,w*.81,h*.89,{divisions:2,rows:[.45,.8],crop:[.12,0,.72,.92],width:.07});
    for(const side of [-1,1]){
      oak(pt(side*w*.50,bottom,.14),pt(side*w*.50,bottom+h1,.14),.12,.14,carved);
      raw.rock(...pt(side*w*.11,bottom+h*.45,.185),.038,.043,.036,'#d2ae68');
    }
    oak(pt(0,bottom,.18),pt(0,bottom+h-.02,.18),.055,.064,deep);
  }
  function lantern(x,y,z,size=.22) {
    raw.taper(x,y,z,size*.37,size*.48,size,6,'#ffd98c',0,1,1,0,0,'light');
    raw.taper(x,y+size*.64,z,size*.14,size*.62,size*.31,6,iron);
    raw.taper(x,y-size*.57,z,size*.49,size*.20,size*.17,6,iron);
    raw.beam([x,y+size*.72,z],[x,y+size*.99,z],size*.075,iron);
    for(let i=0;i<4;i++){
      const a=i*Math.PI/2+.25,dx=Math.cos(a)*size*.41,dz=Math.sin(a)*size*.41;
      raw.beam([x+dx,y-size*.46,z+dz],[x+dx*.83,y+size*.48,z+dz*.83],size*.071,iron);
    }
  }
  function chimney(x,z,w,d,lo,hi) {
    s.block(x,(lo+hi)/2,z,w,hi-lo,d,'masonry','#c7c9bf',1.19);
    for(const y of [hi-.30,hi-.13,hi+.01])s.block(x,y,z,w+.096,.078,d+.10,'masonry','#d8c9ae',.85);
    raw.box(x,hi+.060,z,w*.72,.012,d*.70,'#353937');
    return [x,hi+.11,z];
  }
  function balcony(x,z,w,depth,y,rails=true) {
    for(let i=0,n=Math.ceil(w/.14);i<n;i++) {
      const a=x-w/2+i*w/n;
      s.quad('oak',[a,y,z+depth/2],[a+w/n-.009,y,z+depth/2],[a+w/n-.009,y,z-depth/2],[a,y,z-depth/2],.12,depth/.8,'#b6a289',i*.16,.12);
    }
    oak([x-w/2,y-.07,z+depth/2],[x+w/2,y-.07,z+depth/2],.15,.15);
    if(rails) {
      for(let i=0,n=Math.ceil(w/.27);i<=n;i++){
        const xx=x-w/2+i*w/n;
        oak([xx,y,z+depth/2],[xx,y+.50,z+depth/2],i===0||i===n?.085:.043);
      }
      oak([x-w/2-.04,y+.51,z+depth/2],[x+w/2+.04,y+.51,z+depth/2],.081,.089,carved);
    }
  }
  function flowers(x,y,z,width,colors=['#b29bbe','#d0b1c5','#c5b198']) {
    s.block(x,y+.075,z,width,.15,.28,'masonry','#b9b99b',.82);
    for(let i=0,n=Math.round(width*12);i<n;i++){
      const xx=x+(rng()-.5)*width,zz=z+(rng()-.5)*.25,h=.14+rng()*.22;
      raw.beam([xx,y+.13,zz],[xx+.017,y+h+.12,zz],.014,'#62775a');
      for(const sign of [-1,1])raw.tri([xx,y+.16,zz],[xx+.079*sign,y+h*.76+.14,zz+.026],[xx,y+.21,zz+.03],pick(['#738258','#566f53','#8b976e']));
      for(let j=0;j<3;j++)raw.rock(xx+(rng()-.5)*.06,y+h+.09+j*.034,zz,.03-j*.004,.043,.03,pick(colors));
    }
  }
  function vine(x,z,angle,lo,hi,spread=.44) {
    const pt=point(x,z,angle);
    for(let stem=0;stem<3;stem++) {
      let prev=pt(0,lo,.03);
      for(let i=1;i<14;i++){
        const f=i/13,xx=Math.sin(f*3.8+stem*1.28)*spread*f,current=pt(xx,lo+(hi-lo)*f,.045);
        raw.beam(prev,current,.018,'#72704e');prev=current;
        for(let k=0;k<4;k++){
          const xx2=xx+(rng()-.5)*.17,yy=current[1]+(rng()-.5)*.15,sgn=k%2?1:-1,sw=.060+rng()*.04;
          raw.quad(pt(xx2,yy,.052),pt(xx2+sw*sgn,yy+.027,.095),pt(xx2+sw*sgn*1.25,yy+.11,.087),pt(xx2,yy+.079,.048),pick(['#566e4c','#72865a','#698359','#829166']));
        }
      }
    }
  }
  function finish() {
    raw.finish();
    const lamps=group.children.filter(m=>m.material?.isMeshBasicMaterial).map(m=>m.material);
    lamps.push(...s.finish());
    group.userData.setLit=lit=>{for(const mat of lamps)mat.color.set(lit?0xffffff:0x283c50);};
    return group;
  }
  return {raw,s,oak,plinth,plasterBox,roof,arched,door,lantern,chimney,balcony,flowers,vine,point,pick,rng,finish};
}

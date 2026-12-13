import * as THREE from './lib/three.module.js';

const $ = id => document.getElementById(id);
const clamp = (v,a,b)=>Math.max(a,Math.min(b,v));
const lerp = (a,b,t)=>a+(b-a)*t;
const rand = (a,b)=>a+Math.random()*(b-a);
const dist2 = (ax,az,bx,bz)=>Math.hypot(ax-bx,az-bz);
function angLerp(a,b,t){ let d=(b-a)%(Math.PI*2); if(d>Math.PI)d-=Math.PI*2; if(d<-Math.PI)d+=Math.PI*2; return a+d*t; }
const ARENA = {x:16.4, z:10.4};

/* ================= AUDIO (all synthesized, no assets) ================= */
const SFX = {
  ctx:null, muted:false, musicTimer:null, musicStep:0,
  ensure(){ if(!this.ctx){ try{ this.ctx = new (window.AudioContext||window.webkitAudioContext)(); }catch(e){} }
    if(this.ctx && this.ctx.state==='suspended') this.ctx.resume(); },
  tone(freq, dur=0.15, type='sine', vol=0.18, slideTo=null, delay=0){
    if(!this.ctx || this.muted) return;
    const t = this.ctx.currentTime + delay;
    const o = this.ctx.createOscillator(), g = this.ctx.createGain();
    o.type=type; o.frequency.setValueAtTime(freq,t);
    if(slideTo) o.frequency.exponentialRampToValueAtTime(Math.max(20,slideTo), t+dur);
    g.gain.setValueAtTime(vol,t); g.gain.exponentialRampToValueAtTime(0.001,t+dur);
    o.connect(g).connect(this.ctx.destination); o.start(t); o.stop(t+dur+0.02);
  },
  noise(dur=0.2, vol=0.25, freq=1200){
    if(!this.ctx || this.muted) return;
    const t=this.ctx.currentTime, len=Math.floor(this.ctx.sampleRate*dur);
    const buf=this.ctx.createBuffer(1,len,this.ctx.sampleRate), d=buf.getChannelData(0);
    for(let i=0;i<len;i++) d[i]=(Math.random()*2-1)*(1-i/len);
    const src=this.ctx.createBufferSource(); src.buffer=buf;
    const f=this.ctx.createBiquadFilter(); f.type='bandpass'; f.frequency.value=freq;
    const g=this.ctx.createGain(); g.gain.value=vol;
    src.connect(f).connect(g).connect(this.ctx.destination); src.start(t);
  },
  collect(n=0){ const base=660*Math.pow(1.059, Math.min(n,12)); this.tone(base,0.12,'sine',0.2); this.tone(base*1.5,0.18,'sine',0.16,null,0.06); },
  shoot(){ this.tone(rand(700,820),0.13,'square',0.10,180); },
  dash(){ this.noise(0.22,0.22,900); this.tone(300,0.2,'sine',0.10,720); },
  boing(){ this.tone(180,0.28,'sine',0.25,620); this.tone(620,0.2,'triangle',0.15,240,0.05); },
  hit(){ this.tone(220,0.1,'square',0.16,90); this.noise(0.08,0.15,600); },
  hurt(){ this.tone(400,0.3,'sawtooth',0.22,80); this.noise(0.2,0.2,400); },
  pop(){ this.tone(500,0.12,'triangle',0.25,900); this.noise(0.15,0.2,1400); },
  boom(){ this.noise(0.7,0.5,300); this.tone(120,0.6,'sine',0.4,35); },
  fanfare(){ [523,659,784,1046,784,1046,1318].forEach((f,i)=>this.tone(f,0.22,'triangle',0.2,null,i*0.11)); },
  alarm(){ this.tone(880,0.15,'square',0.14); this.tone(880,0.15,'square',0.14,null,0.2); },
  suck(){ this.noise(0.8,0.14,500); this.tone(160,0.8,'sawtooth',0.06,420); },
  startMusic(){
    if(this.musicTimer || !this.ctx) return;
    const bass=[130.8,130.8,174.6,196.0,130.8,130.8,146.8,164.8];
    const lead=[523,659,784,659, 587,740,880,740, 523,659,784,1046, 880,784,659,587];
    let step=0;
    this.musicTimer=setInterval(()=>{
      if(this.muted || !this.ctx) return;
      const s=step%16;
      this.tone(bass[Math.floor(s/2)],0.22,'triangle',0.045);
      if(s%2===0) this.tone(lead[s],0.16,'sine',0.028);
      if(s%4===2) this.noise(0.03,0.015,6000);
      step++;
    },210);
  }
};

/* ================= THREE SETUP ================= */
const renderer = new THREE.WebGLRenderer({antialias:true, powerPreference:'high-performance'});
renderer.setPixelRatio(Math.min(window.devicePixelRatio||1, window.innerWidth<820 ? 1.8 : 2));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.domElement.className='gl';
$('app').prepend(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x87ceeb);
scene.fog = new THREE.Fog(0x9fd8e8, 34, 85);
const camera = new THREE.PerspectiveCamera(55, window.innerWidth/window.innerHeight, 0.1, 220);
camera.position.set(0,14,16);

const hemi = new THREE.HemisphereLight(0xdff6ff, 0x40506a, 0.95); scene.add(hemi);
const sun = new THREE.DirectionalLight(0xffffff, 1.55);
sun.position.set(14,24,10); sun.castShadow=true;
sun.shadow.mapSize.set(window.innerWidth<820?1024:2048, window.innerWidth<820?1024:2048);
sun.shadow.camera.left=-26; sun.shadow.camera.right=26; sun.shadow.camera.top=26; sun.shadow.camera.bottom=-26;
sun.shadow.camera.far=70; sun.shadow.bias=-0.0004;
scene.add(sun);
const fill = new THREE.DirectionalLight(0x88bbff, 0.5); fill.position.set(-12,10,-8); scene.add(fill);

/* shared geo / material caches */
const GEO = {
  sph: new THREE.SphereGeometry(1,22,16),
  sphLo: new THREE.SphereGeometry(1,14,10),
  box: new THREE.BoxGeometry(1,1,1),
  cyl: new THREE.CylinderGeometry(1,1,1,18),
  cone: new THREE.ConeGeometry(1,1,18),
  tor: new THREE.TorusGeometry(1,0.16,10,30),
};
const matCache = new Map();
function M(color, rough=0.75, metal=0.05, emissive=0x000000, eInt=0){
  const k = color+'|'+rough+'|'+metal+'|'+emissive+'|'+eInt;
  if(!matCache.has(k)) matCache.set(k, new THREE.MeshStandardMaterial({color, roughness:rough, metalness:metal, emissive, emissiveIntensity:eInt}));
  return matCache.get(k);
}
function glassMat(color=0xbfefff, op=0.20){
  return new THREE.MeshStandardMaterial({color, transparent:true, opacity:op, roughness:0.06, metalness:0.1, depthWrite:false});
}
function part(parent, geo, material, sx,sy,sz, x=0,y=0,z=0, cast=true){
  const m = new THREE.Mesh(geo, material);
  m.scale.set(sx,sy,sz); m.position.set(x,y,z);
  m.castShadow = cast; m.receiveShadow = false;
  parent.add(m); return m;
}

/* ================= WORLD ================= */
function floorTexture(a,b,speck,rx=9,ry=6){
  const c=document.createElement('canvas'); c.width=c.height=256;
  const g=c.getContext('2d');
  const n=4, s=256/n;
  for(let i=0;i<n;i++) for(let j=0;j<n;j++){ g.fillStyle=((i+j)%2===0)?a:b; g.fillRect(i*s,j*s,s,s); }
  g.fillStyle=speck;
  for(let i=0;i<260;i++){ g.globalAlpha=Math.random()*0.25; g.fillRect(Math.random()*256,Math.random()*256,2,2); }
  g.globalAlpha=1;
  const t=new THREE.CanvasTexture(c);
  t.wrapS=t.wrapT=THREE.RepeatWrapping; t.repeat.set(rx,ry); t.anisotropy=4;
  return t;
}
const floorMat = new THREE.MeshStandardMaterial({roughness:0.55, metalness:0.05});
const floor = new THREE.Mesh(new THREE.PlaneGeometry(38,26), floorMat);
floor.rotation.x=-Math.PI/2; floor.receiveShadow=true; scene.add(floor);

const outerMat = new THREE.MeshStandardMaterial({color:0x3d7ea6, roughness:1});
const outer = new THREE.Mesh(new THREE.CircleGeometry(60,40), outerMat);
outer.rotation.x=-Math.PI/2; outer.position.y=-0.06; outer.receiveShadow=true; scene.add(outer);

/* arena walls */
const wallMat = new THREE.MeshStandardMaterial({color:0xffffff, roughness:0.6});
const trimMat = new THREE.MeshStandardMaterial({color:0xffd93d, roughness:0.4, emissive:0x553300, emissiveIntensity:0.4});
function buildWall(x,z,len,rotY){
  const g=new THREE.Group(); g.position.set(x,0,z); g.rotation.y=rotY;
  part(g, GEO.box, wallMat, len,1.15,0.7, 0,0.58,0);
  part(g, GEO.cyl, trimMat, 0.3,len/2,0.3, 0,1.18,0).rotation.z=Math.PI/2;
  scene.add(g); return g;
}
buildWall(0,-11.4,35.6,0); buildWall(0,11.4,35.6,0);
buildWall(-17.4,0,23.4,Math.PI/2); buildWall(17.4,0,23.4,Math.PI/2);
[[-17.4,-11.4],[17.4,-11.4],[-17.4,11.4],[17.4,11.4]].forEach(([x,z])=>{
  const g=new THREE.Group(); g.position.set(x,0,z);
  part(g, GEO.cyl, wallMat, 0.65,2.2,0.65, 0,1.1,0);
  part(g, GEO.sphLo, trimMat, 0.8,0.8,0.8, 0,2.35,0);
  scene.add(g);
});

/* ---- prop builders (placed just outside the playable rect) ---- */
function makeDuckMesh(scale=1, bodyCloneMat=null){
  const g=new THREE.Group();
  const bodyMat = bodyCloneMat || M(0xffd93d,0.55);
  const body = part(g, GEO.sph, bodyMat, 0.88,0.62,0.72, 0,0.62,0);
  part(g, GEO.sph, bodyMat, 0.46,0.46,0.44, 0.55,1.12,0);
  const beak = part(g, GEO.cone, M(0xff8c1a,0.5), 0.30,0.55,0.34, 1.02,1.05,0); beak.rotation.z=-Math.PI/2;
  part(g, GEO.sphLo, M(0x141414,0.3), 0.09,0.09,0.09, 0.78,1.28,0.26, false);
  part(g, GEO.sphLo, M(0x141414,0.3), 0.09,0.09,0.09, 0.78,1.28,-0.26, false);
  const tail = part(g, GEO.cone, bodyMat, 0.34,0.6,0.4, -0.85,0.95,0); tail.rotation.z=0.9;
  const w1 = part(g, GEO.sphLo, M(0xf2b705,0.6), 0.55,0.16,0.3, -0.1,0.78,0.7); w1.rotation.x=0.35;
  const w2 = part(g, GEO.sphLo, M(0xf2b705,0.6), 0.55,0.16,0.3, -0.1,0.78,-0.7); w2.rotation.x=-0.35;
  part(g, GEO.box, M(0xff8c1a,0.6), 0.5,0.12,0.55, 0.15,0.07,0);
  g.scale.setScalar(scale);
  g.userData.bodyMat = bodyMat; g.userData.body = body;
  return g;
}
function makeRoachMesh(){
  const g=new THREE.Group();
  const bodyMat = M(0x8a4b16,0.35).clone();
  part(g, GEO.sph, bodyMat, 0.72,0.34,0.52, 0,0.38,0);
  part(g, GEO.sphLo, bodyMat, 0.34,0.26,0.36, 0.62,0.34,0);
  part(g, GEO.box, M(0x4a2408,0.4), 1.05,0.08,0.07, -0.08,0.68,0);
  part(g, GEO.sphLo, M(0xff2244,0.3,0,0xff2244,1.2), 0.07,0.07,0.07, 0.85,0.42,0.16,false);
  part(g, GEO.sphLo, M(0xff2244,0.3,0,0xff2244,1.2), 0.07,0.07,0.07, 0.85,0.42,-0.16,false);
  for(let s=-1;s<=1;s+=2) for(let i=0;i<3;i++){
    const leg = part(g, GEO.cyl, M(0x3a1c05,0.6), 0.035,0.55,0.035, 0.35-i*0.32,0.22,s*0.6,false);
    leg.rotation.x = s*1.05; leg.rotation.z = 0.35-i*0.3;
    const ant = part(g, GEO.cyl, M(0x3a1c05,0.6), 0.025,0.7,0.025, 0.95,0.55,s*0.25,false);
    ant.rotation.z=-1.05; ant.rotation.x=s*0.35;
  }
  /* tiny chef hat — Chef Legs demands it */
  part(g, GEO.cyl, M(0xffffff,0.7), 0.26,0.3,0.26, 0.55,0.68,0);
  part(g, GEO.sphLo, M(0xffffff,0.7), 0.34,0.22,0.34, 0.55,0.88,0);
  g.userData.bodyMat=bodyMat;
  return g;
}
function makePigeonMesh(){
  const g=new THREE.Group();
  const bodyMat = M(0x8d99ae,0.7).clone();
  part(g, GEO.sph, bodyMat, 0.82,0.6,0.56, 0,0.62,0);
  part(g, GEO.sphLo, M(0x2ec4b6,0.35,0.3), 0.4,0.42,0.4, 0.55,1.05,0);
  part(g, GEO.sphLo, bodyMat, 0.3,0.3,0.28, 0.78,1.32,0);
  const beak = part(g, GEO.cone, M(0xff9f1c,0.5), 0.11,0.3,0.11, 1.12,1.3,0,false); beak.rotation.z=-Math.PI/2;
  part(g, GEO.sphLo, M(0xff2244,0.3,0,0xff2244,0.8), 0.07,0.07,0.07, 0.95,1.42,0.17,false);
  part(g, GEO.sphLo, M(0xff2244,0.3,0,0xff2244,0.8), 0.07,0.07,0.07, 0.95,1.42,-0.17,false);
  part(g, GEO.box, M(0x6c757d,0.7), 0.65,0.12,0.55, -0.85,0.75,0).rotation.z=0.25;
  const mkWing = s=>{
    const pivot=new THREE.Group(); pivot.position.set(0.05,0.95,s*0.4); g.add(pivot);
    const w=part(pivot, GEO.box, M(0xa8b3c4,0.75), 0.95,0.08,1.05, -0.1,0,s*0.55);
    w.rotation.y = s*0.25; return pivot;
  };
  const wingL=mkWing(1), wingR=mkWing(-1);
  part(g, GEO.cyl, M(0xff9f1c,0.6), 0.05,0.4,0.05, 0.1,0.15,0.18,false);
  part(g, GEO.cyl, M(0xff9f1c,0.6), 0.05,0.4,0.05, 0.1,0.15,-0.18,false);
  g.userData.bodyMat=bodyMat; g.userData.wingL=wingL; g.userData.wingR=wingR;
  return g;
}

/* prop sets per chapter */
const bathGroup=new THREE.Group(), kitchenGroup=new THREE.Group(), spaceGroup=new THREE.Group();
scene.add(bathGroup, kitchenGroup, spaceGroup);
(function buildBathroom(){
  const tub=new THREE.Group(); tub.position.set(-13.5,-15); bathGroup.add(tub);
  part(tub, GEO.box, M(0xf4fbff,0.3), 8,2.2,4.4, 0,1.1,0);
  part(tub, GEO.box, M(0x9be7ff,0.15), 7.2,0.4,3.6, 0,2.15,0);
  part(tub, GEO.sphLo, M(0xffffff,0.4), 1.1,0.5,1.1, -2,2.4,0.8);
  part(tub, GEO.sphLo, M(0xffffff,0.4), 0.9,0.45,0.9, 0.5,2.45,-0.7);
  const d=makeDuckMesh(1.4); d.position.set(1.6,2.2,0.4); d.rotation.y=0.7; tub.add(d);
  part(tub, GEO.cyl, M(0xc0c8d0,0.25,0.8), 0.18,2.2,0.18, -3.4,3.2,-1.4);
  const toilet=new THREE.Group(); toilet.position.set(14.5,-15); bathGroup.add(toilet);
  part(toilet, GEO.cyl, M(0xffffff,0.35), 0.9,1.3,0.9, 0,0.65,0);
  part(toilet, GEO.box, M(0xf4fbff,0.35), 1.9,2.2,0.8, 0,1.8,-1.1);
  part(toilet, GEO.cyl, M(0x9be7ff,0.2), 0.72,0.25,0.72, 0,1.32,0);
  const sink=new THREE.Group(); sink.position.set(14,-15.2); sink.position.x=8; bathGroup.add(sink);
  part(sink, GEO.box, M(0xffffff,0.35), 5,2,2, 0,1,0);
  part(sink, GEO.cyl, M(0xdff6ff,0.2), 1.1,0.4,1.1, 0,2.1,0);
  /* giant bubbles drifting in the bath corner */
  for(let i=0;i<7;i++){
    const b=part(bathGroup, GEO.sphLo, glassMat(0xcfefff,0.35), rand(0.4,0.9),rand(0.4,0.9),rand(0.4,0.9), rand(-17,-10), rand(2.5,5), rand(-16,-13), false);
    b.userData.float=true;
  }
})();
(function buildKitchen(){
  const fridge=new THREE.Group(); fridge.position.set(12.5,-16); kitchenGroup.add(fridge);
  part(fridge, GEO.box, M(0xe8f4ff,0.3,0.3), 4.5,8,3, 0,4,0);
  part(fridge, GEO.box, M(0xff5d7d,0.5), 1.1,1.4,0.15, -1.2,5.6,1.55,false);
  part(fridge, GEO.box, M(0xffd93d,0.5), 0.9,1,0.15, 0.9,6.2,1.55,false);
  part(fridge, GEO.box, M(0x4ecdc4,0.5), 0.8,0.8,0.15, 0.2,4.4,1.55,false);
  const oven=new THREE.Group(); oven.position.set(-12.5,-15.5); kitchenGroup.add(oven);
  part(oven, GEO.box, M(0x2b2d42,0.4,0.5), 5,4,2.6, 0,2,0);
  part(oven, GEO.box, M(0x11131f,0.2,0.6), 3.6,2,0.2, 0,2.3,1.35,false);
  part(oven, GEO.cyl, M(0xc0c8d0,0.3,0.8), 0.12,2.8,0.12, 0,3.6,1.55).rotation.z=Math.PI/2;
  for(let i=0;i<4;i++) part(oven, GEO.cyl, M(0x555b6e,0.4,0.6), 0.32,0.15,0.32, -1.5+i,4.15,0.6,false);
  /* fallen giant spoon + mug */
  const spoon=new THREE.Group(); spoon.position.set(-15,0.3,9); spoon.rotation.y=0.7; kitchenGroup.add(spoon);
  part(spoon, GEO.cyl, M(0xd8dee9,0.2,0.9), 0.28,7,0.28, 0,0,2.5).rotation.x=Math.PI/2;
  const bowl=part(spoon, GEO.sphLo, M(0xd8dee9,0.2,0.9), 1.5,0.5,1.1, 0,0,-1.8);
  const mug=new THREE.Group(); mug.position.set(15,0,10); kitchenGroup.add(mug);
  part(mug, GEO.cyl, M(0xff5d7d,0.45), 1.3,2.4,1.3, 0,1.2,0);
  part(mug, GEO.cyl, M(0x5a3311,0.3), 1.1,0.2,1.1, 0,2.35,0,false);
  const handle=part(mug, GEO.tor, M(0xff5d7d,0.45), 0.9,0.9,0.9, 1.6,1.3,0); handle.rotation.y=Math.PI/2;
  /* cupboards along the back */
  for(let i=0;i<5;i++){
    const c=new THREE.Group(); c.position.set(-8+i*4,-16.2,0); kitchenGroup.add(c);
    part(c, GEO.box, M(i%2?0xf4a261:0xe76f51,0.65), 3.4,3.4,1.6, 0,5.4,0);
    part(c, GEO.sphLo, M(0xffd93d,0.35,0.7), 0.18,0.18,0.18, 0,5.2,0.9,false);
  }
})();
(function buildSpace(){
  /* stars */
  const pts=[]; for(let i=0;i<500;i++){ const a=Math.random()*Math.PI*2, r=rand(35,90), y=rand(6,42); pts.push(Math.cos(a)*r,y,Math.sin(a)*r); }
  const sg=new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.Float32BufferAttribute(pts,3));
  const stars=new THREE.Points(sg, new THREE.PointsMaterial({color:0xffffff,size:0.55,sizeAttenuation:true,transparent:true,opacity:0.9}));
  spaceGroup.add(stars);
  /* planets */
  const p1=part(spaceGroup, GEO.sph, M(0xff9f7d,0.8), 5,5,5, -34,17,-38,false);
  part(spaceGroup, GEO.tor, M(0xffd93d,0.6), 7.5,7.5,7.5, -34,17,-38,false).rotation.x=1.15;
  part(spaceGroup, GEO.sph, M(0x4ecdc4,0.8), 3,3,3, 36,13,-30,false);
  part(spaceGroup, GEO.sph, M(0xb388ff,0.8), 2.2,2.2,2.2, 28,20,-42,false);
  /* floating rocks at corners */
  [[-20,-14],[20,-14],[-20,14],[20,14],[0,-19]].forEach(([x,z],i)=>{
    const r=part(spaceGroup, GEO.sphLo, M(0x5b4a8a,0.9), rand(1.6,2.8),rand(1.2,2),rand(1.6,2.8), x,rand(1,3),z);
    r.rotation.set(rand(0,3),rand(0,3),rand(0,3)); r.userData.float=true; r.userData.isRock=true;
  });
  /* crystals */
  [[-18,8],[18,-9],[-18,-8],[18,9]].forEach(([x,z])=>{
    const c=part(spaceGroup, GEO.cone, M(0x4ecdc4,0.2,0.2,0x2a9d8f,0.7), 0.9,3.4,0.9, x,1.7,z,false);
    c.rotation.z=rand(-0.25,0.25); c.userData.float=true;
  });
  /* the world's most majestic flamingo */
  const fl=new THREE.Group(); fl.position.set(-19.5,0,10); fl.rotation.y=0.9; spaceGroup.add(fl);
  part(fl, GEO.sph, M(0xff6fb5,0.6), 1.9,1.3,1.2, 0,2.6,0);
  part(fl, GEO.cyl, M(0xff6fb5,0.6), 0.32,2.6,0.32, 1.5,4,0).rotation.z=-0.35;
  part(fl, GEO.sphLo, M(0xff6fb5,0.6), 0.62,0.55,0.55, 2.1,5.2,0);
  const fb=part(fl, GEO.cone, M(0xffe066,0.5), 0.3,1.1,0.3, 2.75,5.05,0); fb.rotation.z=-1.9;
  part(fl, GEO.cyl, M(0xe85d9e,0.6), 0.12,2.6,0.12, 0.4,1.3,0.3,false);
  part(fl, GEO.cyl, M(0xe85d9e,0.6), 0.12,2.6,0.12, 0.4,1.3,-0.3,false);
})();

const CHAPTER_STYLE = {
  1:{bg:0x87ceeb, fog:0xa8dff2, floorA:'#e8fbff', floorB:'#79c7e3', speck:'#ffffff', outer:0x2e6d8f, wall:0xf4fbff, trim:0xffd93d, hemi:0.85, sunC:0xffffff, outA:'#7fb6cc', outB:'#4d84a3'},
  2:{bg:0xffc98a, fog:0xffd9a6, floorA:'#fff1cf', floorB:'#f2a65a', speck:'#d94f04', outer:0x7a4a26, wall:0xfff3e0, trim:0xe63946, hemi:1.0, sunC:0xffe3b3, outA:'#c98a54', outB:'#96603a'},
  3:{bg:0x170b38, fog:0x24104d, floorA:'#43308a', floorB:'#23124f', speck:'#4ecdc4', outer:0x120826, wall:0x6c4ab0, trim:0x4ecdc4, hemi:0.75, sunC:0xbfa8ff, outA:'#2c1c5e', outB:'#1a0f3d'},
};
function applyChapterStyle(n){
  const s=CHAPTER_STYLE[n];
  scene.background.setHex(s.bg); scene.fog.color.setHex(s.fog);
  const old=floorMat.map;
  floorMat.map=floorTexture(s.floorA,s.floorB,s.speck); floorMat.needsUpdate=true;
  if(old) old.dispose();
  const oldOuter=outerMat.map;
  outerMat.map=floorTexture(s.outA,s.outB,s.speck,26,26); outerMat.color.setHex(0xffffff); outerMat.needsUpdate=true;
  if(oldOuter) oldOuter.dispose();
  wallMat.color.setHex(s.wall); trimMat.color.setHex(s.trim);
  hemi.intensity=s.hemi; sun.color.setHex(s.sunC);
  bathGroup.visible = n===1; kitchenGroup.visible = n===2; spaceGroup.visible = n===3;
}

/* ================= PLAYER (Sir Bubblesworth III) ================= */
function buildPlayer(){
  const root=new THREE.Group();          // position + yaw
  const tilt=new THREE.Group(); root.add(tilt);   // bob / pitch / squash
  /* hover base */
  const ring=part(tilt, GEO.tor, M(0x9aa7b8,0.25,0.85), 0.82,0.82,0.82, 0,-0.95,0);
  ring.rotation.x=Math.PI/2; ring.scale.set(0.82,0.82,0.5);
  const glowMat=new THREE.MeshStandardMaterial({color:0x4ecdc4, emissive:0x2ec4b6, emissiveIntensity:2.2, roughness:0.4});
  const glow=part(tilt, GEO.tor, glowMat, 0.6,0.6,0.6, 0,-1.02,0,false); glow.rotation.x=Math.PI/2;
  for(let i=0;i<3;i++){
    const a=i/3*Math.PI*2;
    const leg=part(tilt, GEO.cyl, M(0x6c7a8d,0.35,0.8), 0.09,0.8,0.09, Math.cos(a)*0.55,-0.55,Math.sin(a)*0.55);
    leg.rotation.z=Math.cos(a)*0.4; leg.rotation.x=-Math.sin(a)*0.4;
    part(tilt, GEO.sphLo, glowMat, 0.14,0.14,0.14, Math.cos(a)*0.78,-0.85,Math.sin(a)*0.78,false);
  }
  /* rocket pods */
  [-1,1].forEach(s=>{
    part(tilt, GEO.sphLo, M(0x2a9d8f,0.35,0.5), 0.42,0.34,0.3, -0.1,-0.55,s*0.98);
    const flame=part(tilt, GEO.cone, new THREE.MeshStandardMaterial({color:0xffb703,emissive:0xff8500,emissiveIntensity:1.8,transparent:true,opacity:0.85}), 0.2,0.55,0.2, -0.1,-0.95,s*0.98,false);
    flame.rotation.x=Math.PI; flame.userData.flame=true;
  });
  /* bowl */
  const bowl=part(tilt, GEO.sph, glassMat(0xbfefff,0.13), 0.98,0.98,0.98, 0,0.15,0,false);
  bowl.renderOrder=3;
  const rim=part(tilt, GEO.tor, M(0xeafcff,0.15,0.2), 0.72,0.72,0.72, 0,0.92,0,false);
  rim.rotation.x=Math.PI/2; rim.scale.set(0.72,0.72,0.45);
  /* water */
  const water=part(tilt, GEO.sphLo, glassMat(0x54c8e8,0.35), 0.84,0.8,0.84, 0,0.08,0,false);
  water.renderOrder=2;
  /* the knight himself — faces +X */
  const fish=new THREE.Group(); fish.position.y=0.1; fish.scale.setScalar(1.18); tilt.add(fish);
  const orange=M(0xff8c42,0.55,0.05,0x662200,0.35), orangeD=M(0xf26d21,0.55,0.05,0x551a00,0.3);
  part(fish, GEO.sph, orange, 0.84,0.6,0.58, 0,0,0);
  part(fish, GEO.sphLo, M(0xffd9a8,0.6), 0.52,0.38,0.4, 0.3,-0.18,0,false);
  const tailPivot=new THREE.Group(); tailPivot.position.set(-0.7,0,0); fish.add(tailPivot);
  const tail=part(tailPivot, GEO.cone, orangeD, 0.42,0.75,0.14, -0.42,0,0);
  tail.rotation.z=Math.PI/2; tailPivot.rotation.z=0.08;
  const finT=part(fish, GEO.cone, orangeD, 0.3,0.5,0.12, -0.15,0.55,0); finT.rotation.z=-0.35;
  [-1,1].forEach(s=>{
    const f=part(fish, GEO.cone, orangeD, 0.28,0.55,0.1, 0.15,-0.12,s*0.52);
    f.rotation.x=s*1.2; f.rotation.z=0.5;
    part(fish, GEO.sphLo, M(0xffffff,0.25), 0.19,0.19,0.19, 0.55,0.18,s*0.32,false);
    part(fish, GEO.sphLo, M(0x141414,0.2), 0.105,0.105,0.105, 0.68,0.2,s*0.42,false);
    part(fish, GEO.sphLo, M(0xffffff,0.2), 0.04,0.04,0.04, 0.73,0.26,s*0.47,false);
  });
  const mouth=part(fish, GEO.tor, M(0x7a2d00,0.6), 0.13,0.13,0.13, 0.76,-0.1,0,false);
  mouth.rotation.y=Math.PI/2; mouth.scale.set(0.13,0.13,0.5);
  /* crown */
  const crown=new THREE.Group(); crown.position.set(0.16,0.6,0); crown.rotation.z=0.22; crown.scale.setScalar(0.8); fish.add(crown);
  part(crown, GEO.cyl, M(0xffd60a,0.25,0.85), 0.34,0.24,0.34, 0,0,0);
  for(let i=0;i<5;i++){
    const a=i/5*Math.PI*2;
    part(crown, GEO.cone, M(0xffd60a,0.25,0.85), 0.11,0.3,0.11, Math.cos(a)*0.27,0.24,Math.sin(a)*0.27,false);
  }
  part(crown, GEO.sphLo, M(0xff2244,0.2,0.2,0xff2244,0.9), 0.11,0.11,0.11, 0.3,0.02,0,false);
  /* toaster cannon (hidden until ch2) */
  const cannon=new THREE.Group(); cannon.position.set(0.55,-0.28,0.62); tilt.add(cannon);
  part(cannon, GEO.box, M(0xc0c8d0,0.3,0.8), 0.75,0.62,0.6, 0,0,0);
  part(cannon, GEO.box, M(0xe63946,0.4), 0.78,0.16,0.63, 0,0.3,0,false);
  const slot=part(cannon, GEO.box, M(0x141414,0.6), 0.5,0.1,0.16, 0.1,0.42,0,false);
  slot.rotation.z=-0.12;
  part(cannon, GEO.cyl, M(0x555b6e,0.35,0.8), 0.1,0.7,0.1, -0.42,-0.2,0).rotation.z=Math.PI/2.4;
  const glowLight=new THREE.PointLight(0x66e0ff, 6, 7, 1.8); glowLight.position.set(0,-0.6,0); tilt.add(glowLight);
  scene.add(root);
  return {root, tilt, fish, tailPivot, cannon, glowMat, glowLight, ring};
}
const P = buildPlayer();

/* ================= BOSS: VAC-5000 ================= */
function buildBoss(){
  const root=new THREE.Group();
  const bodyG=new THREE.Group(); bodyG.position.y=1.9; root.add(bodyG);
  const bodyMat=M(0x5b8a99,0.35,0.65).clone();
  part(bodyG, GEO.sph, bodyMat, 2.0,1.55,1.65, 0,0,0);
  part(bodyG, GEO.cyl, M(0x47707f,0.4,0.6), 1.35,1.2,1.35, 1.55,0,0).rotation.z=Math.PI/2;
  /* nozzle */
  const noz=new THREE.Group(); noz.position.set(2.45,-0.25,0); bodyG.add(noz);
  const cone=part(noz, GEO.cone, M(0xe63946,0.45,0.3), 1.25,1.7,1.25, 0.8,0,0); cone.rotation.z=-Math.PI/2;
  const mouthM=part(noz, GEO.cyl, new THREE.MeshStandardMaterial({color:0x12060a,roughness:0.9}), 1.05,0.25,1.05, 1.62,0,0,false);
  mouthM.rotation.z=Math.PI/2;
  part(noz, GEO.tor, M(0xffd60a,0.4,0.5), 1.1,1.1,1.1, 1.45,0,0,false).rotation.y=Math.PI/2;
  /* hose over the top */
  const hosePts=[[-0.4,1.5,0],[-1.4,1.75,0.3],[-2.3,1.3,0.5],[-2.7,0.4,0.55]];
  hosePts.forEach(([x,y,z])=>part(bodyG, GEO.tor, M(0x8338ec,0.55), 0.62,0.62,0.62, x,y,z));
  /* wheels */
  const wheels=[];
  [-1,1].forEach(s=>{
    const w=new THREE.Group(); w.position.set(-0.4,-1.55,s*1.55); bodyG.add(w);
    const tyre=part(w, GEO.cyl, M(0x1d1d2b,0.8), 0.95,0.55,0.95, 0,0,0); tyre.rotation.x=Math.PI/2;
    part(w, GEO.cyl, M(0xffd60a,0.35,0.7), 0.4,0.6,0.4, 0,0,0,false).rotation.x=Math.PI/2;
    wheels.push(w);
  });
  /* googly stalk eyes */
  const eyeGroups=[];
  [-1,1].forEach(s=>{
    const eg=new THREE.Group(); eg.position.set(1.15,1.35,s*0.85); bodyG.add(eg);
    part(eg, GEO.cyl, M(0xc0c8d0,0.35,0.8), 0.09,0.8,0.09, 0,0.35,0,false);
    const ball=new THREE.Group(); ball.position.y=0.8; eg.add(ball);
    part(ball, GEO.sphLo, M(0xffffff,0.25), 0.34,0.34,0.34, 0,0,0,false);
    part(ball, GEO.sphLo, M(0x141414,0.2), 0.16,0.16,0.16, 0.22,0.02,0,false);
    eyeGroups.push(ball);
  });
  /* Gary in his jar-dome */
  const dome=new THREE.Group(); dome.position.set(-0.35,1.75,0); bodyG.add(dome);
  const jar=part(dome, GEO.sph, glassMat(0xcfffe8,0.22), 0.95,0.95,0.95, 0,0.35,0,false); jar.renderOrder=3;
  part(dome, GEO.cyl, M(0xff9f1c,0.5), 0.55,0.8,0.55, 0,-0.15,0);
  part(dome, GEO.sphLo, M(0x7bf1a8,0.5), 0.52,0.58,0.5, 0,0.55,0);
  part(dome, GEO.sphLo, M(0x141414,0.2), 0.2,0.26,0.12, 0.42,0.62,0.22,false).rotation.y=0.5;
  part(dome, GEO.sphLo, M(0x141414,0.2), 0.2,0.26,0.12, 0.42,0.62,-0.22,false).rotation.y=-0.5;
  part(dome, GEO.sphLo, M(0xff8fab,0.5), 0.12,0.08,0.08, 0.48,0.38,0,false);
  const garyArm=part(dome, GEO.cyl, M(0x7bf1a8,0.5), 0.09,0.75,0.09, 0.25,0.05,0.62,false);
  garyArm.rotation.x=-0.9;
  /* coffee-pod weakpoint on the back */
  const podMat=new THREE.MeshStandardMaterial({color:0xffb703, emissive:0xff8500, emissiveIntensity:1.6, roughness:0.4});
  part(bodyG, GEO.cyl, podMat, 0.55,0.55,0.55, -1.95,0.75,0,false).rotation.z=Math.PI/2.6;
  /* antenna + beacon */
  part(bodyG, GEO.cyl, M(0xc0c8d0,0.35,0.8), 0.06,1.2,0.06, -1.4,2.1,-0.7,false).rotation.z=0.3;
  const beaconMat=new THREE.MeshStandardMaterial({color:0xff2244, emissive:0xff2244, emissiveIntensity:2, roughness:0.4});
  part(bodyG, GEO.sphLo, beaconMat, 0.2,0.2,0.2, -1.58,2.72,-0.7,false);
  /* side vents */
  [-1,1].forEach(s=>{ for(let i=0;i<3;i++) part(bodyG, GEO.box, M(0x2b3a42,0.6), 1.1,0.16,0.14, 0.2,0.5-i*0.35,s*1.62,false); });
  const light=new THREE.PointLight(0xff5566, 10, 13, 1.8); light.position.set(0,1,0); bodyG.add(light);
  root.traverse(o=>{ if(o.isMesh) o.castShadow=true; });
  scene.add(root);
  return {root, bodyG, bodyMat, podMat, beaconMat, garyArm, eyeGroups, wheels, light};
}

/* ================= PICKUPS / PROJECTILES / PARTICLES ================= */
function makeBubblePickup(){
  const g=new THREE.Group();
  const s=part(g, GEO.sphLo, glassMat(0x9be7ff,0.4), 0.55,0.55,0.55, 0,0,0,false); s.renderOrder=2;
  part(g, GEO.sphLo, M(0xffffff,0.2), 0.13,0.13,0.13, 0.22,0.25,0.35,false);
  const ring=part(g, GEO.tor, new THREE.MeshStandardMaterial({color:0x4ecdc4,emissive:0x2ec4b6,emissiveIntensity:1.6}), 0.85,0.85,0.85, 0,-0.35,0,false);
  ring.rotation.x=Math.PI/2; ring.scale.set(0.85,0.85,0.4);
  return g;
}
function makeButterPickup(){
  const g=new THREE.Group();
  part(g, GEO.box, M(0xfff6d8,0.6), 1.15,0.35,0.85, 0,-0.1,0);
  part(g, GEO.box, M(0xffd60a,0.45,0,0xff8500,0.25), 0.95,0.5,0.68, 0,0.22,0);
  const ring=part(g, GEO.tor, new THREE.MeshStandardMaterial({color:0xffd60a,emissive:0xff8500,emissiveIntensity:1.4}), 0.95,0.95,0.95, 0,-0.3,0,false);
  ring.rotation.x=Math.PI/2; ring.scale.set(0.95,0.95,0.4);
  return g;
}
function makeHeartPickup(){
  const g=new THREE.Group();
  const hm=new THREE.MeshStandardMaterial({color:0xff5d7d, emissive:0xd8113f, emissiveIntensity:0.7, roughness:0.4});
  part(g, GEO.sphLo, hm, 0.34,0.34,0.24, -0.24,0.18,0,false);
  part(g, GEO.sphLo, hm, 0.34,0.34,0.24, 0.24,0.18,0,false);
  const tip=part(g, GEO.cone, hm, 0.62,0.75,0.24, 0,-0.22,0,false); tip.rotation.x=Math.PI; tip.rotation.y=0;
  tip.rotation.z=Math.PI;
  return g;
}
function makeToastMesh(){
  const g=new THREE.Group(); g.scale.setScalar(1.4);
  part(g, GEO.box, M(0xb5651d,0.7), 0.14,0.68,0.6, 0,0,0);
  part(g, GEO.box, M(0xffe8b0,0.7), 0.17,0.52,0.46, 0,0,0,false);
  part(g, GEO.box, M(0xffd60a,0.5,0,0xff8500,0.35), 0.18,0.14,0.3, 0,0.18,0,false);
  return g;
}
const particles=[];
const pGeoS = new THREE.SphereGeometry(1,8,6);
const pGeoB = new THREE.BoxGeometry(1,1,1);
function burst(x,y,z,color,count=12,speed=5,size=0.13,life=0.55,grav=-4,up=3){
  for(let i=0;i<count;i++){
    if(particles.length>260) break;
    const mat=new THREE.MeshBasicMaterial({color, transparent:true, opacity:1});
    const m=new THREE.Mesh(Math.random()<0.5?pGeoS:pGeoB, mat);
    const s=size*rand(0.6,1.5); m.scale.set(s,s,s);
    m.position.set(x,y,z);
    const a=Math.random()*Math.PI*2, sp=speed*rand(0.3,1);
    particles.push({m, vx:Math.cos(a)*sp, vz:Math.sin(a)*sp, vy:rand(0.5,1)*up, life:life*rand(0.6,1.2), max:life, grav,
      rx:rand(-6,6), rz:rand(-6,6)});
    scene.add(m);
  }
}
const rings=[];
function spawnRing(x,y,z,color,maxR=4){
  const mat=new THREE.MeshBasicMaterial({color, transparent:true, opacity:0.9, side:THREE.DoubleSide});
  const m=new THREE.Mesh(new THREE.RingGeometry(0.82,1,40), mat);
  m.rotation.x=-Math.PI/2; m.position.set(x,y,z); m.scale.setScalar(0.3);
  scene.add(m); rings.push({m,life:0.55,max:0.55,maxR});
}
function updateParticles(dt){
  for(let i=particles.length-1;i>=0;i--){
    const p=particles[i]; p.life-=dt;
    if(p.life<=0 || p.m.position.y<-0.4){ scene.remove(p.m); p.m.material.dispose(); particles.splice(i,1); continue; }
    p.vy+=p.grav*dt;
    p.m.position.x+=p.vx*dt; p.m.position.y+=p.vy*dt; p.m.position.z+=p.vz*dt;
    p.m.rotation.x+=p.rx*dt; p.m.rotation.z+=p.rz*dt;
    p.m.material.opacity=clamp(p.life/p.max,0,1);
  }
  for(let i=rings.length-1;i>=0;i--){
    const r=rings[i]; r.life-=dt;
    if(r.life<=0){ scene.remove(r.m); r.m.geometry.dispose(); r.m.material.dispose(); rings.splice(i,1); continue; }
    const t=1-r.life/r.max;
    r.m.scale.setScalar(0.3+t*r.maxR); r.m.material.opacity=0.9*(1-t);
  }
}
function clearFx(){
  particles.forEach(p=>{scene.remove(p.m); p.m.material.dispose();}); particles.length=0;
  rings.forEach(r=>{scene.remove(r.m); r.m.geometry.dispose(); r.m.material.dispose();}); rings.length=0;
}

/* ================= STORY / DIALOGUE ================= */
const DIALOGUES = {
  intro1:[
    ['Narrator','In a perfectly normal flat lived SIR BUBBLESWORTH III — goldfish, knight of the sink, and part-time snail therapist. (He is GREAT at listening.)'],
    ['Gary · Galaxy-Best Buy','GALAXY-BEST BUY! Your tank water will power our mothership coffee machine! It is stuck in ECO MODE. ECO! Do you know how long that takes?!'],
    ['Sir Bubblesworth III','HE HAS STOLEN MY TANK. My good china tank. The one with the little castle. I shall deploy... THE WHEELS.'],
    ['Narrator','After the infamous Goldfish Tank Grand Prix — officially banned, forever — Bubbles bolted rocket-hover wheels to his bowl. Worth it.'],
    ['Quackers · Duck Union Rep','Mind the rubber ducks, Sir. We are on strike. We bounce now. It is a whole thing. DEMANDS have been filed.'],
    ['Sir Bubblesworth III','Collect my 8 escaped air bubbles, dodge my feathered former bathmates — and DASH through them to stun! For glory! For stains! For a nap!'],
  ],
  toKitchen:[
    ['Narrator','The Bathroom of Destiny lay behind him. Ahead: the Kitchen of Questionable Hygiene. It smelled of ambition and old toast.'],
    ['Chef Legs · Cockroach','WHO DARES ENTER MY KITCHEN?! I run a cooking show. 400 subscribers. Mostly ants. They are BRUTAL critics.'],
    ['Sir Bubblesworth III','Your kitchen is under new management. Mine. I brought toast. The toaster cannon was half price and twice as illegal.'],
    ['Don Coo · Pigeon Mafia','Nice bowl. Be a shame if something... landed on it. My boys collect crumbs. And debts. Mostly crumbs.'],
    ['Sir Bubblesworth III','Defeat 12 pests! Grab BUTTER for triple-toast chaos! Aim with your movement — or your mouse, if you are fancy.'],
    ['Chef Legs · Cockroach','You cannot win! I have standards! And six legs! Seven, if you count AMBITION!'],
  ],
  toBoss:[
    ['Narrator','Through a portal in the biscuit tin (do not ask) Bubbles reached the mothership dock — guarded by Gary\u2019s finest employee: the VAC-5000.'],
    ['VAC-5000','INTRUDER DETECTED. VACUUMING... VACUUMING... SPELLING CORE DAMAGED BUT SPIRIT UNBROKEN.'],
    ['Gary · Galaxy-Best Buy','Bubbles?! You came all this way for WATER?! Take the extended warranty! It covers everything except fun!'],
    ['Sir Bubblesworth III','I did not cross bathroom, kitchen and outer space for a warranty. I came for my castle. And your coffee machine owes me breakfast.'],
    ['Sir Bubblesworth III','Dodge the charge, DASH out of the suck-vortex, and toast that vacuum into next Tuesday. FINAL BOSS, baby.'],
    ['Narrator','He said \u201Cbaby\u201D because the writers had officially run out of cool.'],
  ],
  outro:[
    ['VAC-5000','CORE... TOASTED... RECOMMEND... AH... WARRANTY... EXPIRED...'],
    ['Gary · Galaxy-Best Buy','Fine! Take your tank! But I am keeping the beverage points! TWENTY THOUSAND POINTS!'],
    ['Sir Bubblesworth III','Justice! Hydration! And now, if you will excuse me — a knight\u2019s work is done. There is a castle with my name on it, and a nap with my name on that.'],
    ['Gary · Galaxy-Best Buy','Um... small confession. Your tank was only moved for cleaning. I just... panicked. And sold it. Sorry.'],
    ['Sir Bubblesworth III','...Gary?'],
    ['Gary · Galaxy-Best Buy','We still friends? I can get you employee discount on gravel. The GOOD gravel.'],
    ['Narrator','He got the gravel. THE END.'],
  ],
};
const dlgState={lines:[],idx:0,onDone:null,typing:false,full:'',shown:0,timer:null};
function showDialogue(lines,onDone){
  gameState='dialogue';
  dlgState.lines=lines; dlgState.idx=0; dlgState.onDone=onDone||null;
  $('dialogue').classList.remove('hidden');
  $('touchUI').classList.remove('playing');
  startDlgLine();
}
function startDlgLine(){
  const [who,text]=dlgState.lines[dlgState.idx];
  const sp=$('dlgSpeaker');
  sp.textContent=who;
  sp.className = who==='Narrator' ? 'narrator' : (who.startsWith('Gary')?'gary':'');
  dlgState.full=text; dlgState.shown=0; dlgState.typing=true;
  $('dlgText').textContent='';
  $('dlgNext').textContent='Tap / Space ▸';
  clearInterval(dlgState.timer);
  dlgState.timer=setInterval(()=>{
    dlgState.shown+=2;
    $('dlgText').textContent=text.slice(0,dlgState.shown);
    if(dlgState.shown>=text.length){ finishDlgLine(); }
  },16);
}
function finishDlgLine(){
  clearInterval(dlgState.timer);
  dlgState.typing=false; dlgState.shown=dlgState.full.length;
  $('dlgText').textContent=dlgState.full;
}
function advanceDialogue(){
  if(gameState!=='dialogue') return false;
  SFX.ensure();
  if(dlgState.typing){ finishDlgLine(); return true; }
  dlgState.idx++;
  if(dlgState.idx>=dlgState.lines.length){
    $('dialogue').classList.add('hidden');
    const cb=dlgState.onDone; dlgState.onDone=null;
    if(cb) cb();
  } else startDlgLine();
  return true;
}
function skipDialogue(){
  clearInterval(dlgState.timer);
  $('dialogue').classList.add('hidden');
  const cb=dlgState.onDone; dlgState.onDone=null;
  if(cb) cb();
}

/* ================= GAME STATE ================= */
let gameState='title';           // title | dialogue | play | transition | gameover | victory
let paused=false;
let chapter=1, gameTime=0, elapsed=0, lastTimerSec=-1;
let score=0, comboChain=0, comboMult=1, comboT=0, maxCombo=1;
let hp=5, maxHp=5, invulnT=0, hurtT=0, lastHurtAt=-10;
let kills2=0, bubblesGot=0, quota2=12, spawnTimer2=0, spawned2=0;
let fireCd=0, dashCd=0, dashT=0, dashQueued=false, fireHeld=false;
let tripleUntil=-1, shake=0;
let boss=null, bossDeadT=0;
let transitionCb=null, transitionT=0;
let titleOrbit=0;

const player = {
  pos:new THREE.Vector3(0,0,6), vel:{x:0,z:0}, facing:Math.PI/2, // facing -Z-ish (up-screen)
  dashDir:{x:0,z:-1},
};
const facingVec=()=>({x:Math.cos(player.facing), z:Math.sin(player.facing)});

let enemies=[], projectiles=[], pickups=[];

function updateHearts(){
  let h='';
  for(let i=0;i<maxHp;i++) h+=`<span class="${i<hp?'':'lost'}">♥</span>`;
  $('hearts').innerHTML=h;
}
function setObjective(text, prog){
  $('objText').textContent=text;
  $('objProg').textContent=prog||'';
}
function addScore(base, label){
  comboChain = comboT>0 ? comboChain+1 : 1;
  comboT=3;
  comboMult=clamp(1+Math.floor((comboChain-1)/3),1,5);
  maxCombo=Math.max(maxCombo,comboMult);
  const pts=base*comboMult;
  score+=pts;
  $('scoreVal').textContent=score.toLocaleString();
  const pop=$('scorePop');
  pop.textContent=`+${pts}`+(comboMult>1?`  ×${comboMult}`:'')+(label?`  ${label}`:'');
  pop.classList.remove('show'); void pop.offsetWidth; pop.classList.add('show');
  $('combo').textContent = comboMult>1 ? `COMBO ×${comboMult}` : '';
  return pts;
}
function showBanner(kicker,title,sub){
  $('chKicker').textContent=kicker; $('chTitle').textContent=title; $('chSub').textContent=sub||'';
  const b=$('chapterBanner');
  b.classList.remove('show'); void b.offsetWidth; b.classList.add('show');
}
function fitTouchFire(){
  $('btnFire').style.display = chapter>=2 ? '' : 'none';
}

/* ================= CHAPTER SETUP ================= */
function clearDynamic(){
  enemies.forEach(e=>scene.remove(e.mesh)); enemies=[];
  projectiles.forEach(p=>scene.remove(p.mesh)); projectiles=[];
  pickups.forEach(p=>scene.remove(p.mesh)); pickups=[];
  if(boss){ scene.remove(boss.root); boss=null; }
  $('bossWrap').classList.add('hidden');
  clearFx();
}
function resetPlayerForChapter(){
  player.pos.set(0,0,6.5); player.vel.x=0; player.vel.z=0;
  player.facing=-Math.PI/2; // -Z in (x,z) angle terms... direction (cos,sin)=(0,-1) up-screen
  dashT=0; dashCd=0; fireCd=0; tripleUntil=-1; invulnT=1; lastHurtAt=-10;
  P.root.position.copy(player.pos); P.root.rotation.y=-player.facing;
  P.cannon.visible = chapter>=2;
}
function spawnDuck(x,z,vx,vz){
  const mesh=makeDuckMesh(1); mesh.position.set(x,0,z); scene.add(mesh);
  const e={kind:'duck',mesh,hp:999,maxHp:999,radius:1.05, vel:{x:vx,z:vz}, stunT:0, phase:rand(0,6), flashT:0, hitCd:0,
           bodyMat:mesh.userData.bodyMat.clone()};
  mesh.userData.bodyMat = e.bodyMat;
  partBodyMat(mesh, e.bodyMat);
  enemies.push(e); return e;
}
function partBodyMat(mesh,mat){
  mesh.traverse(o=>{ if(o.isMesh && o.geometry===GEO.sph && o.scale.x>0.7 && o.position.y>0.4) o.material=mat; });
}
function spawnRoach(x,z){
  const mesh=makeRoachMesh(); mesh.position.set(x,0,z); scene.add(mesh);
  const e={kind:'roach',mesh,hp:2,maxHp:2,radius:0.95, vel:{x:0,z:0}, phase:rand(0,6), flashT:0, hitCd:0, bodyMat:mesh.userData.bodyMat};
  enemies.push(e); return e;
}
function spawnPigeon(x,z){
  const mesh=makePigeonMesh(); mesh.position.set(x,1.7,z); scene.add(mesh);
  const e={kind:'pigeon',mesh,hp:2,maxHp:2,radius:1.0, vel:{x:0,z:0}, phase:rand(0,6), flashT:0, hitCd:0,
           orbitA:rand(0,Math.PI*2), diveT:rand(3,5.5), divePhase:0, diveVel:{x:0,z:0}, bodyMat:mesh.userData.bodyMat,
           wingL:mesh.userData.wingL, wingR:mesh.userData.wingR};
  enemies.push(e); return e;
}
function spawnPickup(type,x,z){
  const mesh = type==='bubble'?makeBubblePickup(): type==='butter'?makeButterPickup(): makeHeartPickup();
  mesh.position.set(x,1.05,z); scene.add(mesh);
  pickups.push({type,mesh,phase:rand(0,6)});
}
function edgeSpawnPos(){
  for(let tries=0;tries<20;tries++){
    const side=Math.floor(rand(0,4));
    let x,z;
    if(side===0){x=rand(-15,15);z=-9.5;} else if(side===1){x=rand(-15,15);z=9.5;}
    else if(side===2){x=-15.5;z=rand(-9,9);} else {x=15.5;z=rand(-9,9);}
    if(dist2(x,z,player.pos.x,player.pos.z)>6) return {x,z};
  }
  return {x:0,z:-9};
}
function setupChapter(n){
  chapter=n;
  hp=maxHp; invulnT=0;
  clearDynamic();
  applyChapterStyle(n);
  resetPlayerForChapter();
  fitTouchFire();
  if(n===1){
    bubblesGot=0;
    const spots=[[-11,-6],[-4,-8.5],[4,-8],[11,-6],[12,3],[5,7],[-5,7.5],[-12,4]];
    spots.forEach(([x,z])=>spawnPickup('bubble',x,z));
    spawnDuck(-10,-3, 3.2,1.6); spawnDuck(9,-4, -2.8,2.2); spawnDuck(12,5, -3.4,-1.4);
    spawnDuck(-12,6, 2.6,-2.4); spawnDuck(0,-1, 1.8,3.0);
    setObjective('Collect the air bubbles! Dash through ducks to stun them','  0/8');
  } else if(n===2){
    kills2=0; spawned2=0; spawnTimer2=0.5;
    setObjective('Defeat the kitchen pests! Butter = triple toast','  0/12');
    for(let i=0;i<3;i++){ const s=edgeSpawnPos(); (i===2?spawnPigeon(s.x,s.z):spawnRoach(s.x,s.z)); spawned2++; }
  } else if(n===3){
    setObjective('Destroy the VAC-5000! Dash out of the suck-vortex','');
    const bm=buildBoss(); bm.root.position.set(0,0,-4.2); scene.add(bm.root);
    boss={...bm, hp:30, maxHp:30, radius:2.5, mode:'strafe', modeT:2.2, target:{x:0,z:-4}, cycle:0,
          chargeDir:{x:0,z:1}, spawnT:9, phase:1, flashT:0, dead:false, suckT:0, vel:{x:0,z:0}};
    $('bossWrap').classList.remove('hidden');
    updateBossBar();
  }
  updateHearts();
}
function updateBossBar(){
  if(!boss) return;
  $('bossBar').style.width = clamp(boss.hp/boss.maxHp*100,0,100)+'%';
}
function healFull(){ hp=maxHp; updateHearts(); }

/* ================= COMBAT ================= */
function damagePlayer(dmg, fromX, fromZ, bypassDash=false){
  if(gameState!=='play' || invulnT>0) return;
  if(dashT>0 && !bypassDash) return;
  hp-=dmg; updateHearts(); lastHurtAt=gameTime;
  const dx=player.pos.x-fromX, dz=player.pos.z-fromZ, d=Math.hypot(dx,dz)||1;
  player.vel.x=dx/d*13; player.vel.z=dz/d*13;
  invulnT=1.3; shake=Math.max(shake,0.55); hurtT=0.35;
  burst(player.pos.x,1.2,player.pos.z,0xff5d7d,14,6,0.16,0.5);
  SFX.hurt();
  if(hp<=0) doGameOver();
}
function setFlash(e,on){
  if(e.bodyMat && e.bodyMat.emissive){ e.bodyMat.emissive.setHex(on?0xffffff:0x000000); e.bodyMat.emissiveIntensity=on?0.85:0; }
}
function hurtEnemy(e,dmg,dirX,dirZ){
  if(e.kind==='duck'){ return; }
  e.hp-=dmg; e.flashT=0.14; setFlash(e,true);
  e.mesh.position.x+=dirX*0.55; e.mesh.position.z+=dirZ*0.55;
  burst(e.mesh.position.x,0.8,e.mesh.position.z,0xffd93d,8,4,0.12,0.4);
  SFX.hit();
  if(e.hp<=0){ onEnemyKilled(e); killEnemy(e); }
}
function killEnemy(e){
  const isPigeon=e.kind==='pigeon';
  burst(e.mesh.position.x, e.kind==='pigeon'?1.7:0.8, e.mesh.position.z, isPigeon?0xa8b3c4:0xffb703, 22, 7, 0.17, 0.6);
  burst(e.mesh.position.x, 0.8, e.mesh.position.z, 0xffffff, 8, 4, 0.12, 0.4);
  SFX.pop();
  scene.remove(e.mesh);
  const idx=enemies.indexOf(e); if(idx>=0) enemies.splice(idx,1);
  addScore(isPigeon?250:200, isPigeon?'PIGEON TOASTED!':'PEST TOASTED!');
  /* drops */
  if(chapter===2 && kills2+1>=0 && Math.random()<0.22 && !pickups.some(p=>p.type==='butter'))
    spawnPickup('butter', e.mesh.position.x, e.mesh.position.z);
  else if(Math.random()<0.13)
    spawnPickup('heart', e.mesh.position.x, e.mesh.position.z);
  if(chapter===2){
    /* kills2 already incremented by caller path below via flag */
  }
}
function fireToast(){
  const f=facingVec();
  const triple = gameTime<tripleUntil;
  const angles = triple ? [-0.19,0,0.19] : [0];
  angles.forEach(off=>{
    const a=player.facing+off;
    const dir={x:Math.cos(a), z:Math.sin(a)};
    const mesh=makeToastMesh();
    mesh.position.set(player.pos.x+dir.x*1.2, 1.25, player.pos.z+dir.z*1.2);
    mesh.rotation.y=-a;
    scene.add(mesh);
    projectiles.push({mesh, vx:dir.x*21, vz:dir.z*21, life:1.6, ang:a});
  });
  burst(player.pos.x+f.x*1.3,1.3,player.pos.z+f.z*1.3,0xffd60a,5,3,0.1,0.3,-2,1.5);
  SFX.shoot();
  fireCd=0.27;
  P.tilt.scale.set(0.92,0.92,1.08);
}
function tryDash(){
  if(dashCd>0 || gameState!=='play') return;
  const iv=inputVector();
  let dx=iv.x, dz=iv.z;
  if(Math.hypot(dx,dz)<0.15){ const f=facingVec(); dx=f.x; dz=f.z; }
  const d=Math.hypot(dx,dz)||1; dx/=d; dz/=d;
  player.dashDir={x:dx,z:dz};
  dashT=0.20; dashCd=0.85;
  player.vel.x=dx*24; player.vel.z=dz*24;
  player.facing=Math.atan2(dz,dx);
  SFX.dash();
  spawnRing(player.pos.x,0.25,player.pos.z,0x4ecdc4,2.2);
}

/* ================= ENEMY UPDATES ================= */
function updateEnemies(dt){
  for(let i=enemies.length-1;i>=0;i--){
    const e=enemies[i], m=e.mesh;
    e.flashT=Math.max(0,e.flashT-dt); if(e.flashT===0) setFlash(e,false);
    e.hitCd=Math.max(0,e.hitCd-dt);
    const dxp=player.pos.x-m.position.x, dzp=player.pos.z-m.position.z;
    const distP=Math.hypot(dxp,dzp);

    if(e.kind==='duck'){
      if(e.stunT>0){
        e.stunT-=dt; m.rotation.y+=9*dt;
        m.position.y=Math.abs(Math.sin(gameTime*6+e.phase))*0.15;
      } else {
        m.position.x+=e.vel.x*dt; m.position.z+=e.vel.z*dt;
        if(Math.abs(m.position.x)>ARENA.x-0.8){ e.vel.x*=-1; m.position.x=clamp(m.position.x,-ARENA.x+0.8,ARENA.x-0.8); }
        if(Math.abs(m.position.z)>ARENA.z-0.8){ e.vel.z*=-1; m.position.z=clamp(m.position.z,-ARENA.z+0.8,ARENA.z-0.8); }
        m.position.y=Math.abs(Math.sin(gameTime*4+e.phase))*0.22;
        m.rotation.y=angLerp(m.rotation.y,-Math.atan2(e.vel.z,e.vel.x),dt*8);
        m.rotation.z=Math.sin(gameTime*5+e.phase)*0.08;
      }
      /* player contact */
      if(distP<1.55 && gameState==='play'){
        if(dashT>0 && e.stunT<=0){
          e.stunT=2.6; e.vel.x*=-1.6; e.vel.z*=-1.6;
          addScore(150,'DUCK STUNNED!');
          burst(m.position.x,1.2,m.position.z,0xffe066,14,5,0.14,0.5);
          SFX.boing(); setFlash(e,true); setTimeout(()=>setFlash(e,false),180);
        } else if(e.stunT<=0){
          damagePlayer(1,m.position.x,m.position.z);
        }
      }
    }
    else if(e.kind==='roach'){
      e.phase+=dt;
      let mx=dxp/(distP||1), mz=dzp/(distP||1);
      const wob=Math.sin(e.phase*4.2)*0.6;
      const px=-mz*wob, pz=mx*wob;
      const sp = chapter===3?4.1:3.4;
      m.position.x+=(mx+px)*sp*dt*0.8; m.position.z+=(mz+pz)*sp*dt*0.8;
      m.position.x=clamp(m.position.x,-ARENA.x+0.6,ARENA.x-0.6);
      m.position.z=clamp(m.position.z,-ARENA.z+0.6,ARENA.z-0.6);
      m.position.y=Math.abs(Math.sin(gameTime*26+e.phase*7))*0.07;
      const want=-Math.atan2(mz+ pz, mx+px);
      m.rotation.y=angLerp(m.rotation.y,want,dt*7);
      if(distP<1.5 && gameState==='play'){
        if(dashT>0 && e.hitCd<=0){ e.hitCd=0.4; hurtEnemy(e,1,dxp/(distP||1)*-1,dzp/(distP||1)*-1); }
        else damagePlayer(1,m.position.x,m.position.z);
      }
    }
    else if(e.kind==='pigeon'){
      e.phase+=dt;
      const flap=Math.sin(gameTime*17+e.phase*9)*0.85;
      if(e.wingL) e.wingL.rotation.x=flap;
      if(e.wingR) e.wingR.rotation.x=-flap;
      e.diveT-=dt;
      if(e.divePhase===0){
        e.orbitA+=dt*0.55*(chapter===3?1.25:1);
        const r=7+Math.sin(gameTime*0.7+e.phase)*1.6;
        const tx=clamp(player.pos.x+Math.cos(e.orbitA)*r,-ARENA.x+1,ARENA.x-1);
        const tz=clamp(player.pos.z+Math.sin(e.orbitA)*r,-ARENA.z+1,ARENA.z-1);
        m.position.x=lerp(m.position.x,tx,dt*2.2);
        m.position.z=lerp(m.position.z,tz,dt*2.2);
        m.position.y=lerp(m.position.y,1.8+Math.sin(gameTime*4+e.phase)*0.25,dt*4);
        m.rotation.y=angLerp(m.rotation.y,-Math.atan2(player.pos.z-m.position.z,player.pos.x-m.position.x),dt*5);
        if(e.diveT<=0 && distP<9 && distP>2.2){
          e.divePhase=1; e.diveTime=0.62;
          const d=Math.hypot(dxp,dzp)||1;
          e.diveVel={x:dxp/d*11.5, z:dzp/d*11.5};
          SFX.tone(900,0.2,'sine',0.08,400);
        }
      } else {
        e.diveTime-=dt;
        m.position.x+=e.diveVel.x*dt; m.position.z+=e.diveVel.z*dt;
        m.position.x=clamp(m.position.x,-ARENA.x+0.7,ARENA.x-0.7);
        m.position.z=clamp(m.position.z,-ARENA.z+0.7,ARENA.z-0.7);
        m.position.y=lerp(m.position.y,1.0,dt*6);
        if(e.diveTime<=0){ e.divePhase=0; e.diveT=rand(3.2,5.2); }
      }
      if(distP<1.55 && gameState==='play'){
        if(dashT>0 && e.hitCd<=0){ e.hitCd=0.4; hurtEnemy(e,1,-dxp/(distP||1),-dzp/(distP||1)); }
        else damagePlayer(1,m.position.x,m.position.z);
      }
    }
    const punch = e.flashT>0 ? 1.12 : 1;
    m.scale.setScalar(punch * (e.kind==='duck'?1:1));
  }
}
/* NOTE: kill counting for chapter 2 happens in the projectile/dash hit path via onEnemyKilled */
function onEnemyKilled(e){
  if(chapter!==2 || e._counted) return;
  e._counted=true; kills2++;
  setObjective('Defeat the kitchen pests! Butter = triple toast',`  ${Math.min(kills2,quota2)}/${quota2}`);
  if(kills2>=quota2) chapterComplete();
}

/* ================= PROJECTILES & PICKUPS ================= */
function popupText(txt){
  const pop=$('scorePop'); pop.textContent=txt;
  pop.classList.remove('show'); void pop.offsetWidth; pop.classList.add('show');
}
function updateProjectiles(dt){
  for(let i=projectiles.length-1;i>=0;i--){
    const p=projectiles[i];
    p.life-=dt;
    p.mesh.position.x+=p.vx*dt; p.mesh.position.z+=p.vz*dt;
    p.mesh.rotation.x+=11*dt;
    const x=p.mesh.position.x, z=p.mesh.position.z;
    let dead=p.life<=0 || Math.abs(x)>ARENA.x+1.2 || Math.abs(z)>ARENA.z+1.2;
    if(!dead){
      for(let j=enemies.length-1;j>=0;j--){
        const e=enemies[j];
        if(e.kind==='duck') continue;
        if(dist2(x,z,e.mesh.position.x,e.mesh.position.z) < e.radius+0.45){
          const d=Math.hypot(p.vx,p.vz)||1;
          hurtEnemy(e,1,p.vx/d,p.vz/d);
          dead=true; break;
        }
      }
    }
    if(!dead && boss && !boss.dead){
      const bp=boss.root.position;
      if(dist2(x,z,bp.x,bp.z) < 2.85){
        hurtBoss(1);
        dead=true;
      }
    }
    if(dead){
      if(p.life>0) burst(x,1.25,z,0xd9a05b,6,3,0.1,0.35);
      scene.remove(p.mesh); projectiles.splice(i,1);
    }
  }
}
function updatePickups(dt){
  for(let i=pickups.length-1;i>=0;i--){
    const p=pickups[i];
    p.phase+=dt;
    p.mesh.position.y=1.05+Math.sin(gameTime*3+p.phase*3)*0.22;
    p.mesh.rotation.y+=dt*2.2;
    const d=dist2(p.mesh.position.x,p.mesh.position.z,player.pos.x,player.pos.z);
    if(d<1.45 && gameState==='play'){
      const px=p.mesh.position.x, pz=p.mesh.position.z;
      if(p.type==='bubble'){
        bubblesGot++;
        addScore(100,'AIR!');
        burst(px,1.1,pz,0x9be7ff,16,5,0.13,0.5);
        SFX.collect(comboChain);
        setObjective('Collect the air bubbles! Dash through ducks to stun them',`  ${bubblesGot}/8`);
        if(bubblesGot>=8) chapterComplete();
      } else if(p.type==='butter'){
        tripleUntil=gameTime+10;
        addScore(100,'TRIPLE TOAST!');
        burst(px,1.1,pz,0xffd60a,18,6,0.14,0.55,2,4);
        SFX.fanfare();
      } else if(p.type==='heart'){
        if(hp<maxHp){ hp++; updateHearts(); popupText('+1 ♥ HEALTH!'); }
        else { addScore(250,'FULL HP BONUS!'); }
        burst(px,1.1,pz,0xff8fab,16,5,0.14,0.5);
        SFX.collect(6);
      }
      scene.remove(p.mesh); pickups.splice(i,1);
    }
  }
}

/* ================= BOSS LOGIC ================= */
function hurtBoss(dmg){
  if(!boss || boss.dead) return;
  boss.hp-=dmg; boss.flashT=0.12;
  addScore(50,'');
  burst(boss.root.position.x,1.9,boss.root.position.z,0xffb703,10,5,0.13,0.4);
  SFX.hit();
  updateBossBar();
  if(boss.hp<=0) startBossDeath();
}
function startBossDeath(){
  boss.dead=true; bossDeadT=0;
  SFX.boom(); shake=1.2;
  burst(boss.root.position.x,2,boss.root.position.z,0xff8500,50,11,0.22,0.9);
  burst(boss.root.position.x,2,boss.root.position.z,0x4ecdc4,30,8,0.18,0.8);
  spawnRing(boss.root.position.x,0.4,boss.root.position.z,0xffb703,9);
  gameState='transition'; transitionT=2.0;
  transitionCb=()=>{ showDialogue(DIALOGUES.outro, showVictory); };
}
function updateBoss(dt){
  if(!boss) return;
  const b=boss, m=b.root;
  if(b.flashT>0){ b.flashT-=dt; b.bodyMat.emissive.setHex(0xffffff); b.bodyMat.emissiveIntensity=b.flashT>0?0.7:0; }
  if(b.dead){
    b.bodyG.rotation.z=lerp(b.bodyG.rotation.z,0.5,dt*2);
    b.bodyG.position.y=lerp(b.bodyG.position.y,1.0,dt*2);
    b.garyArm.rotation.x=-2.4+Math.sin(gameTime*7)*0.5;
    if(Math.random()<dt*3) burst(m.position.x+rand(-2,2),rand(1,3),m.position.z+rand(-1.5,1.5),0x666677,6,3,0.2,0.8,1.5,1);
    return;
  }
  /* phases */
  const ratio=b.hp/b.maxHp;
  const newPhase = ratio>0.66?1: ratio>0.33?2:3;
  if(newPhase!==b.phase){
    b.phase=newPhase;
    popupText(newPhase===2?'VAC-5000 IS SPICY NOW!':'VAC-5000 ENRAGED!!');
    SFX.alarm(); shake=Math.max(shake,0.5);
    b.beaconMat.color.setHex(newPhase===3?0xff0022:0xff8c1a);
  }
  const speedMul = b.phase===1?1: b.phase===2?1.25:1.55;
  b.modeT-=dt;
  const dxp=player.pos.x-m.position.x, dzp=player.pos.z-m.position.z;
  const distP=Math.hypot(dxp,dzp)||1;

  if(b.mode==='strafe'){
    if(dist2(m.position.x,m.position.z,b.target.x,b.target.z)<1.5){
      b.target={x:rand(-12,12), z:rand(-8,4)};
    }
    const tx=b.target.x-m.position.x, tz=b.target.z-m.position.z, td=Math.hypot(tx,tz)||1;
    const sp=3.4*speedMul;
    m.position.x+=tx/td*sp*dt; m.position.z+=tz/td*sp*dt;
    m.rotation.y=angLerp(m.rotation.y,-Math.atan2(tz,tx),dt*4);
    b.bodyG.position.y=1.9+Math.sin(gameTime*3+b.phase)*0.12;
    if(b.modeT<=0){
      b.cycle=(b.cycle||0)+1;
      b.mode = (b.cycle%2===1) ? 'teleCharge' : 'suck';
      b.modeT = b.mode==='teleCharge' ? 0.75 : 3.2;
      if(b.mode==='teleCharge') SFX.alarm(); else SFX.suck();
    }
  }
  else if(b.mode==='teleCharge'){
    m.rotation.y=angLerp(m.rotation.y,-Math.atan2(dzp,dxp),dt*7);
    b.bodyG.position.y=1.62;
    b.beaconMat.emissiveIntensity = (Math.sin(gameTime*30)>0)?3.2:0.4;
    if(Math.random()<dt*20) burst(m.position.x-Math.cos(b.root.rotation.y)*-2,0.4,m.position.z,0x9999aa,1,2,0.18,0.4,1,1);
    if(b.modeT<=0){
      b.mode='charge'; b.modeT=1.15;
      const a=Math.atan2(dzp,dxp);
      b.chargeDir={x:Math.cos(a), z:Math.sin(a)};
      m.rotation.y=-a;
      SFX.suck();
    }
  }
  else if(b.mode==='charge'){
    const sp=15.5*speedMul;
    m.position.x+=b.chargeDir.x*sp*dt; m.position.z+=b.chargeDir.z*sp*dt;
    b.bodyG.position.y=1.85+Math.sin(gameTime*22)*0.05;
    b.wheels.forEach(w=>w.rotation.z-=dt*9);
    if(Math.random()<dt*26) burst(m.position.x,0.4,m.position.z,0xaab0bb,2,3,0.15,0.4,1,1.5);
    if(Math.abs(m.position.x)>ARENA.x-2 || Math.abs(m.position.z)>ARENA.z-2 || b.modeT<=0){
      m.position.x=clamp(m.position.x,-ARENA.x+2,ARENA.x-2);
      m.position.z=clamp(m.position.z,-ARENA.z+2,ARENA.z-2);
      b.mode='strafe'; b.modeT=2.2; b.target={x:rand(-12,12),z:rand(-8,4)}; b.nextMode='charge'; b.retargets=0;
      shake=Math.max(shake,0.35); SFX.boom();
      spawnRing(m.position.x,0.3,m.position.z,0xff5d7d,3.5);
    }
  }
  else if(b.mode==='suck'){
    m.rotation.y=angLerp(m.rotation.y,-Math.atan2(dzp,dxp),dt*6);
    m.position.x+=dxp/distP*1.1*dt; m.position.z+=dzp/distP*1.1*dt;
    b.bodyG.position.y=1.95+Math.sin(gameTime*9)*0.06;
    b.garyArm.rotation.x=-2.6+Math.sin(gameTime*10)*0.6;
    if(distP<10 && dashT<=0 && gameState==='play'){
      const pull=(30*(1-distP/11)+9)*dt;
      player.vel.x += (dxp/distP)*pull;
      player.vel.z += (dzp/distP)*pull;
    }
    /* spiral debris */
    for(let i=0;i<2;i++){
      const a=rand(0,Math.PI*2), r=rand(3.5,6);
      const px=m.position.x+Math.cos(a)*r, pz=m.position.z+Math.sin(a)*r;
      burst(px,rand(0.4,3),pz,0x9be7ff,1,0.5,0.1,0.45,-0.5,0.4);
    }
    if(b.modeT<=0){ b.mode='strafe'; b.modeT=2.4; b.target={x:rand(-12,12),z:rand(-8,4)}; b.nextMode='charge'; b.retargets=0; b.garyArm.rotation.x=-0.9; }
  }
  m.position.x=clamp(m.position.x,-ARENA.x+1.6,ARENA.x-1.6);
  m.position.z=clamp(m.position.z,-ARENA.z+1.6,ARENA.z-1.6);
  /* wheels spin while strafing */
  if(b.mode==='strafe') b.wheels.forEach(w=>w.rotation.z-=dt*4);
  /* googly eyes track the player */
  b.eyeGroups.forEach((eg,i)=>{
    const rel=Math.atan2(dzp,dxp)+m.rotation.y;
    eg.rotation.y=clamp(-rel*0.4,-0.5,0.5);
    eg.rotation.z=clamp((distP<8?0.35:0.05),0,0.5);
  });
  b.podMat.emissiveIntensity=1.3+Math.sin(gameTime*6)*0.7;
  if(b.mode!=='teleCharge') b.beaconMat.emissiveIntensity=1.4+Math.sin(gameTime*4)*0.8;
  /* minion spawns */
  b.spawnT-=dt;
  if(b.spawnT<=0){
    b.spawnT = b.phase===3?8:11;
    const s1=edgeSpawnPos(), s2=edgeSpawnPos();
    if(b.phase>=2 && Math.random()<0.5){ spawnPigeon(s1.x,s1.z); spawnDuck(s2.x,s2.z,-2.8,1.8); }
    else { spawnDuck(s1.x,s1.z,2.8,-1.6); spawnDuck(s2.x,s2.z,-2.4,2.0); }
    popupText('MINIONS INBOUND!');
  }
  /* contact with player */
  if(distP<3.0 && gameState==='play'){
    if(b.mode==='charge') damagePlayer(1,m.position.x,m.position.z,true);
    else {
      damagePlayer(1,m.position.x,m.position.z);
      const push=3.0-distP;
      player.pos.x+=dxp/distP*push*0.6; player.pos.z+=dzp/distP*push*0.6;
    }
  }
}

/* ================= FLOW ================= */
function chapterComplete(){
  if(gameState!=='play') return;
  SFX.fanfare();
  popupText('CHAPTER CLEAR! ★');
  burst(player.pos.x,1.5,player.pos.z,0xffe066,36,8,0.16,0.8,-3,6);
  burst(player.pos.x,1.5,player.pos.z,0x4ecdc4,26,7,0.14,0.8,-3,6);
  addScore(500,'CHAPTER BONUS!');
  gameState='transition'; transitionT=1.6;
  if(chapter===1) transitionCb=()=>{ setupChapter(2); showDialogue(DIALOGUES.toKitchen,()=>beginPlay()); };
  else if(chapter===2) transitionCb=()=>{ setupChapter(3); showDialogue(DIALOGUES.toBoss,()=>beginPlay()); };
}
function doGameOver(){
  gameState='gameover';
  $('desktopHint').style.display='none';
  burst(player.pos.x,1.2,player.pos.z,0xff8c42,30,8,0.18,0.7);
  SFX.boom();
  $('touchUI').classList.remove('playing');
  const lines=[
    'Our hero has been gently bonked into unconsciousness. The castle weeps. Gary offers a 0% APR nap.',
    'Sir Bubblesworth has logged off. The snail-therapy hotline is experiencing mild chaos.',
    'Deflated, but not defeated. Somewhere, a rubber duck frames this moment for its gym locker.',
  ];
  $('goText').textContent=lines[chapter-1]||lines[0];
  setTimeout(()=>$('gameOverScreen').classList.remove('hidden'),650);
}
function showVictory(){
  gameState='victory';
  $('desktopHint').style.display='none';
  $('hud').classList.add('hidden');
  $('touchUI').classList.remove('playing');
  const stars = score>=6000?3: score>=3800?2:1;
  $('victoryStars').innerHTML='★'.repeat(stars)+'<span class="off">'+'★'.repeat(3-stars)+'</span>';
  $('vicScore').textContent=score.toLocaleString();
  $('vicTime').textContent=fmtTime(elapsed);
  $('vicCombo').textContent='×'+maxCombo;
  $('victoryScreen').classList.remove('hidden');
  SFX.fanfare();
}
function fmtTime(s){
  const m=Math.floor(s/60), sec=Math.floor(s%60);
  return m+':'+String(sec).padStart(2,'0');
}
function beginPlay(){
  gameState='play'; paused=false;
  $('desktopHint').style.display='';
  $('pauseScreen').classList.add('hidden');
  $('gameOverScreen').classList.add('hidden');
  $('victoryScreen').classList.add('hidden');
  $('hud').classList.remove('hidden');
  $('touchUI').classList.add('playing');
  fitTouchFire();
  if(chapter===1) showBanner('CHAPTER 1','THE GREAT ESCAPE','The Bathroom of Destiny — collect bubbles, stun ducks!');
  else if(chapter===2) showBanner('CHAPTER 2','KITCHEN OF QUESTIONABLE HYGIENE','Toast 12 pests · grab butter for triple shots!');
  else showBanner('FINAL CHAPTER','VAC-5000','One vacuum. One castle. No pressure.');
  SFX.ensure(); SFX.startMusic();
}
function startGame(){
  SFX.ensure(); SFX.startMusic();
  score=0; comboChain=0; comboMult=1; comboT=0; maxCombo=1; elapsed=0; lastTimerSec=-1;
  hp=maxHp;
  $('scoreVal').textContent='0'; $('combo').textContent='';
  $('titleScreen').classList.add('hidden');
  $('gameOverScreen').classList.add('hidden');
  $('victoryScreen').classList.add('hidden');
  $('pauseScreen').classList.add('hidden');
  $('hud').classList.remove('hidden');
  setupChapter(1);
  showDialogue(DIALOGUES.intro1,()=>beginPlay());
}
function retryChapter(){
  hp=maxHp; updateHearts();
  $('gameOverScreen').classList.add('hidden');
  $('pauseScreen').classList.add('hidden');
  setupChapter(chapter);
  beginPlay();
}
function quitToTitle(){
  gameState='title'; paused=false;
  $('desktopHint').style.display='none';
  $('gameOverScreen').classList.add('hidden');
  $('victoryScreen').classList.add('hidden');
  $('pauseScreen').classList.add('hidden');
  $('dialogue').classList.add('hidden');
  $('hud').classList.add('hidden');
  $('touchUI').classList.remove('playing');
  clearInterval(dlgState.timer); dlgState.onDone=null;
  setupChapter(1);
  $('titleScreen').classList.remove('hidden');
}

/* ================= INPUT ================= */
const keys=new Set();
let joyVec={x:0,y:0}, joyActive=false, joyId=null;
let mouseFire=false, keyFire=false, touchFire=false;
function refreshFire(){ fireHeld = mouseFire||keyFire||touchFire; }
function inputVector(){
  let x=0,z=0;
  if(keys.has('KeyA')||keys.has('ArrowLeft')) x-=1;
  if(keys.has('KeyD')||keys.has('ArrowRight')) x+=1;
  if(keys.has('KeyW')||keys.has('ArrowUp')) z-=1;
  if(keys.has('KeyS')||keys.has('ArrowDown')) z+=1;
  if(joyActive){ x+=joyVec.x; z+=joyVec.y; }
  const d=Math.hypot(x,z);
  if(d>1){ x/=d; z/=d; }
  return {x,z,mag:Math.min(d,1)};
}
window.addEventListener('keydown',e=>{
  const gameKeys=['Space','ArrowUp','ArrowDown','ArrowLeft','ArrowRight'];
  if(gameKeys.includes(e.code)) e.preventDefault();
  SFX.ensure();
  if(e.code==='Space'){
    if(gameState==='dialogue'){ if(!e.repeat) advanceDialogue(); return; }
  }
  if(e.code==='Enter'){
    if(gameState==='title' && !$('titleScreen').classList.contains('hidden')){ startGame(); return; }
    if(gameState==='gameover'){ retryChapter(); return; }
    if(gameState==='victory'){ startGame(); return; }
  }
  if((e.code==='KeyP'||e.code==='Escape') && gameState==='play'){ togglePause(); return; }
  keys.add(e.code);
  if(e.code==='Space' && gameState==='play') dashQueued=true;
  if(e.code==='KeyF'||e.code==='KeyJ'){ keyFire=true; refreshFire(); }
});
window.addEventListener('keyup',e=>{
  keys.delete(e.code);
  if(e.code==='KeyF'||e.code==='KeyJ'){ keyFire=false; refreshFire(); }
});

/* mouse aim + fire (desktop twin-stick feel) */
const raycaster=new THREE.Raycaster();
const mouseGround={x:0,z:-5}; let mouseSeenT=0;
function updateMouseGround(ev){
  const rect=renderer.domElement.getBoundingClientRect();
  const nx=((ev.clientX-rect.left)/rect.width)*2-1;
  const ny=-((ev.clientY-rect.top)/rect.height)*2+1;
  raycaster.setFromCamera({x:nx,y:ny}, camera);
  const plane=new THREE.Plane(new THREE.Vector3(0,1,0), -1.2);
  const pt=new THREE.Vector3();
  if(raycaster.ray.intersectPlane(plane,pt)){ mouseGround.x=pt.x; mouseGround.z=pt.z; mouseSeenT=gameTime; }
}
window.addEventListener('pointerdown',e=>{ if(e.pointerType==='touch') document.body.classList.add('touch-mode'); },true);
renderer.domElement.addEventListener('pointermove',updateMouseGround);
renderer.domElement.addEventListener('pointerdown',e=>{
  SFX.ensure();
  document.body.classList.add('touch-mode');
  updateMouseGround(e);
  if(e.pointerType==='mouse' && e.button===0 && gameState==='play' && chapter>=2){ mouseFire=true; refreshFire(); }
});
window.addEventListener('pointerup',()=>{ mouseFire=false; refreshFire(); });

/* joystick */
const joyBase=$('joyBase'), joyKnob=$('joyKnob');
function joySet(ev){
  const r=joyBase.getBoundingClientRect();
  const cx=r.left+r.width/2, cy=r.top+r.height/2;
  let dx=ev.clientX-cx, dy=ev.clientY-cy;
  const max=44, d=Math.hypot(dx,dy);
  if(d>max){ dx*=max/d; dy*=max/d; }
  joyVec={x:dx/max, y:dy/max};
  joyKnob.style.transform=`translate(calc(-50% + ${dx}px), calc(-50% + ${dy}px))`;
}
joyBase.addEventListener('pointerdown',e=>{
  e.preventDefault(); SFX.ensure();
  document.body.classList.add('touch-mode');
  joyActive=true; joyId=e.pointerId;
  try{ joyBase.setPointerCapture(e.pointerId); }catch(err){}
  joySet(e);
});
joyBase.addEventListener('pointermove',e=>{ if(joyActive&&e.pointerId===joyId) joySet(e); });
function joyEnd(e){
  if(e.pointerId!==joyId) return;
  joyActive=false; joyVec={x:0,y:0};
  joyKnob.style.transform='translate(-50%,-50%)';
}
joyBase.addEventListener('pointerup',joyEnd);
joyBase.addEventListener('pointercancel',joyEnd);

$('btnFire').addEventListener('pointerdown',e=>{ e.preventDefault(); touchFire=true; refreshFire(); document.body.classList.add('touch-mode'); });
['pointerup','pointerleave','pointercancel'].forEach(ev=>$('btnFire').addEventListener(ev,()=>{ touchFire=false; refreshFire(); }));
$('btnDash').addEventListener('pointerdown',e=>{ e.preventDefault(); dashQueued=true; document.body.classList.add('touch-mode'); SFX.ensure(); });

/* UI buttons */
$('btnStart').addEventListener('click',()=>startGame());
$('btnResume').addEventListener('click',()=>togglePause());
$('btnPause').addEventListener('click',()=>{ if(gameState==='play') togglePause(); });
$('btnRestartCh').addEventListener('click',()=>{ paused=false; retryChapter(); });
$('btnQuitTitle').addEventListener('click',()=>quitToTitle());
$('btnRetry').addEventListener('click',()=>retryChapter());
$('btnGOQuit').addEventListener('click',()=>quitToTitle());
$('btnAgain').addEventListener('click',()=>startGame());
$('btnVicQuit').addEventListener('click',()=>quitToTitle());
$('btnMute').addEventListener('click',e=>{
  SFX.ensure(); SFX.muted=!SFX.muted;
  e.currentTarget.textContent = SFX.muted?'✕':'♪';
  e.currentTarget.style.opacity = SFX.muted?0.55:1;
});
function togglePause(){
  if(gameState!=='play') return;
  paused=!paused;
  $('pauseScreen').classList.toggle('hidden',!paused);
}
$('dlgBox').addEventListener('click',()=>advanceDialogue());
$('dlgSkip').addEventListener('click',e=>{ e.stopPropagation(); if(gameState==='dialogue') skipDialogue(); });
document.addEventListener('contextmenu',e=>e.preventDefault());
function fitCamera(){
  camera.aspect=window.innerWidth/window.innerHeight;
  camera.fov = camera.aspect>=1.25 ? 55 : camera.aspect>=0.9 ? 66 : 76;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth,window.innerHeight);
}
fitCamera();
window.addEventListener('resize',fitCamera);

/* ================= PLAYER UPDATE ================= */
function syncPlayerMesh(dt){
  const sp=Math.hypot(player.vel.x,player.vel.z);
  const celebrate = gameState==='transition' && !boss?.dead;
  const bobY = celebrate ? Math.abs(Math.sin(gameTime*9))*0.5 : Math.sin(gameTime*3.1)*0.09;
  P.root.position.set(player.pos.x, 1.18+bobY, player.pos.z);
  P.root.rotation.y=-player.facing;
  P.tilt.rotation.z=lerp(P.tilt.rotation.z, -clamp(sp*0.016,0,0.2), dt*8);
  P.tilt.rotation.x=Math.sin(gameTime*2.2)*0.04;
  const wagF=4.5+sp*1.3;
  P.tailPivot.rotation.y=Math.sin(gameTime*wagF)*0.55;
  P.fish.rotation.y=Math.sin(gameTime*wagF-0.6)*0.13;
  P.fish.position.y=0.1+Math.sin(gameTime*3.1+0.5)*0.05;
  P.glowMat.emissiveIntensity=1.8+Math.sin(gameTime*7)*0.6+(dashT>0?2:0);
  P.glowLight.intensity=5+Math.sin(gameTime*7)*1.5;
  const s=P.tilt.scale.x; const ns=lerp(s,1,dt*9);
  P.tilt.scale.set(ns,ns,2-ns>1.12?1.12:lerp(P.tilt.scale.z,1,dt*9));
  if(gameState==='play' && invulnT>0 && hp>0 && gameTime-lastHurtAt<1.3) P.tilt.visible = Math.sin(gameTime*26)>-0.55;
  else P.tilt.visible=true;
}
function updatePlayer(dt){
  invulnT=Math.max(0,invulnT-dt);
  dashCd=Math.max(0,dashCd-dt);
  fireCd=Math.max(0,fireCd-dt);
  if(dashQueued){ tryDash(); dashQueued=false; }
  const iv=inputVector();
  if(dashT>0){
    dashT-=dt;
    player.vel.x=player.dashDir.x*24; player.vel.z=player.dashDir.z*24;
    burst(player.pos.x,0.7,player.pos.z,0x9be7ff,1,0.4,0.13,0.45,2.5,0.6);
  } else {
    player.vel.x+=iv.x*58*dt; player.vel.z+=iv.z*58*dt;
    const fr=Math.exp(-4.4*dt);
    player.vel.x*=fr; player.vel.z*=fr;
    const sp=Math.hypot(player.vel.x,player.vel.z), MAX=10.5;
    if(sp>MAX){ player.vel.x*=MAX/sp; player.vel.z*=MAX/sp; }
  }
  player.pos.x+=player.vel.x*dt; player.pos.z+=player.vel.z*dt;
  if(Math.abs(player.pos.x)>ARENA.x){ player.pos.x=clamp(player.pos.x,-ARENA.x,ARENA.x); player.vel.x=0; }
  if(Math.abs(player.pos.z)>ARENA.z){ player.pos.z=clamp(player.pos.z,-ARENA.z,ARENA.z); player.vel.z=0; }
  if(iv.mag>0.15 && dashT<=0){
    const want=Math.atan2(iv.z,iv.x);
    player.facing=angLerp(player.facing,want,dt*14);
  }
  /* firing — mouse aim on desktop, facing otherwise */
  if(fireHeld && chapter>=2 && fireCd<=0 && gameState==='play'){
    const dxm=mouseGround.x-player.pos.x, dzm=mouseGround.z-player.pos.z;
    if(!document.body.classList.contains('touch-mode') && gameTime-mouseSeenT<5 && Math.hypot(dxm,dzm)>1.2){
      player.facing=Math.atan2(dzm,dxm);
    }
    fireToast();
  }
  syncPlayerMesh(dt);
}
function updateAmbient(dt){
  syncPlayerMesh(dt);
  /* pickups idle-spin */
  pickups.forEach(p=>{
    p.phase+=dt;
    p.mesh.position.y=1.05+Math.sin(gameTime*3+p.phase*3)*0.22;
    p.mesh.rotation.y+=dt*2.2;
  });
  /* ducks patrol gently behind menus/dialogue (no damage: guarded by state) */
  enemies.forEach(e=>{
    if(e.kind!=='duck' || e.stunT>0) return;
    e.mesh.position.x+=e.vel.x*dt; e.mesh.position.z+=e.vel.z*dt;
    if(Math.abs(e.mesh.position.x)>ARENA.x-0.8) e.vel.x*=-1;
    if(Math.abs(e.mesh.position.z)>ARENA.z-0.8) e.vel.z*=-1;
    e.mesh.position.y=Math.abs(Math.sin(gameTime*4+e.phase))*0.22;
    e.mesh.rotation.y=angLerp(e.mesh.rotation.y,-Math.atan2(e.vel.z,e.vel.x),dt*8);
  });
  if(boss&&!boss.dead){
    boss.bodyG.position.y=1.9+Math.sin(gameTime*2.4)*0.1;
    boss.garyArm.rotation.x=-0.9+Math.sin(gameTime*3)*0.35;
    boss.podMat.emissiveIntensity=1.3+Math.sin(gameTime*6)*0.7;
    const bp=boss.root.position, dxp=player.pos.x-bp.x, dzp=player.pos.z-bp.z;
    boss.root.rotation.y=angLerp(boss.root.rotation.y,-Math.atan2(dzp,dxp),dt*3);
    boss.eyeGroups.forEach(eg=>{ eg.rotation.y=0.2; });
  }
  /* floating décor */
  [bathGroup,spaceGroup].forEach(gr=>gr.traverse(o=>{
    if(o.userData && o.userData.float){
      if(o.userData.baseY===undefined) o.userData.baseY=o.position.y;
      o.position.y=o.userData.baseY+Math.sin(gameTime*1.3+o.position.x*0.4)*0.35;
      if(o.userData.isRock) o.rotation.y+=dt*0.25;
    }
  }));
}

/* ================= CHAPTER 2 SPAWNER ================= */
function updateSpawner(dt){
  if(chapter!==2 || kills2>=quota2) return;
  spawnTimer2-=dt;
  const alive=enemies.length;
  if(spawnTimer2<=0 && alive<4){
    spawnTimer2=1.4;
    const s=edgeSpawnPos();
    const pigeonChance = kills2>=8?0.45: kills2>=4?0.32:0.2;
    if(Math.random()<pigeonChance) spawnPigeon(s.x,s.z); else spawnRoach(s.x,s.z);
    spawned2++;
  }
  if(alive===0 && kills2<quota2){
    const s=edgeSpawnPos(); spawnRoach(s.x,s.z); spawned2++;
  }
}

/* ================= CAMERA ================= */
function updateCamera(dt){
  shake=Math.max(0,shake-dt*1.6);
  const shx=(Math.random()-0.5)*shake*0.9, shz=(Math.random()-0.5)*shake*0.9;
  if(gameState==='title'||gameState==='victory'||gameState==='gameover'){
    titleOrbit+=dt*0.22;
    const cx=player.pos.x, cz=player.pos.z;
    const tx=cx+Math.cos(titleOrbit)*10, tz=cz+Math.sin(titleOrbit)*10;
    camera.position.x=lerp(camera.position.x,tx,dt*2);
    camera.position.z=lerp(camera.position.z,tz,dt*2);
    camera.position.y=lerp(camera.position.y,7.5,dt*2);
    camera.lookAt(cx+shx,1,cz+shz);
  } else {
    const asp=camera.aspect||1.6;
    const portrait = asp<0.9;
    const pull = portrait ? 1.3 : asp<1.3 ? 1.18 : 1.0;
    const baseY = portrait ? 17.5 : 11.6;
    const baseZ = portrait ? 11.5 : 12.2;
    const tx=player.pos.x*0.52, tz=player.pos.z*0.42+baseZ*pull;
    camera.position.x=lerp(camera.position.x,tx,dt*4)+shx;
    camera.position.z=lerp(camera.position.z,tz,dt*4)+shz;
    camera.position.y=lerp(camera.position.y,baseY*pull,dt*4);
    camera.lookAt(player.pos.x*0.88,0.7,player.pos.z*0.88-1.0);
  }
}

/* off-screen objective arrow (crucial on portrait phones) */
const _projV=new THREE.Vector3(), _camFwd=new THREE.Vector3(), _toTgt=new THREE.Vector3();
function updateObjArrow(){
  const el=$('objArrow');
  let target=null;
  if(gameState!=='play'){ el.classList.add('hidden'); return; }
  if(chapter===1){
    let best=1e9;
    pickups.forEach(p=>{ if(p.type!=='bubble')return; const d=dist2(p.mesh.position.x,p.mesh.position.z,player.pos.x,player.pos.z); if(d<best){best=d;target=p.mesh.position;} });
  } else if(chapter===3 && boss && !boss.dead){
    target=boss.root.position;
  } else {
    let best=1e9;
    enemies.forEach(e=>{ const d=dist2(e.mesh.position.x,e.mesh.position.z,player.pos.x,player.pos.z); if(d<best){best=d;target=e.mesh.position;} });
  }
  if(!target){ el.classList.add('hidden'); return; }
  camera.getWorldDirection(_camFwd);
  _toTgt.set(target.x-player.pos.x,0,target.z-player.pos.z);
  _projV.set(target.x,1.2,target.z).project(camera);
  let sx=(_projV.x*0.5+0.5)*window.innerWidth;
  let sy=(-_projV.y*0.5+0.5)*window.innerHeight;
  if(_toTgt.dot(_camFwd)<0){ sx=window.innerWidth-sx; sy=window.innerHeight-sy; }
  const mX=52, mTop=96, mBot=110;
  if(sx>mX && sx<window.innerWidth-mX && sy>mTop && sy<window.innerHeight-mBot){ el.classList.add('hidden'); return; }
  el.classList.remove('hidden');
  const cx=window.innerWidth/2, cy=window.innerHeight/2;
  const ang=Math.atan2(sy-cy,sx-cx)*180/Math.PI+90;
  el.style.left=clamp(sx,mX,window.innerWidth-mX)+'px';
  el.style.top=clamp(sy,mTop,window.innerHeight-mBot)+'px';
  el.style.transform=`rotate(${ang.toFixed(1)}deg)`;
}

/* ================= MAIN LOOP ================= */
setupChapter(1);
$('desktopHint').style.display='none';
/* tiny debug/testing hook (invisible to players) */
window.__dbg = {
  get state(){return gameState;}, get chapter(){return chapter;}, get hp(){return hp;},
  get score(){return score;}, get boss(){return boss;},
  player, enemies:()=>enemies, pickups:()=>pickups, projectiles:()=>projectiles,
  setupChapter:(n)=>{setupChapter(n);}, beginPlay:()=>beginPlay(), startGame:()=>startGame(),
  hurtBoss:(n)=>{for(let i=0;i<n;i++) hurtBoss(1);}, chapterComplete:()=>chapterComplete(),
  setPos:(x,z)=>{player.pos.x=x; player.pos.z=z; player.vel.x=0; player.vel.z=0;},
  hurtFirstEnemy:()=>{const e=enemies.find(x=>x.kind!=='duck'); if(e) hurtEnemy(e,99,0,0); return !!e;},
  hurtPlayer:()=>{invulnT=0; damagePlayer(1,player.pos.x+3,player.pos.z);},
  get kills2(){return kills2;}, get bubblesGot(){return bubblesGot;},
};
let clock=new THREE.Clock();
function animate(){
  requestAnimationFrame(animate);
  const dt=Math.min(clock.getDelta(),0.033);
  gameTime+=dt;

  if(paused){ renderer.render(scene,camera); return; }

  /* hurt vignette fade */
  hurtT=Math.max(0,hurtT-dt*1.4);
  $('hurtFlash').style.opacity = hurtT>0 ? (hurtT*2.4).toFixed(2) : 0;

  if(gameState==='play'){
    elapsed+=dt;
    const sec=Math.floor(elapsed);
    if(sec!==lastTimerSec){ lastTimerSec=sec; $('timerPill').textContent='⏱ '+fmtTime(elapsed); }
    if(comboT>0){ comboT-=dt; if(comboT<=0){ comboChain=0; comboMult=1; $('combo').textContent=''; } }
    updatePlayer(dt);
    updateSpawner(dt);
    updateEnemies(dt);
    updateProjectiles(dt);
    updatePickups(dt);
    if(boss) updateBoss(dt);
    updateParticles(dt);
    updateObjArrow();
    /* power-up HUD */
    const pp=$('powerPill');
    if(gameTime<tripleUntil){ pp.classList.remove('hidden'); $('powerT').textContent=Math.ceil(tripleUntil-gameTime); }
    else pp.classList.add('hidden');
    $('btnDash').classList.toggle('cd',dashCd>0);
  }
  else if(gameState==='transition'){
    transitionT-=dt;
    if(boss&&boss.dead){
      updateBoss(dt);
      if(Math.random()<dt*7) burst(boss.root.position.x+rand(-2.5,2.5),rand(1,3.2),boss.root.position.z+rand(-2,2),Math.random()<0.5?0xff8500:0xffd60a,16,8,0.18,0.7);
    } else {
      player.facing+=dt*4.5;
      if(Math.random()<dt*6) burst(player.pos.x+rand(-2,2),rand(1.2,2.6),player.pos.z+rand(-1.5,1.5),[0xffe066,0x4ecdc4,0xff8fab][Math.floor(rand(0,3))],10,5,0.13,0.7,-2,3);
      syncPlayerMesh(dt);
    }
    updateParticles(dt);
    updateObjArrow();
    if(transitionT<=0){
      const cb=transitionCb; transitionCb=null;
      if(cb) cb();
    }
  }
  else {
    updateAmbient(dt);
    updateParticles(dt);
    updateObjArrow();
    if(gameState==='dialogue' && boss && !boss.dead){ /* ambient handles boss idle */ }
  }

  updateCamera(dt);
  renderer.render(scene,camera);
}
animate();






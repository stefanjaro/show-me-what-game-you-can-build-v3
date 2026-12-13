/* ============================================================
   DOOM DELIVERY: Last Pizza in the Universe
   A 3-act Three.js comedy action game.
   Act1: dodge  |  Act2: rail-shooter + dodge  |  Act3: boss + quiz + QTE
   ============================================================ */
(function(){
'use strict';

// ---------- helpers ----------
function rand(a,b){ return a + Math.random()*(b-a); }
function randi(a,b){ return Math.floor(rand(a,b+1)); }
function clamp(v,a,b){ return v<a?a:(v>b?b:v); }
function lerp(a,b,t){ return a+(b-a)*t; }
function pick(arr){ return arr[Math.floor(Math.random()*arr.length)]; }
var IS_TOUCH = ('ontouchstart' in window) || (navigator.maxTouchPoints>0);

// ---------- DOM ----------
var $ = function(id){ return document.getElementById(id); };
var canvas=$('c'), hud=$('hud'), hullFill=$('hull-fill'), pizzaFill=$('pizza-fill'), heatFill=$('heat-fill'),
    starsEl=$('stars'), scoreEl=$('score'), actBadge=$('act-badge'),
    bossWrap=$('boss-bar-wrap'), bossFill=$('boss-fill'),
    comboEl=$('combo'), warnEl=$('warn'),
    dlg=$('dialogue'), dlgName=$('dlg-name'), dlgText=$('dlg-text'), dlgPortrait=$('dlg-portrait'),
    choicesEl=$('choices'), qteEl=$('qte'), qteFill=$('qte-fill'), qteBtn=$('qte-btn'), qteTimerEl=$('qte-timer'),
    touchUI=$('touch-ui'), btnFire=$('btn-fire'), steerHint=$('steer-hint'),
    menu=$('menu'), gameoverEl=$('gameover'), victoryEl=$('victory'),
    actCard=$('act-card'), actCardTitle=$('act-card-title'), actCardSub=$('act-card-sub'),
    toastWrap=$('toast-wrap'), flashEl=$('flash'), vignette=$('vignette');

// ---------- AUDIO (all synthesized, no assets) ----------
var AudioSys = {
  ctx:null, muted:false, musicTimer:null, musicStep:0,
  init:function(){
    if(this.ctx) return;
    try{
      var AC = window.AudioContext || window.webkitAudioContext;
      this.ctx = new AC();
    }catch(e){ this.ctx=null; }
  },
  resume:function(){ if(this.ctx && this.ctx.state==='suspended') this.ctx.resume(); },
  tone:function(freq,dur,type,vol,slide){
    if(!this.ctx || this.muted) return;
    try{
      var t=this.ctx.currentTime, o=this.ctx.createOscillator(), g=this.ctx.createGain();
      o.type=type||'square'; o.frequency.setValueAtTime(freq,t);
      if(slide) o.frequency.exponentialRampToValueAtTime(Math.max(20,freq+slide), t+dur);
      g.gain.setValueAtTime(vol||0.12,t);
      g.gain.exponentialRampToValueAtTime(0.001,t+dur);
      o.connect(g); g.connect(this.ctx.destination);
      o.start(t); o.stop(t+dur+0.02);
    }catch(e){}
  },
  noise:function(dur,vol,filterFreq){
    if(!this.ctx || this.muted) return;
    try{
      var t=this.ctx.currentTime, len=Math.floor(this.ctx.sampleRate*dur),
          buf=this.ctx.createBuffer(1,len,this.ctx.sampleRate), d=buf.getChannelData(0);
      for(var i=0;i<len;i++) d[i]=(Math.random()*2-1)*(1-i/len);
      var src=this.ctx.createBufferSource(); src.buffer=buf;
      var f=this.ctx.createBiquadFilter(); f.type='lowpass'; f.frequency.value=filterFreq||1200;
      var g=this.ctx.createGain(); g.gain.value=vol||0.2;
      src.connect(f); f.connect(g); g.connect(this.ctx.destination); src.start(t);
    }catch(e){}
  },
  pickup:function(){ this.tone(660,0.09,'square',0.09,300); setTimeout(()=>this.tone(990,0.12,'square',0.09,200),70); },
  chili:function(){ this.tone(220,0.15,'sawtooth',0.12,440); this.noise(0.15,0.08,3000); },
  cheese:function(){ this.tone(520,0.1,'triangle',0.14,260); },
  shoot:function(){ this.tone(880+Math.random()*200,0.12,'sawtooth',0.07,-600); },
  enemyShoot:function(){ this.tone(300,0.18,'sawtooth',0.06,-150); },
  boom:function(){ this.noise(0.4,0.3,900); this.tone(120,0.4,'sawtooth',0.16,-80); },
  hit:function(){ this.tone(160,0.25,'sawtooth',0.18,-100); this.noise(0.2,0.15,700); },
  blip:function(){ this.tone(500+Math.random()*300,0.05,'square',0.05); },
  good:function(){ var s=this; [523,659,784,1046].forEach(function(f,i){ setTimeout(function(){s.tone(f,0.16,'square',0.1);},i*90); }); },
  bad:function(){ var s=this; [400,320,240,140].forEach(function(f,i){ setTimeout(function(){s.tone(f,0.2,'sawtooth',0.1);},i*110); }); },
  qteMash:function(){ this.tone(200+Math.random()*600,0.06,'square',0.08); },
  startMusic:function(){
    if(!this.ctx || this.musicTimer) return;
    var self=this;
    var bass=[110,110,130.8,98,110,110,146.8,130.8];
    this.musicTimer=setInterval(function(){
      if(self.muted) return;
      var step=self.musicStep%8;
      try{
        var t=self.ctx.currentTime, o=self.ctx.createOscillator(), g=self.ctx.createGain();
        o.type='sawtooth'; o.frequency.value=bass[step];
        g.gain.setValueAtTime(0.045,t); g.gain.exponentialRampToValueAtTime(0.001,t+0.24);
        var f=self.ctx.createBiquadFilter(); f.type='lowpass'; f.frequency.value=500;
        o.connect(f); f.connect(g); g.connect(self.ctx.destination);
        o.start(t); o.stop(t+0.26);
        if(step%2===0){
          var o2=self.ctx.createOscillator(), g2=self.ctx.createGain();
          o2.type='square'; o2.frequency.value=440*(step%4===0?1:1.5);
          g2.gain.setValueAtTime(0.016,t); g2.gain.exponentialRampToValueAtTime(0.001,t+0.12);
          o2.connect(g2); g2.connect(self.ctx.destination); o2.start(t); o2.stop(t+0.13);
        }
      }catch(e){}
      self.musicStep++;
    },260);
  },
  stopMusic:function(){ if(this.musicTimer){ clearInterval(this.musicTimer); this.musicTimer=null; } }
};

// ---------- THREE SETUP ----------
var scene, camera, renderer, clock;
var player, playerInner, exhaustFlame, exhaustLight;
var starPoints, starVel;
var rings=[];
var obstacles=[], pickups=[], shots=[], eshots=[], enemies=[], parts=[];
var boss=null, devourer=null;
var shake=0, fovKick=0, elapsed=0;

scene = new THREE.Scene();
scene.background = new THREE.Color(0x070312);
scene.fog = new THREE.FogExp2(0x0d0221, 0.016);

camera = new THREE.PerspectiveCamera(70, window.innerWidth/window.innerHeight, 0.1, 300);
camera.position.set(0,3.2,7);

renderer = new THREE.WebGLRenderer({canvas:canvas, antialias:true});
renderer.setPixelRatio(Math.min(window.devicePixelRatio||1, 2));
renderer.setSize(window.innerWidth, window.innerHeight);

scene.add(new THREE.AmbientLight(0x8866ff, 0.75));
var keyLight = new THREE.DirectionalLight(0xffe93c, 1.0); keyLight.position.set(4,8,4); scene.add(keyLight);
var rimLight = new THREE.DirectionalLight(0x00ffcc, 0.8); rimLight.position.set(-5,3,-4); scene.add(rimLight);
var pinkLight = new THREE.PointLight(0xff2e88, 1.2, 60); pinkLight.position.set(0,4,-10); scene.add(pinkLight);

clock = new THREE.Clock();

function onResize(){
  camera.aspect = window.innerWidth/window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
}
window.addEventListener('resize', onResize);

// ---------- STARFIELD ----------
(function buildStars(){
  var N = IS_TOUCH ? 450 : 900;
  var geo = new THREE.BufferGeometry();
  var pos = new Float32Array(N*3), col = new Float32Array(N*3);
  starVel = new Float32Array(N);
  var palette = [[1,1,1],[0,1,0.8],[1,0.3,0.7],[1,0.9,0.3],[0.5,0.5,1]];
  for(var i=0;i<N;i++){
    pos[i*3]=rand(-60,60); pos[i*3+1]=rand(-25,30); pos[i*3+2]=rand(-140,10);
    var c=pick(palette), b=rand(0.5,1);
    col[i*3]=c[0]*b; col[i*3+1]=c[1]*b; col[i*3+2]=c[2]*b;
    starVel[i]=rand(8,30);
  }
  geo.setAttribute('position', new THREE.BufferAttribute(pos,3));
  geo.setAttribute('color', new THREE.BufferAttribute(col,3));
  var mat = new THREE.PointsMaterial({size:0.55, vertexColors:true, transparent:true, opacity:0.95, sizeAttenuation:true});
  starPoints = new THREE.Points(geo, mat);
  scene.add(starPoints);
  // two big soft nebulas
  var nebMat1 = new THREE.MeshBasicMaterial({color:0x7a00ff, transparent:true, opacity:0.10});
  var neb1 = new THREE.Mesh(new THREE.SphereGeometry(40,16,16), nebMat1);
  neb1.position.set(-35,8,-110); scene.add(neb1);
  var nebMat2 = new THREE.MeshBasicMaterial({color:0xff2e88, transparent:true, opacity:0.09});
  var neb2 = new THREE.Mesh(new THREE.SphereGeometry(34,16,16), nebMat2);
  neb2.position.set(32,-6,-115); scene.add(neb2);
})();

// ---------- SPEED TUNNEL RINGS ----------
(function buildRings(){
  var geo = new THREE.TorusGeometry(11, 0.12, 8, 48);
  for(var i=0;i<10;i++){
    var mat = new THREE.MeshBasicMaterial({color: i%2? 0x00ffcc : 0xff2e88, transparent:true, opacity:0.5});
    var m = new THREE.Mesh(geo, mat);
    m.position.z = -i*16;
    scene.add(m); rings.push(m);
  }
})();

// ---------- PLAYER: delivery scooter ----------
function makeEye(ballR, pupilR){
  var g = new THREE.Group();
  var white = new THREE.Mesh(new THREE.SphereGeometry(ballR,10,10), new THREE.MeshLambertMaterial({color:0xffffff}));
  var pupil = new THREE.Mesh(new THREE.SphereGeometry(pupilR,8,8), new THREE.MeshBasicMaterial({color:0x111111}));
  pupil.position.z = ballR*0.8;
  g.add(white); g.add(pupil);
  g.userData.pupil = pupil;
  return g;
}
function buildPlayer(){
  player = new THREE.Group();
  playerInner = new THREE.Group();
  player.add(playerInner);

  // pizza box base
  var boxMat = new THREE.MeshLambertMaterial({color:0xf2c07a});
  var base = new THREE.Mesh(new THREE.BoxGeometry(1.7,0.32,2.3), boxMat);
  playerInner.add(base);
  var lidStripe = new THREE.Mesh(new THREE.BoxGeometry(1.72,0.1,0.5), new THREE.MeshLambertMaterial({color:0xff2e63}));
  lidStripe.position.set(0,0.16,-0.7); playerInner.add(lidStripe);

  // pizza on top
  var pizza = new THREE.Mesh(new THREE.CylinderGeometry(0.62,0.62,0.12,18), new THREE.MeshLambertMaterial({color:0xffd23f}));
  pizza.position.set(0,0.28,0.25); playerInner.add(pizza);
  for(var i=0;i<6;i++){
    var pep = new THREE.Mesh(new THREE.CylinderGeometry(0.11,0.11,0.14,10), new THREE.MeshLambertMaterial({color:0xd21f26}));
    var a=i/6*Math.PI*2;
    pep.position.set(Math.cos(a)*0.32,0.29,0.25+Math.sin(a)*0.32);
    playerInner.add(pep);
  }
  // driver torso
  var torso = new THREE.Mesh(new THREE.BoxGeometry(0.7,0.7,0.5), new THREE.MeshLambertMaterial({color:0x00d2ff}));
  torso.position.set(0,0.7,-0.55); playerInner.add(torso);
  // head + helmet
  var head = new THREE.Mesh(new THREE.SphereGeometry(0.34,14,14), new THREE.MeshLambertMaterial({color:0xffc79a}));
  head.position.set(0,1.35,-0.55); playerInner.add(head);
  var helmet = new THREE.Mesh(new THREE.SphereGeometry(0.42,14,14,0,Math.PI*2,0,Math.PI*0.62), new THREE.MeshLambertMaterial({color:0xff2e88, transparent:true, opacity:0.85}));
  helmet.position.set(0,1.42,-0.55); playerInner.add(helmet);
  var eyeL = makeEye(0.09,0.045); eyeL.position.set(-0.13,1.38,-0.24); playerInner.add(eyeL);
  var eyeR = makeEye(0.09,0.045); eyeR.position.set(0.13,1.38,-0.24); playerInner.add(eyeR);
  // arms
  var armMat = new THREE.MeshLambertMaterial({color:0x00d2ff});
  var armL = new THREE.Mesh(new THREE.BoxGeometry(0.16,0.16,0.8), armMat); armL.position.set(-0.45,0.9,-0.2); playerInner.add(armL);
  var armR = armL.clone(); armR.position.x=0.45; playerInner.add(armR);
  // handlebar
  var bar = new THREE.Mesh(new THREE.CylinderGeometry(0.05,0.05,1.2,8), new THREE.MeshLambertMaterial({color:0x333344}));
  bar.rotation.z=Math.PI/2; bar.position.set(0,0.9,0.25); playerInner.add(bar);
  // wings
  var wingMat = new THREE.MeshLambertMaterial({color:0x7a00ff, emissive:0x2a0055});
  var wL = new THREE.Mesh(new THREE.BoxGeometry(1.1,0.08,0.7), wingMat); wL.position.set(-1.2,0.1,-0.6); wL.rotation.y=0.35; playerInner.add(wL);
  var wR = new THREE.Mesh(new THREE.BoxGeometry(1.1,0.08,0.7), wingMat); wR.position.set(1.2,0.1,-0.6); wR.rotation.y=-0.35; playerInner.add(wR);
  var tipMat = new THREE.MeshBasicMaterial({color:0x00ffcc});
  var tL = new THREE.Mesh(new THREE.SphereGeometry(0.09,8,8), tipMat); tL.position.set(-1.7,0.1,-0.85); playerInner.add(tL);
  var tR = tL.clone(); tR.position.x=1.7; tR.position.z=-0.85; playerInner.add(tR);
  playerInner.userData.wingtips=[tL,tR];
  // exhaust flame
  exhaustFlame = new THREE.Mesh(new THREE.ConeGeometry(0.32,1.2,10), new THREE.MeshBasicMaterial({color:0x66ffff, transparent:true, opacity:0.9}));
  exhaustFlame.rotation.x = -Math.PI/2; exhaustFlame.position.set(0,0,1.7);
  playerInner.add(exhaustFlame);
  var flame2 = new THREE.Mesh(new THREE.ConeGeometry(0.18,0.8,8), new THREE.MeshBasicMaterial({color:0xffe93c}));
  flame2.rotation.x=-Math.PI/2; flame2.position.set(0,0,1.6); playerInner.add(flame2);
  playerInner.userData.flame2=flame2;
  exhaustLight = new THREE.PointLight(0x00ffee, 1.4, 12);
  exhaustLight.position.set(0,0.4,2); player.add(exhaustLight);

  player.position.set(0,1.2,0);
  scene.add(player);
}
buildPlayer();

// ---------- ENTITY BUILDERS ----------
function buildAsteroid(){
  var g = new THREE.Group();
  var s = rand(0.7,1.7);
  var rock = new THREE.Mesh(new THREE.DodecahedronGeometry(s,0), new THREE.MeshLambertMaterial({color:0x8a7f9a}));
  g.add(rock);
  var e1 = makeEye(s*0.22, s*0.1); e1.position.set(-s*0.25,s*0.2,s*0.75); g.add(e1);
  var e2 = makeEye(s*0.22, s*0.1); e2.position.set(s*0.25,s*0.2,s*0.75); g.add(e2);
  // angry brows
  var browMat = new THREE.MeshBasicMaterial({color:0x111111});
  var b1 = new THREE.Mesh(new THREE.BoxGeometry(s*0.3,s*0.07,s*0.05), browMat);
  b1.position.set(-s*0.25,s*0.45,s*0.78); b1.rotation.z=-0.4; g.add(b1);
  var b2 = b1.clone(); b2.position.x=s*0.25; b2.rotation.z=0.4; g.add(b2);
  g.userData={radius:s+0.25, spin:new THREE.Vector3(rand(-2,2),rand(-2,2),rand(-2,2)), kind:'rock'};
  return g;
}
function buildChair(){
  var g=new THREE.Group();
  var mat=new THREE.MeshLambertMaterial({color:0x223344});
  var seat=new THREE.Mesh(new THREE.BoxGeometry(1.1,0.15,1.1),mat); g.add(seat);
  var back=new THREE.Mesh(new THREE.BoxGeometry(1.1,1.2,0.15),mat); back.position.set(0,0.65,-0.5); g.add(back);
  var pole=new THREE.Mesh(new THREE.CylinderGeometry(0.08,0.08,0.9,8), new THREE.MeshLambertMaterial({color:0x999999}));
  pole.position.y=-0.5; g.add(pole);
  var eye1=makeEye(0.16,0.07); eye1.position.set(-0.25,0.75,-0.4); g.add(eye1);
  var eye2=makeEye(0.16,0.07); eye2.position.set(0.25,0.75,-0.4); g.add(eye2);
  g.userData={radius:1.0, spin:new THREE.Vector3(0.5,1.2,0.3), kind:'chair'};
  return g;
}
function buildMicrowave(){
  var g=new THREE.Group();
  var body=new THREE.Mesh(new THREE.BoxGeometry(1.4,1.0,1.0), new THREE.MeshLambertMaterial({color:0xcccccc}));
  g.add(body);
  var door=new THREE.Mesh(new THREE.BoxGeometry(0.9,0.7,0.06), new THREE.MeshBasicMaterial({color:0x220011}));
  door.position.set(0,0,0.53); g.add(door);
  var glow=new THREE.Mesh(new THREE.PlaneGeometry(0.7,0.5), new THREE.MeshBasicMaterial({color:0xff6600, transparent:true, opacity:0.9}));
  glow.position.set(0,0,0.57); g.add(glow);
  var fish=new THREE.Mesh(new THREE.BoxGeometry(0.4,0.15,0.15), new THREE.MeshLambertMaterial({color:0x4488ff}));
  fish.position.set(0,0,0.6); g.add(fish);
  g.userData={radius:1.0, spin:new THREE.Vector3(0.8,0.9,0.4), kind:'microwave', glow:glow};
  return g;
}
function buildPickup(type){
  var g=new THREE.Group();
  if(type==='star'){
    var m=new THREE.Mesh(new THREE.OctahedronGeometry(0.42,0), new THREE.MeshBasicMaterial({color:0xffe93c}));
    g.add(m);
    var halo=new THREE.Mesh(new THREE.SphereGeometry(0.6,10,10), new THREE.MeshBasicMaterial({color:0xffe93c, transparent:true, opacity:0.22}));
    g.add(halo);
  }else if(type==='chili'){
    var b=new THREE.Mesh(new THREE.ConeGeometry(0.28,0.9,10), new THREE.MeshBasicMaterial({color:0xff3040}));
    b.rotation.x=Math.PI; g.add(b);
    var stem=new THREE.Mesh(new THREE.CylinderGeometry(0.07,0.07,0.3,8), new THREE.MeshBasicMaterial({color:0x00ff66}));
    stem.position.y=0.5; g.add(stem);
  }else{ // cheese
    var c=new THREE.Mesh(new THREE.BoxGeometry(0.6,0.4,0.6), new THREE.MeshLambertMaterial({color:0xffd23f, emissive:0x442200}));
    c.rotation.y=0.6; g.add(c);
    var c2=new THREE.Mesh(new THREE.BoxGeometry(0.3,0.2,0.3), new THREE.MeshLambertMaterial({color:0xffee88}));
    c2.position.y=0.3; g.add(c2);
  }
  g.userData={kind:type, radius:0.7, spin:rand(1,3)};
  return g;
}
function buildSeagull(){
  var g=new THREE.Group();
  var bodyMat=new THREE.MeshLambertMaterial({color:0xffffff});
  var body=new THREE.Mesh(new THREE.SphereGeometry(0.5,12,12), bodyMat);
  body.scale.set(1,0.8,1.4); g.add(body);
  var head=new THREE.Mesh(new THREE.SphereGeometry(0.32,12,12), bodyMat);
  head.position.set(0,0.4,0.6); g.add(head);
  var beak=new THREE.Mesh(new THREE.ConeGeometry(0.12,0.4,8), new THREE.MeshLambertMaterial({color:0xff9900}));
  beak.rotation.x=Math.PI/2; beak.position.set(0,0.38,1.0); g.add(beak);
  var e1=makeEye(0.11,0.05); e1.position.set(-0.14,0.52,0.75); g.add(e1);
  var e2=makeEye(0.11,0.05); e2.position.set(0.14,0.52,0.75); g.add(e2);
  // astronaut helmet
  var helm=new THREE.Mesh(new THREE.SphereGeometry(0.42,12,12,0,Math.PI*2,0,Math.PI*0.7), new THREE.MeshLambertMaterial({color:0x88ddff, transparent:true, opacity:0.45}));
  helm.position.set(0,0.45,0.6); g.add(helm);
  var wingMat=new THREE.MeshLambertMaterial({color:0xdddddd, side:THREE.DoubleSide});
  var wgeo=new THREE.PlaneGeometry(1.2,0.5);
  var wl=new THREE.Mesh(wgeo, wingMat); wl.position.set(-0.7,0.15,0); wl.rotation.y=0.3; g.add(wl);
  var wr=new THREE.Mesh(wgeo, wingMat); wr.position.set(0.7,0.15,0); wr.rotation.y=-0.3; g.add(wr);
  g.userData={radius:0.9, kind:'gull', wl:wl, wr:wr, flap:rand(0,6), vx:0, vy:0, stealCd:0};
  return g;
}
function buildCoupon(){
  var g=new THREE.Group();
  var p=new THREE.Mesh(new THREE.PlaneGeometry(0.9,0.55), new THREE.MeshBasicMaterial({color:0xffffff, side:THREE.DoubleSide}));
  g.add(p);
  var border=new THREE.Mesh(new THREE.PlaneGeometry(0.98,0.63), new THREE.MeshBasicMaterial({color:0xff0033, side:THREE.DoubleSide}));
  border.position.z=-0.01; g.add(border);
  g.userData={radius:0.5, spin:rand(2,5)};
  return g;
}
function buildBreadstick(){
  var g=new THREE.Group();
  var m=new THREE.Mesh(new THREE.CylinderGeometry(0.09,0.09,1.1,8), new THREE.MeshBasicMaterial({color:0xffd27a}));
  m.rotation.x=Math.PI/2; g.add(m);
  var tip=new THREE.Mesh(new THREE.SphereGeometry(0.12,8,8), new THREE.MeshBasicMaterial({color:0xfff2b0}));
  tip.position.z=-0.55; g.add(tip);
  g.userData={radius:0.3};
  return g;
}
function buildDevourer(){
  var g=new THREE.Group();
  var lips=new THREE.Mesh(new THREE.TorusGeometry(4.2,1.1,14,32), new THREE.MeshLambertMaterial({color:0x7a0033}));
  g.add(lips);
  var hole=new THREE.Mesh(new THREE.SphereGeometry(3.9,20,20), new THREE.MeshBasicMaterial({color:0x000000}));
  hole.position.z=-0.5; g.add(hole);
  // teeth
  for(var i=0;i<12;i++){
    var a=i/12*Math.PI*2;
    var tooth=new THREE.Mesh(new THREE.ConeGeometry(0.35,1.1,6), new THREE.MeshLambertMaterial({color:0xffffff}));
    tooth.position.set(Math.cos(a)*4.2, Math.sin(a)*4.2, 0.4);
    tooth.rotation.z=a+Math.PI/2; tooth.rotation.x=0.5;
    g.add(tooth);
  }
  var eye1=makeEye(0.9,0.4); eye1.position.set(-5.2,4.4,-1); g.add(eye1);
  var eye2=makeEye(0.9,0.4); eye2.position.set(5.2,4.4,-1); g.add(eye2);
  var gl=new THREE.PointLight(0xff0044,2,60); gl.position.set(0,0,6); g.add(gl);
  g.position.set(0,2,-42);
  g.visible=false;
  scene.add(g);
  return g;
}
function buildKaren(){
  var g=new THREE.Group();
  // body / blazer
  var blazer=new THREE.Mesh(new THREE.BoxGeometry(3.2,3.6,1.6), new THREE.MeshLambertMaterial({color:0xcc1144}));
  blazer.position.y=-1; g.add(blazer);
  // head
  var head=new THREE.Mesh(new THREE.SphereGeometry(1.5,16,16), new THREE.MeshLambertMaterial({color:0xffc79a}));
  head.position.y=2.2; g.add(head);
  // infamous haircut: blonde bob
  var hairMat=new THREE.MeshLambertMaterial({color:0xf5e08a});
  var hairTop=new THREE.Mesh(new THREE.SphereGeometry(1.75,14,14,0,Math.PI*2,0,Math.PI*0.62), hairMat);
  hairTop.position.y=2.55; g.add(hairTop);
  var hairL=new THREE.Mesh(new THREE.BoxGeometry(0.6,1.6,1.2), hairMat); hairL.position.set(-1.5,1.7,0.2); hairL.rotation.z=0.25; g.add(hairL);
  var hairR=new THREE.Mesh(new THREE.BoxGeometry(0.6,1.6,1.2), hairMat); hairR.position.set(1.5,1.7,0.2); hairR.rotation.z=-0.25; g.add(hairR);
  // angry eyes
  var e1=makeEye(0.32,0.14); e1.position.set(-0.55,2.4,1.3); g.add(e1);
  var e2=makeEye(0.32,0.14); e2.position.set(0.55,2.4,1.3); g.add(e2);
  var browMat=new THREE.MeshBasicMaterial({color:0x331100});
  var b1=new THREE.Mesh(new THREE.BoxGeometry(0.6,0.12,0.1), browMat); b1.position.set(-0.55,2.85,1.35); b1.rotation.z=0.5; g.add(b1);
  var b2=b1.clone(); b2.position.x=0.55; b2.rotation.z=-0.5; g.add(b2);
  // screaming mouth
  var mouth=new THREE.Mesh(new THREE.SphereGeometry(0.4,10,10), new THREE.MeshBasicMaterial({color:0x550000}));
  mouth.scale.set(1,1.3,0.5); mouth.position.set(0,1.4,1.35); g.add(mouth);
  // giant coupon sword
  var sword=new THREE.Mesh(new THREE.BoxGeometry(2.6,1.5,0.1), new THREE.MeshBasicMaterial({color:0xffffff}));
  sword.position.set(2.6,-0.5,0.5); sword.rotation.z=0.4; g.add(sword);
  var gl=new THREE.PointLight(0xff2266,2,40); gl.position.set(0,2,4); g.add(gl);
  g.position.set(0,3,-26);
  g.visible=false;
  g.userData={hp:100, maxHp:100};
  scene.add(g);
  return g;
}
devourer = buildDevourer();
boss = buildKaren();

// ---------- PARTICLES ----------
function spawnBoom(x,y,z,color,n,spread){
  n=n||14; spread=spread||4;
  for(var i=0;i<n;i++){
    var s=rand(0.08,0.28);
    var m=new THREE.Mesh(new THREE.BoxGeometry(s,s,s), new THREE.MeshBasicMaterial({color:color||0xffaa00}));
    m.position.set(x,y,z);
    scene.add(m);
    parts.push({m:m, vx:rand(-spread,spread), vy:rand(-spread,spread), vz:rand(-2,spread), life:rand(0.5,1.1), age:0, spin:rand(-6,6)});
  }
}
function spawnTrail(x,y,z){
  var m=new THREE.Mesh(new THREE.SphereGeometry(rand(0.06,0.16),6,6), new THREE.MeshBasicMaterial({color:pick([0x00ffcc,0x66ffff,0xffe93c]), transparent:true, opacity:0.9}));
  m.position.set(x+rand(-0.2,0.2),y+rand(-0.2,0.2),z);
  scene.add(m);
  parts.push({m:m, vx:rand(-0.5,0.5), vy:rand(-0.5,0.5), vz:rand(4,8), life:rand(0.3,0.6), age:0, spin:0, shrink:true});
}
function updateParts(dt){
  for(var i=parts.length-1;i>=0;i--){
    var p=parts[i]; p.age+=dt;
    if(p.age>=p.life){ scene.remove(p.m); if(p.m.geometry) p.m.geometry.dispose(); parts.splice(i,1); continue; }
    p.m.position.x+=p.vx*dt; p.m.position.y+=p.vy*dt; p.m.position.z+=p.vz*dt;
    if(p.spin) { p.m.rotation.x+=p.spin*dt; p.m.rotation.y+=p.spin*dt; }
    if(p.shrink){ var k=1-p.age/p.life; p.m.scale.set(k,k,k); }
    else { p.m.scale.multiplyScalar(1-dt*0.6); }
  }
}

// ---------- GAME STATE ----------
var G = {
  mode:'menu', act:1,
  hull:100, pizza:100, heat:100,
  stars:0, score:0, combo:1, comboTimer:0,
  actTime:0, actDur:50,
  speed:22, baseSpeed:22,
  px:0, py:1.2, tx:0, ty:1.2,
  firing:false, fireCd:0,
  inv:0, heatTick:0,
  spawnT:0, pickT:0, gullT:0, barkT:4,
  bossT:0, bossAtkT:2,
  qteVal:10, qteTime:10,
  quizIdx:0, quizLock:false,
  distance:0, kills:0, dodges:0,
  paused:false
};

function resetRun(){
  // clear entities
  [obstacles,pickups,shots,eshots,enemies].forEach(function(arr){
    for(var i=0;i<arr.length;i++) scene.remove(arr[i]);
    arr.length=0;
  });
  for(var j=0;j<parts.length;j++) scene.remove(parts[j].m);
  parts.length=0;
  boss.visible=false; boss.userData.hp=100; boss.position.set(0,3,-26);
  devourer.visible=false;
  bossWrap.classList.add('hidden');
  qteEl.classList.add('hidden'); choicesEl.classList.add('hidden'); dlg.classList.add('hidden');
  warnEl.classList.add('hidden'); actCard.classList.add('hidden');
  dlgActive=false; dlgQueue=[];
  G.hull=100; G.pizza=100; G.heat=100;
  G.stars=0; G.score=0; G.combo=1; G.comboTimer=0;
  G.distance=0; G.kills=0; G.dodges=0;
  G.px=0; G.py=1.2; G.tx=0; G.ty=1.2; G.inv=0;
  G.firing=false; G.fireCd=0;
}

// ---------- UI helpers ----------
function toast(msg, ms){
  var d=document.createElement('div'); d.className='toast'; d.textContent=msg;
  toastWrap.appendChild(d);
  setTimeout(function(){ d.style.opacity='0'; d.style.transition='opacity .4s'; setTimeout(function(){ d.remove(); },400); }, ms||1800);
  while(toastWrap.children.length>3) toastWrap.firstChild.remove();
}
function flash(op, color){
  flashEl.style.background=color||'#fff'; flashEl.style.opacity=op;
  setTimeout(function(){ flashEl.style.transition='opacity .35s'; flashEl.style.opacity='0'; setTimeout(function(){flashEl.style.transition='';},400); },30);
}
function updateHUD(){
  hullFill.style.width=clamp(G.hull,0,100)+'%';
  pizzaFill.style.width=clamp(G.pizza,0,100)+'%';
  heatFill.style.width=clamp(G.heat,0,100)+'%';
  starsEl.textContent=G.stars;
  scoreEl.textContent=G.score;
  vignette.style.opacity = G.hull<35 ? '1' : (G.heat<25 ? '0.8' : '0');
  if(G.combo>1 && G.comboTimer>0){
    comboEl.classList.remove('hidden');
    comboEl.textContent='COMBO x'+G.combo+'!';
  } else comboEl.classList.add('hidden');
}
function showActCard(title, sub, dur){
  actCardTitle.textContent=title; actCardSub.textContent=sub;
  actCard.classList.remove('hidden');
  AudioSys.good();
  setTimeout(function(){ actCard.classList.add('hidden'); }, dur||2200);
}

// ---------- DIALOGUE ----------
var dlgQueue=[], dlgActive=false, dlgCharI=0, dlgFull='', dlgTimer=null;
function playDialogue(list, onDone){
  dlgQueue = list.slice();
  dlgQueue.onDone = onDone;
  dlgActive=true; dlg.classList.remove('hidden');
  nextDlg();
}
function nextDlg(){
  if(!dlgQueue.length){
    dlg.classList.add('hidden'); dlgActive=false;
    var cb=dlgQueue.onDone; if(cb) cb();
    return;
  }
  var d=dlgQueue.shift();
  dlgName.textContent=d.name; dlgPortrait.textContent=d.face||'🛵';
  dlgFull=d.text; dlgCharI=0; dlgText.textContent='';
  if(dlgTimer) clearInterval(dlgTimer);
  dlgTimer=setInterval(function(){
    dlgCharI+=2;
    dlgText.textContent=dlgFull.slice(0,dlgCharI);
    if(dlgCharI%6===0) AudioSys.blip();
    if(dlgCharI>=dlgFull.length) clearInterval(dlgTimer);
  },24);
}
dlg.addEventListener('click', function(){
  AudioSys.init(); AudioSys.resume();
  if(dlgCharI<dlgFull.length){ dlgCharI=dlgFull.length; dlgText.textContent=dlgFull; if(dlgTimer) clearInterval(dlgTimer); }
  else nextDlg();
});

// ---------- QUIZ ----------
var QUIZ=[
  {q:'MORTAL. WHAT IS THE CORRECT TIP FOR A GOD WHO ATE REALITY?', opts:['15% and a smile','100% + your soul + extra ranch','A firm handshake'], correct:1,
   right:'CORRECT. Ranch is the only true currency.', wrong:'WRONG. The Devourer docked your pizza 15% for cheapness.'},
  {q:'WHAT SOUND DOES A SAD BLACK HOLE MAKE?', opts:['*slurp*','WAP-WAP-WAP (sad trombone)','Your mom'], correct:1,
   right:'YES. Even voids love brass.', wrong:'NO. It makes the sound of your hull cracking. -15 HULL.'},
  {q:'WHY DID THE CHICKEN CROSS THE EVENT HORIZON?', opts:['To get to the other side. Duh.','It saw a coupon for 50% off nuggets','It was pushed by KAREN'], correct:2,
   right:'OBVIOUSLY. Karen pushes everyone.', wrong:'WRONG. The chicken is now spaghetti. -pizza.'}
];
function showQuiz(onDone){
  G.mode='quiz'; G.quizIdx=0;
  devourer.visible=true;
  showQuizQ(onDone);
}
function showQuizQ(onDone){
  choicesEl.classList.add('hidden');
  choicesEl.innerHTML='';
  if(G.quizIdx>=QUIZ.length){ choicesEl.classList.add('hidden'); devourer.visible=false; onDone(); return; }
  var Q=QUIZ[G.quizIdx];
  playDialogue([{name:'AZATHOTH JONES, THE DEVOURER', face:'👁️', text:Q.q}], function(){
    choicesEl.innerHTML='';
    Q.opts.forEach(function(opt,i){
      var b=document.createElement('button'); b.textContent=(i+1)+'. '+opt;
      b.onclick=function(){
        AudioSys.init();
        choicesEl.classList.add('hidden');
        if(i===Q.correct){
          AudioSys.good(); G.score+=400; G.stars+=3; G.heat=clamp(G.heat+10,0,100);
          toast('✅ '+Q.right); spawnBoom(G.px,G.py,-3,0x00ff88,16,5);
        }else{
          AudioSys.bad(); G.hull-=12; G.pizza-=12; flash(0.35,'#ff0033'); shake=0.7;
          toast('❌ '+Q.wrong);
        }
        updateHUD();
        G.quizIdx++;
        setTimeout(function(){ if(G.hull<=0||G.pizza<=0){ doGameOver('The Devourer found your answers... bland. He ate you out of culinary disappointment.'); } else showQuizQ(onDone); },900);
      };
      choicesEl.appendChild(b);
    });
    choicesEl.classList.remove('hidden');
  });
}

// ---------- STORY SCRIPTS ----------
function introStory(cb){
  playDialogue([
    {name:'NARRATOR', face:'📖', text:'Year 3049. Earth exploded because Dave from Accounting microwaved FISH wrapped in FOIL. Scientists called it "inevitable".'},
    {name:'NARRATOR', face:'📖', text:'All that remains is one (1) hot pepperoni pizza, ordered by AZATHOTH JONES — ancient Devourer of Worlds, part-time food critic.'},
    {name:'DEBORAH (GPS)', face:'🛰️', text:'Hello. I am Deborah, your GPS. I just went through a breakup and I WILL be projecting that onto your driving. Recalculating... your life choices.'},
    {name:'ZORP (YOU)', face:'🛵', text:'I am Zorp. Half-human, half-coupon. I deliver. If this pizza arrives cold, reality gets 1-star-reviewed into the void. LET\'S RIDE.'},
    {name:'DEBORAH (GPS)', face:'🛰️', text:'First stop: the ASTEROID SUBURBS. Dodge everything. Especially my ex. He\'s a microwave now. Don\'t ask.'}
  ], cb);
}
function act2Story(cb){
  playDialogue([
    {name:'DEBORAH (GPS)', face:'🛰️', text:'Great. You survived. Barely. My ex drives better and he\'s a kitchen appliance.'},
    {name:'ZORP (YOU)', face:'🛵', text:'What\'s that honking?? There\'s no air in space! WHO IS HONKING?!'},
    {name:'DEBORAH (GPS)', face:'🛰️', text:'Oh no. It\'s the SEAGULL NEBULA. They migrated here after stealing every fry on Earth. They want your toppings. I gave you a BREADSTICK CANNON. You\'re welcome. Try not to die.'},
    {name:'SPACE SEAGULL', face:'🐦', text:'MINE. MINE. MINE. (Translation: your pepperoni is now our pepperoni.)'}
  ], cb);
}
function act3Story(cb){
  playDialogue([
    {name:'DEBORAH (GPS)', face:'🛰️', text:'Okay, that was... adequate. Don\'t let it go to your head. Your head is already too big for the helmet.'},
    {name:'???', face:'👁️', text:'M O R T A L. I AM AZATHOTH JONES. I HAVE EATEN 4,000 UNIVERSES. YOUR YELP REVIEWS INTRIGUE ME. ANSWER MY RIDDLES OR BE DIGESTED.'},
    {name:'ZORP (YOU)', face:'🛵', text:'Oh great, a food critic with tentacles. Deborah, any advice?'},
    {name:'DEBORAH (GPS)', face:'🛰️', text:'Yes. Don\'t be wrong. Being wrong here causes hull damage. Like my marriage.'}
  ], cb);
}
function karenStory(cb){
  playDialogue([
    {name:'AZATHOTH JONES', face:'👁️', text:'HMM. YOU ANSWERED. ADEQUATE. I SHALL SPARE REALITY AND GIVE... 4 STARS. The ranch was slightly chaotic.'},
    {name:'ZORP (YOU)', face:'🛵', text:'FOUR stars?! After all this?! I dodged microwaves for this?!'},
    {name:'???', face:'👩', text:'EXCUSE ME. I OVERHEARD "STARS". I AM KAREN, DESTROYER OF MANAGERS. I DEMAND A REFUND FOR THIS ENTIRE UNIVERSE. AND I WANT TO SPEAK TO GOD\'S MANAGER.'},
    {name:'DEBORAH (GPS)', face:'🛰️', text:'Oh no. She has COUPONS as weapons and ENTITLEMENT as armor. Her haircut alone has +50 defense. BLAST HER WITH RANCH-FLAVORED JUSTICE!'}
  ], cb);
}

// ---------- SPAWNING ----------
function spawnObstacle(){
  var r=Math.random(), m;
  if(G.act===1){
    if(r<0.55) m=buildAsteroid();
    else if(r<0.8) m=buildChair();
    else m=buildMicrowave();
  }else if(G.act===2){
    if(r<0.6) m=buildAsteroid(); else m=buildChair();
  }else{
    m = Math.random()<0.7 ? buildAsteroid() : buildMicrowave();
  }
  m.position.set(rand(-7.5,7.5), rand(-0.6,4.2), -85);
  scene.add(m); obstacles.push(m);
}
function spawnPickup(force){
  var t = force || (Math.random()<0.34?'star':(Math.random()<0.55?'chili':'cheese'));
  var m=buildPickup(t);
  m.position.set(rand(-7,7), rand(-0.3,3.8), -85);
  scene.add(m); pickups.push(m);
}
function spawnGull(sideSteal){
  var m=buildSeagull();
  m.position.set(rand(-7,7), rand(0,3.8), -70);
  m.userData.vx = rand(-1.5,1.5);
  scene.add(m); enemies.push(m);
  return m;
}
function playerShoot(){
  if(G.fireCd>0) return;
  G.fireCd = G.act>=3 ? 0.19 : 0.23;
  var s=buildBreadstick();
  s.position.set(G.px, G.py+0.3, -1.2);
  scene.add(s); shots.push(s);
  AudioSys.shoot();
  // recoil
  playerInner.position.z = 0.15;
}
function bossShoot(){
  var c=buildCoupon();
  c.position.set(boss.position.x+rand(-1,1), boss.position.y+rand(-1,1), boss.position.z+1);
  // velocity toward player
  var dx=G.px-c.position.x, dy=(G.py)-c.position.y;
  var len=Math.sqrt(dx*dx+dy*dy)||1;
  var sp=rand(9,13)+G.bossT*0.15;
  c.userData.vx=dx/len*sp; c.userData.vy=dy/len*sp; c.userData.vz=sp;
  scene.add(c); eshots.push(c);
  AudioSys.enemyShoot();
}

// ---------- FLOW ----------
function startGame(){
  AudioSys.init(); AudioSys.resume(); AudioSys.startMusic();
  menu.classList.add('hidden'); gameoverEl.classList.add('hidden'); victoryEl.classList.add('hidden');
  hud.classList.remove('hidden');
  if(IS_TOUCH){ touchUI.classList.remove('hidden'); steerHint.classList.remove('hidden'); setTimeout(function(){steerHint.classList.add('hidden');},4000); }
  resetRun();
  G.mode='dialogue'; G.act=1;
  introStory(function(){ startAct(1); });
}
function clearField(){
  var i;
  for(i=0;i<obstacles.length;i++) scene.remove(obstacles[i]); obstacles.length=0;
  for(i=0;i<eshots.length;i++) scene.remove(eshots[i]); eshots.length=0;
  for(i=0;i<enemies.length;i++) scene.remove(enemies[i]); enemies.length=0;
  for(i=0;i<shots.length;i++) scene.remove(shots[i]); shots.length=0;
  for(i=0;i<pickups.length;i++) scene.remove(pickups[i]); pickups.length=0;
}
function startAct(n){
  G.act=n; G.actTime=0;
  G.inv=1.5; G.spawnT=1; G.pickT=1; G.gullT=2;
  clearField();
  if(n===1){ G.actDur=50; G.baseSpeed=22; actBadge.textContent='ACT 1 · DODGE'; showActCard('ACT 1','🦐 ASTEROID SUBURBS — DODGE!',2200); toast('🌶️ grab chilis to keep pizza HOT!'); }
  if(n===2){ G.actDur=60; G.baseSpeed=24; G.heat=clamp(G.heat+30,0,100); actBadge.textContent='ACT 2 · DEFEND'; showActCard('ACT 2','🐦 SEAGULL NEBULA — BLAST \'EM!',2200); toast('🍕 FIRE with CLICK / SPACE / FIRE button!'); }
  if(n===3){ G.actDur=9999; G.baseSpeed=20; G.heat=clamp(G.heat+25,0,100); actBadge.textContent='ACT 3 · THE MAW'; startAct3Sequence(); return; }
  G.mode='play';
  updateHUD();
}
function startAct3Sequence(){
  G.mode='dialogue';
  act3Story(function(){
    if(G.mode==='over'||G.mode==='win') return;
    showQuiz(function(){
      if(G.mode==='over'||G.mode==='win') return;
      karenStory(function(){
        if(G.mode==='over'||G.mode==='win') return;
        startBoss();
      });
    });
  });
}
function startBoss(){
  G.mode='boss'; G.bossT=0; G.bossAtkT=1.5;
  boss.visible=true; boss.userData.hp=100; boss.userData.maxHp=100;
  bossWrap.classList.remove('hidden');
  bossFill.style.width='100%';
  clearField();
  showActCard('FINAL BOSS','👩 KAREN WANTS A REFUND',2400);
  warnEl.classList.remove('hidden'); warnEl.textContent='⚠ KAREN ⚠';
  setTimeout(function(){warnEl.classList.add('hidden');},2000);
  AudioSys.bad();
  updateHUD();
}
function startQTE(){
  G.mode='qte'; G.qteVal=12; G.qteTime=12;
  eshots.forEach(function(e){scene.remove(e);}); eshots.length=0;
  enemies.forEach(function(e){scene.remove(e);}); enemies.length=0;
  obstacles.forEach(function(e){scene.remove(e);}); obstacles.length=0;
  boss.visible=false; bossWrap.classList.add('hidden');
  qteEl.classList.remove('hidden');
  playDialogue([{name:'DEBORAH (GPS)', face:'🛰️', text:'Pizza temp critical! MASH to re-heat! Pretend the button is my ex\'s snooze alarm! MASH LIKE EXISTENCE DEPENDS ON IT (it does)!'}], function(){});
  AudioSys.good();
}
function doGameOver(reason){
  if(G.mode==='over'||G.mode==='win') return;
  G.mode='over';
  AudioSys.bad(); AudioSys.stopMusic();
  flash(0.5,'#ff0033'); shake=1.2;
  spawnBoom(G.px,G.py,0,0xff4422,30,7);
  hud.classList.add('hidden'); touchUI.classList.add('hidden'); qteEl.classList.add('hidden'); choicesEl.classList.add('hidden'); dlg.classList.add('hidden');
  $('go-story').textContent = reason + '\n\nDeborah: "Wow. I\'ve seen better driving from a shopping cart with three wheels. And that cart was on fire. Like your pizza isn\'t anymore."';
  $('go-stats').textContent = '⭐ '+G.stars+'  ·  🏆 '+G.score+'  ·  👾 kills '+G.kills+'  ·  reached '+$('act-badge').textContent;
  saveBest();
  setTimeout(function(){ gameoverEl.classList.remove('hidden'); },900);
}
function doVictory(){
  if(G.mode==='over'||G.mode==='win') return;
  G.mode='win';
  AudioSys.good(); AudioSys.stopMusic();
  setTimeout(function(){AudioSys.good();},500);
  // confetti
  for(var i=0;i<5;i++) setTimeout(function(){ spawnBoom(rand(-5,5),rand(1,5),-6,pick([0xffe93c,0x00ffcc,0xff2e88,0xffffff]),20,6); },i*220);
  flash(0.4,'#ffe93c');
  hud.classList.add('hidden'); touchUI.classList.add('hidden'); qteEl.classList.add('hidden');
  var heatBonus=Math.round(G.heat*10), pizzaBonus=Math.round(G.pizza*5);
  G.score+=heatBonus+pizzaBonus;
  var rank, story;
  if(G.heat>70 && G.pizza>70 && G.hull>50){
    rank='🏆 RANK S — UNIVERSE SAVED, 5 STARS + RANCH FOUNTAIN';
    story='The Devourer takes one bite. Silence. A single tentacle tear.\n\n"CRISPY. CHEESY. STILL MOLTEN. ...5 STARS."\n\nReality is un-eaten. Karen is banned from all dimensions (she leaves a 1-star review that no one reads).\n\nDeborah: "...fine. You drive... okay. Don\'t make it weird."';
  }else if(G.heat>40 && G.pizza>40){
    rank='🥈 RANK A — UNIVERSE SAVED (lukewarm, but alive)';
    story='The Devourer chews thoughtfully.\n\n"WARM-ISH. 3.5 STARS. I will spare reality, but I am keeping the garlic knots."\n\nKaren gets a 10% off coupon for the void and leaves quietly.\n\nDeborah: "Not terrible. My ex never even got us to the restaurant."';
  }else{
    rank='🥉 RANK B — UNIVERSE CHEWED A LITTLE';
    story='The pizza arrives... room temperature. The Devourer sighs a black-hole sigh.\n\n"COLD. 2 STARS. I ate Cleveland as a penalty, but spared the rest."\n\nCleveland had it coming.\n\nDeborah: "You call that hot? I\'ve felt warmer emotions from a parking ticket."';
  }
  $('win-story').textContent=story;
  $('win-stats').textContent='⭐ '+G.stars+'  ·  🏆 '+G.score+' (heat +'+heatBonus+', pizza +'+pizzaBonus+')  ·  👾 '+G.kills+' kills';
  $('win-rank').textContent=rank;
  saveBest();
  setTimeout(function(){ victoryEl.classList.remove('hidden'); },1200);
}
function saveBest(){
  try{
    var b=parseInt(localStorage.getItem('doomdelivery_best')||'0',10);
    if(G.score>b) localStorage.setItem('doomdelivery_best', String(G.score));
    $('best').textContent=Math.max(b,G.score);
  }catch(e){}
}
try{ $('best').textContent=localStorage.getItem('doomdelivery_best')||'0'; }catch(e){}

// ---------- INPUT ----------
var keys={};
window.addEventListener('keydown', function(e){
  keys[e.code]=true;
  AudioSys.init(); AudioSys.resume();
  if(e.code==='Space'){
    e.preventDefault();
    if(dlgActive){ dlg.click(); return; }
    if(G.mode==='play'||G.mode==='boss') G.firing=true;
  }
  if(e.code==='Enter' && G.mode==='menu'){ startGame(); }
});
window.addEventListener('keyup', function(e){
  keys[e.code]=false;
  if(e.code==='Space') G.firing=false;
});
// mouse steer + fire
var mouseNX=0, mouseNY=0, mouseActive=false;
window.addEventListener('mousemove', function(e){
  mouseNX=(e.clientX/window.innerWidth)*2-1;
  mouseNY=1-(e.clientY/window.innerHeight)*2; // 0 bottom,1 top
  mouseActive=true;
});
canvas.addEventListener('mousedown', function(){ AudioSys.init(); AudioSys.resume(); if(G.mode==='play'||G.mode==='boss') G.firing=true; });
window.addEventListener('mouseup', function(){ G.firing=false; });
// touch steer: drag anywhere
var touchSteer={active:false, id:null};
function touchPos(t){ return {x:(t.clientX/window.innerWidth)*2-1, y:1-(t.clientY/window.innerHeight)*2}; }
canvas.addEventListener('touchstart', function(e){
  AudioSys.init(); AudioSys.resume();
  for(var i=0;i<e.changedTouches.length;i++){
    var t=e.changedTouches[i];
    if(!touchSteer.active){ touchSteer.active=true; touchSteer.id=t.identifier; var p=touchPos(t); mouseNX=p.x; mouseNY=p.y; mouseActive=true; }
  }
  e.preventDefault();
},{passive:false});
canvas.addEventListener('touchmove', function(e){
  for(var i=0;i<e.changedTouches.length;i++){
    var t=e.changedTouches[i];
    if(touchSteer.active && t.identifier===touchSteer.id){ var p=touchPos(t); mouseNX=p.x; mouseNY=p.y; }
  }
  e.preventDefault();
},{passive:false});
function endTouch(e){
  for(var i=0;i<e.changedTouches.length;i++){
    if(e.changedTouches[i].identifier===touchSteer.id){ touchSteer.active=false; touchSteer.id=null; }
  }
}
canvas.addEventListener('touchend', endTouch); canvas.addEventListener('touchcancel', endTouch);
btnFire.addEventListener('touchstart', function(e){ e.preventDefault(); e.stopPropagation(); AudioSys.init(); G.firing=true; },{passive:false});
btnFire.addEventListener('touchend', function(e){ e.preventDefault(); G.firing=false; },{passive:false});
btnFire.addEventListener('mousedown', function(e){ e.stopPropagation(); G.firing=true; });
btnFire.addEventListener('mouseup', function(){ G.firing=false; });
qteBtn.addEventListener('click', function(e){ e.stopPropagation(); mashQTE(); });
qteBtn.addEventListener('touchstart', function(e){ e.preventDefault(); e.stopPropagation(); mashQTE(); },{passive:false});
function mashQTE(){
  if(G.mode!=='qte') return;
  AudioSys.qteMash();
  G.qteVal=clamp(G.qteVal+ (IS_TOUCH?5.5:4.2), 0, 100);
  spawnBoom(G.px+rand(-1,1),G.py+rand(0,1),-2,0xff9a3c,4,3);
  qteBtn.style.transform='scale(0.93) rotate('+rand(-4,4)+'deg)';
  setTimeout(function(){qteBtn.style.transform='';},70);
}

// buttons
$('btn-start').addEventListener('click', function(){ startGame(); });
$('btn-retry').addEventListener('click', function(){ AudioSys.init(); AudioSys.startMusic(); gameoverEl.classList.add('hidden'); hud.classList.remove('hidden'); if(IS_TOUCH) touchUI.classList.remove('hidden'); resetRun(); G.mode='dialogue'; G.act=1; introStory(function(){startAct(1);}); });
$('btn-again').addEventListener('click', function(){ AudioSys.init(); AudioSys.startMusic(); victoryEl.classList.add('hidden'); hud.classList.remove('hidden'); if(IS_TOUCH) touchUI.classList.remove('hidden'); resetRun(); G.mode='dialogue'; G.act=1; introStory(function(){startAct(1);}); });
$('btn-menu1').addEventListener('click', function(){ gameoverEl.classList.add('hidden'); menu.classList.remove('hidden'); G.mode='menu'; });
$('btn-menu2').addEventListener('click', function(){ victoryEl.classList.add('hidden'); menu.classList.remove('hidden'); G.mode='menu'; });
$('btn-how').addEventListener('click', function(){ $('lore').classList.toggle('hidden'); });
$('btn-mute').addEventListener('click', function(){
  AudioSys.init();
  AudioSys.muted=!AudioSys.muted;
  $('btn-mute').textContent = AudioSys.muted ? '🔇 sound: OFF' : '🔊 sound: ON';
});

// Deborah barks
var BARKS1=[
  'Recalculating... wow, you drive like my ex texts back. Slowly and badly.',
  'Careful! That asteroid has better credit than you.',
  'My ex is a microwave now. He still cooks better than you dodge.',
  'In 200 meters, turn LEFT. Into therapy.',
  'You missed a star. Like you missed all those red flags in my relationship.',
  'Fun fact: your insurance does NOT cover void damage.'
];
var BARKS2=[
  'MINE? MORE LIKE YOURS IS MINE. Shoot them! USE THE BREADSTICKS, ZORP!',
  'That seagull just stole 2% of your cheese tax. UNACCEPTABLE.',
  'My ex also stole things. Mostly my Netflix and my 20s.',
  'Aim! Pretend the seagulls are my unread messages!',
  'Protect the pizza! It has more value than my wedding ring did!'
];
var BARKS3=[
  'She wants the MANAGER? Honey, I AM the manager now.',
  'Dodge the coupons! They expire AND they hurt!',
  'Her haircut has its own gravitational pull! STAY CLEAR!',
  'Shoot the entitlement! AIM FOR THE HIGHLIGHTS!'
];

// ---------- COLLISION ----------
function dist2D(ax,ay,bx,by){ var dx=ax-bx, dy=ay-by; return Math.sqrt(dx*dx+dy*dy); }
function damagePlayer(amount, label){
  if(G.inv>0) return;
  G.inv=1.0; G.combo=1; G.comboTimer=0;
  G.hull-=amount; G.pizza-=amount*0.6;
  AudioSys.hit(); flash(0.35,'#ff0033'); shake=0.9;
  spawnBoom(G.px,G.py,0,0xff3344,18,5);
  toast(label||('💥 OUCH! -'+Math.round(amount)+' HULL'));
  if(G.hull<=0) doGameOver('Your scooter exploded into premium space confetti. The pizza floated away, still boxed, still judging you.');
  else if(G.pizza<=0) doGameOver('The pizza reached 0% integrity — just a sad tortilla of dreams. Seagulls held a funeral. They ate the body.');
}

// ---------- MAIN LOOP ----------
var barkT=5;
function update(dt){
  elapsed+=dt;
  // ambient anim always
  var posAttr = starPoints.geometry.attributes.position;
  var arr = posAttr.array;
  var spd = (G.mode==='play'||G.mode==='boss') ? (G.speed*1.6) : 6;
  for(var i=0;i<starVel.length;i++){
    arr[i*3+2]+= (starVel[i]+spd)*dt;
    if(arr[i*3+2]>10){ arr[i*3+2]=-140; arr[i*3]=rand(-60,60); arr[i*3+1]=rand(-25,30); }
  }
  posAttr.needsUpdate=true;
  for(var r=0;r<rings.length;r++){
    rings[r].position.z+= (G.mode==='play'||G.mode==='boss'? G.speed:6)*dt;
    if(rings[r].position.z>8) rings[r].position.z-=160;
    rings[r].rotation.z+=dt*0.2;
  }
  // player idle bob + flame
  var t=elapsed;
  exhaustFlame.scale.set(1, rand(0.8,1.4), 1);
  playerInner.userData.flame2.scale.set(1,rand(0.7,1.3),1);
  exhaustLight.intensity=1.2+Math.sin(t*30)*0.3;
  if(playerInner.userData.wingtips){
    playerInner.userData.wingtips[0].position.y=0.1+Math.sin(t*6)*0.05;
    playerInner.userData.wingtips[1].position.y=0.1+Math.cos(t*6)*0.05;
  }

  if(G.mode!=='play' && G.mode!=='boss' && G.mode!=='qte'){
    // still drift camera + parts
    updateParts(dt);
    // boss idle anim if visible (quiz behind)
    if(devourer.visible){ devourer.scale.setScalar(1+Math.sin(t*2)*0.02); }
    if(boss.visible){ boss.position.y=3+Math.sin(t*1.5)*0.4; }
    // camera drift
    camera.position.x=lerp(camera.position.x, G.px*0.55, dt*3);
    camera.position.y=lerp(camera.position.y, G.py*0.5+2.0, dt*3);
    camera.lookAt(G.px*0.7, G.py*0.7, -8);
    if(shake>0){ shake-=dt*2; camera.position.x+=rand(-1,1)*shake*0.3; camera.position.y+=rand(-1,1)*shake*0.3; }
    renderer.render(scene,camera);
    return;
  }

  if(G.mode==='qte'){ updateQTE(dt); updateParts(dt); renderer.render(scene,camera); return; }

  // ---- PLAY / BOSS ----
  G.actTime+=dt; G.distance+=G.speed*dt;
  // speed ramp
  G.speed = G.baseSpeed + Math.min(14, G.actTime*0.25) + (G.mode==='boss'? G.bossT*0.12 : 0);
  fovKick = lerp(fovKick, (G.speed-G.baseSpeed)*1.1, dt*2);
  camera.fov = 70+fovKick; camera.updateProjectionMatrix();

  // heat decay (the true villain)
  var heatRate = G.mode==='boss' ? 1.5 : 1.15;
  if(G.act===1) heatRate=0.95;
  G.heat-=heatRate*dt;
  if(G.heat<=0){ G.heat=0; doGameOver('The pizza went COLD. The Devourer took one bite of lukewarm betrayal and ate reality out of spite. Deborah is filing for emotional damages.'); return; }

  // combo decay
  if(G.comboTimer>0){ G.comboTimer-=dt; if(G.comboTimer<=0) G.combo=1; }

  if(G.inv>0){
    G.inv-=dt;
    player.visible = (Math.floor(elapsed*12)%2===0) ? (G.inv>0? false:true) : true;
    if(G.inv<=0) player.visible=true;
  }

  // ---- steering ----
  var kx=0, ky=0;
  if(keys['ArrowLeft']||keys['KeyA']) kx-=1;
  if(keys['ArrowRight']||keys['KeyD']) kx+=1;
  if(keys['ArrowUp']||keys['KeyW']) ky+=1;
  if(keys['ArrowDown']||keys['KeyS']) ky-=1;
  if(kx!==0||ky!==0){
    G.tx=clamp(G.tx+kx*14*dt,-7.5,7.5);
    G.ty=clamp(G.ty+ky*9*dt,-0.5,4.4);
    mouseActive=false;
  }else if(mouseActive){
    G.tx=clamp(mouseNX*8.5,-7.5,7.5);
    // map mouseNY 0..1 -> -0.5..4.4
    G.ty=clamp(-0.5+mouseNY*4.6,-0.5,4.4);
  }
  G.px=lerp(G.px,G.tx,1-Math.pow(0.0001,dt));
  G.py=lerp(G.py,G.ty,1-Math.pow(0.0001,dt));
  player.position.x=G.px; player.position.y=G.py;
  playerInner.rotation.z=lerp(playerInner.rotation.z, (G.tx-G.px)*-0.14, dt*8);
  playerInner.rotation.x=lerp(playerInner.rotation.x, (G.ty-G.py)*0.08, dt*8);
  playerInner.position.z = lerp(playerInner.position.z, 0, dt*8);
  // trail
  if(Math.random()<0.6) spawnTrail(G.px, G.py, 1.6);

  // firing
  if(G.fireCd>0) G.fireCd-=dt;
  if(G.firing && (G.act>=2 || G.mode==='boss')) playerShoot();

  // spawning
  if(G.mode==='play'){
    if(G.act===1){
      G.spawnT-=dt;
      var interval=Math.max(0.38, 0.95-G.actTime*0.011);
      if(G.spawnT<=0){ G.spawnT=interval; spawnObstacle(); if(Math.random()<0.5) spawnObstacle(); }
      G.pickT-=dt;
      if(G.pickT<=0){ G.pickT=rand(1.1,2.2); spawnPickup(); }
      if(G.actTime>=G.actDur){ G.mode='dialogue'; act2Story(function(){ if(G.mode!=='over'&&G.mode!=='win') startAct(2); }); return; }
    }else if(G.act===2){
      G.spawnT-=dt;
      var iv2=Math.max(0.5, 1.0-G.actTime*0.008);
      if(G.spawnT<=0){ G.spawnT=iv2; spawnObstacle(); }
      G.gullT-=dt;
      var gullIv=Math.max(0.7, 2.0-G.actTime*0.02);
      if(G.gullT<=0){ G.gullT=gullIv; spawnGull(); if(G.actTime>30 && Math.random()<0.5) spawnGull(); }
      G.pickT-=dt;
      if(G.pickT<=0){ G.pickT=rand(1.4,2.6); spawnPickup(Math.random()<0.4?'chili':(Math.random()<0.5?'star':'cheese')); }
      if(G.actTime>=G.actDur){ startAct(3); return; }
    }
  }

  // Deborah barks
  barkT-=dt;
  if(barkT<=0){
    barkT=rand(7,12);
    if(G.mode==='boss') toast('📡 Deborah: '+pick(BARKS3));
    else if(G.act===2) toast('📡 Deborah: '+pick(BARKS2));
    else toast('📡 Deborah: '+pick(BARKS1));
  }

  // update obstacles
  for(var oi=obstacles.length-1;oi>=0;oi--){
    var o=obstacles[oi];
    o.position.z+=G.speed*dt;
    o.rotation.x+=o.userData.spin.x*dt; o.rotation.y+=o.userData.spin.y*dt; o.rotation.z+=o.userData.spin.z*dt;
    if(o.userData.glow) o.userData.glow.material.opacity=0.6+Math.sin(t*8)*0.3;
    if(o.position.z>9){
      scene.remove(o); obstacles.splice(oi,1);
      G.dodges++; G.score+=5;
      continue;
    }
    if(o.position.z>-1.2 && o.position.z<1.2){
      if(dist2D(o.position.x,o.position.y,G.px,G.py) < o.userData.radius*0.75+0.55){
        scene.remove(o); obstacles.splice(oi,1);
        var nm=o.userData.kind;
        if(nm==='microwave') damagePlayer(24,'♨️ MICROWAVED FISH TO THE FACE! -24 HULL');
        else if(nm==='chair') damagePlayer(18,'🪑 OFFICE CHAIR OF DOOM! -18 HULL');
        else damagePlayer(16,'🪨 ASTEROID KISS! -16 HULL');
        if(G.mode==='over') return;
        continue;
      }
    }
  }
  // pickups
  for(var pi=pickups.length-1;pi>=0;pi--){
    var pk=pickups[pi];
    pk.position.z+=G.speed*dt;
    pk.rotation.y+=pk.userData.spin*dt;
    pk.position.y+=Math.sin(t*3+pi)*dt*0.5;
    if(pk.position.z>9){ scene.remove(pk); pickups.splice(pi,1); continue; }
    if(pk.position.z>-1.4 && pk.position.z<1.4){
      if(dist2D(pk.position.x,pk.position.y,G.px,G.py)<1.2){
        var kind=pk.userData.kind;
        scene.remove(pk); pickups.splice(pi,1);
        if(kind==='star'){
          G.stars++; G.combo=Math.min(8,G.combo+ (G.comboTimer>0?1:0)); if(G.comboTimer<=0) G.combo=Math.max(1,G.combo); G.comboTimer=4;
          var pts=50*G.combo; G.score+=pts;
          AudioSys.pickup(); spawnBoom(G.px,G.py,-1,0xffe93c,8,3);
          toast('+'+pts+' ⭐ NICE! ('+G.stars+' stars)');
        }else if(kind==='chili'){
          G.heat=clamp(G.heat+22,0,100); G.score+=30;
          AudioSys.chili(); spawnBoom(G.px,G.py,-1,0xff4020,10,3);
          toast('🌶️ +HEAT! Pizza is SIZZLING ('+Math.round(G.heat)+'%)');
        }else{
          G.pizza=clamp(G.pizza+15,0,100); G.score+=30;
          AudioSys.cheese(); spawnBoom(G.px,G.py,-1,0xffd23f,10,3);
          toast('🧀 +PIZZA patched with cheese!');
        }
        updateHUD();
        continue;
      }
    }
  }
  // seagulls
  for(var ei=enemies.length-1;ei>=0;ei--){
    var e=enemies[ei];
    e.position.z+=(G.speed*0.55)*dt;
    e.position.x+= (e.userData.vx + Math.sin(t*2+e.userData.flap)*1.2)*dt;
    e.position.x += clamp((G.px-e.position.x)*0.25,-1,1)*dt; // slight homing (evil)
    e.userData.flap+=dt*10;
    e.userData.wl.rotation.z=Math.sin(e.userData.flap)*0.6;
    e.userData.wr.rotation.z=-Math.sin(e.userData.flap)*0.6;
    if(e.position.x<-8||e.position.x>8) e.userData.vx*=-1;
    if(e.position.z>8){
      scene.remove(e); enemies.splice(ei,1);
      // it got past you -> steals topping
      G.pizza-=7; AudioSys.bad(); toast('🐦 A seagull licked your pizza! -7 INTEGRITY');
      if(G.pizza<=0){ doGameOver('Seagulls ate all the toppings. What remains is bread with trust issues. The Devourer refuses "deconstructed pizza".'); return; }
      continue;
    }
    // collide with player
    if(e.position.z>-1.2&&e.position.z<1.2 && dist2D(e.position.x,e.position.y,G.px,G.py)<1.1){
      scene.remove(e); enemies.splice(ei,1);
      damagePlayer(12,'🐦 SEAGULL BODY-SLAM! -12');
      if(G.mode==='over') return;
      continue;
    }
    // hit by shots?
    var hit=false;
    for(var si=shots.length-1;si>=0;si--){
      var s=shots[si];
      if(Math.abs(s.position.z-e.position.z)<1.2 && dist2D(s.position.x,s.position.y,e.position.x,e.position.y)<1.1){
        scene.remove(s); shots.splice(si,1);
        scene.remove(e); enemies.splice(ei,1);
        G.kills++; G.score+=150; G.combo=Math.min(8,G.combo+1); G.comboTimer=4;
        AudioSys.boom(); spawnBoom(e.position.x,e.position.y,e.position.z,0xffffff,16,4);
        toast(pick(['🐦 GULL FLAMBÉ! +150','🐦 MINE? NO — YOURS IS OURS... WAS. +150','🐦 BREADSTICKED! +150']));
        hit=true; break;
      }
    }
    if(hit) continue;
  }
  // player shots
  for(var sj=shots.length-1;sj>=0;sj--){
    var sh=shots[sj];
    sh.position.z-=55*dt;
    if(sh.position.z<-90){ scene.remove(sh); shots.splice(sj,1); continue; }
    // vs obstacles (act2+): blast rocks
    var destroyed=false;
    for(var ok=obstacles.length-1;ok>=0;ok--){
      var ob=obstacles[ok];
      if(Math.abs(sh.position.z-ob.position.z)<1.4 && dist2D(sh.position.x,sh.position.y,ob.position.x,ob.position.y)<ob.userData.radius+0.3){
        scene.remove(sh); shots.splice(sj,1);
        scene.remove(ob); obstacles.splice(ok,1);
        G.kills++; G.score+=80;
        AudioSys.boom(); spawnBoom(ob.position.x,ob.position.y,ob.position.z,0xffaa33,14,4);
        destroyed=true; break;
      }
    }
    if(destroyed) continue;
    // vs boss
    if(G.mode==='boss' && boss.visible){
      if(sh.position.z<boss.position.z+2 && sh.position.z>boss.position.z-2 && dist2D(sh.position.x,sh.position.y,boss.position.x,boss.position.y)<2.4){
        scene.remove(sh); shots.splice(sj,1);
        boss.userData.hp-= (G.act>=3? 4:4);
        bossFill.style.width=clamp(boss.userData.hp,0,100)+'%';
        AudioSys.boom(); spawnBoom(sh.position.x,sh.position.y,sh.position.z,0xff2e88,8,3);
        shake=Math.max(shake,0.25);
        G.score+=40;
        if(boss.userData.hp<=0){
          boss.userData.hp=0;
          bossFill.style.width='0%';
          AudioSys.good(); flash(0.5,'#ffe93c');
          spawnBoom(boss.position.x,boss.position.y,boss.position.z,0xffe93c,40,8);
          toast('👩 KAREN HAS BEEN REFUNDED INTO THE VOID!');
          G.mode='bossdying'; // brief pause before qte
          setTimeout(function(){ if(G.mode==='bossdying') startQTE(); },1400);
        }
        continue;
      }
    }
  }

  // ---- BOSS LOGIC ----
  if(G.mode==='boss'){
    G.bossT+=dt;
    boss.position.x=Math.sin(G.bossT*0.9)*5.2;
    boss.position.y=3+Math.sin(G.bossT*1.7)*1.0;
    boss.rotation.z=Math.sin(G.bossT*0.9)*0.12;
    // mouth chomp scale
    boss.scale.setScalar(1+Math.sin(G.bossT*5)*0.02);
    G.bossAtkT-=dt;
    var atkIv=Math.max(0.55, 1.4-G.bossT*0.015);
    if(G.bossAtkT<=0){
      G.bossAtkT=atkIv;
      bossShoot();
      if(G.bossT>20 && Math.random()<0.4) bossShoot();
      if(G.bossT>35 && Math.random()<0.35) spawnGull();
    }
    // occasional obstacle drizzle
    if(Math.random()<dt*1.2){
      var m=buildAsteroid(); m.position.set(rand(-7,7),rand(-0.5,4),-60); scene.add(m); obstacles.push(m);
    }
    if(Math.random()<dt*0.5) spawnPickup(Math.random()<0.6?'chili':'cheese');
  }

  // enemy shots (coupons)
  for(var ci=eshots.length-1;ci>=0;ci--){
    var cp=eshots[ci];
    cp.position.x+=cp.userData.vx*dt;
    cp.position.y+=cp.userData.vy*dt;
    cp.position.z+=cp.userData.vz*dt;
    cp.rotation.z+=cp.userData.spin*dt;
    if(cp.position.z>8){ scene.remove(cp); eshots.splice(ci,1); continue; }
    if(cp.position.z>-1.2&&cp.position.z<1.2 && dist2D(cp.position.x,cp.position.y,G.px,G.py)<0.9){
      scene.remove(cp); eshots.splice(ci,1);
      damagePlayer(10,'🧾 COUPON CUT! KAREN demands 10% off your HULL!');
      if(G.mode==='over') return;
      continue;
    }
  }

  updateParts(dt);
  updateHUD();

  // camera follow + shake
  camera.position.x=lerp(camera.position.x, G.px*0.55, dt*6);
  camera.position.y=lerp(camera.position.y, G.py*0.55+1.9, dt*6);
  camera.position.z=7;
  camera.lookAt(G.px*0.7, G.py*0.7+0.4, -8);
  if(shake>0){ shake-=dt*2.2; camera.position.x+=rand(-1,1)*shake*0.45; camera.position.y+=rand(-1,1)*shake*0.45; }

  renderer.render(scene,camera);
}

function updateQTE(dt){
  G.qteTime-=dt;
  G.qteVal-=dt*7; // decay
  if(G.qteVal<0) G.qteVal=0;
  qteFill.style.width=G.qteVal+'%';
  qteTimerEl.textContent=Math.ceil(G.qteTime);
  // heat visual: pizza glowing
  if(Math.random()<0.5) spawnTrail(G.px+rand(-0.8,0.8), G.py+rand(-0.3,0.8), -1);
  // camera zoom punch
  camera.position.x=lerp(camera.position.x, G.px*0.4, dt*4);
  camera.position.y=lerp(camera.position.y, 2.4, dt*4);
  camera.lookAt(0,1,-10);
  // player spin (heating dance)
  playerInner.rotation.y+=dt* (2+G.qteVal*0.06);
  player.position.x=G.px; player.position.y=G.py+Math.sin(elapsed*10)*0.08;

  if(G.qteVal>=100){
    qteEl.classList.add('hidden');
    playerInner.rotation.y=0;
    G.heat=100;
    doVictory();
    return;
  }
  if(G.qteTime<=0){
    qteEl.classList.add('hidden');
    playerInner.rotation.y=0;
    // failed to fully reheat: still victory but cold-ish
    G.heat=Math.max(15, G.qteVal*0.5);
    doVictory();
    return;
  }
}

// ---------- LOOP ----------
function loop(){
  requestAnimationFrame(loop);
  var dt=Math.min(clock.getDelta(), 0.05);
  // don't run gameplay before three ready? always run
  if(G.mode==='menu'){
    // menu idle: slow orbit
    elapsed+=dt;
    player.position.y=1.2+Math.sin(elapsed*1.5)*0.2;
    playerInner.rotation.z=Math.sin(elapsed*0.8)*0.15;
    player.rotation.y=Math.sin(elapsed*0.5)*0.3;
    camera.position.x=Math.sin(elapsed*0.3)*2;
    camera.position.y=3+Math.sin(elapsed*0.4)*0.4;
    camera.lookAt(0,1,-8);
    // drift stars
    var posAttr=starPoints.geometry.attributes.position, arr=posAttr.array;
    for(var i=0;i<starVel.length;i++){ arr[i*3+2]+=7*dt; if(arr[i*3+2]>10){arr[i*3+2]=-140;} }
    posAttr.needsUpdate=true;
    updateParts(dt);
    renderer.render(scene,camera);
    return;
  }
  if(dlgActive || G.paused){
    // freeze gameplay but keep rendering + parts
    updateParts(dt);
    renderer.render(scene,camera);
    // still advance dialogue heat? no
    return;
  }
  if(G.mode==='bossdying'){
    updateParts(dt);
    renderer.render(scene,camera);
    return;
  }
  update(dt);
}
loop();

// idle: show best
updateHUD();
setInterval(function(){ if(G.mode==='play'||G.mode==='boss') { G.score+=1; } },1000);

})();

/* CUBICLE QUEST — The Meaning of Linda
   A five-floor corporate odyssey. Built with three.js. */
(function(){
'use strict';
var T = window.THREE;

/* ============================ CONSTANTS ============================ */
var COL = {
  navy:0x0b1026, ink:0x1b2350, cream:0xf7f1e1, coral:0xff5b6e,
  teal:0x39e0c8, yellow:0xffd166, purple:0x8b6cff, red:0xff3b5c,
  floor:0x25305e, wall:0x1a2148, white:0xffffff, dark:0x0a0d20
};
var LANES = [-2.35, 0, 2.35];
var $ = function(id){ return document.getElementById(id); };

/* ============================ APP STATE ============================ */
var App = {
  renderer:null, scene:null, camera:null, clock:0,
  state:'MENU', act:null, actIndex:0, step:0,
  sanity:5, maxSanity:5, score:0, invuln:0,
  shake:0, shakeOff:new T.Vector3(), flash:0, flashColor:'#ffffff',
  fx:[], labels:[], cameraBase:new T.Vector3(), time:0,
  best:0, endingChoice:-1, completed:[false,false,false,false,false]
};

/* ============================ MATERIALS / MESH HELPERS ============================ */
function mat(color, opts){
  opts = opts || {};
  return new T.MeshLambertMaterial({
    color: color,
    flatShading: opts.flat !== false,
    emissive: opts.emissive || 0x000000,
    emissiveIntensity: opts.emissiveIntensity === undefined ? 1 : opts.emissiveIntensity,
    transparent: !!opts.transparent,
    opacity: opts.opacity === undefined ? 1 : opts.opacity,
    side: opts.side || T.FrontSide,
    depthWrite: opts.depthWrite === undefined ? true : opts.depthWrite
  });
}
function mesh(geo, material, x, y, z, parent){
  var m = new T.Mesh(geo, material);
  m.position.set(x||0, y||0, z||0);
  (parent || App.scene).add(m);
  return m;
}
function box(w,h,d,color,x,y,z,parent,opts){
  return mesh(new T.BoxGeometry(w,h,d), mat(color,opts), x,y,z,parent);
}
function ball(r,color,x,y,z,parent,opts){
  return mesh(new T.IcosahedronGeometry(r,1), mat(color,opts), x,y,z,parent);
}
function cyl(rt,rb,h,color,x,y,z,parent,opts,seg){
  return mesh(new T.CylinderGeometry(rt,rb,h,seg||8), mat(color,opts), x,y,z,parent);
}
function cone(r,h,color,x,y,z,parent,opts){
  return mesh(new T.ConeGeometry(r,h,7), mat(color,opts), x,y,z,parent);
}
function plane(w,h,color,x,y,z,parent,opts){
  return mesh(new T.PlaneGeometry(w,h), mat(color,opts), x,y,z,parent);
}
function blobShadow(x,z,size,parent){
  var s = mesh(new T.CircleGeometry(size,16),
    new T.MeshBasicMaterial({color:0x05071a,transparent:true,opacity:.32,depthWrite:false}),
    x,0.02,z,parent);
  s.rotation.x = -Math.PI/2;
  return s;
}
function label(text, opts){
  opts = opts || {};
  var scale = opts.scale || 1;
  var font = opts.font || 900;
  var size = opts.size || 46;
  var pad = 18;
  var c = document.createElement('canvas');
  var ctx = c.getContext('2d');
  ctx.font = font+' '+size+'px "Trebuchet MS",sans-serif';
  var w = Math.ceil(ctx.measureText(text).width) + pad*2;
  c.width = Math.max(64,w); c.height = size + pad*2;
  ctx = c.getContext('2d');
  ctx.font = font+' '+size+'px "Trebuchet MS",sans-serif';
  ctx.textAlign='center'; ctx.textBaseline='middle';
  if(opts.bg){
    ctx.fillStyle = opts.bg;
    roundRect(ctx,1,1,c.width-2,c.height-2,12); ctx.fill();
    ctx.strokeStyle = opts.border||'#fff'; ctx.lineWidth=4; ctx.stroke();
  }
  ctx.lineWidth = opts.outline===undefined ? 7 : opts.outline;
  ctx.strokeStyle = opts.outlineColor || '#0b1026';
  ctx.strokeText(text,c.width/2,c.height/2+2);
  ctx.fillStyle = opts.color || '#f7f1e1';
  ctx.fillText(text,c.width/2,c.height/2+2);
  var tex = new T.CanvasTexture(c);
  tex.encoding = T.sRGBEncoding;
  var spr = new T.Sprite(new T.SpriteMaterial({map:tex,transparent:true,depthTest:opts.depthTest!==false}));
  spr.scale.set((c.width/c.height)*scale, scale, 1);
  return spr;
}
function roundRect(ctx,x,y,w,h,r){
  ctx.beginPath();
  ctx.moveTo(x+r,y); ctx.arcTo(x+w,y,x+w,y+h,r); ctx.arcTo(x+w,y+h,x,y+h,r);
  ctx.arcTo(x,y+h,x,y,r); ctx.arcTo(x,y,x+w,y,r); ctx.closePath();
}
function shout(text, pos, color, scale){
  var s = label(text,{color:color||'#ffd166',scale:(scale||1.5)*.62,size:56});
  s.position.copy(pos);
  App.scene.add(s);
  App.labels.push({s:s, life:1.05, max:1.05, y:pos.y});
}
function burst(pos, color, count, speed, gravity){
  count = Math.min(count, 26);
  for(var i=0;i<count;i++){
    var p = box(.16,.16,.16,color,pos.x,pos.y,pos.z);
    var a = Math.random()*Math.PI*2, u = (Math.random()-.5)*1.6;
    var v = (speed||5)*(.4+Math.random()*.8);
    App.fx.push({m:p, vx:Math.cos(a)*v, vy:u*v+2, vz:Math.sin(a)*v,
      life:.55+Math.random()*.5, max:1.05, g:gravity===undefined?9:gravity,
      spin:(Math.random()-.5)*12});
  }
}
function stream(pos, color, n, spread, speed){
  for(var i=0;i<n;i++){
    var p = ball(.09+Math.random()*.08,color,pos.x+(Math.random()-.5)*spread,
      pos.y+(Math.random()-.5)*spread,pos.z+(Math.random()-.5)*spread);
    App.fx.push({m:p,vx:(Math.random()-.5)*speed,vy:Math.random()*speed,vz:(Math.random()-.5)*speed,
      life:.6+Math.random()*.5,max:1.1,g:5,spin:4});
  }
}
function setCamera(x,y,z,lx,ly,lz){
  App.camera.position.set(x,y,z);
  App.cameraBase.set(x,y,z);
  App.camera.lookAt(lx||0,ly||0,lz||0);
}
function shake(n){ App.shake = Math.max(App.shake, n); }
function flash(color, amount){
  App.flashColor = color || '#ffffff';
  App.flash = Math.max(App.flash, amount===undefined?.4:amount);
}
function lights(kind){
  var l1 = new T.HemisphereLight(kind==='warm'?0xffe7c4:0xbcd8ff, kind==='dark'?0x1a0d2e:0x202752, .95);
  App.scene.add(l1);
  var d = new T.DirectionalLight(kind==='warm'?0xffcf9e:0xffffff, kind==='dark'?.55:.85);
  d.position.set(6,14,8); App.scene.add(d);
  var d2 = new T.DirectionalLight(kind==='dark'?0xff3b5c:COL.teal, .35);
  d2.position.set(-8,5,-10); App.scene.add(d2);
}
function clearScene(){
  if(App.scene){
    App.scene.traverse(function(o){
      if(o.geometry) o.geometry.dispose();
      if(o.material){
        if(o.material.map) o.material.map.dispose();
        o.material.dispose();
      }
    });
  }
  App.scene = new T.Scene();
  App.scene.fog = null;
  App.fx.length = 0; App.labels.length = 0;
}
function disposeDOM(id){ var e=$(id); if(e) e.remove(); }

/* ============================ INPUT ============================ */
var Input = {
  keys:{}, down:{}, actions:{}, actionDown:{},
  pointer:{x:0,y:0,down:false,startX:0,startY:0,startT:0},
  swipe:'', swipeT:0, stick:{x:0,y:0}, stickActive:false
};
function keyHeld(code){ return !!Input.keys[code]; }
function keyHit(code){ if(Input.down[code]){ Input.down[code]=false; return true; } return false; }
function actionHit(name){ if(Input.actions[name]){ Input.actions[name]=0; return true; } return false; }
function actionHeld(name){ return !!Input.actionDown[name]; }
function clearHits(){ Input.down={}; Input.actions={}; Input.swipe=''; }

document.addEventListener('keydown', function(e){
  if(!Input.keys[e.code]) Input.down[e.code]=true;
  Input.keys[e.code]=true;
  if(['Space','ArrowUp','ArrowDown','ArrowLeft','ArrowRight'].indexOf(e.code)>=0) e.preventDefault();
  if(e.code==='KeyP' && App.state==='PLAY') togglePause();
  if(e.code==='KeyR' && (App.state==='PLAY'||App.state==='PAUSED')) retryAct();
  if(e.code==='KeyM') toggleMute();
  if(e.code==='Digit1'||e.code==='Digit2'||e.code==='Digit3'||e.code==='Digit4')
    Input.actions['num'+(e.code.charAt(5))] = 1;
});
document.addEventListener('keyup', function(e){ Input.keys[e.code]=false; });
window.addEventListener('blur', function(){ Input.keys={}; Input.actionDown={}; });

var cv = $('game');
function pointerPos(e){
  var r = cv.getBoundingClientRect();
  return {x:((e.clientX-r.left)/r.width)*2-1, y:-((e.clientY-r.top)/r.height)*2+1};
}
cv.addEventListener('pointerdown', function(e){
  var p = pointerPos(e);
  Input.pointer.x=p.x; Input.pointer.y=p.y; Input.pointer.down=true;
  Input.pointer.startX=e.clientX; Input.pointer.startY=e.clientY; Input.pointer.startT=performance.now();
  Input.actions.tap=1;
  if(App.act && App.act.onPointerDown) App.act.onPointerDown(p);
});
window.addEventListener('pointermove', function(e){
  var p = pointerPos(e);
  Input.pointer.x=p.x; Input.pointer.y=p.y;
  if(App.act && App.act.onPointerMove) App.act.onPointerMove(p);
});
window.addEventListener('pointerup', function(e){
  Input.pointer.down=false;
  var dx=e.clientX-Input.pointer.startX, dy=e.clientY-Input.pointer.startY;
  if(performance.now()-Input.pointer.startT < 600 && (Math.abs(dx)>34||Math.abs(dy)>34)){
    Input.swipe = Math.abs(dx)>Math.abs(dy) ? (dx>0?'right':'left') : (dy>0?'down':'up');
    Input.swipeT = performance.now();
  }
  if(App.act && App.act.onPointerUp) App.act.onPointerUp(pointerPos(e));
});

function makeTouchButtons(defs){
  var wrap = $('touchButtons'); wrap.innerHTML='';
  defs.forEach(function(d){
    var b=document.createElement('button');
    b.className='tbtn'+(d.wide?' wide':'');
    b.textContent=d.label;
    b.addEventListener('pointerdown',function(e){
      e.preventDefault(); Input.actions[d.id]=1; Input.actionDown[d.id]=true;
      b.style.background='var(--purple)';
    });
    var up=function(){ Input.actionDown[d.id]=false; b.style.background=''; };
    b.addEventListener('pointerup',up); b.addEventListener('pointercancel',up);
    b.addEventListener('pointerleave',up);
    wrap.appendChild(b);
  });
}
function enableStick(on){
  var st=$('stick');
  st.classList.toggle('hidden',!on);
  if(on){
    var knob=$('stickKnob');
    var move=function(e){
      var r=st.getBoundingClientRect();
      var dx=(e.clientX-(r.left+r.width/2))/(r.width/2);
      var dy=(e.clientY-(r.top+r.height/2))/(r.height/2);
      var len=Math.hypot(dx,dy); if(len>1){dx/=len;dy/=len;}
      Input.stick.x=dx; Input.stick.y=dy; Input.stickActive=true;
      knob.style.transform='translate('+(dx*32)+'px,'+(dy*32)+'px)';
    };
    st.onpointerdown=function(e){ st.setPointerCapture(e.pointerId); move(e); };
    st.onpointermove=function(e){ if(Input.stickActive) move(e); };
    var end=function(){ Input.stick.x=0;Input.stick.y=0;Input.stickActive=false;
      $('stickKnob').style.transform=''; };
    st.onpointerup=end; st.onpointercancel=end;
  } else { Input.stick.x=0;Input.stick.y=0;Input.stickActive=false; st.onpointerdown=null;st.onpointermove=null; }
}
function showTouch(on){ $('touchLayer').classList.toggle('hidden',!on); }

/* ============================ AUDIO (synth) ============================ */
var Sound = {
  ctx:null, master:null, muted:false, track:'', beatT:0, beatN:0,
  init:function(){
    if(this.ctx) return;
    try{
      var AC=window.AudioContext||window.webkitAudioContext;
      this.ctx=new AC();
      this.master=this.ctx.createGain();
      this.master.gain.value=this.muted?0:.5;
      this.master.connect(this.ctx.destination);
    }catch(e){ this.ctx=null; }
  },
  resume:function(){ if(this.ctx && this.ctx.state==='suspended') this.ctx.resume(); },
  tone:function(freq,dur,type,vol,slide,delay){
    if(!this.ctx||this.muted) return;
    var t0=this.ctx.currentTime+(delay||0);
    var o=this.ctx.createOscillator(), g=this.ctx.createGain();
    o.type=type||'square'; o.frequency.setValueAtTime(freq,t0);
    if(slide) o.frequency.exponentialRampToValueAtTime(Math.max(30,slide),t0+dur);
    g.gain.setValueAtTime(0.0001,t0);
    g.gain.exponentialRampToValueAtTime(vol||.08,t0+.012);
    g.gain.exponentialRampToValueAtTime(0.0001,t0+dur);
    o.connect(g); g.connect(this.master); o.start(t0); o.stop(t0+dur+.02);
  },
  noise:function(dur,vol,filter){
    if(!this.ctx||this.muted) return;
    var n=Math.floor(this.ctx.sampleRate*dur);
    var buf=this.ctx.createBuffer(1,n,this.ctx.sampleRate), d=buf.getChannelData(0);
    for(var i=0;i<n;i++) d[i]=(Math.random()*2-1)*(1-i/n);
    var src=this.ctx.createBufferSource(); src.buffer=buf;
    var g=this.ctx.createGain(); g.gain.value=vol||.08;
    if(filter){ var f=this.ctx.createBiquadFilter(); f.type='lowpass'; f.frequency.value=filter;
      src.connect(f); f.connect(g); } else src.connect(g);
    g.connect(this.master); src.start();
  },
  fx:function(name){
    if(name==='hit'){ this.tone(180,.14,'sawtooth',.09,70); this.noise(.12,.06,900); }
    if(name==='hurt'){ this.tone(150,.3,'sawtooth',.11,50); this.noise(.25,.09,500); }
    if(name==='good'){ this.tone(660,.09,'square',.06); this.tone(990,.12,'square',.05,1320,.07); }
    if(name==='perfect'){ this.tone(880,.08,'square',.07); this.tone(1320,.1,'square',.06,1760,.06);
      this.tone(1760,.14,'triangle',.05,null,.12); }
    if(name==='shoot'){ this.tone(520,.06,'square',.035,220); }
    if(name==='boom'){ this.noise(.4,.15,700); this.tone(90,.4,'sawtooth',.1,40); }
    if(name==='coin'){ this.tone(880,.07,'triangle',.08); this.tone(1320,.12,'triangle',.07,null,.06); }
    if(name==='win'){ [523,659,784,1046].forEach(function(f,i){ Sound.tone(f,.3,'triangle',.09,null,i*.12); }); }
    if(name==='fail'){ [330,262,196,131].forEach(function(f,i){ Sound.tone(f,.35,'sawtooth',.07,null,i*.15); }); }
    if(name==='blip'){ this.tone(440,.04,'square',.03); }
    if(name==='whoosh'){ this.noise(.22,.05,1400); }
  },
  setTrack:function(name){ this.track=name; this.beatT=0; this.beatN=0; },
  update:function(dt){
    if(!this.ctx||this.muted||!this.track) return;
    var bpm = {menu:92,commute:146,meeting:112,copy:132,review:78,boss:158,ending:90}[this.track]||110;
    var step=60/bpm/2;
    this.beatT-=dt;
    while(this.beatT<=0){
      this.beatT+=step;
      var n=this.beatN++;
      var bass={menu:[110,0,0,130.81,0,0,98,0],commute:[110,110,146.83,110,164.81,146.83,110,98],
        meeting:[130.81,0,164.81,0,146.83,0,110,0],copy:[98,98,116.54,98,130.81,98,116.54,87.31],
        review:[87.31,0,0,0,98,0,0,0],boss:[82.41,82.41,110,82.41,123.47,110,98,82.41],
        ending:[130.81,0,164.81,0,196,0,164.81,0]}[this.track]||[110,0,0,0];
      var b=bass[n%8];
      if(b) this.tone(b,.2,'triangle',.045);
      if(n%2===1 && this.track!=='review') this.noise(.04,.018,5000);
      if(this.track==='menu'||this.track==='ending'){
        var arp=[261.63,329.63,392,523.25];
        if(n%2===0) this.tone(arp[(n/2)%4],.28,'sine',.025,null,0);
      }
      if(this.track==='boss' && n%4===2) this.tone(164.81,.1,'sawtooth',.025,110);
    }
  }
};
function toggleMute(){
  Sound.muted=!Sound.muted;
  if(Sound.master) Sound.master.gain.value=Sound.muted?0:.5;
  $('muteBtn').textContent=Sound.muted?'✕':'♪';
}
$('muteBtn').addEventListener('click',toggleMute);

/* ============================ UI HELPERS ============================ */
function show(id){ $(id).classList.remove('hidden'); }
function hide(id){ $(id).classList.add('hidden'); }
function toast(text,color,delay){
  var e=document.createElement('div');
  e.className='toast'; e.textContent=text;
  e.style.color=color||'#fff';
  e.style.top=(20+Math.random()*12)+'%';
  if(delay) e.style.animationDelay=delay+'s';
  $('toastLayer').appendChild(e);
  setTimeout(function(){ e.remove(); },1400+(delay||0)*1000);
}
function banner(title,sub){
  var b=$('banner');
  b.innerHTML=title+(sub?'<small>'+sub+'</small>':'');
  b.classList.remove('hidden');
  b.style.animation='none'; void b.offsetWidth; b.style.animation='';
  clearTimeout(banner.t);
  banner.t=setTimeout(function(){ b.classList.add('hidden'); },1750);
}
function updateHUD(){
  var h='';
  for(var i=0;i<App.maxSanity;i++) h+='<span class="heart'+(i<App.sanity?'':' empty')+'">'+(i<App.sanity?'♥':'♡')+'</span>';
  $('hearts').innerHTML=h;
  $('score').textContent=App.score.toString().padStart(6,'0');
}
function setMeter(pct,text){
  $('meter').style.width=Math.max(0,Math.min(100,pct))+'%';
  if(text) $('meterLabel').textContent=text;
}
function hurt(reason){
  if(App.invuln>0 || App.state!=='PLAY') return;
  App.sanity--; App.invuln=1.1;
  Sound.fx('hurt'); flash('#ff2d55',.55); shake(.45);
  toast(reason||'INJURY!','#ff5b6e');
  updateHUD();
  if(App.sanity<=0) failAct();
}
function addScore(n){ App.score+=n; updateHUD(); }

/* ============================ STORY SYSTEM ============================ */
var Story = {
  active:false, onDone:null, choiceMode:false,
  show:function(tag,title,html,choices,onDone){
    this.active=true; this.onDone=onDone; this.choiceMode=!!choices;
    App.state='STORY';
    $('storyTag').textContent=tag;
    $('storyTitle').textContent=title;
    $('storyText').innerHTML=html;
    var cc=$('storyChoices'); cc.innerHTML='';
    if(choices){
      cc.classList.remove('hidden'); $('storyBtn').classList.add('hidden');
      choices.forEach(function(c,i){
        var b=document.createElement('button');
        b.className='choice';
        b.innerHTML='<span class="key">'+(i+1)+'</span> '+c.label;
        b.addEventListener('click',function(){ Sound.fx('good'); Story.pick(i); });
        cc.appendChild(b);
      });
    } else {
      cc.classList.add('hidden'); $('storyBtn').classList.remove('hidden');
    }
    show('story');
    setTimeout(function(){ Sound.fx('blip'); },80);
  },
  advance:function(){
    if(!this.active) return;
    Sound.fx('blip');
    this.active=false; hide('story');
    var cb=this.onDone; this.onDone=null;
    if(cb) cb();
  },
  pick:function(i){
    if(!this.active||!this.choiceMode) return;
    this.active=false; this.choiceMode=false; hide('story');
    var cb=this.onDone; this.onDone=null;
    if(cb) cb(i);
  }
};
$('storyBtn').addEventListener('click',function(){ Story.advance(); });
document.addEventListener('keydown',function(e){
  if(Story.active && !Story.choiceMode && (e.code==='Space'||e.code==='Enter')) Story.advance();
});

/* ============================ FLOW / ACTS ============================ */
var ACTS=[];
var FLOW=[];

function startAct(i){
  if(App.act && App.act!==MENU_ACT && App.act.cleanup) App.act.cleanup();
  App.actIndex=i;
  var a=ACTS[i];
  App.act=a;
  clearScene();
  setMeter(0,'');
  App.invuln=0; App.state='PLAY';
  $('actName').textContent=a.hud;
  $('hearts').parentElement.classList.remove('hidden');
  show('hud'); showTouch(true);
  a.init();
  Sound.setTrack(a.track);
  banner('FLOOR '+(i+1), a.hud.split('—')[1]||'');
  clearHits();
}
function finishAct(bonus){
  if(App.state!=='PLAY') return;
  App.completed[App.actIndex]=true;
  addScore(bonus||500);
  App.state='TRANSITION';
  Sound.fx('win');
  var a=ACTS[App.actIndex];
  if(a.cleanup) a.cleanup();
  showTouch(false); hide('hud');
  banner('FLOOR CLEARED','+'+(bonus||500)+' QUEST SCORE');
  setTimeout(function(){ nextStep(); },2100);
}
function failAct(){
  if(App.state!=='PLAY') return;
  App.state='OVER';
  Sound.fx('fail');
  if(ACTS[App.actIndex].cleanup) ACTS[App.actIndex].cleanup();
  showTouch(false); hide('hud');
  var lines=[
    'You tripped over your own shoelace. HR has been notified.',
    'A slide titled "SYNERGY" landed directly on your soul.',
    'The copier has been reassigned. You have been copied.',
    'Linda said "we should circle back." You circled out of existence.',
    'Linda filed a PERFORMANCE IMPROVEMENT PLAN. It was just a stapler.'
  ];
  $('goTitle').textContent=['YOU WERE RESTRUCTURED','MEETING ADJOURNED','ASSET REPOSSESSED','EMPLOYMENT TERMINATED','PERFORMANCE NOT IMPROVED'][App.actIndex];
  $('goText').textContent=lines[App.actIndex]+'  But hey — the floor is the same as when you started. Give it another go.';
  setTimeout(function(){ show('gameover'); },650);
}
function retryAct(){
  if(App.state==='OVER'||App.state==='PLAY'||App.state==='PAUSED'){
    hide('gameover'); hide('menu');
    App.sanity=Math.max(App.sanity,3);
    updateHUD();
    startAct(App.actIndex);
  }
}
function nextStep(){
  App.step++;
  runStep();
}
function runStep(){
  var s=FLOW[App.step];
  if(!s){ showEnding(); return; }
  if(s.story) Story.show(s.tag,s.title,s.text,s.choices,function(c){
    if(s.onPick) s.onPick(c);
    nextStep();
  });
  else startAct(s.act);
}
function showEnding(){
  if(App.act && App.act!==MENU_ACT && App.act.cleanup) App.act.cleanup();
  App.state='ENDING';
  Sound.setTrack('ending');
  clearScene();
  showTouch(false); hide('hud');
  lights('warm');
  App.scene.fog=new T.Fog(COL.navy,18,70);
  floorGrid(0x1a2148,40);
  var sun=ball(7,COL.yellow,0,9,-30,null,{emissive:COL.yellow,emissiveIntensity:.5});
  var d=box(2,1.3,2,COL.cream,0,.9,6);
  var head=box(1.5,1.5,1.5,COL.coral,0,2.5,6);
  eyes(head,0,0.18,0.78,.16);
  var linda=box(2.4,3,2,COL.purple,-4,.2,2);
  eyes(linda,0,1,1.02,.2);
  for(var i=0;i<40;i++){
    var p=box(.25,.25,.05,[COL.yellow,COL.teal,COL.coral,COL.purple][i%4],
      (Math.random()-.5)*26,Math.random()*16,-8-Math.random()*24);
    p.rotation.set(Math.random()*3,Math.random()*3,Math.random()*3);
    App.fx.push({m:p,vx:(Math.random()-.5)*2,vy:1+Math.random()*2,vz:(Math.random()-.5)*2,
      life:5+Math.random()*4,max:9,g:.4,spin:Math.random()*3});
  }
  setCamera(0,4,15,0,2,0);
  var score=App.score;
  var rank = score>9000?'THE SUPREME COORDINATOR OF EXISTENCE':
    score>6500?'SENIOR VICE PRESIDENT OF VIBES':
    score>4000?'REGIONAL MANAGER OF FEELINGS':
    score>2000?'ASSISTANT TO THE ASSISTANT':'PROBATIONARY HAMSTER';
  var endings=[
    {t:'THE BEST QUESTION',x:'Dave asked: "Can we just... not?"\nLinda blinked. For the first time in twelve years, the spreadsheet stopped.\nShe took off the glasses. She was twenty-four underneath. "I don\'t know how to stop," she whispered.\nDave sat down. They did nothing. It was the most productive thing either had ever done.\nThe universe did not end. It just got quieter.'},
    {t:'THE ANSWER',x:'Dave asked: "What is the meaning of life?"\nLinda didn\'t hesitate. "Forty-two."\n"But that\'s a joke."\n"Q4," she said. "Forty-two point four. I rounded down. For morale."\nShe promoted him to Keeper of the Spreadsheet. Dave spends his days adding a single row: "DAVE — WAS HERE."\nSomewhere, a hamster runs forever. It has a very good benefits package.'},
    {t:'THE HUMAN ONE',x:'Dave asked: "Linda... are you okay?"\nThe stapler clattered to the floor. "I\'ve been here since two thousand fourteen," she said. "Nobody asked. Nobody EVER asked."\nShe cried. It was wet and undignified and extremely against company policy.\nThey left together. The building was a normal building. There was no spreadsheet. There never had been.\nExcept Dave still hears the hum sometimes, at 3am, like a distant printer. He doesn\'t mention it.'}
  ];
  var e=endings[App.endingChoice]||endings[0];
  Story.show('FINAL REPORT // 5:01 PM',e.t,e.x,null,function(){
    Story.show('PERFORMANCE REVIEW','QUEST COMPLETE',
      'FINAL SCORE: '+score+'\nRANK: '+rank+'\n\nFloors cleared: '+App.completed.filter(Boolean).length+'/5\n\nYou have been asked to leave the building. Politely. With a badge.',
      [{label:'WORK ANOTHER SHIFT ▸'}],function(){
        App.state='MENU'; FLOW=[]; show('menu'); Sound.setTrack('menu');
        if(App.score>App.best){ App.best=App.score; localStorage.setItem('cq_best',App.best); }
        $('bestScore').textContent=App.best;
        menuScene();
      });
  });
}
function togglePause(){
  if(App.state==='PLAY'){ App.state='PAUSED'; toast('PAUSED — P to resume','#ffd166'); }
  else if(App.state==='PAUSED'){ App.state='PLAY'; clearHits(); }
}
$('pauseBtn').addEventListener('click',togglePause);

/* ============================ MAIN LOOP ============================ */
function updateFX(dt){
  for(var i=App.fx.length-1;i>=0;i--){
    var p=App.fx[i]; p.life-=dt;
    p.m.position.x+=p.vx*dt; p.m.position.y+=p.vy*dt; p.m.position.z+=p.vz*dt;
    p.vy-=p.g*dt; p.m.rotation.x+=p.spin*dt; p.m.rotation.y+=p.spin*dt*.7;
    if(p.life<=0){ App.scene.remove(p.m); p.m.geometry.dispose(); p.m.material.dispose(); App.fx.splice(i,1); }
  }
  for(var j=App.labels.length-1;j>=0;j--){
    var l=App.labels[j]; l.life-=dt;
    l.s.position.y+=dt*1.5;
    l.s.material.opacity=Math.max(0,l.life/l.max);
    if(l.life<=0){ App.scene.remove(l.s); l.s.material.map.dispose(); l.s.material.dispose(); App.labels.splice(j,1); }
  }
}
var lastT=performance.now();
function loop(now){
  requestAnimationFrame(loop);
  var dt=Math.min(.045,(now-lastT)/1000); lastT=now;
  App.time+=dt;
  if(App.state==='PLAY' && App.act) App.act.update(dt);
  updateFX(dt);
  Sound.update(dt);
  if(App.invuln>0) App.invuln-=dt;
  if(App.flash>0){ App.flash=Math.max(0,App.flash-dt*2.2);
    $('flash').style.background=App.flashColor;
    $('flash').style.opacity=App.flash; }
  App.camera.position.copy(App.cameraBase);
  if(App.shake>.001){
    App.shakeOff.set((Math.random()-.5)*App.shake,(Math.random()-.5)*App.shake,(Math.random()-.5)*App.shake);
    App.camera.position.add(App.shakeOff);
    App.shake*=Math.pow(.001,dt);
  } else App.shake=0;
  App.renderer.render(App.scene,App.camera);
  clearHits();
}

/* ============================ MENU SCENE ============================ */
function floorGrid(color,size){
  var g=new T.GridHelper(size||40,20,color||0x5462a8,color||0x303a70);
  g.position.y=.01;
  g.material.transparent=true; g.material.opacity=.35;
  App.scene.add(g);
  plane(120,120,COL.dark,0,-.04,0).rotation.x=-Math.PI/2;
}
function eyes(parent,ox,y,z,r){
  var e1=ball(r,COL.white,ox-r*1.5,y,z,parent);
  var e2=ball(r,COL.white,ox+r*1.5,y,z,parent);
  ball(r*.45,COL.dark,ox-r*1.5,y,z+r*.78,parent);
  ball(r*.45,COL.dark,ox+r*1.5,y,z+r*.78,parent);
  return [e1,e2];
}
var MENU_ACT=null;
function menuScene(){
  clearScene();
  App.act=MENU_ACT;
  lights('dark');
  App.scene.fog=new T.Fog(COL.navy,20,75);
  floorGrid(0x4a55a0,60);
  var objects=[];
  for(var i=0;i<16;i++){
    var kind=i%4, o;
    if(kind===0) o=box(.9,.9,.9,[COL.coral,COL.teal,COL.yellow,COL.purple][i%4]);
    else if(kind===1) o=cyl(.35,.35,1.1,COL.cream);
    else if(kind===2) o=box(1.4,.12,1.4,COL.yellow);
    else o=ball(.55,COL.coral);
    o.position.set((Math.random()-.5)*24,Math.random()*12-2,-8-Math.random()*38);
    o.rotation.set(Math.random()*3,Math.random()*3,Math.random()*3);
    o.userData={s:Math.random()*2+1, phase:Math.random()*6};
    objects.push(o);
  }
  var sign=label('MEANING OF LINDA',{color:'#ffd166',scale:3.2,size:60,bg:'#131a3a',border:'#39e0c8'});
  sign.position.set(0,7,-24); App.scene.add(sign);
  setCamera(0,4,16,0,3,-18);
  App.menuObjects=objects;
}
App.act={update:function(dt){
  var o;
  for(var i=0;i<App.menuObjects.length;i++){
    o=App.menuObjects[i];
    o.rotation.y+=dt*.5*o.userData.s;
    o.position.y+=Math.sin(App.time*1.5+o.userData.phase)*dt*.7;
  }
  App.cameraBase.x=Math.sin(App.time*.22)*1.6;
  App.cameraBase.y=4+Math.cos(App.time*.3)*.4;
}};

/* ============================ FLOW CONTENT ============================ */
FLOW=[
 {story:true,tag:'INTEROFFICE MEMO // 8:03 AM',title:'A NORMAL MORNING',
  text:'Dave had a normal morning. He showered. He ate toast. He opened a spreadsheet.\nThen the spreadsheet opened him.\n\n<span class="linda">LINDA</span> (floor 5) has been holding the universe together with a pivot table and pure spite since 2014. She has not left her office. Nobody has told her.\n\nYou are Dave. You are going to ask her <span class="say">the question</span> nobody has dared ask.\n\nFirst: the elevator is across the lobby. Try not to die.'},
 {act:0},
 {story:true,tag:'ELEVATOR LOG // FLOOR 2',title:'A MEETING THAT COULD HAVE BEEN AN EMAIL',
  text:'The elevator opens directly into a meeting. Nobody looks up. A projector hums the word <span class="say">SYNERGY</span>.\n\n<span class="linda">LINDA (over speaker):</span> "Dave! Perfect! We\'re doing Q3 again. Again."\n\nThe slides are coming faster than your will to live. Hit the good ones on the beat. Let the bad ones sail past. Whatever you do, do not mention the budget.'},
 {act:1},
 {story:true,tag:'FACILITIES NOTICE // FLOOR 3',title:'THE PHOTOCOPIER AWAKENS',
  text:'The photocopier achieved sentience this morning and immediately filed a complaint. Now every office supply in the building is trying to destroy it.\n\n<span class="linda">LINDA:</span> "Dave, that copier is a COMPANY ASSET. Defend it with your revenues."\n\nRogue staplers approach from all sides. The stapler in your hand is loaded. Try not to think about your pension.'},
 {act:2},
 {story:true,tag:'HUMAN RESOURCES // FLOOR 4',title:'THIS IS JUST A CONVERSATION',
  text:'A chair. A desk. Linda. Somehow she is already both impressed and disappointed in you.\n\n<span class="linda">LINDA:</span> "This is just a conversation. Casual. Relaxed." (She is holding a red stapler like a weapon.)\n\nSay the right things. Read the room. Watch for the twitch — Linda cannot lie without blinking twice. And whatever happens, <span class="say">do not mention the hamster</span>.'},
 {act:3},
 {story:true,tag:'PENTHOUSE ACCESS // FLOOR 5',title:'SHE IS FLOATING',
  text:'Linda is floating. Nobody knows how. HR has stopped asking.\n\n<span class="linda">LINDA:</span> "DAVE. I HAVE SEEN YOUR NUMBERS. I HAVE SEEN YOUR <em>SPREADSHEET</em>."\n\nShe has noticed you. This is either the worst or the best thing that has ever happened to you.\n\nThere is a stapler on the floor. Pick it up. Ask her the question.'},
 {act:4},
 {story:true,tag:'THE QUESTION',title:'WELL? ASK HER.',
  text:'The spreadsheet is quiet. The fluorescent lights are quiet. Linda is quiet. Somewhere beneath floor 0, a hamster stops running.\n\nThis is it. You have five seconds of courage. What do you say?',
  choices:[
    {label:'"Can we just... not?"'},
    {label:'"What is the meaning of life?"'},
    {label:'"Linda... are you okay?"'}
  ],
  onPick:function(i){ App.endingChoice=i; addScore(1500); }
 }
];

/* =====================================================================
   ACT 1 — THE COMMUTE (3-lane endless runner)
   ===================================================================== */
function hallSegment(z){
  var g=new T.Group(); App.scene.add(g); g.position.z=z;
  var c=(Math.round(z/8)%2===0)?COL.floor:0x2b3768;
  box(15,.25,8,c,0,-.12,0,g);
  box(15,.3,.6,COL.wall,0,5.2,0,g);
  box(2.4,.08,1.7,COL.yellow,0,5.04,0,g,{emissive:COL.yellow,emissiveIntensity:.75,flat:false});
  box(.35,5.2,8,COL.wall,-7.6,2.5,0,g);
  box(.35,5.2,8,COL.wall,7.6,2.5,0,g);
  for(var s=-1;s<=1;s+=2){
    box(.08,2.6,1.7,0x3d4a85,s*7.4,1.3,s*2,g);
    box(.09,.12,.2,COL.yellow,s*7.34,1.4,s*2+.5,g,{emissive:COL.yellow});
    cyl(.4,.5,.75,0x2f9e77,s*6.6,.38,s*2.8,g);
    ball(.7,0x46c98d,s*6.6,1.1,s*2.8,g);
  }
  box(.06,1.1,2.2,0x4a58a0,-7.38,2.8,-2.8,g);
  return g;
}
function dave(x,y,z,parent,scale){
  var g=new T.Group(); App.scene.add(g); g.position.set(x||0,y||0,z||0);
  if(scale) g.scale.setScalar(scale);
  (parent||App.scene).add(g);
  var body=box(.88,1.15,.62,COL.coral,0,1.02,0,g);
  var head=box(.86,.86,.8,COL.cream,0,1.92,0,g);
  eyes(head,0,.1,.42,.15);
  box(.95,.22,.85,COL.ink,0,2.38,0,g);
  box(.16,.72,.06,COL.yellow,0,1.05,.33,g);
  var lLeg=box(.24,.62,.28,COL.ink,-.25,.3,0,g);
  var rLeg=box(.24,.62,.28,COL.ink,.25,.3,0,g);
  var lArm=box(.2,.8,.22,COL.coral,-.57,1.05,0,g);
  var rArm=box(.2,.8,.22,COL.coral,.57,1.05,0,g);
  g.userData={legs:[lLeg,rLeg],arms:[lArm,rArm],head:head,body:body};
  return g;
}
ACTS[0]={
  hud:'FLOOR 1 — THE COMMUTE', track:'commute',
  init:function(){
    lights(); App.scene.fog=new T.Fog(COL.navy,26,90);
    this.t=0; this.speed=14; this.lane=1; this.targetLane=1; this.jumpY=0; this.vy=0; this.scoreAcc=0;
    this.segs=[]; this.obs=[]; this.spawnT=.7; this.coffee=0; this.ending=false; this.endT=0;
    for(var i=0;i<13;i++) this.segs.push(hallSegment(-96+i*8));
    this.player=dave(0,0,0);
    this.shadow=blobShadow(0,0,1.0);
    setCamera(0,4.3,10,0,1.5,-11);
    toast('RED = DODGE · YELLOW = JUMP','#ffd166');
    makeTouchButtons([{id:'left',label:'◀'},{id:'right',label:'▶'},{id:'jump',label:'JUMP',wide:true}]);
  },
  spawn:function(){
    var lane=Math.floor(Math.random()*3);
    var isDodge=Math.random()<.52;
    var g=new T.Group(); App.scene.add(g); g.position.set(LANES[lane],0,-74);
    if(isDodge){
      var b=box(1.35,2.1,1.05,COL.coral,0,1.05,0,g);
      box(1.45,.22,1.12,COL.ink,0,2.2,0,g);
      eyes(b,0,.28,.54,.19);
      var brow1=box(.4,.1,.08,COL.ink,-.28,.58,.56,g); brow1.rotation.z=-.3;
      var brow2=box(.4,.1,.08,COL.ink,.28,.58,.56,g); brow2.rotation.z=.3;
      var l=label('DODGE',{color:'#ff5b6e',scale:.5,size:52}); l.position.y=2.95; g.add(l);
    } else {
      cyl(1.0,1.05,.14,COL.yellow,0,.08,0,g,{},12);
      cyl(.55,.6,.09,0xd8a13e,0,.17,0,g,{},12);
      box(1.1,.55,.8,0xb07b3a,0,.45,.1,g);
      var l2=label('JUMP',{color:'#ffd166',scale:.5,size:52}); l2.position.y=1.65; g.add(l2);
    }
    this.obs.push({g:g,lane:lane,type:isDodge?'dodge':'jump',hit:false,scored:false});
    if(Math.random()<.34){
      var clane=(lane+1+Math.floor(Math.random()*2))%3;
      var cg=new T.Group(); App.scene.add(cg); cg.position.set(LANES[clane],0,-74);
      cyl(.34,.28,.65,COL.teal,0,.85,0,cg,{},10);
      cyl(.36,.36,.1,COL.cream,0,1.2,0,cg,{},10);
      box(.18,.45,.05,COL.white,.2,.85,0,cg);
      var cl=label('+COFFEE',{color:'#39e0c8',scale:.6,size:48}); cl.position.y=1.9; cg.add(cl);
      this.obs.push({g:cg,lane:clane,type:'coffee',hit:false,scored:false});
    }
  },
  move:function(dir){
    this.targetLane=Math.max(0,Math.min(2,this.targetLane+dir));
    Sound.fx('blip');
  },
  jump:function(){
    if(this.jumpY<.05){ this.vy=9.2; Sound.fx('whoosh'); }
  },
  update:function(dt){
    var self=this;
    if(keyHit('ArrowLeft')||keyHit('KeyA')) this.move(-1);
    if(keyHit('ArrowRight')||keyHit('KeyD')) this.move(1);
    if(keyHit('Space')||keyHit('ArrowUp')||keyHit('KeyW')) this.jump();
    if(actionHit('left')) this.move(-1);
    if(actionHit('right')) this.move(1);
    if(actionHit('jump')||actionHit('fire')) this.jump();
    if(Input.swipe==='left') this.move(-1);
    if(Input.swipe==='right') this.move(1);
    if(Input.swipe==='up') this.jump();

    if(!this.ending){
      this.t+=dt;
      this.speed=14+this.t*.21;
      this.spawnT-=dt;
      if(this.spawnT<=0){ this.spawn(); this.spawnT=Math.max(.48,1.0-this.t*.014); }
      setMeter(this.t/38*100,'DISTANCE TO ELEVATOR');
      this.scoreAcc+=dt*11;
      if(this.scoreAcc>=1){ var pts=Math.floor(this.scoreAcc); this.scoreAcc-=pts; addScore(pts); }
      if(this.t>=38){
        this.ending=true; this.endT=0;
        this.elevator=new T.Group(); App.scene.add(this.elevator); this.elevator.position.z=-34;
        box(6,5.5,.4,0x4a58a0,-2.8,2.6,0,this.elevator);
        box(6,5.5,.4,0x4a58a0,2.8,2.6,0,this.elevator);
        box(6,5.5,.4,0x334077,0,5.2,0,this.elevator);
        box(5.4,.3,.5,COL.yellow,0,5.05,.3,this.elevator,{emissive:COL.yellow});
        var el=label('UP',{color:'#39e0c8',scale:2,size:80,bg:'#131a3a',border:'#39e0c8'});
        el.position.set(0,3.2,.4); this.elevator.add(el);
        this.obs.forEach(function(o){ o.g.visible=false; });
      }
    } else {
      this.endT+=dt;
      var p=Math.min(1,this.endT/1.6);
      this.elevator.position.z=-34+p*33;
      this.speed=0;
      this.player.position.z=p*3.2;
      if(this.endT>1.9){ finishAct(600); return; }
    }

    for(var s=0;s<this.segs.length;s++){
      var g=this.segs[s]; g.position.z+=this.speed*dt;
      if(g.position.z>12) g.position.z-=104;
    }
    var tx=LANES[this.targetLane];
    this.player.position.x+=(tx-this.player.position.x)*Math.min(1,dt*11);
    this.vy-=22*dt; this.jumpY+=this.vy*dt;
    if(this.jumpY<0){ this.jumpY=0; this.vy=0; }
    this.player.position.y=this.jumpY+Math.abs(Math.sin(this.t*13))*.045;
    this.player.rotation.z+=(tx-this.player.position.x)*dt*-.25;
    this.player.rotation.z*=.85;
    this.shadow.position.x=this.player.position.x;
    this.shadow.material.opacity=.32*(1-this.jumpY/3);
    var legs=this.player.userData.legs;
    legs[0].rotation.x=Math.sin(this.t*13)*.7; legs[1].rotation.x=-Math.sin(this.t*13)*.7;
    App.cameraBase.x=this.player.position.x*.28;

    for(var i=this.obs.length-1;i>=0;i--){
      var o=this.obs[i]; o.g.position.z+=this.speed*dt;
      var dz=o.g.position.z;
      if(!o.scored && Math.abs(dz)<1.3){
        o.scored=true;
        var sameLane=Math.abs(this.player.position.x-o.g.position.x)<1.15;
        if(o.type==='coffee'){
          if(sameLane && this.jumpY<1.9){
            o.hit=true; addScore(60); Sound.fx('coin');
            burst(o.g.position,COL.teal,12,4);
            shout('AH, FUEL',o.g.position.clone().add(new T.Vector3(0,2.6,0)),'#39e0c8',1.2);
            this.coffee++;
            if(this.coffee%4===0 && App.sanity<App.maxSanity){ App.sanity++; updateHUD(); toast('+1 SANITY (coffee heals everything)','#39e0c8'); }
          }
        } else if(sameLane){
          var safe=(o.type==='jump')?(this.jumpY>.85):false;
          if(!safe && App.invuln<=0){
            o.hit=true;
            burst(o.g.position,COL.coral,16,6);
            shout(o.type==='dodge'?'EXCUSE ME!':'MY SHOES!',o.g.position.clone().add(new T.Vector3(0,2.6,0)),'#ff5b6e',1.3);
            hurt('Ouch!');
          } else if(safe){ addScore(25); }
        }
      }
      if(o.g.position.z>9 || o.hit){
        if(o.hit){ o.g.scale.multiplyScalar(.8); o.g.position.z+=this.speed*dt*.5; }
        if(o.g.position.z>9 || o.g.scale.x<.15){
          App.scene.remove(o.g);
          o.g.traverse(function(m){ if(m.geometry)m.geometry.dispose(); if(m.material){if(m.material.map)m.material.map.dispose();m.material.dispose();} });
          this.obs.splice(i,1);
        }
      }
    }
  },
  cleanup:function(){
    makeTouchButtons([]);
  }
};

/* =====================================================================
   ACT 2 — DEATH BY POWERPOINT (four-lane rhythm / timing)
   ===================================================================== */
var GOOD_WORDS=['SYNERGY','CIRCLE BACK','TOUCH BASE','LOW-HANGING FRUIT','BANDWIDTH','LEVERAGE','ALIGN','DELIVERABLE','MOVE THE NEEDLE','BUY-IN','PIVOT','ECOSYSTEM','PARADIGM','Q3'];
var BAD_WORDS=['BUDGET CUTS','LAYOFFS','YOUR REVIEW','UNPAID','AUDIT','DEADLINE','MEETING','SURVEY','F R E E D O M'];
function cardTexture(word,good){
  var c=document.createElement('canvas'); c.width=512; c.height=300;
  var x=c.getContext('2d');
  x.fillStyle=good?'#0d4746':'#5c1428'; roundRect(x,4,4,504,292,22); x.fill();
  x.lineWidth=12; x.strokeStyle=good?'#39e0c8':'#ff5b6e'; x.stroke();
  x.textAlign='center'; x.textBaseline='middle';
  x.fillStyle='#f7f1e1'; x.font='900 '+(word.length>11?52:66)+'px "Trebuchet MS",sans-serif';
  x.fillText(word,256,128,460);
  x.font='900 30px "Trebuchet MS",sans-serif';
  x.fillStyle=good?'#39e0c8':'#ffb0bb';
  x.fillText(good?'▼ HIT IT ON THE LINE':'▲ LET IT PASS',256,235);
  var t=new T.CanvasTexture(c); t.encoding=T.sRGBEncoding; return t;
}
ACTS[1]={
  hud:'FLOOR 2 — DEATH BY POWERPOINT', track:'meeting',
  init:function(){
    lights('warm'); App.scene.fog=new T.Fog(COL.navy,30,95);
    plane(80,80,0x1c234a,0,-.05,-10).rotation.x=-Math.PI/2;
    box(34,12,.6,0x27306a,0,6,-32);
    box(15,7,.35,0x0c2f36,0,5.4,-31.6);
    var scr=label('Q3 · SYNERGY',{color:'#39e0c8',scale:2.4,size:70}); scr.position.set(0,6.2,-31.2); App.scene.add(scr);
    box(18,.5,7,0x4a3a5c,0,1.1,-8);
    for(var i=-2;i<=2;i++){
      box(2.2,.35,2,0x6a4f7d,i*3.2,.7,-5);
      box(2.2,1.6,.35,0x6a4f7d,i*3.2,1.5,-4.1);
    }
    this.boss=new T.Group(); App.scene.add(this.boss); this.boss.position.set(0,0,-17);
    box(2.8,3.6,1.8,COL.purple,0,2.2,0,this.boss);
    var hd=box(2.1,1.9,1.5,0xe0d9c8,0,4.6,0,this.boss);
    box(2.5,.5,1.7,0x101024,0,5.6,0,this.boss);
    eyes(hd,0,.1,.8,.23);
    this.bossEyes=this.boss.children;
    var gm=label('LINDA',{color:'#ff5b6e',scale:1.2,size:52}); gm.position.set(0,6.7,0); this.boss.add(gm);
    for(var l=0;l<4;l++){
      box(2.2,.03,46,l%2?0x2b3568:0x33407a,LANES[l]*1.45,.02,-18);
    }
    box(14,.12,.25,COL.teal,0,.1,2.6,null,{emissive:COL.teal,emissiveIntensity:.9,flat:false});
    var tl=label('NOW',{color:'#39e0c8',scale:1.1,size:54}); tl.position.set(-6.6,.7,2.6); App.scene.add(tl);
    this.player=dave(0,0,6.5,null,.75);
    this.notes=[]; this.spawnT=.9; this.spawned=0; this.total=26;
    this.patience=58; this.good=0; this.combo=0; this.duck=0; this.slow=0; this.doneT=0; this.finished=false;
    setMeter(58,'PATIENCE — DO NOT LET IT HIT ZERO');
    setCamera(0,5.2,13.5,0,2.4,-12);
    toast('HIT TEAL SLIDES · LET RED SLIDES PASS','#ffd166');
    makeTouchButtons([
      {id:'l1',label:'1'},{id:'l2',label:'2'},{id:'l3',label:'3'},{id:'l4',label:'4'},
      {id:'duck',label:'DUCK',wide:true}
    ]);
  },
  laneFromX:function(x){
    if(x<-.42)return 0; if(x<-.14)return 1; if(x<.14)return 2; return 3;
  },
  hitLane:function(i){
    if(App.state!=='PLAY') return;
    if(this.duck>0){ Sound.fx('blip'); return; }
    var best=null, bd=99;
    for(var k=0;k<this.notes.length;k++){
      var n=this.notes[k];
      if(n.lane===i&&!n.resolved){
        var d=Math.abs(n.g.position.z-2.6);
        if(d<bd){ bd=d; best=n; }
      }
    }
    if(!best || bd>2.6){ this.combo=0; Sound.fx('blip'); return; }
    best.resolved=true; best.dying=true; best.dt=0;
    if(best.good){
      var perfect=bd<.75;
      this.good++; this.combo++;
      this.patience=Math.min(100,this.patience+(perfect?12:8));
      addScore(perfect?120:65);
      Sound.fx(perfect?'perfect':'good');
      var words=['ENGAGEMENT!','TOUCH BASE!','NICE PIVOT!','BUY-IN!','ALIGNED!','SEND IT!'];
      shout(words[Math.floor(Math.random()*words.length)],best.g.position.clone().add(new T.Vector3(0,1.5,0)),
        perfect?'#ffd166':'#39e0c8',1.25);
      burst(best.g.position,perfect?COL.yellow:COL.teal,14,5);
      if(this.good%8===0){
        this.slow=2.2; toast('COFFEE BREAK! (time slows)','#ffd166'); Sound.fx('coin');
      }
    } else {
      this.patience-=20; this.combo=0;
      Sound.fx('hurt'); flash('#ff2d55',.45); shake(.3);
      shout('HR VIOLATION!',best.g.position.clone().add(new T.Vector3(0,1.5,0)),'#ff5b6e',1.4);
      burst(best.g.position,COL.red,18,6);
    }
    setMeter(this.patience,'PATIENCE — DO NOT LET IT HIT ZERO');
    if(this.patience<=0) failAct();
  },
  onPointerDown:function(p){ this.hitLane(this.laneFromX(p.x)); },
  update:function(dt){
    var self=this;
    for(var k=1;k<=4;k++) if(actionHit('l'+k)) this.hitLane(k-1);
    for(var d=1;d<=4;d++) if(keyHit('Digit'+d)) this.hitLane(d-1);
    if(keyHit('KeyD')) this.hitLane(0);
    if(keyHit('KeyF')) this.hitLane(1);
    if(keyHit('KeyJ')) this.hitLane(2);
    if(keyHit('KeyK')) this.hitLane(3);
    if(keyHit('Space')||keyHit('ArrowDown')||actionHit('duck')||Input.swipe==='down'){
      if(this.duck<=0){ this.duck=.62; Sound.fx('whoosh'); }
    }
    if(this.duck>0) this.duck-=dt;
    this.player.scale.y=.75*(this.duck>0?.52:1);
    if(this.slow>0) this.slow-=dt;
    var speed=(11.5+this.spawned*.09)*(this.slow>0?.55:1);

    if(!this.finished){
      this.spawnT-=dt;
      if(this.spawnT<=0 && this.spawned<this.total){
        var good = Math.random()<.68;
        var lane=Math.floor(Math.random()*4);
        var word=good?GOOD_WORDS[Math.floor(Math.random()*GOOD_WORDS.length)]:BAD_WORDS[Math.floor(Math.random()*BAD_WORDS.length)];
        var g=new T.Group(); App.scene.add(g); g.position.set(LANES[lane]*1.45,2.5,-46);
        var glow=plane(3.0,1.85,good?COL.teal:COL.red,0,0,-.04,g,{transparent:true,opacity:.3,emissive:good?COL.teal:COL.red});
        var card=mesh(new T.PlaneGeometry(2.8,1.65),
          new T.MeshBasicMaterial({map:cardTexture(word,good),transparent:true,side:T.DoubleSide}),0,0,0,g);
        var l=label(word,{color:good?'#f7f1e1':'#ffb0bb',scale:.1,size:40}); l.visible=false; g.add(l);
        this.notes.push({g:g,lane:lane,good:good,word:word,resolved:false,dying:false,dt:0,ducked:false});
        this.spawned++;
        this.spawnT=Math.max(.62,1.02-this.spawned*.012);
      }
    }

    for(var i=this.notes.length-1;i>=0;i--){
      var n=this.notes[i];
      n.g.position.z+=speed*dt;
      n.g.rotation.z=Math.sin(App.time*3+n.lane)*.025;
      if(n.dying){
        n.dt+=dt; n.g.scale.multiplyScalar(Math.max(.01,1-dt*5)); n.g.position.y+=dt*3;
        if(n.dt>.3) this.removeNote(i);
        continue;
      }
      if(!n.resolved && n.g.position.z>4.4){
        n.resolved=true;
        if(n.good){
          this.patience-=9; this.combo=0;
          shout('MISSED IT',n.g.position.clone().add(new T.Vector3(0,1.4,0)),'#ff5b6e',1.1);
          setMeter(this.patience,'PATIENCE — DO NOT LET IT HIT ZERO');
          if(this.patience<=0){ failAct(); return; }
        } else {
          this.patience=Math.min(100,this.patience+2);
          if(this.duck>0){ addScore(30); shout('DUCKED!',n.g.position.clone().add(new T.Vector3(0,1.4,0)),'#39e0c8',1.1); }
          setMeter(this.patience,'PATIENCE — DO NOT LET IT HIT ZERO');
        }
      }
      if(n.g.position.z>9) this.removeNote(i);
    }
    this.player.position.x+=(LANES[0]*0-this.player.position.x)*dt;
    this.boss.rotation.y=Math.sin(App.time*.6)*.08;
    if(this.patience<25) this.boss.children[1].material.emissive.setHex(0x550000);
    if(!this.finished && this.spawned>=this.total && this.notes.length===0){
      this.finished=true; this.doneT=0;
    }
    if(this.finished){ this.doneT+=dt; if(this.doneT>1.4) finishAct(650+this.good*12); }
  },
  removeNote:function(i){
    var n=this.notes[i];
    App.scene.remove(n.g);
    n.g.traverse(function(m){ if(m.geometry)m.geometry.dispose(); if(m.material){if(m.material.map)m.material.map.dispose();m.material.dispose();} });
    this.notes.splice(i,1);
  },
  cleanup:function(){ makeTouchButtons([]); }
};

/* =====================================================================
   ACT 3 — COPY ROOM CHAOS (orbital tower-defence / shooter)
   ===================================================================== */
function enemyMesh(type){
  var g=new T.Group(); App.scene.add(g);
  if(type==='clip'){
    var m=mesh(new T.TorusGeometry(.5,.15,6,10),mat(COL.teal),0,.6,0,g);
    m.rotation.x=Math.PI/2;
  } else if(type==='stapler'){
    box(1.3,.55,.7,COL.purple,0,.42,0,g);
    box(1.25,.35,.65,COL.coral,.1,.8,0,g);
    box(.25,.25,.4,COL.ink,-.5,.42,0,g);
  } else {
    var p=box(1.1,1,.06,COL.yellow,0,1.15,0,g);
    box(.7,.1,.02,COL.ink,0,1.3,.04,g);
    box(.5,.1,.02,COL.ink,-.05,1.1,.04,g);
  }
  eyes(g,0,type==='note'?1.15:(type==='clip'?.6:.5),type==='clip'?0:.38,.13);
  return g;
}
ACTS[2]={
  hud:'FLOOR 3 — THE COPY ROOM', track:'copy',
  init:function(){
    lights('warm'); App.scene.fog=new T.Fog(COL.navy,26,80);
    cyl(17.5,17.5,.5,COL.floor,0,-.25,0,null,{},20);
    for(var i=0;i<20;i++){
      var a=i/20*Math.PI*2;
      var w=box(6,5,.6,i%2?COL.wall:0x232c60,Math.sin(a)*17.4,2.5,Math.cos(a)*17.4);
      w.rotation.y=a;
      if(i%4===0) box(3,.12,1,COL.yellow,Math.sin(a)*16.4,4.8,Math.cos(a)*16.4,null,{emissive:COL.yellow,flat:false}).rotation.y=a;
    }
    this.copier=new T.Group(); App.scene.add(this.copier);
    box(2.8,1.65,2.1,0xe9e5d8,0,1,0,this.copier);
    box(2.9,.22,2.2,COL.teal,0,1.92,0,this.copier);
    box(1.7,.95,.1,0x0b2f33,0,1.2,1.08,this.copier,{emissive:0x0b2f33});
    box(2,.08,.7,COL.cream,0,2.12,.2,this.copier);
    this.copierEyes=eyes(this.copier,0,1.2,1.14,.2);
    this.copierLabel=label('HELP!',{color:'#ff5b6e',scale:1.1,size:60});
    this.copierLabel.position.set(0,3.1,0); this.copier.add(this.copierLabel);
    this.hp=100; this.angle=0;
    this.player=dave(0,0,4.6,null,.85);
    this.shadow=blobShadow(0,4.6,.8);
    this.enemies=[]; this.shots=[]; this.jams=[];
    this.waveCfg=[{n:8,int:.9},{n:12,int:.72},{n:16,int:.56}];
    this.waveIdx=0; this.toSpawn=8; this.spawnT=1; this.breakT=0; this.started=false;
    this.ammo=14; this.maxAmmo=14; this.cool=0; this.reload=0; this.jamCool=0;
    this.done=false;
    setCamera(0,16,17,0,0,0);
    makeTouchButtons([
      {id:'left',label:'◀'},{id:'right',label:'▶'},
      {id:'fire',label:'FIRE',wide:true},{id:'jam',label:'JAM'}
    ]);
    banner('THE COPIER IS SENTIENT','and it is having a very bad day');
  },
  spawnEnemy:function(){
    var r=Math.random();
    var type=r<.45?'clip':(r<.75?'note':'stapler');
    var a=Math.random()*Math.PI*2;
    var g=enemyMesh(type); g.position.set(Math.sin(a)*17,0,Math.cos(a)*17);
    var hp=type==='stapler'?6:(type==='note'?3:2);
    var speed=type==='clip'?3.1:(type==='note'?2.3:1.6);
    var dmg=type==='stapler'?12:(type==='note'?7:5);
    this.enemies.push({g:g,type:type,hp:hp,speed:speed,dmg:dmg,a:a,phase:Math.random()*6});
  },
  nearest:function(){
    var best=null, bd=1e9;
    for(var i=0;i<this.enemies.length;i++){
      var e=this.enemies[i];
      var dx=e.g.position.x-this.player.position.x, dz=e.g.position.z-this.player.position.z;
      var d=dx*dx+dz*dz;
      if(d<bd){ bd=d; best=e; }
    }
    return best;
  },
  fire:function(){
    if(this.ammo<=0||this.cool>0||this.reload>0) return;
    var target=this.nearest(); if(!target) return;
    var dx=target.g.position.x-this.player.position.x, dz=target.g.position.z-this.player.position.z;
    var len=Math.hypot(dx,dz)||1;
    var sp=new T.Group(); App.scene.add(sp); sp.position.set(this.player.position.x,1.4,this.player.position.z);
    var b=box(.14,.14,.6,COL.yellow,0,0,0,sp,{emissive:COL.yellow});
    b.rotation.y=Math.atan2(dx,dz);
    this.shots.push({g:sp,vx:dx/len*30,vz:dz/len*30,life:1.1});
    this.ammo--; this.cool=.17;
    Sound.fx('shoot');
    if(this.ammo<=0){ this.reload=1.5; toast('RELOADING! (so much paperwork)','#ffd166'); }
    updateHUD();
  },
  dropJam:function(){
    if(this.jamCool>0) return;
    this.jamCool=9;
    var g=new T.Group(); App.scene.add(g); g.position.set(this.player.position.x,0,this.player.position.z);
    cyl(3.4,3.4,.06,COL.yellow,0,.06,0,g,{transparent:true,opacity:.45,emissive:COL.yellow},18);
    this.jams.push({g:g,life:3.2});
    toast('JAMMED! Supplies slowed','#ffd166'); Sound.fx('good');
  },
  damageCopier:function(n){
    this.hp-=n;
    flash('#ff2d55',.35); shake(.4); Sound.fx('hurt');
    burst(new T.Vector3(0,1.5,0),COL.coral,12,5);
    var s=Math.max(1,Math.ceil(this.hp/20));
    if(s!==App.sanity){ App.sanity=s; updateHUD(); }
    var msg=this.hp>60?'HELP!':(this.hp>30?'OW!':'NOOO!');
    if(this.copierLabel.material.map) this.copierLabel.material.map.dispose();
    this.copierLabel.material.map=null;
    this.copier.remove(this.copierLabel);
    this.copierLabel=label(msg,{color:'#ff5b6e',scale:1.1,size:60});
    this.copierLabel.position.set(0,3.1,0); this.copier.add(this.copierLabel);
    setMeter(Math.max(0,this.hp),'THE SACRED PHOTOCOPIER — INTEGRITY');
    if(this.hp<=0) failAct();
  },
  update:function(dt){
    var dir=0;
    if(keyHeld('ArrowLeft')||keyHeld('KeyA')) dir-=1;
    if(keyHeld('ArrowRight')||keyHeld('KeyD')) dir+=1;
    dir+=Input.stick.x;
    this.angle+=dir*2.9*dt;
    var px=Math.sin(this.angle)*4.6, pz=Math.cos(this.angle)*4.6;
    this.player.position.set(px,Math.abs(Math.sin(App.time*11))*.06,pz);
    this.player.rotation.y=this.angle;
    this.shadow.position.set(px,0,pz);
    if(this.cool>0)this.cool-=dt;
    if(this.reload>0){ this.reload-=dt; if(this.reload<=0){ this.ammo=this.maxAmmo; updateHUD(); Sound.fx('coin'); } }
    if(this.jamCool>0)this.jamCool-=dt;
    if(keyHeld('Space')||actionHeld('fire')||Input.pointer.down) this.fire();
    if(keyHit('KeyE')||actionHit('jam')) this.dropJam();
    setMeter(Math.max(0,this.hp),'THE SACRED PHOTOCOPIER — INTEGRITY  |  STAPLES '+this.ammo+'/'+this.maxAmmo+(this.reload>0?' RELOADING':''));

    for(var j=this.jams.length-1;j>=0;j--){
      var jm=this.jams[j]; jm.life-=dt;
      jm.g.children[0].material.opacity=.45*Math.max(0,jm.life/3.2);
      if(jm.life<=0){ App.scene.remove(jm.g); jm.g.traverse(function(m){if(m.geometry)m.geometry.dispose();if(m.material)m.material.dispose();}); this.jams.splice(j,1); }
    }

    for(var s=this.shots.length-1;s>=0;s--){
      var sh=this.shots[s]; sh.life-=dt;
      sh.g.position.x+=sh.vx*dt; sh.g.position.z+=sh.vz*dt;
      var hit=false;
      for(var e=0;e<this.enemies.length;e++){
        var en=this.enemies[e];
        var dx=en.g.position.x-sh.g.position.x, dz=en.g.position.z-sh.g.position.z;
        if(dx*dx+dz*dz<1.1){
          en.hp--; hit=true;
          burst(sh.g.position,COL.yellow,7,4);
          if(en.hp<=0){
            addScore(en.type==='stapler'?45:25);
            burst(en.g.position,en.type==='clip'?COL.teal:(en.type==='note'?COL.yellow:COL.purple),14,6);
            App.scene.remove(en.g);
            en.g.traverse(function(m){if(m.geometry)m.geometry.dispose();if(m.material)m.material.dispose();});
            this.enemies.splice(e,1);
          }
          break;
        }
      }
      if(hit||sh.life<=0){ App.scene.remove(sh.g); sh.g.traverse(function(m){if(m.geometry)m.geometry.dispose();if(m.material)m.material.dispose();}); this.shots.splice(s,1); }
    }

    if(!this.started){ this.breakT=1.2; this.started=true; }
    if(this.breakT>0){
      this.breakT-=dt;
      if(this.breakT<=0 && this.waveIdx<this.waveCfg.length){
        this.toSpawn=this.waveCfg[this.waveIdx].n;
        this.spawnT=0;
        toast('WAVE '+(this.waveIdx+1)+' — INCOMING!','#ff5b6e');
        Sound.fx('whoosh');
      }
    } else if(this.toSpawn>0){
      this.spawnT-=dt;
      if(this.spawnT<=0){
        this.spawnEnemy(); this.toSpawn--;
        this.spawnT=this.waveCfg[this.waveIdx].int;
      }
    } else if(this.enemies.length===0){
      this.waveIdx++;
      if(this.waveIdx>=this.waveCfg.length){ this.finish(); return; }
      addScore(150); toast('WAVE CLEARED — catch your breath','#39e0c8'); Sound.fx('good');
      this.breakT=2.2;
    }

    for(var i=this.enemies.length-1;i>=0;i--){
      var en=this.enemies[i];
      var ex=en.g.position.x, ez=en.g.position.z;
      var d=Math.hypot(ex,ez)||1;
      var slow=1;
      for(var q=0;q<this.jams.length;q++){
        var jd=Math.hypot(ex-this.jams[q].g.position.x,ez-this.jams[q].g.position.z);
        if(jd<3.4) slow=.25;
      }
      var step=en.speed*slow*dt;
      en.g.position.x-=ex/d*step; en.g.position.z-=ez/d*step;
      en.g.position.y=en.type==='note'?1.15+Math.sin(App.time*4+en.phase)*.5:(en.type==='clip'?.6:0);
      en.g.rotation.y=Math.atan2(-ex,-ez);
      if(en.type==='clip') en.g.rotation.z+=dt*5;
      if(d<2.5){
        this.damageCopier(en.dmg);
        burst(en.g.position,COL.red,12,5);
        App.scene.remove(en.g);
        en.g.traverse(function(m){if(m.geometry)m.geometry.dispose();if(m.material)m.material.dispose();});
        this.enemies.splice(i,1);
        if(App.state!=='PLAY') return;
      }
    }
    this.copier.rotation.z=Math.sin(App.time*2)*.015*(1+(100-this.hp)/100);
  },
  finish:function(){ finishAct(700); },
  cleanup:function(){ makeTouchButtons([]); }
};

/* =====================================================================
   ACT 4 — THE PERFORMANCE REVIEW (timed dialogue / social combat)
   ===================================================================== */
var QUESTIONS=[
 {q:'How do you feel about the new overtime policy?',t:7,opts:[
   {t:'I love it. Time is a social construct.',ok:true,g:26,react:'LINDA: "Finally. Someone with a healthy relationship to weekends."'},
   {t:'I have a family, Linda.',g:16,react:'LINDA: "So does the spreadsheet. It sees them on Saturdays."'},
   {t:'I am a hamster.',g:10,react:'LINDA: "...Are you? HR is going to LOVE this."'}]},
 {q:'You look well-rested. You hate it here, right?\n\n!! LINDA BLINKED TWICE. SHE IS LYING. CONTRADICT HER.',t:7,twitch:true,opts:[
   {t:'Actually, I love it here. Best job ever.',ok:true,g:27,react:'LINDA: "Lies. Delicious, efficient lies. I like you."'},
   {t:'Yes. Every second.',g:18,react:'LINDA: "Correct. I knew that. I was testing your loyalty."'},
   {t:'I am a hamster with a briefcase.',g:12,react:'LINDA: "You said that already. Stop evolving."'}]},
 {q:'Define "synergy". Slowly.',t:7,opts:[
   {t:'When the team becomes greater than the sum of its parts.',ok:true,g:25,react:'LINDA: "Beautiful. Almost corporate. Almost."'},
   {t:'When one person does everything and four take credit.',g:17,react:'LINDA: "That is just this building, but no."'},
   {t:'The noise a fax makes when it is happy.',g:11,react:'LINDA: "You are thinking of a hymn. Sit down."'}]},
 {q:'INVERTED REVIEW! Say the OPPOSITE of what you want.\n\n!! PICK THE WORST ANSWER ON PURPOSE.',t:6.5,offscript:true,opts:[
   {t:'I respect you and your process. Deeply.',ok:true,g:28,react:'LINDA: "Wrong. Correct. You understand the game now."'},
   {t:'I want a raise and a window.',g:18,react:'LINDA: "BOLD. Reckless. You nearly had me."'},
   {t:'I would like to leave at 5pm.',g:20,react:'LINDA: "Five... PM? What is this, a museum?"'}]},
 {q:'Would you say you are a team player?',t:7,opts:[
   {t:'Yes. I once carried the whole team\'s luggage.',ok:true,g:24,react:'LINDA: "That is the spirit. Unpaid, but the spirit."'},
   {t:'I prefer to work alone. Like a wolf.',g:17,react:'LINDA: "A wolf has a pack, Dave. READ A BOOK."'},
   {t:'I am a hamster with a performance review.',g:11,react:'LINDA: "We are doing the hamster thing again. Fine."'}]},
 {q:'QUICK! Are those my real eyes?\n\n!! ONE OF THEM GLITCHED. LIE TO HER.',t:4.2,speed:true,twitch:true,opts:[
   {t:'No. One of them is a stapler.',ok:true,g:29,react:'LINDA: "Damn. Nobody EVER notices. You are promoted one carpet square."'},
   {t:'Yes. Very real. Wet, even.',g:20,react:'LINDA: "Correct! Wrong! I am disappointed in the correct part."'},
   {t:'They are tiny security cameras.',g:14,react:'LINDA: "Did you just say the quiet part out loud? HR!"'}]},
 {q:'Final question. Can we just... not?',t:7,opts:[
   {t:'I don\'t know. Maybe. Ask me again upstairs.',ok:true,g:27,react:'LINDA: "...Upstairs. Yes. Floor five. Go. Before I reconsider."'},
   {t:'Absolutely not. Let us continue forever.',g:17,react:'LINDA: "Good. GREAT. Sit. There is more Q3."'},
   {t:'I am a hamster. A free hamster.',g:12,react:'LINDA: "You know what? Sure. A free hamster. Get out."'}]}
];
ACTS[3]={
  hud:'FLOOR 4 — YOUR REVIEW', track:'review',
  init:function(){
    lights('warm'); App.scene.fog=new T.Fog(COL.navy,20,70);
    plane(70,70,0x1c2348,0,-.05,0).rotation.x=-Math.PI/2;
    box(30,10,.5,0x262f62,0,5,-12);
    box(11,6,.3,0x0b2c3a,6,4,-11.7);
    for(var i=0;i<12;i++) box(.5,1+Math.random()*3,.1,0x0f4a55,3+i*.6,1,-11.5,null,{emissive:0x0a3038});
    box(7,.4,3,0x6b4b5e,0,1.4,-1.6);
    box(7,1.2,.3,0x6b4b5e,0,.6,-3);
    this.linda=new T.Group(); App.scene.add(this.linda); this.linda.position.set(0,0,-5.2);
    box(2.7,3.3,1.7,COL.purple,0,1.9,0,this.linda);
    var hd=box(2.1,1.9,1.4,0xe6dfd0,0,4.2,0,this.linda);
    box(2.3,.55,1.5,0x111024,0,5.1,0,this.linda);
    box(2.6,.5,1.6,0x111024,0,5.45,0,this.linda);
    this.eyes=eyes(hd,0,.05,.73,.24);
    this.brows=[box(.5,.12,.08,COL.ink,-.5,.52,.75,this.linda),box(.5,.12,.08,COL.ink,.5,.52,.75,this.linda)];
    var gl=label('PERFORMANCE REVIEW',{color:'#ffd166',scale:1.3,size:50}); gl.position.set(0,6.5,0); this.linda.add(gl);
    var stap=box(.4,1.1,.35,COL.red,1.8,2.2,.5,this.linda); stap.rotation.z=-.4;
    this.stap=stap;
    this.player=dave(0,0,2.4,null,.9);
    this.player.rotation.y=Math.PI;
    setCamera(0,3.6,9,0,2.7,-4);
    this.mood=50; this.qi=0; this.phase='ask'; this.t=QUESTIONS[0].t; this.lock=0; this.reactT=0; this.twitch=0;
    setMeter(50,'LINDA\'S MOOD');
    var ui=$('ui');
    ui.insertAdjacentHTML('beforeend',
      '<div id="dialogue"><div class="dlgBox"><div id="dlgWho">LINDA — REGIONAL MANAGER</div>'+
      '<div id="dlgQ"></div><div id="dlgTimer"><div id="dlgTimerFill"></div></div>'+
      '<div class="dlgOpts" id="dlgOpts"></div></div></div>'+
      '<div id="moodWrap"><div id="moodLabel">LINDA\'S MOOD</div><div id="moodBar"><div id="moodFill"></div></div></div>');
    this.renderQ();
    makeTouchButtons([]);
  },
  setMood:function(n){
    this.mood=Math.max(0,Math.min(100,n));
    $('moodFill').style.width=this.mood+'%';
    setMeter(this.mood,'LINDA\'S MOOD');
  },
  renderQ:function(){
    var q=QUESTIONS[this.qi];
    $('dlgQ').textContent=(this.qi+1)+'/7 · '+q.q;
    $('dlgQ').style.whiteSpace='pre-line';
    var opts=$('dlgOpts'); opts.innerHTML='';
    q.opts.forEach(function(o,i){
      var b=document.createElement('button');
      b.className='dlgOpt'; b.textContent=(i+1)+'. '+o.t;
      b.addEventListener('click',function(){ ACTS[3].answer(i); });
      opts.appendChild(b);
    });
    if(q.offscript) banner('OFF SCRIPT','Linda is improvising. So should you.');
    if(q.twitch) this.twitch=1.2;
    this.t=q.t; this.phase='ask';
  },
  answer:function(i){
    if(this.phase!=='ask'||App.state!=='PLAY') return;
    var q=QUESTIONS[this.qi], o=q.opts[i];
    if(!o){ return; }
    this.phase='react'; this.lock=1.7;
    if(o.ok){ this.setMood(this.mood+o.g); Sound.fx('good');
      burst(new T.Vector3(0,4,-5.2),COL.teal,14,5); addScore(90); }
    else { this.setMood(this.mood-o.g); Sound.fx('hurt'); flash('#ff2d55',.35); shake(.3);
      burst(new T.Vector3(0,4,-5.2),COL.red,12,5); }
    $('dlgOpts').innerHTML='';
    $('dlgQ').textContent=o.react;
    $('dlgTimerFill').style.width='0%';
    this.brows[0].rotation.z=o.ok?-.25:.35;
    this.brows[1].rotation.z=o.ok?.25:-.35;
  },
  timeout:function(){
    this.phase='react'; this.lock=1.7;
    this.setMood(this.mood-22);
    Sound.fx('hurt'); flash('#ff2d55',.3);
    $('dlgOpts').innerHTML='';
    $('dlgQ').textContent='LINDA: "Silence. Bold choice. Note it."';
    $('dlgTimerFill').style.width='0%';
  },
  update:function(dt){
    for(var i=1;i<=3;i++) if(keyHit('Digit'+i)) this.answer(i-1);
    if(this.twitch>0){
      this.twitch-=dt;
      var v=Math.sin(App.time*26)>0?.16:-.16;
      this.eyes[0].position.z=.73+v; this.eyes[1].position.z=.73+v;
      this.linda.rotation.z=Math.sin(App.time*22)*.012;
    } else { this.linda.rotation.z*=.9; }
    if(this.phase==='ask'){
      this.t-=dt;
      $('dlgTimerFill').style.width=Math.max(0,this.t/QUESTIONS[this.qi].t*100)+'%';
      if(this.t<=0) this.timeout();
    } else if(this.phase==='react'){
      this.lock-=dt;
      if(this.lock<=0){
        if(this.mood<=0){ failAct(); return; }
        if(this.qi>=QUESTIONS.length-1){
          if(this.mood<30){ failAct(); return; }
          $('dlgQ').textContent='LINDA: "Fine. You are... adequate. Floor five. Do not be weird."';
          this.phase='done'; this.lock=2.2; Sound.fx('win'); return;
        }
        this.qi++; this.renderQ();
      }
    } else if(this.phase==='done'){
      this.lock-=dt;
      if(this.lock<=0) finishAct(750+this.mood*3);
    }
    this.stap.rotation.z=-.4+Math.sin(App.time*1.8)*.12;
  },
  cleanup:function(){ disposeDOM('dialogue'); disposeDOM('moodWrap'); }
};

/* =====================================================================
   ACT 5 — LINDA (penthouse boss fight)
   ===================================================================== */
ACTS[4]={
  hud:'FLOOR 5 — LINDA', track:'boss',
  init:function(){
    lights('dark'); App.scene.fog=new T.Fog(0x120c26,32,85);
    cyl(15,15,.5,0x241b3f,0,-.25,0,null,{},24);
    for(var i=0;i<18;i++){
      var a=i/18*Math.PI*2;
      box(5,6,.5,0x181334,Math.sin(a)*15.2,3,Math.cos(a)*15.2).rotation.y=a;
    }
    for(var b=0;b<16;b++){
      var bx=(b%8-3.5)*5, h=6+Math.random()*14;
      box(3.6,h,2,0x0d0b24,bx,h/2,-34-Math.random()*8);
      for(var w=0;w<4;w++) box(.35,.4,.05,COL.yellow,bx-1+w*.7,2+Math.random()*(h-3),-32.9,null,{emissive:COL.yellow,emissiveIntensity:.7});
    }
    this.boss=new T.Group(); App.scene.add(this.boss); this.boss.position.set(0,3,-7);
    cyl(1.7,1.7,.35,COL.ink,0,.2,0,this.boss,{},12);
    box(3,.4,2,COL.ink,0,1.5,0,this.boss);
    box(2.6,4,.5,COL.ink,0,3.6,-.8,this.boss);
    cyl(.25,.25,2,COL.ink,0,-.8,0,this.boss);
    box(2.8,2.7,1.7,COL.purple,0,3.4,0,this.boss);
    var hd=box(2.2,2,1.5,0xe6dfd0,0,5.4,0,this.boss);
    box(2.5,.5,1.6,0x111024,0,6.3,0,this.boss);
    this.bossEyes=eyes(hd,0,.05,.78,.26);
    this.scepter=box(.45,3,.4,COL.red,2,4,.6,this.boss); this.scepter.rotation.z=-.5;
    var bl=label('LINDA',{color:'#ff5b6e',scale:1.5,size:60}); bl.position.set(0,7.6,0); this.boss.add(bl);
    this.player=dave(0,0,6);
    this.blaster=box(.25,.25,1.1,COL.yellow,.65,1.1,.45,this.player);
    this.shadow=blobShadow(0,6,.9);
    this.beam=box(30,.5,.5,COL.red,0,1.5,0,null,{emissive:COL.red,emissiveIntensity:1.2,flat:false});
    this.beam.visible=false;
    this.bhp=320; this.maxBhp=320; this.phase=1; this.attackT=1.4; this.minionT=2.5;
    this.breakT=0; this.shots=[]; this.bad=[]; this.minions=[];
    this.cool=0; this.dying=false; this.dieT=0; this.beamA=0; this.px=0; this.pz=6;
    this.rain=[];
    for(var r=0;r<90;r++){
      var d=box(.04,.7,.04,0x6a7ab0,(Math.random()-.5)*40,Math.random()*24,(Math.random()-.5)*40);
      this.rain.push({m:d,v:12+Math.random()*10});
    }
    setCamera(0,8,11,0,2,-5);
    makeTouchButtons([{id:'fire',label:'FIRE',wide:true}]);
    enableStick(true);
    banner('LINDA','PENTHOUSE · SHE KNOWS');
    setMeter(100,'LINDA — PATIENCE REMAINING');
  },
  fire:function(){
    if(this.cool>0||this.dying||App.state!=='PLAY') return;
    this.cool=.13;
    var dx=this.boss.position.x-this.player.position.x;
    var dz=this.boss.position.z-this.player.position.z;
    var jitter=(Math.random()-.5)*.05;
    var a=Math.atan2(dx,dz)+jitter;
    var g=new T.Group(); App.scene.add(g); g.position.set(this.player.position.x,1.6,this.player.position.z);
    box(.13,.13,.6,COL.yellow,0,0,0,g,{emissive:COL.yellow});
    this.shots.push({g:g,vx:Math.sin(a)*32,vz:Math.cos(a)*32,life:.9,ty:this.boss.position.y+3.4});
    Sound.fx('shoot');
  },
  launchFan:function(count,spread,speed){
    var base=Math.atan2(this.player.position.x-this.boss.position.x,
      this.player.position.z-this.boss.position.z);
    for(var i=0;i<count;i++){
      var a=base+(i-(count-1)/2)*spread;
      var g=new T.Group(); App.scene.add(g); g.position.set(this.boss.position.x,1.5,this.boss.position.z);
      box(1.3,.9,.06,0xf7f1e1,0,0,0,g);
      box(1.05,.06,.04,0x39e0c8,0,.3,.04,g);
      box(.7,.06,.04,0x39e0c8,-.15,.08,.04,g);
      box(.9,.06,.04,0xff5b6e,-.1,-.16,.04,g);
      g.rotation.y=a;
      this.bad.push({g:g,vx:Math.sin(a)*speed,vz:Math.cos(a)*speed,life:4,r:.9});
    }
    Sound.fx('whoosh');
  },
  spawnMinion:function(){
    var a=Math.random()*Math.PI*2;
    var g=dave(Math.sin(a)*13,0,Math.cos(a)*13,null,.55);
    this.minions.push({g:g,hp:2});
    toast('ANGRY INTERN SPAWNED','#ff5b6e');
  },
  hitBoss:function(n){
    if(this.dying) return;
    this.bhp-=n;
    addScore(8); shake(.045);
    burst(this.boss.position.clone().add(new T.Vector3(0,3,0)),COL.purple,5,3);
    setMeter(Math.max(0,this.bhp/this.maxBhp*100),'LINDA — PATIENCE REMAINING');
    var ph=this.bhp>this.maxBhp*.66?1:(this.bhp>this.maxBhp*.33?2:3);
    if(ph!==this.phase && this.bhp>0){
      this.phase=ph; this.breakT=1.5; this.beam.visible=false;
      flash('#ffffff',.25); shake(.6); Sound.fx('boom');
      var lines=[
        '',
        'LINDA: "We are going OFF SCRIPT. Do you know what a PIVOT TABLE is?!"',
        'LINDA: "I AM THE SYNERGY!! AND I HAVE *NOT* FINISHED MY REVIEW!!"'
      ];
      toast(lines[ph],'#ffd166');
      banner(ph===2?'PHASE 2 — PIVOT TABLES':'PHASE 3 — IMPROVEMENT PLAN','she is unhinged');
      this.bad.length=0;
    }
    if(this.bhp<=0){
      this.dying=true; this.dieT=0;
      this.beam.visible=false; this.bad.length=0;
      burst(this.boss.position.clone().add(new T.Vector3(0,4,0)),COL.yellow,60,12,4);
      stream(this.boss.position.clone().add(new T.Vector3(0,4,0)),COL.coral,30,3,10);
      Sound.fx('boom'); flash('#ffffff',.8); shake(1.3);
      banner('LINDA HAS LEFT THE BUILDING','(emotionally and physically)');
    }
  },
  update:function(dt){
    var mx=0,mz=0;
    if(keyHeld('KeyA')||keyHeld('ArrowLeft')) mx-=1;
    if(keyHeld('KeyD')||keyHeld('ArrowRight')) mx+=1;
    if(keyHeld('KeyW')||keyHeld('ArrowUp')) mz-=1;
    if(keyHeld('KeyS')||keyHeld('ArrowDown')) mz+=1;
    mx+=Input.stick.x; mz+=Input.stick.y;
    var ml=Math.hypot(mx,mz);
    if(ml>.05){ mx/=Math.max(1,ml); mz/=Math.max(1,ml); }
    var speed=8.6*(this.dying?0:1);
    this.px=Math.max(-13,Math.min(13,this.px+mx*speed*dt));
    this.pz=Math.max(-13,Math.min(13,this.pz+mz*speed*dt));
    var rr=Math.hypot(this.px,this.pz);
    if(rr>13){ this.px=this.px/rr*13; this.pz=this.pz/rr*13; }
    this.player.position.set(this.px,Math.abs(Math.sin(App.time*14))*(ml>.1?.08:.02),this.pz);
    this.player.rotation.y=Math.atan2(mx,-mz)||this.player.rotation.y;
    this.shadow.position.set(this.px,0,this.pz);
    App.cameraBase.x=this.px*.18;
    App.cameraBase.z=11+this.pz*.12;

    if(this.cool>0)this.cool-=dt;
    if(keyHeld('Space')||actionHeld('fire')||Input.pointer.down) this.fire();

    for(var r=0;r<this.rain.length;r++){
      var rp=this.rain[r]; rp.m.position.y-=rp.v*dt;
      if(rp.m.position.y<0){ rp.m.position.y=22; rp.m.position.x=(Math.random()-.5)*40; rp.m.position.z=(Math.random()-.5)*40; }
    }

    if(this.dying){
      this.dieT+=dt;
      this.boss.rotation.y+=dt*9; this.boss.position.y=3+Math.sin(this.dieT*8)*.6;
      this.boss.scale.multiplyScalar(Math.max(.01,1-dt*.55));
      if(Math.random()<.4) burst(this.boss.position.clone().add(new T.Vector3(0,4,0)),
        [COL.yellow,COL.teal,COL.coral,COL.purple][Math.floor(Math.random()*4)],6,7);
      if(this.dieT>2.2) finishAct(1200);
      this.updateProjectiles(dt);
      return;
    }

    this.boss.position.y=3+Math.sin(App.time*2.2)*.35;
    this.boss.rotation.y+=Math.sin(App.time*1.3)*dt*.2;
    this.scepter.rotation.z=-.5+Math.sin(App.time*3)*.25;
    this.bossEyes[0].scale.setScalar(this.phase===3?1.35:1);
    this.bossEyes[1].scale.setScalar(this.phase===3?1.35:1);

    if(this.breakT>0){ this.breakT-=dt; this.updateProjectiles(dt); return; }

    this.attackT-=dt;
    if(this.attackT<=0){
      if(this.phase===1){ this.launchFan(5,.22,10); this.attackT=1.9; }
      else if(this.phase===2){ this.launchFan(7,.16,11); this.attackT=2.5; }
      else { this.launchFan(9,.13,12); this.attackT=1.6; }
    }
    if(this.phase>=2){
      this.beam.visible=true;
      this.beamA+=(this.phase===3?1.5:.9)*dt;
      var dx=Math.sin(this.beamA), dz=Math.cos(this.beamA);
      this.beam.position.set(this.boss.position.x+dx*14,1.6,this.boss.position.z+dz*14);
      this.beam.rotation.y=this.beamA;
      var rx=this.px-this.boss.position.x, rz=this.pz-this.boss.position.z;
      var fwd=rx*dx+rz*dz, perp=Math.abs(rx*dz-rz*dx);
      if(fwd>0&&fwd<29&&perp<.7) hurt('SYNERGY BEAM!');
    } else this.beam.visible=false;
    if(this.phase===3){
      this.minionT-=dt;
      if(this.minionT<=0 && this.minions.length<4){ this.spawnMinion(); this.minionT=3; }
    }
    for(var i=this.minions.length-1;i>=0;i--){
      var mn=this.minions[i];
      var mdx=this.px-mn.g.position.x, mdz=this.pz-mn.g.position.z;
      var md=Math.hypot(mdx,mdz)||1;
      mn.g.position.x+=mdx/md*4.2*dt; mn.g.position.z+=mdz/md*4.2*dt;
      mn.g.rotation.y=Math.atan2(mdx,mdz);
      if(md<1.1){ hurt('INTERN!'); burst(mn.g.position,COL.coral,10,5);
        App.scene.remove(mn.g); mn.g.traverse(function(m){if(m.geometry)m.geometry.dispose();if(m.material)m.material.dispose();});
        this.minions.splice(i,1); }
    }
    this.updateProjectiles(dt);
  },
  updateProjectiles:function(dt){
    var self=this;
    for(var i=this.shots.length-1;i>=0;i--){
      var s=this.shots[i]; s.life-=dt;
      s.g.position.x+=s.vx*dt; s.g.position.z+=s.vz*dt;
      s.g.position.y+=(s.ty-s.g.position.y)*Math.min(1,dt*4);
      var dx=s.g.position.x-this.boss.position.x, dy=s.ty-(this.boss.position.y+3.4),
        dz=s.g.position.z-this.boss.position.z;
      if(dx*dx+dy*dy*.4+dz*dz<7){
        this.hitBoss(4);
        App.scene.remove(s.g); s.g.traverse(function(m){if(m.geometry)m.geometry.dispose();if(m.material)m.material.dispose();});
        this.shots.splice(i,1);
      } else if(s.life<=0){
        App.scene.remove(s.g); s.g.traverse(function(m){if(m.geometry)m.geometry.dispose();if(m.material)m.material.dispose();});
        this.shots.splice(i,1);
      }
    }
    for(var j=this.bad.length-1;j>=0;j--){
      var p=this.bad[j]; p.life-=dt;
      p.g.position.x+=p.vx*dt; p.g.position.z+=p.vz*dt;
      p.g.rotation.x+=dt*4;
      var ddx=p.g.position.x-this.px, ddz=p.g.position.z-this.pz;
      if(ddx*ddx+ddz*ddz<1.15){
        hurt('SPREADSHEET!'); burst(p.g.position,COL.white,8,4);
        App.scene.remove(p.g); p.g.traverse(function(m){if(m.geometry)m.geometry.dispose();if(m.material)m.material.dispose();});
        this.bad.splice(j,1);
      } else if(p.life<=0||Math.hypot(p.g.position.x,p.g.position.z)>24){
        App.scene.remove(p.g); p.g.traverse(function(m){if(m.geometry)m.geometry.dispose();if(m.material)m.material.dispose();});
        this.bad.splice(j,1);
      }
    }
  },
  cleanup:function(){ makeTouchButtons([]); enableStick(false); }
};

var MENU_ACT=App.act;

/* ============================ BOOT ============================ */
function boot(){
  App.renderer=new T.WebGLRenderer({canvas:cv,antialias:true,powerPreference:'high-performance'});
  App.renderer.setPixelRatio(Math.min(window.devicePixelRatio||1,2));
  App.renderer.setSize(window.innerWidth,window.innerHeight,false);
  App.renderer.outputEncoding=T.sRGBEncoding;
  App.camera=new T.PerspectiveCamera(62,window.innerWidth/window.innerHeight,.1,300);
  App.best=parseInt(localStorage.getItem('cq_best')||'0',10)||0;
  $('bestScore').textContent=App.best;
  menuScene();
  updateHUD();
  requestAnimationFrame(loop);
}
window.addEventListener('resize',function(){
  if(!App.renderer) return;
  App.camera.aspect=window.innerWidth/window.innerHeight;
  App.camera.updateProjectionMatrix();
  App.renderer.setSize(window.innerWidth,window.innerHeight,false);
});
$('startBtn').addEventListener('click',function(){
  Sound.init(); Sound.resume(); Sound.setTrack('menu');
  hide('menu');
  App.score=0; App.sanity=App.maxSanity; App.step=0;
  App.completed=[false,false,false,false,false]; App.endingChoice=-1;
  updateHUD(); runStep();
});
$('howBtn').addEventListener('click',function(){ hide('menu'); show('how'); });
$('howBack').addEventListener('click',function(){ hide('how'); show('menu'); });
$('menuBtn').addEventListener('click',function(){
  if(App.act && App.act!==MENU_ACT && App.act.cleanup) App.act.cleanup();
  hide('gameover'); show('menu'); App.state='MENU'; menuScene(); Sound.setTrack('menu');
});
$('retryBtn').addEventListener('click',function(){
  if(App.score>App.best){ App.best=App.score; localStorage.setItem('cq_best',App.best); }
  retryAct();
});
window.addEventListener('beforeunload',function(){
  if(App.score>App.best) localStorage.setItem('cq_best',App.score);
});
boot();
})();

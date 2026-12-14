// ui.js — DOM UI management: screens, HUD, dialogue, banner, touch controls, floating FX.
import * as THREE from 'three';
import { audio } from './audio.js';
import { PORTRAITS, VOICE, NAMES, SURVEY_MSGS } from './story.js';

const $ = id => document.getElementById(id);

export class UI {
  constructor() {
    this.isTouch = matchMedia('(pointer: coarse)').matches || 'ontouchstart' in window;
    this.dmg = [];            // floating damage numbers
    this.touch = { active: this.isTouch, mx: 0, my: 0, atkHeld: false, dash: false, throw: false };
    this._v = new THREE.Vector3();
    this._bindTouch();
    if (this.isTouch) {
      $('how-mobile').style.display = 'grid';
      $('how-desktop').style.display = 'none';
    }
  }

  // ---------- screens ----------
  show(id) { $(id).classList.add('show'); }
  hide(id) { $(id).classList.remove('show'); }
  hideAllScreens() { document.querySelectorAll('.screen').forEach(s => s.classList.remove('show')); }
  hud(on) { $('hud').classList.toggle('hidden', !on); }
  showTouch(on) { $('touch').classList.toggle('show', on && this.isTouch); }
  setThrowUnlocked(on) { $('btn-throw').classList.toggle('unlock', on); }

  // ---------- banner ----------
  banner(big, sub = '') {
    const b = $('banner');
    $('banner-big').textContent = big;
    $('banner-sub').textContent = sub;
    b.classList.remove('show'); void b.offsetWidth; b.classList.add('show');
  }

  // ---------- HUD ----------
  updateHUD({ hp, maxHp, dashReady, floor, wave, forms, boss, bossHp }) {
    const pct = Math.max(0, hp / maxHp);
    const f = $('hpfill');
    f.style.width = (pct * 100) + '%';
    f.classList.toggle('low', pct < 0.35);
    $('hpnum').textContent = Math.ceil(hp);
    $('dash-dot').classList.toggle('ready', !!dashReady);
    if (floor !== undefined) $('floor-tag').textContent = floor;
    if (wave !== undefined) $('wave-tag').textContent = wave;
    if (forms !== undefined) $('forms').textContent = `FORM 66B • ${forms}/5`;
    const bb = $('bossbar');
    if (boss === null) { bb.classList.remove('show'); }
    else if (boss) {
      bb.classList.add('show');
      $('boss-name').textContent = boss;
      $('bossfill').style.width = (Math.max(0, bossHp) * 100) + '%';
    }
  }
  hurtFlash() {
    const h = $('hurt-flash');
    h.style.opacity = 1; setTimeout(() => h.style.opacity = 0, 130);
  }
  healFlash() {
    const h = $('heal-flash');
    h.style.opacity = 1; setTimeout(() => h.style.opacity = 0, 350);
  }

  // ---------- floating FX ----------
  spawnDmg(world, val, kind = '') {
    if (this.dmg.length > 26) return;
    const el = document.createElement('div');
    el.className = 'dmgnum' + (kind === 'big' ? ' big' : kind === 'hurt' ? ' hurt' : '');
    el.textContent = val;
    $('vfx').appendChild(el);
    this.dmg.push({ el, world: world.clone(), life: 0.8 });
  }
  spawnOno(world, text, kind = '') {
    this._v.copy(world).project(this._cam);
    if (this._v.z > 1) return;
    const el = document.createElement('div');
    el.className = 'ono' + (kind ? ' ' + kind : '');
    el.style.setProperty('--rot', (Math.random() * 16 - 8).toFixed(0) + 'deg');
    el.textContent = text;
    el.style.left = (this._v.x * 0.5 + 0.5) * innerWidth + 'px';
    el.style.top = (-this._v.y * 0.5 + 0.5) * innerHeight + 'px';
    $('vfx').appendChild(el);
    setTimeout(() => el.remove(), 640);
  }
  setCamera(cam) { this._cam = cam; }
  updateFX() {
    if (!this._cam) return;
    const w = innerWidth, h = innerHeight;
    for (let i = this.dmg.length - 1; i >= 0; i--) {
      const d = this.dmg[i];
      d.life -= 0.016;
      if (d.life <= 0) { d.el.remove(); this.dmg.splice(i, 1); continue; }
      this._v.copy(d.world).project(this._cam);
      if (this._v.z > 1) { d.el.style.opacity = 0; continue; }
      const t = 0.8 - d.life;
      d.el.style.left = (this._v.x * 0.5 + 0.5) * w + 'px';
      d.el.style.top = ((-this._v.y * 0.5 + 0.5) * h - t * 55) + 'px';
      d.el.style.opacity = Math.min(1, d.life * 2.2);
    }
  }
  clearFX() { this.dmg.forEach(d => d.el.remove()); this.dmg.length = 0; }

  // ---------- dialogue ----------
  // items: {who, text} or {who, text, choices:[{label, ok, react}]}
  // Resolves: 'done', or the chosen choice object if a choices item was encountered.
  dialogue(items) {
    items = items.map(x => ({ ...x }));
    return new Promise(resolve => {
      const box = $('dlg'), nameEl = $('dlg-name'), textEl = $('dlg-text'),
        chEl = $('dlg-choices'), hint = $('dlg-hint');
      const pc = $('dlg-portrait').getContext('2d');
      box.classList.add('show');
      let idx = 0, typing = null, fullText = '', done = false, picked = null, reactMode = false;

      const typeIt = (text, who) => {
        clearInterval(typing); done = false;
        textEl.textContent = ''; fullText = text;
        let i = 0; const pitch = VOICE[who] || 300;
        typing = setInterval(() => {
          i++;
          textEl.textContent = fullText.slice(0, i);
          if (i % 3 === 0 && fullText[i - 1] !== ' ') audio.sfx('blip', { pitch });
          if (i >= fullText.length) { clearInterval(typing); typing = null; done = true; afterTyped(); }
        }, 17);
      };
      const afterTyped = () => {
        const it = items[idx];
        if (it.choices && !reactMode && !picked) {
          hint.style.display = 'none'; chEl.innerHTML = '';
          it.choices.forEach(ch => {
            const b = document.createElement('button');
            b.textContent = ch.label;
            b.addEventListener('pointerdown', e => { e.stopPropagation(); choose(ch); });
            chEl.appendChild(b);
          });
        } else {
          hint.style.display = 'block';
        }
      };
      const choose = (ch) => {
        audio.sfx(ch.ok === true ? 'correct' : ch.ok === false ? 'wrong' : 'select');
        picked = ch; chEl.innerHTML = '';
        const it = items[idx];
        reactMode = true;
        typeIt(ch.react, it.who);
      };
      const show = () => {
        const it = items[idx];
        reactMode = false;
        nameEl.textContent = NAMES[it.who] || it.who.toUpperCase();
        pc.fillStyle = '#171225'; pc.fillRect(0, 0, 96, 96);
        if (PORTRAITS[it.who]) PORTRAITS[it.who](pc);
        hint.style.display = 'block'; chEl.innerHTML = '';
        typeIt(it.text, it.who);
      };
      const finishTyping = () => {
        if (typing) { clearInterval(typing); typing = null; textEl.textContent = fullText; done = true; afterTyped(); }
      };
      const advance = () => {
        if (chEl.children.length) return; // waiting on a choice
        if (!done) { finishTyping(); return; }
        if (picked) {
          box.classList.remove('show');
          box.removeEventListener('pointerdown', onBox);
          resolve(picked);
          return;
        }
        idx++;
        if (idx >= items.length) {
          box.classList.remove('show');
          box.removeEventListener('pointerdown', onBox);
          resolve('done');
          return;
        }
        show();
      };
      const onBox = e => { if (e.target.closest('#dlg-choices')) return; advance(); };
      box.addEventListener('pointerdown', onBox);
      show();
    });
  }

  // ---------- floor intro card ----------
  floorCard(meta) {
    return new Promise(resolve => {
      $('floor-num').textContent = meta.num;
      $('floor-name').textContent = meta.name;
      $('floor-desc').textContent = meta.desc;
      $('floor-flavor').textContent = meta.flavor;
      this.show('screen-floorcard');
      const go = $('btn-floor-go');
      const h = () => { go.removeEventListener('pointerdown', h); this.hide('screen-floorcard'); audio.sfx('select'); resolve(); };
      go.addEventListener('pointerdown', h);
    });
  }

  // ---------- rank card ----------
  rankCard(rank, joke, dmgTaken) {
    return new Promise(resolve => {
      $('rank-title').textContent = rank;
      $('rank-title').className = rank.toLowerCase();
      $('rank-line').textContent = joke;
      $('rank-sub').textContent = rank === 'S'
        ? '★ FLAWLESS SHIFT ★ — zero damage taken'
        : `damage taken this shift: ${dmgTaken}`;
      this.show('screen-rank');
      const go = $('btn-rank-ok');
      const h = () => { go.removeEventListener('pointerdown', h); this.hide('screen-rank'); audio.sfx('select'); resolve(); };
      go.addEventListener('pointerdown', h);
    });
  }

  // ---------- perk select ----------
  perkSelect(perks) {
    return new Promise(resolve => {
      const wrap = $('perk-cards'); wrap.innerHTML = '';
      perks.forEach(p => {
        const c = document.createElement('div');
        c.className = 'perk-card';
        c.innerHTML = `<div class="p-icon">${p.icon}</div><div class="p-name">${p.name}</div><div class="p-desc">${p.desc}</div><div class="p-cta">▸ ENROLL</div>`;
        c.addEventListener('pointerdown', () => {
          audio.sfx('perk');
          this.hide('screen-perk');
          resolve(p);
        });
        wrap.appendChild(c);
      });
      this.show('screen-perk');
    });
  }

  // ---------- game over ----------
  gameOver(joke) {
    return new Promise(resolve => {
      $('go-line').textContent = joke;
      this.show('screen-gameover');
      const r = $('btn-retry'), q = $('btn-goquit');
      const cleanup = fn => () => {
        r.removeEventListener('pointerdown', hr); q.removeEventListener('pointerdown', hq);
        this.hide('screen-gameover'); resolve(fn);
      };
      const hr = cleanup('retry'), hq = cleanup('quit');
      r.addEventListener('pointerdown', hr); q.addEventListener('pointerdown', hq);
    });
  }

  // ---------- ending slides ----------
  endSlides(slides) {
    return new Promise(resolve => {
      const scr = $('screen-endslides'), txt = $('end-text');
      let i = -1;
      const next = () => {
        i++;
        if (i >= slides.length) {
          scr.classList.remove('show');
          scr.removeEventListener('pointerdown', next);
          clearInterval(this._endT);
          resolve();
          return;
        }
        scr.classList.add('show');
        txt.style.whiteSpace = 'pre-line';
        txt.textContent = '';
        txt.style.animation = 'none'; void txt.offsetWidth; txt.style.animation = '';
        audio.sfx('swoosh');
        let c = 0;
        const full = slides[i];
        clearInterval(this._endT);
        this._endT = setInterval(() => {
          c++; txt.textContent = full.slice(0, c);
          if (c % 3 === 0 && full[c - 1] !== ' ') audio.sfx('blip', { pitch: 240 });
          if (c >= full.length) clearInterval(this._endT);
        }, 24);
      };
      scr.addEventListener('pointerdown', next);
      next();
    });
  }

  // ---------- credits + survey ----------
  credits() {
    return new Promise(resolve => {
      this.show('screen-credits');
      document.querySelectorAll('.skull').forEach(sk => {
        sk.addEventListener('pointerdown', () => {
          const v = +sk.dataset.v;
          document.querySelectorAll('.skull').forEach((s2, j) => { s2.style.filter = j < v ? 'none' : 'grayscale(1) brightness(.5)'; });
          $('survey-msg').textContent = SURVEY_MSGS[v] || '';
          audio.sfx(v >= 4 ? 'correct' : 'select');
        });
      });
      const d = $('btn-credits-done');
      const h = () => { d.removeEventListener('pointerdown', h); this.hide('screen-credits'); resolve(); };
      d.addEventListener('pointerdown', h);
    });
  }

  // ---------- touch controls ----------
  _bindTouch() {
    const zone = $('joy-zone'), base = $('joy-base'), knob = $('joy-knob');
    let joyId = null, cx = 0, cy = 0;
    const R = 46;
    zone.addEventListener('pointerdown', e => {
      if (joyId !== null) return;
      joyId = e.pointerId;
      cx = e.clientX; cy = e.clientY;
      base.style.display = 'block'; knob.style.display = 'block';
      base.style.left = (cx - 55) + 'px'; base.style.top = (cy - 55) + 'px';
      knob.style.left = (cx - 26) + 'px'; knob.style.top = (cy - 26) + 'px';
      try { zone.setPointerCapture(e.pointerId); } catch (_) { }
    });
    zone.addEventListener('pointermove', e => {
      if (e.pointerId !== joyId) return;
      let dx = e.clientX - cx, dy = e.clientY - cy;
      const d = Math.hypot(dx, dy);
      if (d > R) { dx = dx / d * R; dy = dy / d * R; }
      knob.style.left = (cx + dx - 26) + 'px'; knob.style.top = (cy + dy - 26) + 'px';
      const cd = Math.hypot(dx, dy);
      const mag = Math.min(1, cd / (R * 0.7));
      const inv = cd > 0.01 ? 1 / cd : 0;
      this.touch.mx = dx * inv * mag;
      this.touch.my = dy * inv * mag;
    });
    const end = e => {
      if (e.pointerId !== joyId) return;
      joyId = null; this.touch.mx = 0; this.touch.my = 0;
      base.style.display = 'none'; knob.style.display = 'none';
    };
    zone.addEventListener('pointerup', end);
    zone.addEventListener('pointercancel', end);

    const hold = (id, key) => {
      const el = $(id);
      el.addEventListener('pointerdown', e => { e.preventDefault(); this.touch[key] = true; el.classList.add('pressed'); });
      const up = () => { this.touch[key] = false; el.classList.remove('pressed'); };
      el.addEventListener('pointerup', up);
      el.addEventListener('pointercancel', up);
      el.addEventListener('pointerleave', up);
    };
    hold('btn-atk', 'atkHeld');
    const tap = (id, key) => {
      const el = $(id);
      el.addEventListener('pointerdown', e => {
        e.preventDefault(); this.touch[key] = true;
        el.classList.add('pressed'); setTimeout(() => el.classList.remove('pressed'), 150);
      });
    };
    tap('btn-dash', 'dash');
    tap('btn-throw', 'throw');
  }
}

import * as THREE from 'three';
import { audio } from './audio.js';
import { WHO } from './story.js';
const $ = id => document.getElementById(id);
const ftext = [];
let cam = null;
let cbs = {};
const dlg = { active: false, lines: null, idx: 0, shown: 0, typing: false, timer: null, res: null };
const tmpV = new THREE.Vector3();

export const UI = {
  init(opts) {
    cam = opts.camera;
    cbs = opts.cbs || {};
    this.e = {};
    ['vig','ftpool','toasts','prompts','hud','ticker','quota-num','backlog-pips','backlog-warn','combo','bossbar','boss-name','boss-bar','boss-sub','score-box','joy-base','joy-knob','touch-btns','b-dash','b-act','b-pause','b-sound','scr-title','b-start','b-how','b-overtime','scr-how','b-how-back','card','card-stage','card-title','card-sub','card-tip','b-go','dlg','dlg-box','b-skip','dlg-head','dlg-ava','dlg-name','dlg-text','dlg-hint','banner','banner-main','banner-sub','pause','b-resume','b-restart','b-quit','scr-over','over-title','over-sub','over-btns','scr-stats','stats-list','stats-btns','scr-credits','credits-list','credits-btns','boot','quota-bar','hp-box']
      .forEach(id => this.e[id] = $(id));
    this.e['quota-bar-fill'] = this.e['quota-bar'].querySelector('i');
    this.e['quota-box'] = this.e['quota-bar'].parentElement;
    this.e['boss-bar-fill'] = this.e['boss-bar'].querySelector('i');
    this.cups = Array.from(this.e['hp-box'].children);
    this.e['b-start'].onclick = () => { audio.select(); cbs.start && cbs.start(); };
    this.e['b-how'].onclick = () => { audio.select(); this.show('scr-how'); };
    this.e['b-how-back'].onclick = () => { audio.select(); this.show('scr-title'); };
    this.e['b-overtime'].onclick = () => { audio.select(); cbs.overtime && cbs.overtime(); };
    this.e['b-go'].onclick = () => { audio.select(); this.hide('card'); if (this.cardRes) { const r = this.cardRes; this.cardRes = null; r(); } };
    this.e['b-skip'].onclick = (ev) => { ev.stopPropagation(); this.endDialogue(); };
    this.e['b-skip'].addEventListener('pointerdown', ev => { ev.stopPropagation(); ev.preventDefault(); this.endDialogue(); });
    this.e['b-resume'].onclick = () => { audio.select(); this.hide('pause'); cbs.resume && cbs.resume(); };
    this.e['b-restart'].onclick = () => { audio.select(); this.hide('pause'); cbs.restart && cbs.restart(); };
    this.e['b-quit'].onclick = () => { audio.select(); this.hide('pause'); cbs.quit && cbs.quit(); };
    this.e['b-pause'].onclick = () => { audio.select(); cbs.pause && cbs.pause(); };
    this.e['b-sound'].onclick = () => { audio.select(); cbs.sound && cbs.sound(); };
    this.e['b-act'].addEventListener('pointerdown', ev => { ev.preventDefault(); ev.stopPropagation(); this.e['b-act'].classList.add('hold'); cbs.actDown && cbs.actDown(); });
    const actUp = ev => { ev.preventDefault(); this.e['b-act'].classList.remove('hold'); cbs.actUp && cbs.actUp(); };
    this.e['b-act'].addEventListener('pointerup', actUp);
    this.e['b-act'].addEventListener('pointercancel', actUp);
    this.e['b-act'].addEventListener('pointerleave', actUp);
    const dashGo = ev => { ev.preventDefault(); cbs.dash && cbs.dash(); };
    this.e['b-dash'].addEventListener('pointerdown', dashGo);
    this.e['dlg-box'].addEventListener('pointerdown', ev => { ev.stopPropagation(); this.advanceDialogue(); });
    this.e['scr-over'].addEventListener('pointerdown', ev => { if (ev.target === this.e['scr-over']) ev.stopPropagation(); });
  },
  hideBoot() { this.e['boot'].classList.add('hidden'); },
  show(id) { this.e[id].classList.remove('hidden'); },
  hide(id) { this.e[id].classList.add('hidden'); },
  showOnly(id) { ['scr-title','scr-how','scr-over','scr-stats','scr-credits'].forEach(s => this.e[s].classList.toggle('hidden', s !== id)); if (id) this.e[id].classList.remove('hidden'); },
  showTitle() { this.showOnly('scr-title'); this.e['hud'].classList.add('hidden'); this.e['b-pause'].classList.add('hidden'); },
  setOvertimeVisible(v) { this.e['b-overtime'].classList.toggle('hidden', !v); },
  setHud(v) { this.e['hud'].classList.toggle('hidden', !v); this.e['b-pause'].classList.toggle('hidden', !v); },
  setTouch(v) { this.e['touch-btns'].classList.toggle('hidden', !v); },
  soundIcon(muted) { this.e['b-sound'].textContent = muted ? '🔇' : '🔊'; },

  setQuota(have, total) {
    this.e['quota-num'].textContent = `${have} / ${total}`;
    this.e['quota-bar-fill'].style.width = `${Math.min(100, have / total * 100)}%`;
  },
  setQuotaVisible(v) { this.e['quota-box'].classList.toggle('hidden', !v); },
  setBacklog(v, max) {
    if (this.e['backlog-pips'].children.length !== max) {
      this.e['backlog-pips'].innerHTML = '';
      for (let i = 0; i < max; i++) this.e['backlog-pips'].appendChild(document.createElement('i'));
    }
    Array.from(this.e['backlog-pips'].children).forEach((el, i) => el.classList.toggle('on', i < v));
    this.e['backlog-warn'].classList.toggle('show', v / max >= 0.7);
  },
  setHp(hp, max) {
    this.cups.forEach((c, i) => c.classList.toggle('on', i < hp));
    this.e['vig'].classList.toggle('low', hp <= 1 && hp > 0);
  },
  setBoss(o) {
    if (!o) { this.e['bossbar'].classList.add('hidden'); return; }
    this.e['bossbar'].classList.remove('hidden');
    this.e['boss-name'].textContent = o.name;
    this.e['boss-sub'].textContent = o.sub;
    this.e['boss-bar-fill'].style.width = `${Math.max(0, o.hp / o.max * 100)}%`;
  },
  setCombo(n) {
    if (n < 2) { this.e['combo'].classList.add('hidden'); return; }
    this.e['combo'].classList.remove('hidden');
    this.e['combo'].textContent = 'x' + n;
    this.e['combo'].classList.remove('pop');
    void this.e['combo'].offsetWidth;
    this.e['combo'].classList.add('pop');
  },
  setScore(n) { this.e['score-box'].textContent = 'SCORE ' + n; },
  setScoreVisible(v) { this.e['score-box'].classList.toggle('hidden', !v); },
  ticker(t) { this.e['ticker'].textContent = t; },

  ftext(p, text, color, size) {
    if (ftext.length > 18) { const o = ftext.shift(); o.el.remove(); }
    const el = document.createElement('div');
    el.textContent = text;
    el.style.color = color || '#f6ecd9';
    el.style.fontSize = (size || 18) + 'px';
    this.e['ftpool'].appendChild(el);
    ftext.push({ el, wp: { x: p.x, y: p.y, z: p.z }, t: 0, dur: 1.05, rise: 1.4 + Math.random() * 0.4 });
  },
  update(dt) {
    if (!cam) return;
    const w = window.innerWidth, h = window.innerHeight;
    for (let i = ftext.length - 1; i >= 0; i--) {
      const o = ftext[i];
      o.t += dt;
      if (o.t > o.dur) { o.el.remove(); ftext.splice(i, 1); continue; }
      const y = o.wp.y + (o.t / o.dur) * o.rise;
      tmpV.set(o.wp.x, y, o.wp.z);
      tmpV.project(cam);
      const x = (tmpV.x * 0.5 + 0.5) * w, yy = (-tmpV.y * 0.5 + 0.5) * h;
      const k = o.t / o.dur;
      o.el.style.transform = `translate(${x}px,${yy}px) translate(-50%,-50%) scale(${1 + k * 0.25})`;
      o.el.style.opacity = k < 0.7 ? 1 : (1 - k) / 0.3;
    }
  },
  toast(t) {
    const el = document.createElement('div');
    el.textContent = t;
    this.e['toasts'].appendChild(el);
    setTimeout(() => { el.style.opacity = '0'; el.style.transition = 'opacity .4s'; setTimeout(() => el.remove(), 420); }, 2000);
  },
  prompt(key, text) {
    if (this.e['prompts'].querySelector('#pr-' + key)) return;
    const el = document.createElement('div');
    el.id = 'pr-' + key;
    el.textContent = text;
    this.e['prompts'].appendChild(el);
  },
  hidePrompt(key) {
    const el = this.e['prompts'].querySelector('#pr-' + key);
    if (el) el.remove();
  },
  flashHurt() {
    const v = this.e['vig'];
    v.style.opacity = '1';
    clearTimeout(this._vt);
    this._vt = setTimeout(() => { if (!v.classList.contains('low')) v.style.opacity = '0'; else v.style.opacity = ''; }, 180);
  },

  banner(main, sub, hold) {
    return new Promise(res => {
      const b = this.e['banner'];
      this.e['banner-main'].textContent = main;
      this.e['banner-sub'].textContent = sub || '';
      this.e['banner-main'].style.animation = 'none';
      this.e['banner-sub'].style.animation = 'none';
      void b.offsetWidth;
      this.e['banner-main'].style.animation = '';
      this.e['banner-sub'].style.animation = '';
      b.classList.remove('hidden');
      audio.fanfare();
      setTimeout(() => { b.classList.add('hidden'); res(); }, hold || 1500);
    });
  },
  card(o) {
    return new Promise(res => {
      this.cardRes = res;
      this.e['card-stage'].textContent = o.stage;
      this.e['card-title'].textContent = o.title;
      this.e['card-sub'].textContent = o.sub;
      this.e['card-tip'].textContent = o.tip;
      this.show('card');
      audio.select();
    });
  },

  dialogue(lines) {
    return new Promise(res => {
      dlg.active = true; dlg.lines = lines; dlg.idx = 0; dlg.res = res;
      this.show('dlg');
      this.renderLine();
    });
  },
  renderLine() {
    const line = dlg.lines[dlg.idx];
    const who = WHO[line.who] || WHO.SOUL;
    const hint = this.e['dlg-hint'];
    hint.textContent = 'tap to continue ▸';
    if (who.narr) {
      this.e['dlg-head'].style.display = 'none';
      this.e['dlg-text'].innerHTML = `<span class="narr">— ${escapeHtml(line.text)} —</span>`;
      dlg.shown = line.text.length;
      dlg.typing = false;
      hint.style.opacity = '1';
      return;
    }
    this.e['dlg-head'].style.display = '';
    this.e['dlg-ava'].textContent = who.glyph;
    this.e['dlg-name'].textContent = who.name;
    this.e['dlg-name'].style.color = who.color;
    dlg.shown = 0;
    dlg.typing = true;
    this.e['dlg-text'].innerHTML = '';
    hint.style.opacity = '0.25';
    const wrapOpen = who.thought ? '<span class="thought">' : '';
    const wrapClose = who.thought ? '</span>' : '';
    const full = line.text;
    clearInterval(dlg.timer);
    dlg.timer = setInterval(() => {
      dlg.shown += 2;
      if (dlg.shown % 6 === 0) audio.tickText();
      this.e['dlg-text'].innerHTML = wrapOpen + escapeHtml(full.slice(0, dlg.shown)) + '<span style="opacity:.4">▌</span>' + wrapClose;
      if (dlg.shown >= full.length) {
        clearInterval(dlg.timer);
        dlg.typing = false;
        this.e['dlg-text'].innerHTML = wrapOpen + escapeHtml(full) + wrapClose;
        hint.style.opacity = '1';
      }
    }, 30);
  },
  advanceDialogue() {
    if (!dlg.active) return;
    if (dlg.typing) {
      clearInterval(dlg.timer);
      dlg.typing = false;
      const line = dlg.lines[dlg.idx];
      const who = WHO[line.who] || WHO.SOUL;
      const wrapOpen = who.thought ? '<span class="thought">' : '';
      const wrapClose = who.thought ? '</span>' : '';
      this.e['dlg-text'].innerHTML = wrapOpen + escapeHtml(line.text) + wrapClose;
      hint.style.opacity = '1';
      return;
    }
    audio.blip();
    dlg.idx++;
    if (dlg.idx >= dlg.lines.length) this.endDialogue();
    else this.renderLine();
  },
  endDialogue() {
    if (!dlg.active) return;
    clearInterval(dlg.timer);
    dlg.active = false;
    this.hide('dlg');
    const r = dlg.res; dlg.res = null;
    if (r) r();
  },

  gameover(o) {
    return new Promise(res => {
      this.e['over-title'].textContent = o.title;
      this.e['over-sub'].textContent = o.sub;
      const btns = this.e['over-btns'];
      btns.innerHTML = '';
      const mk = (label, cls, fn) => {
        const b = document.createElement('button');
        b.className = 'mbtn ' + cls;
        b.textContent = label;
        b.onclick = () => { audio.select(); this.hide('scr-over'); res(); fn(); };
        btns.appendChild(b);
      };
      if (o.mode === 'boss') {
        mk('RETRY BOSS', '', () => cbs.retryBoss && cbs.retryBoss());
        mk('QUIT TO TITLE', 'ghost', () => cbs.quit && cbs.quit());
      } else if (o.mode === 'overtime') {
        mk('TRY AGAIN', '', () => cbs.overtime && cbs.overtime());
        mk('QUIT TO TITLE', 'ghost', () => cbs.quit && cbs.quit());
      } else {
        mk('RETRY STAGE', '', () => cbs.retry && cbs.retry());
        mk('QUIT TO TITLE', 'ghost', () => cbs.quit && cbs.quit());
      }
      this.showOnly('scr-over');
      audio.roar();
    });
  },
  stats(o) {
    return new Promise(res => {
      const list = this.e['stats-list'];
      list.innerHTML = '';
      o.lines.forEach(([k, v]) => {
        const d = document.createElement('div');
        const a = document.createElement('span'); a.textContent = k;
        const b = document.createElement('span'); b.textContent = v;
        d.appendChild(a); d.appendChild(b);
        list.appendChild(d);
      });
      const cr = document.createElement('div');
      cr.className = 'mini-credits';
      cr.innerHTML = CREDITS_HTML;
      list.appendChild(cr);
      const btns = this.e['stats-btns'];
      btns.innerHTML = '';
      const mk = (label, cls, fn) => {
        const b = document.createElement('button');
        b.className = 'mbtn ' + cls;
        b.textContent = label;
        b.onclick = () => { audio.select(); this.hide('scr-stats'); res(); fn(); };
        btns.appendChild(b);
      };
      if (o.overtime) mk('OVERTIME MODE — NO QUOTA, NO MERCY', '', () => cbs.overtime && cbs.overtime());
      mk('BACK TO TITLE', 'ghost', () => cbs.quit && cbs.quit());
      this.showOnly('scr-stats');
      audio.fanfare();
    });
  },
  joystick: {
    show(x, y) { const b = UI.e['joy-base']; b.style.left = x + 'px'; b.style.top = y + 'px'; b.classList.remove('hidden'); },
    move(x, y) { UI.e['joy-knob'].style.transform = `translate(calc(-50% + ${x}px), calc(-50% + ${y}px))`; },
    hide() { UI.e['joy-base'].classList.add('hidden'); UI.e['joy-knob'].style.transform = 'translate(-50%,-50%)'; }
  }
};
function escapeHtml(s) { return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;'); }
const CREDITS_HTML = `
<div>Directed by: <b>The Algorithm</b></div>
<div>Souls provided by: <b>You</b></div>
<div>Stunts: <b>One (1) Roomba, unlicensed</b></div>
<div>Catering: <b>Raisins (again)</b></div>
<div>Special thanks: <b>Beth, for believing in quotas</b></div>
<div style="margin-top:8px;font-style:italic">No souls were harmed. Several were bonked.</div>
<div style="font-style:italic">The Backlog was real. The Backlog is you. Goodnight.</div>`;

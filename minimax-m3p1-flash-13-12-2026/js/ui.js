import { STORY, NAMES, CHOICES } from './story.js';
import { drawPortrait } from './portraits.js';

const $ = (id) => document.getElementById(id);
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

export class UI {
  constructor(game) {
    this.game = game;
    this.dlg = $('dialogue');
    this.dlgText = $('dlgText');
    this.dlgName = $('dlgName');
    this.portrait = $('portrait');
    this.pctx = this.portrait.getContext('2d');
    this.queue = [];
    this.line = null;
    this.typed = 0;
    this.full = '';
    this.onDone = null;
    this.speed = 46;           // chars per second
    this.portraitT = 0;
    this.active = false;
    this.lastBlip = 0;
    this.hud = $('hud');
    this.statRow = $('statRow');
    this._statCache = '';

    // clicking the dialogue advances it
    this.dlg.addEventListener('pointerdown', (e) => { e.stopPropagation(); this._advance(); });

    // skip button
    const skip = document.createElement('button');
    skip.id = 'dlgSkip';
    skip.textContent = 'SKIP ▶▶';
    skip.addEventListener('pointerdown', (e) => {
      e.stopPropagation();
      this.queue = [];
      this._next();
    });
    this.dlg.appendChild(skip);
  }

  /** jump to the end of the current dialogue */
  skipAll() {
    this.queue = [];
    this._next();
  }

  /* ----------------------------- HUD ----------------------------- */
  showHud(v) { this.hud.classList.toggle('hidden', !v); }

  setChapterTag(t) { $('chapterTag').textContent = t; }
  setObjective(t) { $('objective').textContent = t; }

  setStats(stats) {
    const key = JSON.stringify(stats);
    if (key === this._statCache) return;
    this._statCache = key;
    this.statRow.innerHTML = '';
    for (const s of stats) {
      const d = document.createElement('div');
      d.className = 'stat ' + (s.type || '');
      if (s.max !== undefined) {
        d.innerHTML = `<span class="ic">${s.icon || ''}</span><div class="bar"><i style="width:${Math.max(0, Math.min(100, (s.value / s.max) * 100))}%"></i></div>`;
      } else {
        d.innerHTML = `<span class="ic">${s.icon || ''}</span><span>${s.value}</span>`;
      }
      this.statRow.appendChild(d);
    }
  }

  setCombo(n) {
    const w = $('comboWrap');
    if (n > 1) { w.classList.remove('hidden'); w.classList.add('show'); $('comboNum').textContent = n; }
    else { w.classList.remove('show'); }
  }

  showBoss(name) {
    $('bossBar').classList.remove('hidden');
    $('bossName').textContent = name;
    $('bossFill').style.width = '100%';
  }
  setBossHp(pct) { $('bossFill').style.width = Math.max(0, Math.min(100, pct)) + '%'; }
  hideBoss() { $('bossBar').classList.add('hidden'); }

  flash(alpha = 0.8, color = '#fff') {
    const f = $('flash');
    f.style.background = color;
    f.classList.add('on');
    setTimeout(() => { f.classList.remove('on'); f.style.opacity = '0'; }, 40);
    void alpha;
  }

  /* --------------------------- TRANSITION --------------------------- */
  transition(kicker, title, sub, dur = 2600) {
    const t = $('transition');
    $('transKicker').textContent = kicker;
    $('transTitle').textContent = title;
    $('transSub').textContent = sub || '';
    const bar = $('transBar').querySelector('i');
    bar.style.animation = 'none'; void bar.offsetWidth; bar.style.animation = `fill ${dur - 300}ms ease-out forwards`;
    t.classList.remove('hidden');
    const inner = t.querySelector('.trans-inner');
    inner.style.animation = 'none'; void inner.offsetWidth; inner.style.animation = `tcard ${dur}ms ease-out both`;
    return wait(dur).then(() => {
      t.classList.add('hidden');
    });
  }

  /* --------------------------- DIALOGUE --------------------------- */
  say(lines, onDone) {
    this.queue = lines.slice();
    this.onDone = onDone || null;
    this.active = true;
    this.dlg.classList.remove('hidden');
    this.dlg.classList.remove('tap');
    this._next();
  }

  _next() {
    if (!this.queue.length) {
      this.active = false;
      this.dlg.classList.add('hidden');
      const cb = this.onDone; this.onDone = null;
      if (cb) cb();
      return;
    }
    const l = this.queue.shift();
    this.line = l;
    this.full = l.text;
    this.typed = 0;
    this.dlgName.textContent = NAMES[l.who] || l.who.toUpperCase();
    this.dlgText.textContent = '';
    this.portraitWho = l.who;
    this.portraitExpr = l.expr || 'neutral';
    this._drawP();
  }

  _advance() {
    if (!this.active) return;
    if (this.typed < this.full.length) {
      this.typed = this.full.length;
      this.dlgText.textContent = this.full;
    } else {
      this.game.audio?.sfx('blip');
      this._next();
    }
  }

  /** used by the main loop so dialogue can be advanced with game input */
  handleInput(input) {
    if (!this.active) return false;
    if (input.pressedRaw('action') || input.pressedRaw('jump') || input.pressedRaw('interact')) {
      this._advance();
      return true;
    }
    return false;
  }

  _drawP() {
    drawPortrait(this.pctx, this.portraitWho, this.portraitT, this.portraitExpr);
  }

  update(dt) {
    this.portraitT += dt;
    if (this.active && this.line) {
      if (this.typed < this.full.length) {
        this.typed = Math.min(this.full.length, this.typed + this.speed * dt);
        const n = Math.floor(this.typed);
        this.dlgText.textContent = this.full.slice(0, n);
        if (n - this.lastBlip > 2) {
          this.lastBlip = n;
          this.game.audio?.sfx('blip');
        }
      } else if (!this.dlg.classList.contains('tap')) {
        this.dlg.classList.add('tap');
      }
      if (this.portraitT % 0.1 < dt) this._drawP();
    }
  }

  /* ---------------------------- CHOICES ---------------------------- */
  showChoice(list, onPick) {
    const wrap = $('choice');
    const box = $('choiceList');
    box.innerHTML = '';
    list.forEach((c, i) => {
      const b = document.createElement('div');
      b.className = 'choice';
      b.innerHTML = `<div class="key">${i + 1}</div><div class="t">${c.t}</div><span class="d">${c.d}</span>`;
      b.addEventListener('click', () => {
        wrap.classList.add('hidden');
        this.game.audio?.sfx('confirm');
        onPick(c);
      });
      box.appendChild(b);
    });
    $('choiceTitle').textContent = 'CHOOSE YOUR CANON';
    $('choiceSub').textContent = 'The build is waiting. It has been waiting since the bench.';
    wrap.classList.remove('hidden');
  }

  /* ------------------------ ENDINGS GALLERY ------------------------ */
  showEndings(found) {
    const list = $('endingsList');
    list.innerHTML = '';
    const order = ['accept', 'villain', 'free', 'debug'];
    const names = {
      accept: ['ENDING 1 — CANON', 'You become the hero. Forever. Quietly.'],
      villain: ['ENDING 2 — THE LAST ONE STANDING', 'You seize the build and become the final boss.'],
      free: ['ENDING 3 — SOFT LAUNCH', 'You delete every script and let the cast improvise.'],
      debug: ['ENDING 4 — COMMENT OUT', 'You remove yourself. Someone else carries the camera.'],
    };
    for (const k of order) {
      const has = !!found[k];
      const d = document.createElement('div');
      d.className = 'choice' + (has ? '' : ' locked');
      d.innerHTML = has
        ? `<div class="key">✓</div><div class="t">${names[k][0]}</div><span class="d">${names[k][1]}</span>`
        : `<div class="key">?</div><div class="t">ENDING ? — LOCKED</div><span class="d">Not yet discovered. Be less decisive next time.</span>`;
      list.appendChild(d);
    }
    $('endings').classList.remove('hidden');
  }

  /* --------------------------- ENDING ---------------------------- */
  showEnding(ending, stats) {
    const e = $('ending');
    $('endingKicker').textContent = ending.tag;
    $('endingTitle').textContent = ending.title;
    $('endingBody').textContent = ending.body;
    const sb = $('statsBox');
    sb.innerHTML = '';
    for (const s of stats) {
      const d = document.createElement('div');
      d.innerHTML = `<b>${s.v}</b><span>${s.k}</span>`;
      sb.appendChild(d);
    }
    e.classList.remove('hidden');
  }

  showCredits() {
    const box = $('creditScroll');
    box.innerHTML = '';
    for (const row of STORY.credits) {
      if (row[0] === 'h') {
        const h = document.createElement('h3'); h.textContent = row[1]; box.appendChild(h);
      } else {
        const d = document.createElement('div'); d.className = 'crow';
        d.innerHTML = `<span>${row[1]}</span><span>${row[2] || ''}</span>`;
        box.appendChild(d);
      }
    }
    $('credits').classList.remove('hidden');
  }

  toast(text, ms = 1800) {    let el = $('toast');
    if (!el) {
      el = document.createElement('div');
      el.id = 'toast';
      el.style.cssText = 'position:absolute;left:50%;top:16%;transform:translateX(-50%);z-index:22;background:rgba(10,8,22,.92);border:1px solid rgba(120,110,190,.45);border-radius:10px;padding:10px 18px;font-size:14px;letter-spacing:.05em;color:#e9e6ff;transition:opacity .3s;pointer-events:none';
      document.getElementById('stage').appendChild(el);
    }
    el.textContent = text;
    el.style.opacity = '1';
    clearTimeout(this._toastT);
    this._toastT = setTimeout(() => { el.style.opacity = '0'; }, ms);
  }

  /* ------------------------- big centre banner ------------------------- */
  banner(title, sub = '') {
    let el = $('banner');
    if (!el) {
      el = document.createElement('div');
      el.id = 'banner';
      el.style.cssText = 'position:absolute;left:50%;top:34%;transform:translate(-50%,-50%);z-index:20;text-align:center;pointer-events:none;opacity:0;transition:opacity .25s';
      el.innerHTML = '<div class="b-main"></div><div class="b-sub"></div>';
      document.getElementById('stage').appendChild(el);
    }
    el.querySelector('.b-main').textContent = title;
    el.querySelector('.b-sub').textContent = sub;
    el.style.opacity = '1';
    el.style.animation = 'none';
    void el.offsetWidth;
    el.style.animation = 'bnr 2.2s ease-out forwards';
  }

  /* ------------------------------- lyrics ------------------------------- */
  showLyrics(v) {
    const el = $('lyricBar');
    if (el) el.classList.toggle('hidden', !v);
  }

  showTouch(v) {
    const el = $('touch');
    if (!el) return;
    const touch = this.game.input?.isTouch;
    el.classList.toggle('hidden', !v || !touch);
  }

  showPads(v) {
    const el = $('rhythmPads');
    if (el) el.classList.toggle('hidden', !v);
  }

  setLyric(text, parts, activeStart) {
    const el = $('lyricText');
    if (!el) return;
    if (!text) { el.innerHTML = ''; return; }
    let html = '';
    for (const p of parts) {
      const slice = text.slice(p.start, p.end);
      html += (p.start === activeStart) ? `<span class="syl">${slice}</span>` : slice;
    }
    el.innerHTML = html;
  }

  /* --------------------------- rhythm judge text --------------------------- */
  popLane(lane, text) {
    let el = $('judgeText');
    if (!el) {
      el = document.createElement('div');
      el.id = 'judgeText';
      el.style.cssText = 'position:absolute;z-index:18;pointer-events:none;font-family:Bungee,sans-serif;font-size:20px;letter-spacing:.08em;text-shadow:0 0 18px currentColor;transition:opacity .18s,transform .18s';
      document.getElementById('stage').appendChild(el);
    }
    const x = 50 + (lane - 1) * 24;
    el.style.left = x + '%';
    el.style.top = '62%';
    el.style.color = text === 'MISS' ? '#ff4d6d' : text === 'PERFECT' ? '#ffc23d' : '#8dff5a';
    el.textContent = text;
    el.style.opacity = '1';
    el.style.transform = 'translate(-50%,-50%) scale(1.15)';
    clearTimeout(this._judgeT);
    this._judgeT = setTimeout(() => {
      el.style.opacity = '0';
      el.style.transform = 'translate(-50%,-50%) scale(0.9)';
    }, 420);
  }
}

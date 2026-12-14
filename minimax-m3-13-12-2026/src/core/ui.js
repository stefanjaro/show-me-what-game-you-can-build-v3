/* ============================================================
   UI layer: dialogue, narration, HUD, cards, screens
   ============================================================ */
import { clamp, fmtNum, textTexture } from './util.js';

const $ = (id) => document.getElementById(id);

export class UI {
  constructor(input) {
    this.input = input;
    this.busy = false;
    this._queue = [];
    this._running = false;

    this.el = {
      hud: $('hud'),
      chapterTag: $('chapter-tag'),
      objective: $('objective'),
      objBar: $('objective-bar').firstElementChild,
      score: $('score'),
      combo: $('combo'),
      comboX: $('combo-x'),
      hpWrap: $('hp-wrap'),
      hpPips: $('hp-pips'),
      timerWrap: $('timer-wrap'),
      timer: $('timer'),
      toasts: $('toasts'),
      radio: $('radio'),
      card: $('chapter-card'),
      cardNum: document.querySelector('#chapter-card .cc-num'),
      cardTitle: document.querySelector('#chapter-card .cc-title'),
      cardSub: document.querySelector('#chapter-card .cc-sub'),
      dlg: $('dialogue'),
      dlgName: $('dlg-name'),
      dlgText: $('dlg-text'),
      dlgMore: $('dlg-more'),
      choices: $('choices'),
      narrate: $('narrate'),
      narrateText: $('narrate-text'),
      death: $('death-screen'),
      deathTitle: $('death-title'),
      deathSub: $('death-sub'),
      end: $('end-screen'),
      endTitle: $('end-title'),
      endSub: $('end-sub'),
      endStats: $('end-stats'),
      endRank: $('end-rank'),
      pause: $('pause-screen'),
      touch: $('touch'),
    };

    this._advanceHandlers = [];
    document.addEventListener('pointerdown', (e) => this._onPointerDown(e), true);
    addEventListener('keydown', (e) => {
      if (e.code === 'Space' || e.code === 'Enter' || e.code === 'KeyE') {
        if (!this._advancer) return;
        e.preventDefault();
        this._advance();
      }
    });
  }

  _onPointerDown(e) {
    if (!this._advancer) return;
    if (this.el.choices.childElementCount > 0) return;
    if (e.target.closest('button')) return;
    this._advance();
  }

  _advance() {
    if (this._advancer) { this._advancer(); }
  }

  /** cancel any pending dialogue (chapter skip / quit) */
  cancelPending() {
    this._queue.length = 0;
    this._force = true;
    if (this._advancer) this._advance();
  }

  /* ---------------- queue ---------------- */
  _push(job) {
    return new Promise((resolve) => {
      this._queue.push({ job, resolve });
      if (!this._running) this._runQueue();
    });
  }

  _setTouchDim(on) {
    if (this.el.touch) this.el.touch.classList.toggle('dlg', on);
  }

  async _runQueue() {
    this._running = true;
    while (this._queue.length) {
      const { job, resolve } = this._queue.shift();
      await job();
      resolve();
    }
    this._running = false;
  }

  _suppress() {
    if (!this.input) return;
    this.input.suppress = true;
    clearTimeout(this._supT);
    this._supT = setTimeout(() => { this.input.suppress = false; }, 160);
  }

  /* ---------------- dialogue ---------------- */
  say(speaker, text, opts = {}) {
    return this._push(async () => {
      const e = this.el;
      e.dlg.classList.remove('hidden');
      e.choices.innerHTML = '';
      e.narrate.classList.add('hidden');
      this._setTouchDim(true);
      e.dlgName.textContent = speaker;
      const avatar = e.dlg.querySelector('.dlg-avatar');
      avatar.style.background = `radial-gradient(circle at 35% 30%, #fff, ${opts.color || '#ff2e88'})`;
      avatar.style.boxShadow = `0 0 12px ${opts.color || '#ff2e88'}`;
      e.dlgName.style.color = opts.color || '#ff2e88';
      await this._typewrite(e.dlgText, text);
      await this._waitAdvance();
      e.dlg.classList.add('hidden');
      this._setTouchDim(false);
      this.busy = false;
    });
  }

  narrate(text, opts = {}) {
    return this._push(async () => {
      const e = this.el;
      e.dlg.classList.add('hidden');
      this._setTouchDim(true);
      e.narrate.classList.remove('hidden');
      e.narrateText.innerHTML = '';
      await this._typewrite(e.narrateText, text, opts.speed ?? 28);
      await this._waitAdvance();
      e.narrate.classList.add('hidden');
      this._setTouchDim(false);
      this.busy = false;
    });
  }

  ask(speaker, text, choices, opts = {}) {
    return this._push(async () => {
      const e = this.el;
      e.dlg.classList.remove('hidden');
      e.choices.innerHTML = '';
      e.narrate.classList.add('hidden');
      this._setTouchDim(true);
      e.dlgName.textContent = speaker;
      e.dlgName.style.color = opts.color || '#ff2e88';
      await this._typewrite(e.dlgText, text);
      const answer = await new Promise((resolve) => {
        choices.forEach((c, i) => {
          const b = document.createElement('button');
          b.className = 'choice';
          b.innerHTML = `<span class="num">${i + 1}.</span>${c.label}${c.hint ? `<span class="hint">${c.hint}</span>` : ''}`;
          b.addEventListener('click', () => {
            this._suppress();
            e.choices.innerHTML = '';
            resolve(c.value ?? i);
          });
          e.choices.appendChild(b);
        });
        const key = (ev) => {
          if (ev.code === 'Digit1' || ev.code === 'Numpad1') { e.choices.innerHTML = ''; removeEventListener('keydown', key); resolve(choices[0].value ?? 0); }
          if (ev.code === 'Digit2' || ev.code === 'Numpad2') { e.choices.innerHTML = ''; removeEventListener('keydown', key); resolve(choices[1].value ?? 1); }
          if (ev.code === 'Digit3' || ev.code === 'Numpad3') { e.choices.innerHTML = ''; removeEventListener('keydown', key); resolve(choices[2].value ?? 2); }
        };
        addEventListener('keydown', key);
      });
      e.dlg.classList.add('hidden');
      this._setTouchDim(false);
      this.busy = false;
      return answer;
    });
  }

  _typewrite(el, text, speed = 45) {
    this.busy = true;
    el.innerHTML = '';
    return new Promise((resolve) => {
      let i = 0;
      let done = false;
      const finish = () => {
        if (done) return;
        done = true;
        el.innerHTML = this._fmt(text);
        this.el.dlgMore.classList.remove('hidden');
        resolve();
      };
      this._advancer = () => {
        if (!done) { finish(); }
      };
      const step = () => {
        if (done) return;
        // reveal a few chars per frame based on speed
        const chunk = Math.max(1, Math.round(speed / 60));
        i = Math.min(text.length, i + chunk);
        el.innerHTML = this._fmt(text.slice(0, i));
        if (i % 3 === 0) this._tick?.();
        if (i >= text.length) { finish(); return; }
        requestAnimationFrame(step);
      };
      requestAnimationFrame(step);
    });
  }

  _fmt(text) {
    return text.replace(/\n/g, '<br>');
  }

  _waitAdvance() {
    this.busy = true;
    this.el.dlgMore.classList.remove('hidden');
    return new Promise((resolve) => {
      this._advancer = () => {
        this._advancer = null;
        this._suppress();
        this.el.dlgMore.classList.add('hidden');
        resolve();
      };
      if (this._force) { this._force = false; this._advancer(); }
    });
  }

  /* ---------------- chapter card ---------------- */
  chapterCard(num, title, sub, dur = 2300) {
    const e = this.el;
    e.cardNum.textContent = num;
    e.cardTitle.textContent = title;
    e.cardSub.textContent = sub || '';
    e.card.classList.remove('hidden', 'out');
    // restart animation
    e.cardTitle.style.animation = 'none';
    void e.cardTitle.offsetWidth;
    e.cardTitle.style.animation = '';
    return new Promise((res) => {
      setTimeout(() => {
        e.card.classList.add('out');
        setTimeout(() => { e.card.classList.add('hidden'); e.card.classList.remove('out'); res(); }, 460);
      }, dur);
    });
  }

  /* ---------------- HUD ---------------- */
  showHUD(v = true) { this.el.hud.classList.toggle('hidden', !v); }
  setChapter(tag) { this.el.chapterTag.textContent = tag; }
  setObjective(t) { this.el.objective.textContent = t; }
  setProgress(p) { this.el.objBar.style.width = `${clamp(p, 0, 1) * 100}%`; }
  setScore(n) {
    this.el.score.textContent = fmtNum(n);
  }
  setCombo(c) {
    if (c > 1) {
      this.el.combo.classList.remove('hidden');
      this.el.comboX.textContent = `x${c}`;
    } else {
      this.el.combo.classList.add('hidden');
    }
  }
  setHP(cur, max) {
    const e = this.el;
    e.hpWrap.classList.remove('hidden');
    if (e.hpPips.childElementCount !== max) {
      e.hpPips.innerHTML = '';
      for (let i = 0; i < max; i++) {
        const d = document.createElement('div');
        d.className = 'pip';
        e.hpPips.appendChild(d);
      }
    }
    [...e.hpPips.children].forEach((p, i) => p.classList.toggle('off', i >= cur));
  }
  hideHP() { this.el.hpWrap.classList.add('hidden'); }
  setTimer(sec) {
    this.el.timerWrap.classList.remove('hidden');
    this.el.timer.textContent = sec.toFixed(1);
    this.el.timer.classList.toggle('crit', sec < 5);
  }
  hideTimer() { this.el.timerWrap.classList.add('hidden'); }

  toast(text, color = '#ffffff') {
    const t = document.createElement('div');
    t.className = 'toast';
    t.textContent = text;
    t.style.color = color;
    t.style.borderColor = color + '66';
    this.el.toasts.appendChild(t);
    setTimeout(() => t.remove(), 2000);
  }

  /** non-blocking radio chatter during gameplay */
  radio(who, text, color = '#26e6ff', dur = 5600) {
    const box = document.createElement('div');
    box.className = 'radio-line';
    box.innerHTML = `<span class="radio-who" style="color:${color}">${who}</span><span class="radio-text">${text}</span>`;
    this.el.radio.appendChild(box);
    while (this.el.radio.childElementCount > 2) this.el.radio.firstChild.remove();
    setTimeout(() => {
      box.classList.add('out');
      setTimeout(() => box.remove(), 420);
    }, dur);
  }
  clearRadio() { this.el.radio.innerHTML = ''; }

  /* ---------------- screens ---------------- */
  showDeath(title, sub) {
    this.el.deathTitle.textContent = title;
    this.el.deathSub.textContent = sub;
    this.el.death.classList.remove('hidden');
  }
  hideDeath() { this.el.death.classList.add('hidden'); }

  showEnd({ title, sub, stats, rank }) {
    this.el.endTitle.textContent = title;
    this.el.endSub.textContent = sub || '';
    this.el.endStats.innerHTML = '';
    for (const s of stats) {
      const d = document.createElement('div');
      d.className = 'stat';
      d.innerHTML = `<div class="v">${s.v}</div><div class="k">${s.k}</div>`;
      this.el.endStats.appendChild(d);
    }
    this.el.endRank.innerHTML = rank ? `<div class="rk">${rank}</div>` : '';
    this.el.end.classList.remove('hidden');
  }
  hideEnd() { this.el.end.classList.add('hidden'); }

  showPause(v) { this.el.pause.classList.toggle('hidden', !v); }
  showTouch(v) { this.el.touch.classList.toggle('hidden', !v); }
}

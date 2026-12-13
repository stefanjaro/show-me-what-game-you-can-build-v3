import { clamp } from './util.js';

const SPEAKER_COLORS = {
  BARB: '#7cf5d0',
  GARY: '#ffe27a',
  'THE VOID': '#ff7bc6',
  CLERK: '#b9a0ff',
  NARRATOR: '#cbbbe6',
  YOU: '#7cf5d0',
};

const HEART_SVG = '<svg viewBox="0 0 24 24"><path d="M12 21s-8.5-5.6-8.5-11A4.8 4.8 0 0 1 12 6.6 4.8 4.8 0 0 1 20.5 10c0 5.4-8.5 11-8.5 11z" stroke-width="1.6"/></svg>';

export class UI {
  constructor(audio) {
    this.audio = audio;
    this.el = {
      hud: document.getElementById('hud'),
      hearts: document.getElementById('hearts'),
      scoreWrap: document.getElementById('score-wrap'),
      score: document.getElementById('score'),
      combo: document.getElementById('combo'),
      objective: document.getElementById('objective'),
      bossbar: document.getElementById('bossbar'),
      bossfill: document.getElementById('bossbar-fill'),
      bosslabel: document.getElementById('bossbar-label'),
      bark: document.getElementById('bark'),
      dialogue: document.getElementById('dialogue'),
      dlgSpeaker: document.getElementById('dlg-speaker'),
      dlgText: document.getElementById('dlg-text'),
      dlgHint: document.getElementById('dlg-hint'),
      title: document.getElementById('title-screen'),
      pause: document.getElementById('pause-screen'),
      gameover: document.getElementById('gameover-screen'),
      gameoverTitle: document.getElementById('gameover-title'),
      gameoverLine: document.getElementById('gameover-line'),
      credits: document.getElementById('credits-screen'),
      creditsLines: document.getElementById('credits-lines'),
      banner: document.getElementById('act-banner'),
      bannerKicker: document.getElementById('act-banner-kicker'),
      bannerTitle: document.getElementById('act-banner-title'),
      flash: document.getElementById('flash'),
      toast: document.getElementById('toast'),
      muteBtn: document.getElementById('mute-btn'),
    };
    this.blocking = false;
    this.dlg = null;
    this.barkQueue = [];
    this.barkTimer = null;
    this.maxHearts = 3;
    this.keyHandler = (e) => {
      if (!this.dlgLines) return;
      if (e.code === 'Space' || e.code === 'Enter') {
        e.preventDefault();
        this.advanceDialogue();
      }
    };
    window.addEventListener('keydown', this.keyHandler);
    this.el.dialogue.addEventListener('click', () => this.advanceDialogue());
    this.buildHearts(this.maxHearts);
  }

  buildHearts(n) {
    this.el.hearts.innerHTML = '';
    for (let i = 0; i < n; i++) {
      const d = document.createElement('div');
      d.className = 'heart full';
      d.innerHTML = HEART_SVG;
      this.el.hearts.appendChild(d);
    }
  }

  setHearts(n) {
    const kids = [...this.el.hearts.children];
    kids.forEach((k, i) => {
      const full = i < n;
      const was = k.classList.contains('full');
      k.classList.toggle('full', full);
      k.classList.toggle('empty', !full);
      k.classList.toggle('lost', !full);
      if (was && !full) {
        k.classList.remove('pop');
        void k.offsetWidth;
        k.classList.add('pop');
      }
    });
  }

  gainHeartFx() {
    const kids = [...this.el.hearts.children];
    kids.forEach((k) => { k.classList.remove('pop'); void k.offsetWidth; k.classList.add('pop'); });
  }

  setScore(n) { this.el.score.textContent = n; }
  setCombo(t) { this.el.combo.textContent = t || ''; }
  showScore(v) { this.el.scoreWrap.classList.toggle('hidden', !v); }

  setObjective(text) {
    if (!text) { this.el.objective.classList.add('hidden'); return; }
    this.el.objective.classList.remove('hidden');
    this.el.objective.textContent = text;
  }

  setBoss(progress, label) {
    this.el.bossbar.classList.remove('hidden');
    this.el.bossfill.style.width = `${clamp(progress, 0, 1) * 100}%`;
    if (label) this.el.bosslabel.textContent = label;
  }

  hideBoss() { this.el.bossbar.classList.add('hidden'); }

  bark(who, text, duration = 3.4) {
    this.barkQueue.push({ who, text, duration });
    if (!this.barkTimer) this.nextBark();
  }

  nextBark() {
    const b = this.barkQueue.shift();
    if (!b) { this.barkTimer = null; return; }
    const el = this.el.bark;
    el.innerHTML = `<b>${b.who}</b> &nbsp;${b.text}`;
    el.classList.remove('hidden');
    el.style.animation = 'none';
    void el.offsetWidth;
    el.style.animation = '';
    this.barkTimer = setTimeout(() => {
      el.classList.add('hidden');
      this.barkTimer = null;
      this.nextBark();
    }, b.duration * 1000);
  }

  clearBarks() {
    this.barkQueue.length = 0;
    if (this.barkTimer) clearTimeout(this.barkTimer);
    this.barkTimer = null;
    this.el.bark.classList.add('hidden');
  }

  showHUD(v) {
    this.el.hud.classList.toggle('hidden', !v);
    if (!v) {
      const hint = document.getElementById('controls-hint');
      if (hint) hint.classList.add('hidden');
    }
  }

  controlsHint(text, duration = 5200) {
    let el = document.getElementById('controls-hint');
    if (!el) {
      el = document.createElement('div');
      el.id = 'controls-hint';
      document.getElementById('app').appendChild(el);
    }
    el.textContent = text;
    el.classList.remove('hidden', 'fading');
    void el.offsetWidth;
    clearTimeout(this._hintTimer);
    this._hintTimer = setTimeout(() => {
      el.classList.add('fading');
      setTimeout(() => el.classList.add('hidden'), 700);
    }, duration);
  }

  showTitle(v) { this.el.title.classList.toggle('hidden', !v); }

  banner(kicker, title, duration = 2400) {
    const b = this.el.banner;
    this.el.bannerKicker.textContent = kicker;
    this.el.bannerTitle.innerHTML = title;
    b.classList.remove('hidden', 'fade-out');
    b.style.animation = 'none';
    void b.offsetWidth;
    b.style.animation = '';
    clearTimeout(this._bannerTimer);
    this._bannerTimer = setTimeout(() => {
      b.classList.add('fade-out');
      setTimeout(() => b.classList.add('hidden'), 600);
    }, duration);
    return new Promise((res) => setTimeout(res, Math.min(duration, 1400)));
  }

  toast(text, color = '#7cf5d0') {
    const t = this.el.toast;
    t.textContent = text;
    t.style.color = color;
    t.classList.remove('hidden');
    t.style.animation = 'none';
    void t.offsetWidth;
    t.style.animation = '';
    clearTimeout(this._toastTimer);
    this._toastTimer = setTimeout(() => t.classList.add('hidden'), 950);
  }

  // ---------- Dialogue ----------
  dialogue(lines) {
    return new Promise((resolve) => {
      this.dlgResolve = resolve;
      this.dlgLines = lines;
      this.dlgIndex = -1;
      this.dlgTyping = false;
      this.blocking = true;
      if (this.audio.musicGain) this.audio.musicGain.gain.value = 0.25;
      this.el.dialogue.classList.remove('hidden');
      this.el.dlgHint.classList.remove('hidden');
      this.nextLine();
    });
  }

  nextLine() {
    this.dlgIndex++;
    if (this.dlgIndex >= this.dlgLines.length) {
      this.finishDialogue();
      return;
    }
    const line = typeof this.dlgLines[this.dlgIndex] === 'string'
      ? { who: 'NARRATOR', text: this.dlgLines[this.dlgIndex], cls: 'ghost' }
      : this.dlgLines[this.dlgIndex];
    const sp = this.el.dlgSpeaker;
    sp.textContent = line.who || 'NARRATOR';
    sp.style.background = SPEAKER_COLORS[line.who] || '#ffe27a';
    this.dlgFull = line.text;
    this.dlgShown = 0;
    this.dlgTyping = true;
    this.el.dlgText.textContent = '';
    this.el.dlgText.className = line.cls || '';
    clearTimeout(this._typeTimer);
    const typeNext = () => {
      if (!this.dlgTyping) return;
      const n = Math.min(this.dlgFull.length, this.dlgShown + 1);
      this.dlgShown = n;
      this.el.dlgText.textContent = this.dlgFull.slice(0, n);
      if (n >= this.dlgFull.length) {
        this.dlgTyping = false;
        return;
      }
      const ch = this.dlgFull[n - 1];
      const delay = '.!?'.includes(ch) ? 90 : ',;:'.includes(ch) ? 42 : 18;
      this._typeTimer = setTimeout(typeNext, delay);
    };
    typeNext();
  }

  advanceDialogue() {
    if (!this.dlgLines) return;
    if (this.dlgTyping) {
      this.dlgTyping = false;
      clearTimeout(this._typeTimer);
      this.el.dlgText.textContent = this.dlgFull;
      return;
    }
    this.nextLine();
  }

  finishDialogue() {
    if (this._minigameCleanup) {
      this._minigameCleanup();
      this._minigameCleanup = null;
    }
    this.el.dialogue.classList.add('hidden');
    this.dlgLines = null;
    this.dlgTyping = false;
    this.blocking = false;
    if (this.audio.musicGain) this.audio.musicGain.gain.value = 0.55;
    const r = this.dlgResolve;
    this.dlgResolve = null;
    if (r) r();
  }

  choice(prompt, options) {
    return new Promise((resolve) => {
      this.blocking = true;
      this.el.dialogue.classList.remove('hidden');
      this.el.dlgHint.classList.add('hidden');
      this.el.dlgSpeaker.textContent = 'YOU';
      this.el.dlgSpeaker.style.background = SPEAKER_COLORS.YOU;
      this.el.dlgText.className = '';
      this.el.dlgText.textContent = prompt;
      const wrap = document.createElement('div');
      wrap.className = 'choice-wrap';
      options.forEach((opt, i) => {
        const b = document.createElement('button');
        b.className = 'choice-btn';
        b.textContent = opt;
        b.addEventListener('click', (e) => {
          e.stopPropagation();
          this.audio.play('click');
          this.el.dialogue.classList.add('hidden');
          this.blocking = false;
          resolve(i);
        });
        wrap.appendChild(b);
      });
      this.el.dlgText.appendChild(wrap);
      this.dlgLines = null;
    });
  }

  timingGame({ title = 'TIME IT', hint = 'Press when the ring meets the target.' } = {}) {
    return new Promise((resolve) => {
      this.blocking = true;
      const dlg = this.el.dialogue;
      dlg.classList.remove('hidden');
      this.el.dlgHint.classList.add('hidden');
      this.el.dlgSpeaker.textContent = 'DELIVERY';
      this.el.dlgSpeaker.style.background = SPEAKER_COLORS.GARY;
      this.el.dlgText.className = '';
      this.el.dlgText.innerHTML = `<div class="mini-title">${title}</div>
        <div class="timing-stage"><div class="timing-target"></div><div class="timing-ring"></div></div>
        <div class="mini-hint">${hint}</div>`;
      const ring = this.el.dlgText.querySelector('.timing-ring');
      const hintEl = this.el.dlgText.querySelector('.mini-hint');
      const dur = 1450;
      const start = performance.now();
      let done = false;
      const cleanup = () => {
        cancelAnimationFrame(this._timingRaf);
        window.removeEventListener('keydown', onKey);
        dlg.removeEventListener('click', onClick);
        if (this._minigameCleanup === cleanup) this._minigameCleanup = null;
      };
      this._minigameCleanup = cleanup;
      const finish = (acc) => {
        if (done) return;
        done = true;
        cleanup();
        const ok = acc >= 0.55;
        hintEl.textContent = ok ? 'NICE TOSS!' : acc >= 0.3 ? 'ALMOST HAD IT.' : 'THAT WAS A PRACTICE TOSS.';
        this.audio.play(ok ? 'success' : 'sad');
        setTimeout(() => {
          dlg.classList.add('hidden');
          this.blocking = false;
          resolve(acc);
        }, 700);
      };
      const tick = (now) => {
        if (done) return;
        const t = Math.min(1, (now - start) / dur);
        ring.style.transform = `translate(-50%, -50%) scale(${2.6 - t * 2.35})`;
        if (t >= 1) { finish(0); return; }
        this._timingRaf = requestAnimationFrame(tick);
      };
      const fire = () => {
        const m = ring.style.transform.match(/scale\(([\d.]+)\)/);
        const scale = m ? parseFloat(m[1]) : 2.6;
        finish(Math.max(0, 1 - Math.abs(scale - 1) / 0.45));
      };
      const onKey = (e) => {
        if (e.code === 'Space' || e.code === 'Enter') { e.preventDefault(); fire(); }
      };
      const onClick = () => fire();
      window.addEventListener('keydown', onKey);
      dlg.addEventListener('click', onClick);
      this._timingRaf = requestAnimationFrame(tick);
    });
  }

  mashGame({ title = 'BLOW', label = 'BLOW', target = 10, hint = 'Tap until the meter is full.' } = {}) {
    return new Promise((resolve) => {
      this.blocking = true;
      const dlg = this.el.dialogue;
      dlg.classList.remove('hidden');
      this.el.dlgHint.classList.add('hidden');
      this.el.dlgSpeaker.textContent = 'YOU';
      this.el.dlgSpeaker.style.background = SPEAKER_COLORS.YOU;
      this.el.dlgText.className = '';
      this.el.dlgText.innerHTML = `<div class="mini-title">${title}</div>
        <div class="mash-meter"><div class="mash-fill"></div></div>
        <button class="mash-btn">${label}</button>
        <div class="mini-hint">${hint}</div>`;
      const fill = this.el.dlgText.querySelector('.mash-fill');
      const btn = this.el.dlgText.querySelector('.mash-btn');
      let count = 0;
      let done = false;
      const cleanup = () => {
        window.removeEventListener('keydown', onKey);
        if (this._minigameCleanup === cleanup) this._minigameCleanup = null;
      };
      this._minigameCleanup = cleanup;
      const finish = () => {
        done = true;
        cleanup();
        this.audio.play('wish');
        setTimeout(() => {
          dlg.classList.add('hidden');
          this.blocking = false;
          resolve();
        }, 600);
      };
      const bump = () => {
        if (done) return;
        count++;
        fill.style.width = `${Math.min(100, (count / target) * 100)}%`;
        btn.textContent = count >= target ? 'ONE MORE...' : label;
        this.audio.play('tick');
        if (count >= target) finish();
      };
      btn.addEventListener('click', (e) => { e.stopPropagation(); bump(); });
      const onKey = (e) => {
        if (e.code === 'Space' || e.code === 'Enter') { e.preventDefault(); bump(); }
      };
      window.addEventListener('keydown', onKey);
    });
  }

  // ---------- Overlays ----------
  showPause(v) { this.el.pause.classList.toggle('hidden', !v); }

  showGameOver(title, line) {
    this.el.gameoverTitle.innerHTML = title;
    this.el.gameoverLine.textContent = line;
    this.el.gameover.classList.remove('hidden');
  }

  hideGameOver() { this.el.gameover.classList.add('hidden'); }

  showCredits(rows) {
    this.el.creditsLines.innerHTML = rows.map((r) =>
      r.stat
        ? `<div class="row"><span>${r.label}</span><span class="stat">${r.value}</span></div>`
        : r.thanks
          ? `<div class="thanks">${r.value}</div>`
          : `<div class="row"><b>${r.label}</b><span>${r.value}</span></div>`,
    ).join('');
    this.el.credits.classList.remove('hidden');
  }

  hideCredits() { this.el.credits.classList.add('hidden'); }

  fadeEl() {
    let f = document.getElementById('fade');
    if (!f) {
      f = document.createElement('div');
      f.id = 'fade';
      document.getElementById('app').appendChild(f);
    }
    return f;
  }

  fadeTo(black, ms = 450) {
    const f = this.fadeEl();
    return new Promise((res) => {
      f.style.transition = `opacity ${ms}ms ease`;
      f.style.pointerEvents = black ? 'auto' : 'none';
      requestAnimationFrame(() => { f.style.opacity = black ? '1' : '0'; });
      setTimeout(res, ms + 20);
    });
  }

  flash(color = '#fff', ms = 220) {
    const f = this.el.flash;
    f.classList.toggle('red', color === 'red');
    f.style.background = color === 'red' ? '' : color;
    f.style.transition = 'none';
    f.style.opacity = '0.85';
    void f.offsetWidth;
    f.style.transition = `opacity ${ms}ms ease`;
    f.style.opacity = '0';
  }

  setMuteLabel(muted) {
    this.el.muteBtn.textContent = muted ? 'SOUND OFF' : 'SOUND ON';
  }

  wait(ms) { return new Promise((r) => setTimeout(r, ms)); }
}

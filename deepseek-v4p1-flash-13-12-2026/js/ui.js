import { audio } from './audio.js';
import { clamp, wait } from './core.js';

/* ---------------- portraits ---------------- */
const P = {
  gary: `<svg viewBox="0 0 100 100" xmlns="http://www.w3.org/2000/svg">
    <rect width="100" height="100" fill="#5aa84c"/>
    <circle cx="50" cy="54" r="35" fill="#9fe36a" stroke="#241b3a" stroke-width="3.2"/>
    <ellipse cx="16" cy="54" rx="10" ry="17" transform="rotate(-22 16 54)" fill="#8ed55c" stroke="#241b3a" stroke-width="3"/>
    <ellipse cx="84" cy="54" rx="10" ry="17" transform="rotate(22 84 54)" fill="#8ed55c" stroke="#241b3a" stroke-width="3"/>
    <path d="M43 12 Q52 2 61 14 L56 30 L45 30 Z" fill="#ff6b6b" stroke="#241b3a" stroke-width="3"/>
    <circle cx="37" cy="48" r="11" fill="#fff" stroke="#241b3a" stroke-width="2.5"/>
    <circle cx="63" cy="48" r="11" fill="#fff" stroke="#241b3a" stroke-width="2.5"/>
    <circle cx="39" cy="50" r="5" fill="#241b3a"/><circle cx="61" cy="50" r="5" fill="#241b3a"/>
    <circle cx="41" cy="47" r="1.8" fill="#fff"/><circle cx="63" cy="47" r="1.8" fill="#fff"/>
    <path d="M34 38 Q38 34 42 37" fill="none" stroke="#241b3a" stroke-width="2.4" stroke-linecap="round"/>
    <path d="M58 37 Q62 34 66 38" fill="none" stroke="#241b3a" stroke-width="2.4" stroke-linecap="round"/>
    <path d="M40 68 Q50 77 60 68" fill="none" stroke="#241b3a" stroke-width="3" stroke-linecap="round"/>
    <circle cx="27" cy="64" r="4" fill="#ff9aa8" opacity=".55"/><circle cx="73" cy="64" r="4" fill="#ff9aa8" opacity=".55"/>
    <circle cx="84" cy="19" r="12" fill="#ffd166" stroke="#241b3a" stroke-width="2.5"/>
    <text x="84" y="26" font-family="Arial Black, sans-serif" font-size="19" fill="#241b3a" text-anchor="middle">!</text>
  </svg>`,
  kevin: `<svg viewBox="0 0 100 100" xmlns="http://www.w3.org/2000/svg">
    <rect width="100" height="100" fill="#3c4a70"/>
    <path d="M14 100 Q16 72 50 70 Q84 72 86 100 Z" fill="#2a3352" stroke="#171226" stroke-width="3"/>
    <ellipse cx="50" cy="46" rx="25" ry="28" fill="#f0c39a" stroke="#241b3a" stroke-width="3"/>
    <path d="M24 38 Q28 12 52 14 Q76 12 77 40 Q72 27 60 25 Q44 22 34 31 Z" fill="#3a2b2b" stroke="#241b3a" stroke-width="2.5"/>
    <path d="M28 37 Q46 21 72 34" fill="none" stroke="#5a463a" stroke-width="2.5"/>
    <path d="M36 45 Q40 42 44 45 Q40 48 36 45 Z" fill="#fff" stroke="#241b3a" stroke-width="1.6"/>
    <path d="M56 45 Q60 42 64 45 Q60 48 56 45 Z" fill="#fff" stroke="#241b3a" stroke-width="1.6"/>
    <circle cx="40" cy="45.5" r="1.8" fill="#241b3a"/><circle cx="60" cy="45.5" r="1.8" fill="#241b3a"/>
    <path d="M34 39 Q38 37 43 39" fill="none" stroke="#6b4d3e" stroke-width="2" stroke-linecap="round"/>
    <path d="M57 39 Q62 37 66 39" fill="none" stroke="#6b4d3e" stroke-width="2" stroke-linecap="round"/>
    <path d="M33 55 Q39 59 45 55" fill="none" stroke="#b98c6e" stroke-width="2.5" stroke-linecap="round"/>
    <path d="M55 55 Q61 59 67 55" fill="none" stroke="#b98c6e" stroke-width="2.5" stroke-linecap="round"/>
    <path d="M43 65 Q50 68 57 65" fill="none" stroke="#7a4a3e" stroke-width="2.4" stroke-linecap="round"/>
    <path d="M43 63 Q50 61 57 63" fill="none" stroke="#7a4a3e" stroke-width="2.2" stroke-linecap="round"/>
    <path d="M22 43 Q16 48 18 58" fill="none" stroke="#1b1b2e" stroke-width="5"/>
    <circle cx="18" cy="61" r="5" fill="#1b1b2e"/>
    <path d="M18 66 Q27 72 33 65" fill="none" stroke="#1b1b2e" stroke-width="2.4"/>
    <circle cx="25" cy="74" r="1" fill="#6b4d3e"/><circle cx="30" cy="77" r="1" fill="#6b4d3e"/><circle cx="20" cy="78" r="1" fill="#6b4d3e"/>
  </svg>`,
  brenda: `<svg viewBox="0 0 100 100" xmlns="http://www.w3.org/2000/svg">
    <rect width="100" height="100" fill="#93442f"/>
    <path d="M10 100 Q12 72 50 69 Q88 72 90 100 Z" fill="#5a3226" stroke="#241b3a" stroke-width="3"/>
    <ellipse cx="50" cy="48" rx="24" ry="27" fill="#d9a06b" stroke="#241b3a" stroke-width="3"/>
    <path d="M26 42 Q26 18 50 16 Q74 18 74 42 Q74 30 62 26 Q48 22 36 30 Q30 34 26 42 Z" fill="#c25a2e" stroke="#241b3a" stroke-width="2.5"/>
    <path d="M25 33 Q50 24 75 33 L75 38 Q50 30 25 38 Z" fill="#2d2838" stroke="#241b3a" stroke-width="2"/>
    <circle cx="40" cy="48" r="3.5" fill="#241b3a"/><circle cx="61" cy="48" r="3.5" fill="#241b3a"/>
    <circle cx="41" cy="47" r="1.2" fill="#fff"/><circle cx="62" cy="47" r="1.2" fill="#fff"/>
    <path d="M33 41 Q38 38 44 41" fill="none" stroke="#5c3526" stroke-width="2.6" stroke-linecap="round"/>
    <path d="M56 41 Q62 38 67 41" fill="none" stroke="#5c3526" stroke-width="2.6" stroke-linecap="round"/>
    <path d="M43 64 Q50 69 58 63" fill="none" stroke="#7a3d2c" stroke-width="2.6" stroke-linecap="round"/>
    <path d="M41 68 Q50 75 60 67" fill="#fff" stroke="#241b3a" stroke-width="2"/>
    <path d="M40 56 Q45 53 50 55" fill="none" stroke="#8a5a3b" stroke-width="2.4" stroke-linecap="round"/>
    <path d="M27 58 Q31 56 34 60" fill="none" stroke="#4a3a35" stroke-width="2.4" stroke-linecap="round"/>
    <circle cx="74" cy="55" r="2.5" fill="#ffd166" stroke="#241b3a" stroke-width="1.5"/>
    <rect x="18" y="88" width="64" height="12" rx="3" fill="#3b2a24" stroke="#241b3a" stroke-width="2"/>
  </svg>`,
  deep: `<svg viewBox="0 0 100 100" xmlns="http://www.w3.org/2000/svg">
    <rect width="100" height="100" fill="#2b3a55"/>
    <circle cx="18" cy="20" r="1.6" fill="#b8f2e6"/><circle cx="80" cy="16" r="1.2" fill="#fff"/><circle cx="90" cy="40" r="1" fill="#b8f2e6"/>
    <path d="M12 100 Q14 76 50 73 Q86 76 88 100 Z" fill="#4a3067" stroke="#241b3a" stroke-width="3"/>
    <ellipse cx="50" cy="52" rx="22" ry="25" fill="#f2ecda" stroke="#241b3a" stroke-width="3"/>
    <path d="M32 44 Q37 40 42 44 Q39 50 34 48 Z" fill="#241b3a"/>
    <path d="M58 44 Q63 40 68 44 Q65 50 60 48 Z" fill="#241b3a"/>
    <circle cx="38" cy="45" r="2.4" fill="#4ecdc4"/><circle cx="63" cy="45" r="2.4" fill="#4ecdc4"/>
    <path d="M46 56 L50 60 L54 56 Z" fill="#241b3a"/>
    <path d="M38 67 Q50 72 62 67 L60 73 Q50 77 40 73 Z" fill="#f2ecda" stroke="#241b3a" stroke-width="2.5"/>
    <path d="M42 67 L42 73 M50 67 L50 75 M58 67 L58 73" stroke="#241b3a" stroke-width="1.4"/>
    <path d="M30 20 L50 4 L70 20 Q50 13 30 20 Z" fill="#5b3b8c" stroke="#241b3a" stroke-width="2.5"/>
    <path d="M28 15 L50 0 L72 15 L50 10 Z" fill="#7152a8" stroke="#241b3a" stroke-width="2.5"/>
    <text x="50" y="12" font-family="Arial" font-size="9" fill="#ffd166" text-anchor="middle">✦</text>
    <path d="M39 20 Q50 18 61 20" fill="none" stroke="#ffd166" stroke-width="2"/>
  </svg>`,
  pub: `<svg viewBox="0 0 100 100" xmlns="http://www.w3.org/2000/svg">
    <rect width="100" height="100" fill="#4a3510"/>
    <path d="M10 100 Q14 76 50 73 Q86 76 90 100 Z" fill="#1b1b2e" stroke="#0e0a16" stroke-width="3"/>
    <path d="M41 74 L50 88 L59 74 Z" fill="#ffd166" stroke="#241b3a" stroke-width="1.5"/>
    <path d="M26 38 Q26 16 50 14 Q74 16 74 38 L78 68 Q74 82 50 82 Q26 82 22 68 Z" fill="#e7b53c" stroke="#2b1c08" stroke-width="3"/>
    <path d="M27 35 L50 8 L73 35 L68 38 L50 18 L32 38 Z" fill="#ffe27a" stroke="#2b1c08" stroke-width="2.5"/>
    <circle cx="39" cy="47" r="9" fill="#fff1ae" stroke="#2b1c08" stroke-width="2.5"/>
    <circle cx="61" cy="47" r="9" fill="#fff1ae" stroke="#2b1c08" stroke-width="2.5"/>
    <text x="39" y="53" font-family="Arial Black" font-size="14" fill="#a3641a" text-anchor="middle">$</text>
    <text x="61" y="53" font-family="Arial Black" font-size="14" fill="#a3641a" text-anchor="middle">$</text>
    <path d="M30 64 Q50 80 70 64 L66 70 Q50 84 34 70 Z" fill="#2b1c08"/>
    <path d="M34 66 L38 72 M42 68 L46 75 M50 69 L50 77 M58 68 L54 75 M66 66 L62 72" stroke="#fff1ae" stroke-width="2.6"/>
    <path d="M23 60 Q18 64 20 70" fill="none" stroke="#2b1c08" stroke-width="2.5"/>
    <circle cx="50" cy="35" r="3" fill="#ffe27a" stroke="#2b1c08" stroke-width="1.5"/>
  </svg>`,
  qa: `<svg viewBox="0 0 100 100" xmlns="http://www.w3.org/2000/svg">
    <rect width="100" height="100" fill="#26364d"/>
    <rect x="26" y="18" width="48" height="68" rx="4" fill="#e9e4d5" stroke="#241b3a" stroke-width="3"/>
    <rect x="40" y="10" width="20" height="12" rx="3" fill="#8c94a8" stroke="#241b3a" stroke-width="2.5"/>
    <rect x="36" y="28" width="28" height="10" rx="2" fill="#b9c4d6"/>
    <rect x="36" y="43" width="20" height="4" rx="2" fill="#8c99ad"/>
    <circle cx="50" cy="60" r="10" fill="#fff" stroke="#241b3a" stroke-width="2.5"/>
    <circle cx="50" cy="60" r="5" fill="#ff6b6b"/>
    <circle cx="35" cy="20" r="4" fill="#4ecdc4" stroke="#241b3a" stroke-width="2"/>
    <circle cx="65" cy="20" r="4" fill="#4ecdc4" stroke="#241b3a" stroke-width="2"/>
    <path d="M36 75 L64 75" stroke="#8c99ad" stroke-width="4" stroke-linecap="round"/>
    <path d="M20 50 L26 50 M74 50 L80 50" stroke="#241b3a" stroke-width="3" stroke-linecap="round"/>
  </svg>`,
  sheep: `<svg viewBox="0 0 100 100" xmlns="http://www.w3.org/2000/svg">
    <rect width="100" height="100" fill="#7c9a68"/>
    <circle cx="34" cy="44" r="17" fill="#fff8ec" stroke="#241b3a" stroke-width="2.5"/>
    <circle cx="50" cy="34" r="18" fill="#fff8ec" stroke="#241b3a" stroke-width="2.5"/>
    <circle cx="68" cy="44" r="17" fill="#fff8ec" stroke="#241b3a" stroke-width="2.5"/>
    <circle cx="40" cy="58" r="16" fill="#fff8ec" stroke="#241b3a" stroke-width="2.5"/>
    <circle cx="62" cy="58" r="16" fill="#fff8ec" stroke="#241b3a" stroke-width="2.5"/>
    <ellipse cx="30" cy="42" rx="12" ry="15" fill="#3a3540" stroke="#241b3a" stroke-width="2"/>
    <circle cx="27" cy="40" r="2.5" fill="#fff"/><circle cx="34" cy="41" r="2.5" fill="#fff"/>
    <path d="M23 51 Q30 55 37 50" fill="none" stroke="#241b3a" stroke-width="2"/>
    <text x="50" y="85" font-family="Arial" font-size="10" fill="#241b3a" text-anchor="middle">#77</text>
  </svg>`,
  system: `<svg viewBox="0 0 100 100" xmlns="http://www.w3.org/2000/svg">
    <rect width="100" height="100" fill="#0c1a12"/>
    <rect x="12" y="18" width="76" height="64" rx="5" fill="#10291c" stroke="#7ee787" stroke-width="2.5"/>
    <text x="20" y="36" font-family="monospace" font-size="10" fill="#7ee787">&gt; PATCH</text>
    <text x="20" y="50" font-family="monospace" font-size="10" fill="#7ee787">&gt; NOTES</text>
    <text x="20" y="64" font-family="monospace" font-size="10" fill="#7ee787">&gt; APPLIED</text>
    <rect x="20" y="70" width="10" height="4" fill="#7ee787"/>
    <circle cx="82" cy="24" r="3" fill="#ff6b6b"/><circle cx="73" cy="24" r="3" fill="#ffd166"/><circle cx="64" cy="24" r="3" fill="#7ee787"/>
  </svg>`,
  player: `<svg viewBox="0 0 100 100" xmlns="http://www.w3.org/2000/svg">
    <rect width="100" height="100" fill="#1b2440"/>
    <circle cx="50" cy="48" r="30" fill="#28335c"/>
    <path d="M34 26 L34 72 L49 58 L59 78 L69 72 L59 53 L77 50 Z" fill="#fff" stroke="#241b3a" stroke-width="3" stroke-linejoin="round"/>
    <text x="24" y="84" font-family="Arial" font-size="9" fill="#8fa3d9">YOU</text>
  </svg>`,
};

export const CAST = {
  gary: { name: 'GARY', color: '#8ed55c', portrait: P.gary, pitch: 420 },
  kevin: { name: 'KEVIN', color: '#8fa8ff', portrait: P.kevin, pitch: 300 },
  brenda: { name: 'BRENDA', color: '#ffb45e', portrait: P.brenda, pitch: 260 },
  deep: { name: 'DEEP LORE', color: '#b8f2e6', portrait: P.deep, pitch: 210 },
  pub: { name: 'THE PUBLISHER', color: '#ffd166', portrait: P.pub, pitch: 130 },
  qa: { name: 'QA-9000', color: '#4ecdc4', portrait: P.qa, pitch: 500 },
  sheep: { name: 'SHEEP #77', color: '#fff8ec', portrait: P.sheep, pitch: 600 },
  system: { name: 'SYSTEM', color: '#7ee787', portrait: P.system, pitch: 700 },
  player: { name: 'THE PLAYER', color: '#ffffff', portrait: P.player, pitch: 550 },
};

const $ = (id) => document.getElementById(id);

export class UI {
  constructor() {
    this.el = {
      hud: $('hud'), quest: $('quest'), questText: $('quest-text'), timer: $('timer'), timerText: $('timer-text'),
      hearts: $('hearts'), wave: $('wave'), waveText: $('wave-text'), boss: $('boss-wrap'),
      bossName: $('boss-name'), bossFill: $('boss-fill'), bossSub: $('boss-sub'),
      ammo: $('ammo'), hint: $('hint-chip'), control: $('control-hint'),
      dialogue: $('dialogue'), dlgName: $('dlg-name'), dlgText: $('dlg-text'), dlgPortrait: $('dlg-portrait'),
      dlgBox: $('dlg-box'), dlgHint: $('dlg-hintline'),
      touch: $('touch'), btnA: $('btn-a'), btnB: $('btn-b'), btnALabel: $('btn-a-label'), btnBLabel: $('btn-b-label'),
      title: $('title'), btnStart: $('btn-start'), btnContinue: $('btn-continue'),
      card: $('card'), cardInner: $('card-inner'), cardNext: $('card-next'),
      toast: $('toast'), banner: $('banner'), flash: $('flash'), glitch: $('glitchbars'),
      fader: $('fader'), pause: $('pause'), credits: $('credits'),
      muteBtn: $('mute-btn'), pauseBtn: $('pause-btn'),
    };
    this.busy = false;
    this.dlgHandlers = null;
    this.typing = null;
    this.touchShown = false;
    this._skipAll = false;
    this._bindDialogueGlobal();
    this.updateSoundButtons();
  }

  /* ---------- generic ---------- */
  show(el) { el?.classList.remove('hidden'); }
  hide(el) { el?.classList.add('hidden'); }

  async fade(on, fast = false) {
    this.el.fader.classList.toggle('fast', fast);
    this.el.fader.classList.add('on');
    await wait(fast ? .18 : .52);
  }
  async unfade(fast = false) {
    this.el.fader.classList.toggle('fast', fast);
    this.el.fader.classList.remove('on');
    await wait(fast ? .2 : .55);
  }
  flash(color = '#fff') {
    const f = this.el.flash;
    f.style.background = color;
    f.classList.add('on');
    setTimeout(() => f.classList.remove('on'), 90);
  }
  setGlitch(on) { this.el.glitch.classList.toggle('on', !!on); }

  toast(text, ms = 2400) {
    const t = this.el.toast;
    t.innerHTML = text;
    t.classList.remove('hidden');
    t.classList.add('show');
    clearTimeout(this._toastT);
    this._toastT = setTimeout(() => { t.classList.remove('show'); setTimeout(() => t.classList.add('hidden'), 250); }, ms);
  }

  hideToast() { this.el.toast.classList.remove('show'); this.el.toast.classList.add('hidden'); }

  banner(text, opts = {}) {
    const b = this.el.banner;
    b.innerHTML = `${text}${opts.sub ? `<small>${opts.sub}</small>` : ''}`;
    b.className = '';
    b.classList.toggle('tiny', !!opts.tiny);
    void b.offsetWidth;
    b.classList.add(opts.stay ? 'stay' : 'show');
    if (opts.stay) setTimeout(() => b.classList.add('show'), 0);
  }
  clearBanner() { this.el.banner.className = 'hidden'; }

  updateSoundButtons() {
    const m = localStorage.getItem('pmifc-muted') === '1';
    const label = m ? 'SOUND: OFF' : 'SOUND: ON';
    const ts = $('btn-title-sound'); const ps = $('btn-pause-sound');
    if (ts) ts.textContent = label;
    if (ps) ps.textContent = label;
    this.el.muteBtn?.classList.toggle('muted', m);
    if (this.el.muteBtn) this.el.muteBtn.textContent = m ? '♪̶' : '♪';
  }

  /* ---------- touch ---------- */
  setTouchVisible(on) {
    const allowed = on && document.body.classList.contains('touch-mode');
    if (allowed === this.touchShown) return;
    this.touchShown = allowed;
    this.el.touch.classList.toggle('hidden', !allowed);
  }
  setActionLabels(a, b) {
    if (a) this.el.btnALabel.textContent = a;
    if (b) this.el.btnBLabel.textContent = b;
  }
  showSecondary(on) { this.el.btnB.classList.toggle('hidden', !on); }
  setTouchActionsVisible(on) { document.getElementById('touch-actions').classList.toggle('hidden', !on); }
  setCooldown(which, frac) {
    const el = which === 'b' ? this.el.btnB : this.el.btnA;
    el.style.setProperty('--cd', clamp(frac, 0, 1));
    el.classList.toggle('cooldown', frac > 0.02);
  }
  pulseButton(which) {
    const el = which === 'b' ? this.el.btnB : this.el.btnA;
    el.classList.add('pressed');
    setTimeout(() => el.classList.remove('pressed'), 120);
  }

  /* ---------- HUD ---------- */
  showHUD() { this.show(this.el.hud); }
  hideHUD() { this.hide(this.el.hud); }
  setQuest(text) {
    if (!text) { this.hide(this.el.quest); return; }
    this.show(this.el.quest);
    this.el.questText.innerHTML = text;
  }
  setTimer(on, text) {
    this.el.timer.classList.toggle('hidden', !on);
    if (text != null) this.el.timerText.textContent = text;
  }
  setHearts(n, max = 3) {
    if (n == null) { this.hide(this.el.hearts); return; }
    this.show(this.el.hearts);
    const prev = this.el.hearts.children.length;
    this.el.hearts.innerHTML = '';
    for (let i = 0; i < max; i++) {
      const s = document.createElement('span');
      s.className = 'heart' + (i < n ? '' : ' empty');
      s.textContent = '♥';
      this.el.hearts.appendChild(s);
    }
    if (prev !== max && n === max) return;
    if (n < prev) {
      const empty = this.el.hearts.children[n];
      if (empty) { empty.classList.add('pop'); setTimeout(() => empty.classList.remove('pop'), 200); }
    }
  }
  setWave(text) {
    if (!text) { this.hide(this.el.wave); return; }
    this.show(this.el.wave);
    this.el.waveText.textContent = text;
  }
  setBoss(on, opts = {}) {
    this.el.boss.classList.toggle('hidden', !on);
    if (!on) { $('vuln-banner')?.remove(); return; }
    if (opts.name) this.el.bossName.textContent = opts.name;
    if (opts.sub) this.el.bossSub.textContent = opts.sub;
    if (opts.hp != null && opts.max) {
      this.el.bossFill.style.width = `${clamp(opts.hp / opts.max, 0, 1) * 100}%`;
    }
    this.el.boss.classList.toggle('phase-2', opts.phase === 2);
    this.el.boss.classList.toggle('phase-3', opts.phase === 3);
  }
  vulnBanner(on, text = 'WEAK POINT EXPOSED!') {
    let b = $('vuln-banner');
    if (!on) { b?.remove(); return; }
    if (!b) {
      b = document.createElement('div');
      b.id = 'vuln-banner';
      b.className = 'vuln-banner';
      this.el.hud.appendChild(b);
    }
    b.textContent = text;
  }
  setAmmo(n, max = 3) {
    if (n == null) { this.hide(this.el.ammo); return; }
    this.show(this.el.ammo);
    const prev = this.el.ammo.querySelectorAll('.ammo-pip.full').length;
    this.el.ammo.innerHTML = '<span class="ammo-label">AMMO</span>';
    for (let i = 0; i < max; i++) {
      const p = document.createElement('span');
      p.className = 'ammo-pip' + (i < n ? ' full' : '');
      this.el.ammo.appendChild(p);
    }
    if (n < prev) {
      const first = this.el.ammo.querySelector('.ammo-pip.full:last-of-type');
      first?.classList.add('throw');
    }
  }
  setHint(text) {
    if (!text) { this.hide(this.el.hint); return; }
    this.show(this.el.hint);
    this.el.hint.textContent = text;
  }
  setControlHint(text) {
    this.el.control.innerHTML = text || '';
    this.el.control.style.display = text ? '' : 'none';
  }
  setPauseVisible(on) { this.el.pause.classList.toggle('hidden', !on); }

  /* ---------- dialogue ---------- */
  speaker(who) { return CAST[who] || CAST.system; }

  _bindDialogueGlobal() {
    this._globalKey = (e) => {
      if (!this.busy) return;
      if (e.code === 'Space' || e.code === 'Enter' || e.code === 'KeyE') {
        e.preventDefault();
        this._advance?.();
      }
      if (e.code === 'Escape') this._skipAll = true;
    };
    window.addEventListener('keydown', this._globalKey);
    this.el.dlgBox.addEventListener('click', () => { if (this.busy) this._advance?.(); });
    this.el.dialogue.addEventListener('pointerdown', (e) => {
      if (!this.busy) return;
      if (e.target.closest('.dlg-skip')) return;
      e.preventDefault();
      this._advance?.();
    });
  }

  async say(lines, opts = {}) {
    if (!Array.isArray(lines)) lines = [{ who: 'system', text: String(lines) }];
    this.busy = true;
    this._skipAll = false;
    this.setTouchVisible(false);
    this.el.control.style.visibility = 'hidden';
    this.el.dialogue.classList.remove('hidden');
    this.el.dlgHint.style.visibility = opts.showHint === false ? 'hidden' : 'visible';
    this.el.dlgBox.querySelector('.dlg-skip')?.remove();
    if (opts.canSkip) {
      const skip = document.createElement('button');
      skip.className = 'dlg-skip';
      skip.textContent = 'SKIP ▸▸';
      skip.addEventListener('pointerdown', (e) => { e.stopPropagation(); this._skipAll = true; this._advance?.(); });
      this.el.dlgBox.appendChild(skip);
    }
    for (let i = 0; i < lines.length; i++) {
      if (this._skipAll) {
        const last = lines[lines.length - 1];
        if (last && !this._skipAllShown) { this._skipAllShown = true; }
        break;
      }
      const line = lines[i];
      const sp = this.speaker(line.who || 'system');
      this.el.dlgName.textContent = line.name ?? sp.name;
      this.el.dlgName.style.background = sp.color;
      this.el.dlgPortrait.innerHTML = line.portrait ?? sp.portrait;
      this.el.dlgPortrait.style.background = sp.color;
      this.el.dlgText.classList.remove('done');
      await this._typeLine(line.text || '', sp);
      await new Promise((resolve) => {
        let done = false;
        this._advance = () => {
          if (done) return;
          done = true;
          this._advance = null;
          resolve();
        };
        if (this._skipAll) { this._advance(); }
        else if (this.fastForward) { setTimeout(() => this._advance?.(), 20); }
      });
    }
    this._advance = null;
    this.el.dialogue.classList.add('hidden');
    this.busy = false;
    this.el.control.style.visibility = '';
    this._skipAllShown = false;
    return;
  }

  _typeLine(text, sp) {
    return new Promise(resolve => {
      const el = this.el.dlgText;
      el.textContent = '';
      el.classList.remove('done');
      if (this.fastForward) {
        el.textContent = text;
        el.classList.add('done');
        this._typingFinish = null;
        this._advance = () => {};
        setTimeout(resolve, 8);
        return;
      }
      let i = 0;
      let finished = false;
      let lastVoice = 0;
      const finish = () => {
        finished = true;
        clearTimeout(this.typing);
        el.textContent = text;
        el.classList.add('done');
        this._typingFinish = null;
        resolve();
      };
      this._typingFinish = finish;
      const tick = () => {
        if (finished) return;
        i++;
        el.textContent = text.slice(0, i);
        const now = performance.now();
        if (i % 2 === 0 && now - lastVoice > 52) { audio.voice(sp.pitch); lastVoice = now; }
        if (i >= text.length) { finish(); return; }
        const ch = text[i - 1];
        let delay = 18;
        if ('.!?'.includes(ch)) delay = 130;
        else if (',;:'.includes(ch)) delay = 60;
        this.typing = setTimeout(tick, delay);
      };
      this.typing = setTimeout(tick, 40);
      // first advance finishes typing if still running
      this._advance = () => {
        if (!finished) finish();
      };
    });
  }

  /* card screens */
  async card({ num, title, sub, notes = [], terminal = false, lines = null, nextText }) {
    const el = this.el;
    el.card.classList.toggle('terminal', !!terminal);
    el.card.classList.remove('hidden');
    if (nextText) el.cardNext.textContent = nextText;
    else el.cardNext.textContent = 'CLICK / TAP TO CONTINUE ▸';
    if (terminal) {
      const content = lines || [];
      let html = '';
      for (const l of content) html += `${l}\n`;
      el.cardInner.innerHTML = `<pre style="margin:0;font:inherit;white-space:pre-wrap">${html}<span class="cursor-block"></span></pre>`;
      audio.sfx('ui');
    } else {
      el.cardInner.innerHTML = `
        <div class="patch-num">${num || ''}</div>
        <div class="patch-title">${title || ''}</div>
        ${sub ? `<div class="patch-sub">${sub}</div>` : ''}
        <div class="patch-notes">${notes.map(n => {
          const c = n[0];
          const cls = c === '+' ? 'plus' : c === '-' ? 'minus' : c === '!' ? 'bug' : '';
          return `<div><span class="${cls}">${n}</span></div>`;
        }).join('')}</div>`;
    }
    if (this.fastForward) {
      await new Promise(r => setTimeout(r, 60));
      el.card.classList.add('hidden');
      return;
    }
    await new Promise(resolve => {
      let done = false;
      const finish = () => {
        if (done) return;
        done = true;
        el.card.classList.add('hidden');
        el.card.removeEventListener('click', finish);
        window.removeEventListener('keydown', key);
        resolve();
      };
      const key = (e) => { if (['Space', 'Enter', 'KeyE'].includes(e.code)) { e.preventDefault(); finish(); } };
      setTimeout(() => {
        el.card.addEventListener('click', finish);
        window.addEventListener('keydown', key);
      }, 300);
    });
  }

  /* title */
  showTitle(hasSave) {
    this.el.title.classList.remove('hidden');
    this.el.btnContinue.classList.toggle('hidden', !hasSave);
    this.showTitle.visible = true;
  }
  hideTitle() {
    this.el.title.classList.add('hidden');
    this.showTitle.visible = false;
  }

  /* pause */
  showPause(on) {
    this.el.pause.classList.toggle('hidden', !on);
  }

  /* credits */
  showCredits(stats, onDone) {
    const c = this.el.credits;
    c.classList.remove('hidden');
    c.innerHTML = `
      <div class="credits-scroll">
        <h2>THE END?</h2>
        <p>A very small game about a very small guy.</p>
        <h3>STARRING</h3>
        <p>Gary — as himself<br/>Kevin — as the last employee<br/>Brenda — as the last blacksmith<br/>Deep Lore — as the last cut character<br/>QA-9000 — as "working as intended"<br/>And you — as the player</p>
        <h3>YOUR PATCH NOTES</h3>
        <div class="patch-lines">
          <div><span style="color:#7ee787">+</span> Collected ${stats.crystals} engagement crystals</div>
          <div><span style="color:#7ee787">+</span> Survived ${stats.waves} waves of deprecation drones</div>
          <div><span style="color:#7ee787">+</span> Solved ${stats.puzzles} impossible locks</div>
          <div><span style="color:#7ee787">+</span> Threw ${stats.throws} unreleased assets at capitalism</div>
          <div><span style="color:#ff6b6b">-</span> Fell off the map ${stats.deaths} time${stats.deaths === 1 ? '' : 's'} (physics says sorry)</div>
          <div><span style="color:#ffd166">!</span> Known issue: Gary still waves at the cursor. Do not fix.</div>
        </div>
        <h3>SPECIAL THANKS</h3>
        <p>Every NPC you ever walked past without talking to.<br/>The boat with the piano. You know the one.<br/>And whoever is holding the mouse right now.</p>
        <h3>NO ANIMALS WERE DELETED</h3>
        <p>Except the dog. We don't talk about the dog.</p>
        <p class="endline">ELDERSTONE ONLINE STAYS ONLINE<br/>AS LONG AS SOMEONE IS PLAYING.</p>
        <div class="btn-row"><button id="btn-credits-back" class="big-btn">BACK TO TITLE ↺</button></div>
        <p style="margin-top:18px;opacity:.45;font-size:11px">patch notes v10.0.0 — "we're still here"</p>
      </div>
      <button id="btn-credits-skip" class="sound-toggle" style="position:absolute;right:16px;bottom:16px;pointer-events:auto;z-index:2">SKIP CREDITS ▸▸</button>`;
    const endCredits = () => {
      c.classList.add('hidden');
      onDone?.();
    };
    $('btn-credits-back').addEventListener('click', endCredits);
    $('btn-credits-skip').addEventListener('click', endCredits);
    audio.sfx('victory');
  }
}

export const ui = new UI();

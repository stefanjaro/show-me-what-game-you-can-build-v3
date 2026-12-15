import { icon } from './utils.js';

export class Hud {
  constructor(game) {
    this.game = game;
    this.root = document.getElementById('hud');
    this.kicker = document.getElementById('hud-kicker');
    this.name = document.getElementById('hud-name');
    this.metersEl = document.getElementById('hud-meters');
    this.heartsEl = document.getElementById('hud-hearts');
    this.objectiveEl = document.getElementById('hud-objective');
    this.extraEl = document.getElementById('hud-extra');
    this.actionsEl = document.getElementById('hud-actions');
    this.meters = {};
    this.actions = {};
    this.heartsState = { cur: 0, max: 0 };
  }

  show() {
    this.root.classList.remove('hidden');
  }

  hide() {
    this.root.classList.add('hidden');
  }

  begin({ kicker = '', name = '', objective = '', hearts = 0, meters = [], extra = [], actions = [] }) {
    this.kicker.textContent = kicker;
    this.name.textContent = name;
    this.objectiveEl.innerHTML = objective;
    this.metersEl.innerHTML = '';
    this.heartsEl.innerHTML = '';
    this.extraEl.innerHTML = '';
    this.actionsEl.innerHTML = '';
    this.meters = {};
    this.actions = {};
    this.heartsState = { cur: 0, max: 0 };

    if (hearts > 0) {
      this.setHearts(hearts, hearts, { silent: true });
    }

    for (const m of meters) {
      const root = document.createElement('div');
      root.className = 'meter' + (m.mini ? ' meter-mini' : '');
      const head = document.createElement('div');
      head.className = 'meter-head';
      const label = document.createElement('span');
      label.className = 'meter-label';
      label.innerHTML = (m.icon ? icon(m.icon) : '') + `<span>${m.label || ''}</span>`;
      const val = document.createElement('span');
      val.className = 'meter-val';
      val.textContent = m.value || '';
      head.append(label, val);
      const bar = document.createElement('div');
      bar.className = 'bar ' + (m.bar || '');
      if (m.thin) bar.classList.add('thin');
      const fill = document.createElement('i');
      fill.style.width = `${m.pct === undefined ? 100 : m.pct}%`;
      bar.append(fill);
      if (m.ticks) {
        const ticks = document.createElement('div');
        ticks.className = 'bar-ticks';
        bar.append(ticks);
      }
      root.append(head, bar);
      this.metersEl.append(root);
      this.meters[m.id] = {
        root,
        val,
        bar,
        fill,
        labelEl: label,
        set: (text, pct, warn) => {
          if (text !== undefined && val.textContent !== text) val.textContent = text;
          if (pct !== undefined) fill.style.width = `${Math.max(0, Math.min(100, pct))}%`;
          if (warn !== undefined) val.classList.toggle('warn', !!warn);
        },
      };
    }

    for (const ex of extra) {
      const chip = document.createElement('span');
      chip.className = 'hud-chip';
      chip.id = `hud-extra-${ex.id}`;
      chip.innerHTML = ex.html || '';
      this.extraEl.append(chip);
      this.meters['extra_' + ex.id] = { root: chip, set: (html) => { if (chip.innerHTML !== html) chip.innerHTML = html; } };
    }

    for (const a of actions) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'action-btn ' + (a.cls || '');
      btn.id = `action-${a.id}`;
      btn.tabIndex = -1;
      btn.setAttribute('aria-label', a.aria || a.label || a.id);
      btn.innerHTML = `<span class="ico-wrap">${icon(a.icon || 'spark')}</span><span><span class="action-label">${a.label || ''}</span><span class="action-sub">${a.sub || ''}</span></span>`;
      this.actionsEl.append(btn);
      this.actions[a.id] = btn;
    }
  }

  setObjective(html) {
    if (this.objectiveEl.innerHTML !== html) this.objectiveEl.innerHTML = html;
  }

  setMeter(id, text, pct, warn) {
    const m = this.meters[id];
    if (m) m.set(text, pct, warn);
  }

  setExtra(id, html) {
    const m = this.meters['extra_' + id];
    if (m) m.set(html);
  }

  setHearts(cur, max = this.heartsState.max, opts = {}) {
    if (max !== this.heartsState.max) {
      this.heartsEl.innerHTML = '';
      for (let i = 0; i < max; i++) {
        const span = document.createElement('span');
        span.className = 'heart';
        span.innerHTML = icon('heart');
        this.heartsEl.append(span);
      }
      this.heartsState = { cur, max };
    }
    const prev = this.heartsState.cur;
    const children = this.heartsEl.children;
    for (let i = 0; i < children.length; i++) {
      const full = i < cur;
      const el = children[i];
      el.classList.toggle('empty', !full);
      el.innerHTML = icon(full ? 'heart' : 'heartEmpty');
      if (!opts.silent) {
        if (i === prev && cur < prev && i < children.length) {
          el.classList.remove('pop');
          void el.offsetWidth;
          el.classList.add('pop');
        } else if (i === cur - 1 && cur > prev) {
          el.classList.remove('gain');
          void el.offsetWidth;
          el.classList.add('gain');
        }
      }
    }
    this.heartsState.cur = cur;
  }

  heartsPopPulse() {
    const children = this.heartsEl.children;
    if (!children.length) return;
    const el = children[Math.max(0, this.heartsState.cur - 1)];
    if (el) {
      el.classList.remove('pop');
      void el.offsetWidth;
      el.classList.add('pop');
    }
  }
}

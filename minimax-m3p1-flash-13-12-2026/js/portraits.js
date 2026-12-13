/**
 * Portrait renderer — every character face is drawn procedurally on a 2D canvas.
 * Keeping it vector means zero image assets and a consistent low-fi indie look.
 */

const C = {
  skin: '#f0c8a4', skinDark: '#d9a97f', hair: '#3a2a22', hairLit: '#584034',
  cyan: '#3ef2ff', mag: '#ff4fd8', gold: '#ffc23d', lime: '#8dff5a',
  dark: '#0b0a16', paper: '#efe9ff',
};

function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function eyes(ctx, x1, x2, y, r, opts = {}) {
  const blink = opts.blink;
  const pupil = opts.pupil ?? 0;
  for (const ex of [x1, x2]) {
    ctx.fillStyle = opts.white ?? '#fff';
    ctx.beginPath();
    ctx.ellipse(ex, y, r, blink ? r * 0.16 : r, 0, 0, Math.PI * 2);
    ctx.fill();
    if (!blink) {
      ctx.fillStyle = opts.iris ?? '#1a1626';
      ctx.beginPath();
      ctx.ellipse(ex + pupil, y + r * 0.12, r * 0.46, r * 0.55, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,.9)';
      ctx.beginPath();
      ctx.arc(ex + pupil - r * 0.16, y - r * 0.2, r * 0.14, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

export function drawPortrait(ctx, id, t = 0, expr = 'neutral') {
  const W = ctx.canvas.width, H = ctx.canvas.height;
  ctx.clearRect(0, 0, W, H);
  const blinkPhase = Math.sin(t * 1.7 + id.length) > 0.985 ? true : false;

  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, '#161228');
  g.addColorStop(1, '#08070f');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);

  switch (id) {
    case 'brian': drawBrian(ctx, W, H, t, expr, blinkPhase); break;
    case 'tutor': drawTutor(ctx, W, H, t, expr, blinkPhase); break;
    case 'narrator': drawNarrator(ctx, W, H, t, expr); break;
    case 'system': drawSystem(ctx, W, H, t); break;
    case 'overseer': drawOverseer(ctx, W, H, t, blinkPhase); break;
    case 'enemy': drawEnemy(ctx, W, H, t, expr); break;
    case 'golden': drawGolden(ctx, W, H, t, expr, blinkPhase); break;
    case 'cast': drawCast(ctx, W, H, t); break;
    case 'sign': drawSign(ctx, W, H, t); break;
    default: drawSystem(ctx, W, H, t);
  }
  // subtle scanline overlay for cohesion
  ctx.fillStyle = 'rgba(0,0,0,.16)';
  for (let y = 0; y < H; y += 4) ctx.fillRect(0, y, W, 2);
}

function drawBrian(ctx, W, H, t, expr, blink) {
  const cx = W / 2;
  const bob = Math.sin(t * 1.6) * 2;
  ctx.save();
  ctx.translate(0, bob);
  // shoulders
  ctx.fillStyle = '#3a4a6b';
  rr(ctx, cx - 62, H - 52, 124, 60, 20); ctx.fill();
  ctx.fillStyle = '#e8e3ff';
  ctx.beginPath();
  ctx.moveTo(cx - 16, H - 52); ctx.lineTo(cx, H - 18); ctx.lineTo(cx + 16, H - 52); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#ff4fd8';
  ctx.beginPath();
  ctx.moveTo(cx - 7, H - 52); ctx.lineTo(cx + 7, H - 52); ctx.lineTo(cx + 3, H - 24); ctx.lineTo(cx, H - 30); ctx.lineTo(cx - 3, H - 24); ctx.closePath(); ctx.fill();

  // neck + head
  ctx.fillStyle = C.skinDark;
  rr(ctx, cx - 17, H - 78, 34, 28, 8); ctx.fill();
  ctx.fillStyle = C.skin;
  rr(ctx, cx - 42, H - 150, 84, 92, 26); ctx.fill();
  // ears
  ctx.beginPath(); ctx.ellipse(cx - 43, H - 108, 8, 13, 0, 0, 7); ctx.fill();
  ctx.beginPath(); ctx.ellipse(cx + 43, H - 108, 8, 13, 0, 0, 7); ctx.fill();

  // hair
  ctx.fillStyle = C.hair;
  ctx.beginPath();
  ctx.moveTo(cx - 44, H - 116);
  ctx.quadraticCurveTo(cx - 50, H - 162, cx - 6, H - 160);
  ctx.quadraticCurveTo(cx + 50, H - 158, cx + 44, H - 112);
  ctx.quadraticCurveTo(cx + 34, H - 140, cx + 8, H - 132);
  ctx.quadraticCurveTo(cx - 22, H - 126, cx - 44, H - 116);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = C.hairLit;
  ctx.beginPath();
  ctx.ellipse(cx - 16, H - 150, 16, 8, -0.4, 0, 7); ctx.fill();

  // brows
  ctx.strokeStyle = C.hair; ctx.lineWidth = 5; ctx.lineCap = 'round';
  const browY = H - 132;
  if (expr === 'angry') {
    ctx.beginPath(); ctx.moveTo(cx - 30, browY + 4); ctx.lineTo(cx - 10, browY - 3); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(cx + 30, browY + 4); ctx.lineTo(cx + 10, browY - 3); ctx.stroke();
  } else {
    ctx.beginPath(); ctx.moveTo(cx - 30, browY); ctx.quadraticCurveTo(cx - 20, browY - 5, cx - 11, browY); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(cx + 30, browY); ctx.quadraticCurveTo(cx + 20, browY - 5, cx + 11, browY); ctx.stroke();
  }

  eyes(ctx, cx - 19, cx + 19, H - 116, 12, { blink, pupil: expr === 'worried' ? -2 : 0 });

  // mouth
  ctx.strokeStyle = '#8a4a42'; ctx.lineWidth = 4;
  ctx.beginPath();
  if (expr === 'happy' || expr === 'shout') {
    ctx.moveTo(cx - 14, H - 92); ctx.quadraticCurveTo(cx, H - 78, cx + 14, H - 92); ctx.closePath();
    ctx.fillStyle = '#7a3a36'; ctx.fill();
  } else if (expr === 'worried' || expr === 'sad') {
    ctx.moveTo(cx - 13, H - 86); ctx.quadraticCurveTo(cx, H - 95, cx + 13, H - 86);
  } else if (expr === 'shout') {
    ctx.ellipse(cx, H - 88, 9, 12, 0, 0, 7); ctx.fillStyle = '#6b2f2c'; ctx.fill();
  } else {
    ctx.moveTo(cx - 10, H - 88); ctx.quadraticCurveTo(cx, H - 84, cx + 10, H - 88);
  }
  ctx.stroke();
  // stubble
  ctx.fillStyle = 'rgba(70,50,40,.16)';
  rr(ctx, cx - 30, H - 98, 60, 22, 10); ctx.fill();
  ctx.restore();
}

function drawTutor(ctx, W, H, t, expr, blink) {
  const cx = W / 2, cy = H / 2 + Math.sin(t * 2.2) * 6;
  // glow
  const g = ctx.createRadialGradient(cx, cy, 4, cx, cy, 78);
  g.addColorStop(0, 'rgba(141,255,90,.35)'); g.addColorStop(1, 'rgba(141,255,90,0)');
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  // body cube
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(Math.sin(t * 1.2) * 0.08);
  ctx.fillStyle = '#5fd94f';
  rr(ctx, -52, -48, 104, 104, 20); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,.16)';
  rr(ctx, -46, -42, 92, 40, 16); ctx.fill();
  // single big eye
  eyes(ctx, 0, 0, -6, 22, { blink, iris: '#1d3a16', white: '#f6ffe9' });
  // smile
  ctx.strokeStyle = '#1d3a16'; ctx.lineWidth = 5; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(-20, 26); ctx.quadraticCurveTo(0, 42, 20, 26); ctx.stroke();
  ctx.restore();
  // antenna
  ctx.strokeStyle = '#8dff5a'; ctx.lineWidth = 4;
  ctx.beginPath(); ctx.moveTo(cx + 26, cy - 48); ctx.quadraticCurveTo(cx + 46, cy - 78, cx + 30, cy - 88); ctx.stroke();
  ctx.fillStyle = '#d5ff9a';
  ctx.beginPath(); ctx.arc(cx + 30, cy - 88, 7, 0, 7); ctx.fill();
  // little pointer label
  ctx.fillStyle = '#8dff5a';
  ctx.font = 'bold 13px "Space Grotesk",sans-serif';
  ctx.fillText('TUTOR', 12, H - 14);
}

function drawNarrator(ctx, W, H, t) {
  const cx = W / 2;
  ctx.fillStyle = '#04030a';
  rr(ctx, 8, 8, W - 16, H - 16, 20); ctx.fill();
  // stage curtain hint
  ctx.fillStyle = 'rgba(255,79,216,.10)';
  ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(44, 0); ctx.quadraticCurveTo(20, H / 2, 44, H); ctx.lineTo(0, H); ctx.closePath(); ctx.fill();
  ctx.beginPath(); ctx.moveTo(W, 0); ctx.lineTo(W - 44, 0); ctx.quadraticCurveTo(W - 20, H / 2, W - 44, H); ctx.lineTo(W, H); ctx.closePath(); ctx.fill();
  // mask
  ctx.fillStyle = '#15121f';
  ctx.beginPath(); ctx.ellipse(cx, H / 2 + 6, 54, 62, 0, 0, 7); ctx.fill();
  // eyes
  ctx.fillStyle = '#efe9ff';
  ctx.save(); ctx.translate(cx, H / 2 - 8);
  ctx.rotate(-0.05);
  ctx.fillRect(-34, -4, 26, 7);
  ctx.fillRect(8, -4, 26, 7);
  ctx.restore();
  // grin
  ctx.fillStyle = '#efe9ff';
  ctx.beginPath();
  const gx = cx, gy = H / 2 + 22;
  ctx.moveTo(gx - 30, gy);
  ctx.quadraticCurveTo(gx, gy + 20 + Math.sin(t * 3) * 3, gx + 30, gy);
  ctx.quadraticCurveTo(gx, gy + 8, gx - 30, gy);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#04030a';
  for (let i = 0; i < 5; i++) {
    ctx.fillRect(gx - 22 + i * 9, gy + 2, 2, 8);
  }
}

function drawSystem(ctx, W, H, t) {
  ctx.fillStyle = '#04120a';
  rr(ctx, 10, 10, W - 20, H - 20, 14); ctx.fill();
  ctx.strokeStyle = 'rgba(141,255,90,.4)'; ctx.lineWidth = 2;
  rr(ctx, 10, 10, W - 20, H - 20, 14); ctx.stroke();
  ctx.fillStyle = '#8dff5a';
  ctx.font = '12px ui-monospace,monospace';
  const lines = ['> load build 4411', '> progress: 87.00%', '> canon: LOCKED', '> actor: BRIAN', '> status: AWAITING', '> _'];
  for (let i = 0; i < lines.length; i++) {
    const y = 36 + i * 21;
    const wdt = ctx.measureText(lines[i]).width;
    ctx.fillText(lines[i], 22, y);
    if (i === lines.length - 1 && Math.sin(t * 8) > 0) ctx.fillRect(24 + wdt, y - 10, 8, 12);
  }
  // scanline sweep
  const sy = ((t * 40) % (H + 40)) - 20;
  ctx.fillStyle = 'rgba(141,255,90,.07)';
  ctx.fillRect(12, sy, W - 24, 16);
}

function drawOverseer(ctx, W, H, t, blink) {
  const cx = W / 2, cy = H / 2;
  const g = ctx.createRadialGradient(cx, cy, 6, cx, cy, 90);
  g.addColorStop(0, 'rgba(255,194,61,.28)'); g.addColorStop(1, 'rgba(255,194,61,0)');
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  // hood
  ctx.fillStyle = '#100c1c';
  ctx.beginPath();
  ctx.moveTo(cx - 70, H + 10);
  ctx.quadraticCurveTo(cx - 66, cy - 62, cx, cy - 66);
  ctx.quadraticCurveTo(cx + 66, cy - 62, cx + 70, H + 10);
  ctx.closePath(); ctx.fill();
  // sclera
  ctx.fillStyle = '#efe6d0';
  ctx.beginPath(); ctx.ellipse(cx, cy - 4, 46, 30, 0, 0, 7); ctx.fill();
  // iris
  const ix = cx + Math.sin(t * 0.7) * 10;
  ctx.fillStyle = '#c98a1e';
  ctx.beginPath(); ctx.ellipse(ix, cy - 4, 17, 17, 0, 0, 7); ctx.fill();
  ctx.fillStyle = '#120c04';
  ctx.beginPath(); ctx.ellipse(ix, cy - 4, 8, 8, 0, 0, 7); ctx.fill();
  // monocle
  ctx.strokeStyle = '#ffc23d'; ctx.lineWidth = 5;
  ctx.beginPath(); ctx.arc(cx + 20, cy - 4, 26, 0, 7); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(cx + 44, cy + 6); ctx.quadraticCurveTo(cx + 62, cy + 30, cx + 52, cy + 48); ctx.stroke();
  ctx.fillStyle = 'rgba(255,255,255,.25)';
  ctx.beginPath(); ctx.ellipse(ix - 6, cy - 12, 5, 3, -0.6, 0, 7); ctx.fill();
}

function drawEnemy(ctx, W, H, t, expr) {
  const cx = W / 2, cy = H / 2 + Math.sin(t * 3) * 4;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(Math.sin(t * 1.6) * 0.06);
  ctx.fillStyle = '#b34bd6';
  rr(ctx, -56, -50, 112, 104, 16); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,.14)';
  rr(ctx, -50, -44, 100, 34, 14); ctx.fill();
  ctx.strokeStyle = '#2b0f3a'; ctx.lineWidth = 7; ctx.lineCap = 'round';
  // X eyes
  ctx.beginPath();
  ctx.moveTo(-30, -18); ctx.lineTo(-12, -2); ctx.moveTo(-12, -18); ctx.lineTo(-30, -2); ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(30, -18); ctx.lineTo(12, -2); ctx.moveTo(12, -18); ctx.lineTo(30, -2); ctx.stroke();
  // jagged mouth
  ctx.beginPath();
  ctx.moveTo(-26, 22);
  for (let i = 0; i < 6; i++) ctx.lineTo(-26 + i * 9, 22 + (i % 2 ? 12 : 0));
  ctx.stroke();
  ctx.restore();
  ctx.fillStyle = 'rgba(255,255,255,.55)';
  ctx.font = 'bold 12px "Space Grotesk",sans-serif';
  ctx.fillText('ENEMY', 12, H - 14);
}

function drawGolden(ctx, W, H, t, expr, blink) {
  const cx = W / 2;
  const g = ctx.createRadialGradient(cx, H / 2, 8, cx, H / 2, 96);
  g.addColorStop(0, 'rgba(255,194,61,.32)'); g.addColorStop(1, 'rgba(255,194,61,0)');
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  ctx.save();
  ctx.translate(0, Math.sin(t * 1.4) * 2);
  ctx.fillStyle = '#c98a1e';
  ctx.beginPath();
  ctx.moveTo(cx - 66, H + 6);
  ctx.quadraticCurveTo(cx - 62, H - 58, cx, H - 62);
  ctx.quadraticCurveTo(cx + 62, H - 58, cx + 66, H + 6);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#f3c76a';
  rr(ctx, cx - 40, H - 148, 80, 88, 24); ctx.fill();
  ctx.fillStyle = '#e0a92f';
  ctx.beginPath();
  ctx.moveTo(cx - 42, H - 116);
  ctx.quadraticCurveTo(cx - 48, H - 158, cx - 4, H - 156);
  ctx.quadraticCurveTo(cx + 48, H - 154, cx + 42, H - 112);
  ctx.quadraticCurveTo(cx + 30, H - 138, cx + 6, H - 130);
  ctx.quadraticCurveTo(cx - 22, H - 124, cx - 42, H - 116);
  ctx.closePath(); ctx.fill();
  // laurel
  ctx.strokeStyle = '#8dff5a'; ctx.lineWidth = 4;
  ctx.beginPath(); ctx.arc(cx, H - 142, 42, Math.PI * 1.12, Math.PI * 1.88); ctx.stroke();
  for (let i = 0; i < 7; i++) {
    const a = Math.PI * (1.15 + i * 0.1);
    ctx.fillStyle = '#8dff5a';
    ctx.beginPath();
    ctx.ellipse(cx + Math.cos(a) * 42, H - 142 + Math.sin(a) * 42, 5, 3, a, 0, 7);
    ctx.fill();
  }
  eyes(ctx, cx - 18, cx + 18, H - 112, 12, { blink, white: '#fff6d8', iris: '#c98a1e' });
  ctx.strokeStyle = '#8a6a2a'; ctx.lineWidth = 4; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(cx - 12, H - 84); ctx.quadraticCurveTo(cx, H - 72, cx + 12, H - 84); ctx.stroke();
  ctx.restore();
}

function drawCast(ctx, W, H, t) {
  const names = ['TUTOR', 'GRUMBLE', 'SIREN', 'BRIAN', 'YOU'];
  for (let i = 0; i < 5; i++) {
    const x = 26 + i * 35;
    const y = H - 34 - (i % 2) * 14 + Math.sin(t * 2 + i) * 3;
    ctx.fillStyle = ['#5fd94f', '#b34bd6', '#5ad2ff', '#f0c8a4', '#ffc23d'][i];
    ctx.beginPath();
    ctx.ellipse(x, y, 13, 18, 0, 0, 7); ctx.fill();
    ctx.fillStyle = 'rgba(0,0,0,.7)';
    ctx.font = '8px "Space Grotesk",sans-serif';
    ctx.fillText(names[i], x - 14, H - 12);
  }
  ctx.fillStyle = 'rgba(239,233,255,.85)';
  ctx.font = 'bold 15px "Space Grotesk",sans-serif';
  ctx.fillText('THE CAST', 22, 34);
  ctx.fillStyle = 'rgba(239,233,255,.5)';
  ctx.font = '11px "Space Grotesk",sans-serif';
  ctx.fillText('(five people. one script.)', 22, 52);
}

function drawSign(ctx, W, H, t) {
  ctx.fillStyle = '#e8e2c8';
  ctx.save();
  ctx.translate(W / 2, H / 2);
  ctx.rotate(-0.05);
  rr(ctx, -66, -44, 132, 88, 6); ctx.fill();
  ctx.strokeStyle = '#8a7a55'; ctx.lineWidth = 3;
  rr(ctx, -66, -44, 132, 88, 6); ctx.stroke();
  ctx.fillStyle = '#3a2f1c';
  ctx.font = 'bold 15px "Space Grotesk",sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('DO NOT', 0, -12);
  ctx.fillText('READ THIS', 0, 8);
  ctx.fillText('SIGN', 0, 28);
  ctx.restore();
}

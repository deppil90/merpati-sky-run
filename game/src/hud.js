// Merpati Sky Run — the HUD: lit instruments over the scene.
// Every readout the rules ask for lives here: altitude, speed and heading,
// plus the tapes, the artificial horizon, throttle, fuel and the score.
// All of it is drawn on the canvas, so the screenshots carry it.

const AMBER = '#ffd166';
const CYAN = '#7fd4ff';
const GREEN = '#6ee78c';
const RED = '#ff6b5e';
const PANEL = 'rgba(6, 16, 26, 0.55)';
const PANEL_EDGE = 'rgba(255, 255, 255, 0.22)';

function panel(ctx, x, y, w, h) {
  ctx.save();
  ctx.fillStyle = PANEL;
  ctx.strokeStyle = PANEL_EDGE;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 6);
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

function label(ctx, str, x, y, color, size, align) {
  ctx.save();
  ctx.font = `600 ${size}px system-ui, sans-serif`;
  ctx.fillStyle = color;
  ctx.textAlign = align || 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(str, x, y);
  ctx.restore();
}

function headingName(deg) {
  const names = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];
  return names[Math.round((((deg % 360) + 360) % 360) / 45) % 8];
}

/** The compass strip across the top, centred on the heading. */
export function drawCompass(ctx, w, heading) {
  const cx = w / 2;
  const y = 26;
  panel(ctx, cx - 190, 8, 380, 36);
  ctx.save();
  ctx.beginPath();
  ctx.rect(cx - 186, 10, 372, 32);
  ctx.clip();
  for (let d = -90; d <= 90; d += 5) {
    const deg = Math.round(heading + d);
    const x = cx + d * 2;
    const major = ((deg % 45) + 45) % 45 === 0;
    ctx.strokeStyle = major ? AMBER : 'rgba(255,255,255,0.5)';
    ctx.lineWidth = major ? 2 : 1;
    ctx.beginPath();
    ctx.moveTo(x, y - 8);
    ctx.lineTo(x, y + (major ? 8 : 3));
    ctx.stroke();
    if (major) {
      const norm = ((deg % 360) + 360) % 360;
      const text = norm % 90 === 0 ? headingName(norm) : String(norm);
      label(ctx, text, x, y + 14, '#ffffff', 10, 'center');
    }
  }
  ctx.restore();
  ctx.save();
  ctx.fillStyle = AMBER;
  ctx.beginPath();
  ctx.moveTo(cx, 8);
  ctx.lineTo(cx - 5, 1);
  ctx.lineTo(cx + 5, 1);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
  label(ctx, `${String(Math.round(((heading % 360) + 360) % 360)).padStart(3, '0')}°`, cx, 52, AMBER, 12, 'center');
}

/** A vertical tape: digital value on top, a moving scale beside it. */
function drawTape(ctx, x, y, value, unit, color, ticks) {
  panel(ctx, x - 34, y - 92, 68, 184);
  label(ctx, String(Math.round(value)), x, y - 72, color, 20, 'center');
  label(ctx, unit, x, y - 52, 'rgba(255,255,255,0.75)', 10, 'center');
  ctx.save();
  ctx.beginPath();
  ctx.rect(x - 30, y - 40, 60, 128);
  ctx.clip();
  const step = ticks.step;
  const span = 90;
  const base = Math.floor((value - span) / step) * step;
  for (let v = base; v <= value + span; v += step) {
    const yy = y + 24 - ((v - value) / span) * 64;
    const major = v % ticks.major === 0;
    ctx.strokeStyle = major ? 'rgba(255,255,255,0.85)' : 'rgba(255,255,255,0.35)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(x - 26, yy);
    ctx.lineTo(x - (major ? 14 : 20), yy);
    ctx.stroke();
    if (major) label(ctx, String(v), x + 2, yy, '#ffffff', 10, 'left');
  }
  ctx.restore();
  ctx.save();
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(x - 34, y + 24);
  ctx.lineTo(x - 26, y + 19);
  ctx.lineTo(x - 26, y + 29);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

/** The artificial horizon: a lit gauge that rolls with the bank. */
export function drawHorizon(ctx, cx, cy, radius, bank, pitch) {
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, radius, 0, Math.PI * 2);
  ctx.clip();
  ctx.fillStyle = '#2f6fb4';
  ctx.fillRect(cx - radius, cy - radius, radius * 2, radius * 2);
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(bank);
  ctx.translate(0, pitch * radius * 0.9);
  ctx.fillStyle = '#3d7a44';
  ctx.fillRect(-radius, 0, radius * 2, radius);
  ctx.fillStyle = '#2f6fb4';
  ctx.fillRect(-radius, -radius, radius * 2, radius);
  ctx.strokeStyle = 'rgba(255,255,255,0.9)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(-radius, 0);
  ctx.lineTo(radius, 0);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(255,255,255,0.45)';
  ctx.lineWidth = 1;
  for (const dy of [-22, 22]) {
    ctx.beginPath();
    ctx.moveTo(-radius * 0.45, dy);
    ctx.lineTo(radius * 0.45, dy);
    ctx.stroke();
  }
  ctx.restore();
  // Fixed aircraft symbol over the rolling horizon.
  ctx.strokeStyle = AMBER;
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(cx - radius * 0.55, cy);
  ctx.lineTo(cx - radius * 0.12, cy);
  ctx.moveTo(cx + radius * 0.12, cy);
  ctx.lineTo(cx + radius * 0.55, cy);
  ctx.moveTo(cx, cy - 5);
  ctx.lineTo(cx, cy + 5);
  ctx.stroke();
  ctx.restore();
  ctx.save();
  ctx.strokeStyle = PANEL_EDGE;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(cx, cy, radius, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();
}

/** A horizontal bar with a label and a value. */
function drawBar(ctx, x, y, w, frac, color, name, text) {
  panel(ctx, x - 6, y - 13, w + 12, 30);
  label(ctx, name, x, y - 4, 'rgba(255,255,255,0.8)', 10, 'left');
  ctx.save();
  ctx.fillStyle = 'rgba(255,255,255,0.16)';
  ctx.fillRect(x, y + 4, w, 7);
  ctx.fillStyle = color;
  ctx.fillRect(x, y + 4, Math.max(0, Math.min(1, frac)) * w, 7);
  ctx.restore();
  label(ctx, text, x + w, y - 4, '#ffffff', 11, 'right');
}

/** The whole HUD for one frame. `s` is the world snapshot. */
export function drawHud(ctx, w, h, s) {
  drawCompass(ctx, w, s.headingDeg);

  // Score block, top left.
  panel(ctx, 12, 8, 218, 64);
  label(ctx, 'SCORE', 24, 22, 'rgba(255,255,255,0.7)', 10, 'left');
  label(ctx, String(s.score), 24, 44, AMBER, 22, 'left');
  label(ctx, `RINGS ${s.ringsPassed}/${s.ringsTotal}`, 132, 26, CYAN, 12, 'left');
  label(ctx, s.timeText, 132, 46, '#ffffff', 12, 'left');
  label(ctx, s.missionName, 24, 62, 'rgba(255,255,255,0.85)', 11, 'left');

  // Goal line, top right.
  panel(ctx, w - 312, 8, 300, 36);
  label(ctx, s.goal, w - 300, 26, '#ffffff', 12, 'left');

  // Tapes.
  drawTape(ctx, 52, h / 2, s.speedKmh, 'km/h', CYAN, { step: 20, major: 100 });
  drawTape(ctx, w - 52, h / 2, s.altitude, 'm', AMBER, { step: 25, major: 100 });

  // Artificial horizon, bottom centre.
  drawHorizon(ctx, w / 2, h - 64, 46, s.bank, s.pitchNorm);

  // Throttle and fuel.
  drawBar(ctx, 24, h - 34, 150, s.throttle, CYAN, 'THR', `${Math.round(s.throttle * 100)}%`);
  const fuelColor = s.fuelFrac < 0.16 ? RED : GREEN;
  drawBar(ctx, w - 186, h - 34, 150, s.fuelFrac, fuelColor, 'FUEL', `${Math.round(s.fuelFrac * 100)}%`);

  // Centre reticle.
  ctx.save();
  ctx.strokeStyle = 'rgba(255,255,255,0.85)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(w / 2, h * 0.44, 10, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(w / 2 - 16, h * 0.44);
  ctx.lineTo(w / 2 - 6, h * 0.44);
  ctx.moveTo(w / 2 + 6, h * 0.44);
  ctx.lineTo(w / 2 + 16, h * 0.44);
  ctx.moveTo(w / 2, h * 0.44 - 16);
  ctx.lineTo(w / 2, h * 0.44 - 6);
  ctx.moveTo(w / 2, h * 0.44 + 6);
  ctx.lineTo(w / 2, h * 0.44 + 16);
  ctx.stroke();
  ctx.restore();

  // Flashing warnings.
  if (s.warning) {
    const blink = Math.floor(s.time * 4) % 2 === 0;
    if (blink) {
      ctx.save();
      ctx.font = '700 26px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillStyle = RED;
      ctx.shadowColor = RED;
      ctx.shadowBlur = 16;
      ctx.fillText(s.warning, w / 2, h * 0.3);
      ctx.restore();
    }
  }

  // Score toast.
  if (s.toast && s.toastAge < 1.6) {
    ctx.save();
    ctx.globalAlpha = Math.max(0, 1 - s.toastAge / 1.6);
    ctx.font = '700 24px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = AMBER;
    ctx.shadowColor = AMBER;
    ctx.shadowBlur = 12;
    ctx.fillText(s.toast, w / 2, h * 0.36);
    ctx.restore();
  }
}

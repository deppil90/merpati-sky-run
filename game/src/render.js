// Merpati Sky Run — the scene renderer: sky, valley, rings, aircraft.
// A small perspective projector turns world points into screen points;
// the ground is drawn as strips from far to near, so the river, the
// fields and the runway all read from the air.

import { VIEW, SKY } from './config.js';
import { heightAt, groundColor } from './terrain.js';
import { drawPlane, drawShadow } from './plane.js';
import { mulberry32, range } from './random.js';

const FAR = 1500;
const ROWS = 56;
const SAMPLES = 28;

function parseColor(color) {
  if (color[0] === '#') {
    const n = parseInt(color.slice(1), 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  }
  const m = /rgb\((\d+),(\d+),(\d+)\)/.exec(color);
  return m ? [Number(m[1]), Number(m[2]), Number(m[3])] : [128, 128, 128];
}

function mix(a, b, t) {
  const r = Math.round(a[0] + (b[0] - a[0]) * t);
  const g = Math.round(a[1] + (b[1] - a[1]) * t);
  const bl = Math.round(a[2] + (b[2] - a[2]) * t);
  return `rgb(${r},${g},${bl})`;
}

/** The sky: seeded clouds and a fixed sun. */
export function createSky(seed) {
  const rng = mulberry32(seed ^ 0x51ab);
  const clouds = [];
  for (let i = 0; i < 16; i++) {
    clouds.push({
      x: range(rng, -900, 900),
      z: range(rng, 100, 3200),
      y: range(rng, 150, 240),
      r: range(rng, 34, 78),
      drift: range(rng, 1, 3),
    });
  }
  return { clouds, sunAzimuth: -0.62, sunElevation: 0.34 };
}

function makeCamera(world, time, menu) {
  if (menu) {
    const sway = Math.sin(time * 0.07) * 0.4;
    return {
      x: world.x - Math.sin(world.heading + sway) * 46,
      y: world.y + 26,
      z: world.z - Math.cos(world.heading + sway) * 46,
      heading: world.heading + sway,
      pitch: -0.05,
    };
  }
  return {
    x: world.x - Math.sin(world.heading) * 15,
    y: world.y + 6.5,
    z: world.z - Math.cos(world.heading) * 15,
    heading: world.heading,
    pitch: world.pitch * 0.55 - 0.015,
  };
}

/** Project a world point into screen space; null when behind the camera. */
function project(cam, view, wx, wy, wz) {
  const dx = wx - cam.x;
  const dy = wy - cam.y;
  const dz = wz - cam.z;
  const sinH = Math.sin(cam.heading);
  const cosH = Math.cos(cam.heading);
  const xr = dx * cosH - dz * sinH;
  const zr = dx * sinH + dz * cosH;
  if (zr < 2) return null;
  // Pitching the camera up (positive pitch) lowers the horizon on screen:
  // a point's height above the view direction is dy/zr minus the pitch.
  const yr = dy - zr * Math.tan(cam.pitch);
  const f = view.f * (view.h / 800);
  const horizonY = view.h * VIEW.horizonFraction;
  return {
    x: view.w / 2 + (xr / zr) * f,
    y: horizonY - (yr / zr) * f,
    s: f / zr,
  };
}

function drawSky(ctx, view, palette, time) {
  const g = ctx.createLinearGradient(0, 0, 0, view.h);
  g.addColorStop(0, palette.top);
  g.addColorStop(0.45, palette.mid);
  g.addColorStop(0.62, palette.low);
  g.addColorStop(1, palette.low);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, view.w, view.h);
}

function drawSun(ctx, cam, view, sky, time) {
  const el = sky.sunElevation;
  const az = cam.heading + sky.sunAzimuth;
  const wx = cam.x + Math.sin(az) * Math.cos(el) * 1900;
  const wy = cam.y + Math.sin(el) * 1900;
  const wz = cam.z + Math.cos(az) * Math.cos(el) * 1900;
  const p = project(cam, view, wx, wy, wz);
  if (!p) return;
  const r = 34;
  const g = ctx.createRadialGradient(p.x, p.y, 2, p.x, p.y, r * 2.6);
  g.addColorStop(0, 'rgba(255, 243, 196, 0.95)');
  g.addColorStop(0.25, 'rgba(255, 220, 130, 0.55)');
  g.addColorStop(1, 'rgba(255, 220, 130, 0)');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(p.x, p.y, r * 2.6, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#fff6cf';
  ctx.beginPath();
  ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
  ctx.fill();
}

function drawClouds(ctx, cam, view, sky, time) {
  for (const c of sky.clouds) {
    const wx = c.x + time * c.drift;
    const p = project(cam, view, wx, c.y, c.z);
    if (!p) continue;
    const r = Math.max(2, c.r * p.s);
    if (r < 3 || p.x < -120 || p.x > view.w + 120 || p.y < -80 || p.y > view.h * 0.75) continue;
    ctx.save();
    ctx.globalAlpha = 0.82;
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.ellipse(p.x, p.y, r, r * 0.36, 0, 0, Math.PI * 2);
    ctx.ellipse(p.x - r * 0.55, p.y + r * 0.08, r * 0.55, r * 0.26, 0, 0, Math.PI * 2);
    ctx.ellipse(p.x + r * 0.55, p.y + r * 0.06, r * 0.6, r * 0.28, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}

function drawGround(ctx, cam, view, world, fogRgb) {
  const terrain = world.terrain;
  const horizonY = view.h * VIEW.horizonFraction;
  const sinH = Math.sin(cam.heading);
  const cosH = Math.cos(cam.heading);
  // Forward and right unit vectors on the ground plane.
  const fx = sinH;
  const fz = cosH;
  const rx = cosH;
  const rz = -sinH;
  const depths = [];
  for (let i = 0; i <= ROWS; i++) {
    depths.push(10 * Math.pow(FAR / 10, i / ROWS));
  }
  // Projected rows, far to near; each row is SAMPLES+1 screen points.
  const rows = [];
  for (let i = 0; i <= ROWS; i++) {
    const d = depths[i];
    const cx = cam.x + fx * d;
    const cz = cam.z + fz * d;
    const halfW = d * 1.18;
    const pts = [];
    for (let j = 0; j <= SAMPLES; j++) {
      const l = -halfW + (2 * halfW * j) / SAMPLES;
      const wx = cx + rx * l;
      const wz = cz + rz * l;
      const wy = heightAt(terrain, wx, wz);
      const p = project(cam, view, wx, wy, wz);
      pts.push({ p, wx, wz, d });
    }
    rows.push(pts);
  }
  // Fill quads between consecutive rows, far to near.
  for (let i = 0; i < ROWS; i++) {
    const far = rows[i];
    const near = rows[i + 1];
    for (let j = 0; j < SAMPLES; j++) {
      const a = far[j];
      const b = far[j + 1];
      const c = near[j + 1];
      const d2 = near[j];
      if (!a.p || !b.p || !c.p || !d2.p) continue;
      const fog = Math.min(0.55, d2.d / FAR);
      const base = parseColor(groundColor(terrain, d2.wx, d2.wz));
      ctx.fillStyle = mix(base, fogRgb, fog);
      ctx.beginPath();
      ctx.moveTo(a.p.x, a.p.y);
      ctx.lineTo(b.p.x, b.p.y);
      ctx.lineTo(c.p.x, c.p.y);
      ctx.lineTo(d2.p.x, d2.p.y);
      ctx.closePath();
      ctx.fill();
    }
  }
  // A soft haze band right at the true horizon, which moves with pitch.
  const horizonScreenY = horizonY + Math.tan(cam.pitch) * view.f * (view.h / 800);
  const hg = ctx.createLinearGradient(0, horizonScreenY - 26, 0, horizonScreenY + 30);
  hg.addColorStop(0, 'rgba(207, 224, 234, 0)');
  hg.addColorStop(1, 'rgba(207, 224, 234, 0.3)');
  ctx.fillStyle = hg;
  ctx.fillRect(0, horizonScreenY - 26, view.w, 56);
}

function drawRings(ctx, cam, view, world) {
  const next = world.rings.find((r) => !r.passed) || null;
  for (const ring of world.rings) {
    if (ring.passed) continue;
    const p = project(cam, view, ring.x, ring.y, ring.z);
    if (!p) continue;
    const dist = Math.hypot(ring.x - cam.x, ring.y - cam.y, ring.z - cam.z);
    if (dist > 1600) continue;
    const radius = Math.max(2, ring.radius * p.s);
    const isNext = ring === next;
    const color = isNext ? 'rgba(255, 214, 90, 0.95)' : 'rgba(255, 214, 90, 0.45)';
    ctx.save();
    ctx.strokeStyle = color;
    ctx.lineWidth = Math.max(2, radius * 0.14);
    ctx.shadowColor = color;
    ctx.shadowBlur = 16;
    ctx.beginPath();
    ctx.arc(p.x, p.y, radius, 0, Math.PI * 2);
    ctx.stroke();
    ctx.shadowBlur = 0;
    ctx.fillStyle = 'rgba(255, 214, 90, 0.08)';
    ctx.beginPath();
    ctx.arc(p.x, p.y, radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    // A light pillar above the next ring, so it can be found from afar.
    if (isNext) {
      const top = project(cam, view, ring.x, ring.y + 130, ring.z);
      if (top) {
        ctx.save();
        ctx.strokeStyle = 'rgba(255, 214, 90, 0.22)';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(p.x, p.y);
        ctx.lineTo(top.x, top.y);
        ctx.stroke();
        ctx.restore();
      }
    }
  }
}

function drawBursts(ctx, cam, view, world) {
  for (const b of world.bursts) {
    const p = project(cam, view, b.x, b.y, b.z);
    if (!p) continue;
    const age = b.age;
    const count = 14;
    ctx.save();
    for (let i = 0; i < count; i++) {
      const ang = (i / count) * Math.PI * 2 + b.x * 0.01;
      const dist = age * 90 * (0.6 + ((i * 37) % 10) / 18);
      const alpha = Math.max(0, 1 - age / 1.2);
      ctx.globalAlpha = alpha;
      ctx.fillStyle = i % 3 === 0 ? '#ffd65a' : '#6ee78c';
      ctx.beginPath();
      ctx.arc(p.x + Math.cos(ang) * dist * p.s * 8, p.y + Math.sin(ang) * dist * p.s * 8, Math.max(1.5, 4 * p.s * 8 * (1 - age)), 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }
}

/** Draw the whole scene for one frame. */
export function renderScene(ctx, world, sky, view, time, menu) {
  const palette =
    world.mission.sky === 'sunset'
      ? { top: SKY.sunsetTop, mid: SKY.sunsetMid, low: SKY.sunsetLow }
      : { top: SKY.dayTop, mid: SKY.dayMid, low: SKY.dayLow };
  const cam = makeCamera(world, time, menu);
  const fogRgb = parseColor(SKY.fogColor);
  drawSky(ctx, view, palette, time);
  drawSun(ctx, cam, view, sky, time);
  drawClouds(ctx, cam, view, sky, time);
  drawGround(ctx, cam, view, world, fogRgb);
  drawRings(ctx, cam, view, world);
  drawBursts(ctx, cam, view, world);

  // The aircraft's shadow on the ground below it.
  const groundY = heightAt(world.terrain, world.x, world.z);
  const shadowP = project(cam, view, world.x, groundY + 0.4, world.z);
  if (shadowP) {
    const alt = Math.max(0, world.y - groundY);
    drawShadow(ctx, shadowP.x, shadowP.y, Math.max(6, 46 * shadowP.s * 8), 0.42 * Math.max(0, 1 - alt / 160));
  }

  // The aircraft itself, rolled by the bank. Climbing lifts it a touch
  // in the frame; diving drops it.
  const planeY = view.h * 0.62 - world.pitch * 50;
  const crashed = world.state === 'over';
  const flicker = Math.sin(time * 31) * 0.5 + Math.sin(time * 57) * 0.5;
  ctx.save();
  if (crashed) ctx.globalAlpha = 0.85;
  drawPlane(ctx, view.w / 2, planeY, world.bank + (crashed ? 0.85 : 0), 1.2, world.throttle, flicker);
  ctx.restore();
}

/** A clickable menu button. */
export function drawButton(ctx, rect, text, sub, active) {
  ctx.save();
  ctx.fillStyle = active ? 'rgba(255, 209, 102, 0.22)' : 'rgba(6, 16, 26, 0.6)';
  ctx.strokeStyle = active ? '#ffd166' : 'rgba(255,255,255,0.35)';
  ctx.lineWidth = active ? 2 : 1;
  ctx.beginPath();
  ctx.roundRect(rect.x, rect.y, rect.w, rect.h, 8);
  ctx.fill();
  ctx.stroke();
  // Wrap the sub text so it never spills past the card's edges.
  const lines = [];
  if (sub) {
    ctx.font = '400 13px system-ui, sans-serif';
    const maxW = rect.w - 24;
    let line = '';
    for (const word of sub.split(' ')) {
      const next = line ? `${line} ${word}` : word;
      if (ctx.measureText(next).width > maxW && line) {
        lines.push(line);
        line = word;
      } else {
        line = next;
      }
    }
    if (line) lines.push(line);
  }
  ctx.fillStyle = '#ffffff';
  ctx.font = '700 20px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, rect.x + rect.w / 2, rect.y + rect.h / 2 - (lines.length ? 14 : 0));
  if (lines.length) {
    ctx.font = '400 13px system-ui, sans-serif';
    ctx.fillStyle = 'rgba(255,255,255,0.8)';
    lines.forEach((line, i) => {
      ctx.fillText(line, rect.x + rect.w / 2, rect.y + rect.h / 2 + 12 + i * 16);
    });
  }
  ctx.restore();
}

/** The title menu over the valley. Returns the mission button rects. */
export function drawMenu(ctx, view, missions, selected) {
  const w = view.w;
  const h = view.h;
  ctx.save();
  ctx.fillStyle = 'rgba(4, 10, 18, 0.28)';
  ctx.fillRect(0, 0, w, h);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffffff';
  ctx.font = '800 64px system-ui, sans-serif';
  ctx.shadowColor = 'rgba(0,0,0,0.5)';
  ctx.shadowBlur = 18;
  ctx.fillText('MERPATI SKY RUN', w / 2, 108);
  ctx.shadowBlur = 0;
  ctx.font = '400 20px system-ui, sans-serif';
  ctx.fillStyle = '#ffd166';
  ctx.fillText('A dove jet, a wide valley, and rings to thread.', w / 2, 146);
  ctx.restore();

  const bw = 300;
  const bh = 92;
  const gap = 24;
  const total = missions.length * bw + (missions.length - 1) * gap;
  const rects = [];
  missions.forEach((m, i) => {
    const rect = { x: w / 2 - total / 2 + i * (bw + gap), y: 210, w: bw, h: bh };
    drawButton(ctx, rect, `${i + 1}. ${m.name}`, m.blurb, selected === i);
    rects.push(rect);
  });

  ctx.save();
  ctx.textAlign = 'center';
  ctx.fillStyle = 'rgba(255,255,255,0.92)';
  ctx.font = '400 15px system-ui, sans-serif';
  ctx.fillText('Arrows fly · W / S throttle · Space brake · P pause · R restart · N mute', w / 2, 350);
  ctx.fillText('Click a mission, or press 1, 2 or 3. Take off from the runway, mind your fuel.', w / 2, 376);
  ctx.fillStyle = 'rgba(255,255,255,0.6)';
  ctx.font = '400 13px system-ui, sans-serif';
  ctx.fillText('An original game: its own valley, its own dove jet, its own name.', w / 2, h - 24);
  ctx.restore();
  return rects;
}

/** The end-of-flight panel. Returns the two button rects. */
export function drawEnd(ctx, view, snap) {
  const w = view.w;
  const h = view.h;
  ctx.save();
  ctx.fillStyle = 'rgba(4, 10, 18, 0.55)';
  ctx.fillRect(0, 0, w, h);
  ctx.textAlign = 'center';
  const done = snap.state === 'done';
  ctx.fillStyle = done ? '#6ee78c' : '#ff6b5e';
  ctx.font = '800 52px system-ui, sans-serif';
  ctx.fillText(done ? (snap.landed ? 'LANDED!' : 'MISSION COMPLETE') : 'CRASHED', w / 2, h / 2 - 96);
  ctx.fillStyle = '#ffffff';
  ctx.font = '400 19px system-ui, sans-serif';
  ctx.fillText(
    snap.state === 'over' ? snap.overReason || 'Your flight is over.' : `${snap.missionName} — all rings flown.`,
    w / 2,
    h / 2 - 56,
  );
  ctx.font = '700 30px system-ui, sans-serif';
  ctx.fillStyle = '#ffd166';
  ctx.fillText(`SCORE ${snap.score}`, w / 2, h / 2 - 8);
  ctx.font = '400 17px system-ui, sans-serif';
  ctx.fillStyle = 'rgba(255,255,255,0.9)';
  ctx.fillText(`Rings ${snap.ringsPassed}/${snap.ringsTotal}   ·   Time ${snap.timeText}`, w / 2, h / 2 + 28);
  ctx.restore();
  const rects = [
    { x: w / 2 - 320, y: h / 2 + 62, w: 300, h: 56 },
    { x: w / 2 + 20, y: h / 2 + 62, w: 300, h: 56 },
  ];
  drawButton(ctx, rects[0], 'Fly again (R)', '', false);
  drawButton(ctx, rects[1], 'Change mission (M)', '', false);
  return rects;
}

/** The pause veil. */
export function drawPaused(ctx, view) {
  ctx.save();
  ctx.fillStyle = 'rgba(4, 10, 18, 0.5)';
  ctx.fillRect(0, 0, view.w, view.h);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffffff';
  ctx.font = '800 44px system-ui, sans-serif';
  ctx.fillText('PAUSED', view.w / 2, view.h / 2);
  ctx.font = '400 16px system-ui, sans-serif';
  ctx.fillText('P to resume · R to restart · M for the menu', view.w / 2, view.h / 2 + 36);
  ctx.restore();
}

// Merpati Sky Run — bootstrap: the loop, the screens and the wiring.
// The world steps at fixed slices, the renderer draws every frame, and
// the HUD, the menu and the end panels sit on top.

import { MISSIONS } from './config.js';
import {
  createWorld,
  launch,
  stepWorld,
  snapshot,
  STATE_MENU,
  STATE_FLYING,
  STATE_PAUSED,
  STATE_OVER,
  STATE_DONE,
} from './world.js';
import { createSky, renderScene, drawMenu, drawEnd, drawPaused } from './render.js';
import { drawHud } from './hud.js';
import { Input } from './input.js';
import { SoundEngine } from './audio.js';
import { stageShot } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const statusLine = document.getElementById('status');

const params = new URLSearchParams(location.search);
const shotName = params.get('shot');
const seed = Number(params.get('seed') || 7) || 7;

const view = { w: 1280, h: 800, f: 620 };
let dpr = 1;

function resize() {
  dpr = Math.min(2, window.devicePixelRatio || 1);
  const w = window.innerWidth;
  const h = window.innerHeight;
  canvas.width = Math.round(w * dpr);
  canvas.height = Math.round(h * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  view.w = w;
  view.h = h;
}
window.addEventListener('resize', resize);
resize();

const input = new Input();
input.attach(canvas);
const sound = new SoundEngine();
input.onFirstGesture = () => sound.ensure();

let world = createWorld(seed, MISSIONS[0].id);
let sky = createSky(seed);
let selected = 0;
let menuRects = [];
let endRects = [];
let animTime = 0;
let frozenTime = null;
let lastState = null;

function setStatus(text) {
  if (statusLine) statusLine.textContent = text;
}

function goMenu() {
  world = createWorld(seed, MISSIONS[selected].id);
  sky = createSky(seed);
  world.state = STATE_MENU;
  setStatus('Merpati Sky Run menu. Choose a mission.');
}

function startMission(index) {
  selected = index;
  world = createWorld(seed, MISSIONS[index].id);
  sky = createSky(seed);
  launch(world);
  sound.ensure();
  sound.click();
  setStatus(`Flying ${MISSIONS[index].name}. Score 0.`);
}

function drainEvents() {
  for (const e of world.events) {
    if (e === 'ring') sound.ring();
    else if (e === 'crash') sound.crash();
    else if (e === 'done') sound.ring();
  }
  world.events.length = 0;
}

function hit(rect, click) {
  return click && click.x >= rect.x && click.x <= rect.x + rect.w && click.y >= rect.y && click.y <= rect.y + rect.h;
}

// Screenshot mode: stage the scene once, then hold the frame still.
if (shotName) {
  const missionId = shotName === 'canyon' ? 'river' : shotName === 'runway' ? 'landing' : 'rings';
  world = createWorld(seed, missionId);
  sky = createSky(seed);
  launch(world);
  stageShot(shotName, world);
  frozenTime = world.time;
  setStatus(`Screenshot scene ${shotName}.`);
}

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  animTime += dt;
  const time = frozenTime === null ? animTime : frozenTime;

  if (!shotName) {
    const click = input.takeClick();
    if (world.state === STATE_MENU) {
      for (let i = 0; i < menuRects.length; i++) {
        if (hit(menuRects[i], click)) {
          startMission(i);
          break;
        }
      }
      if (input.pressed('Digit1')) startMission(0);
      else if (input.pressed('Digit2')) startMission(1);
      else if (input.pressed('Digit3')) startMission(2);
      else if (input.pressed('Enter')) startMission(selected);
      if (input.pressed('KeyN')) {
        sound.setMuted(!sound.muted);
      }
    } else if (world.state === STATE_FLYING) {
      const ctl = {
        pitch: input.pitchInput(),
        bank: input.bankInput(),
        throttle: input.throttleInput(),
        brake: input.brake(),
      };
      stepWorld(world, dt, ctl);
      drainEvents();
      sound.update(world.throttle, Math.min(1, world.speed / 96), true);
      if (input.pressed('KeyP')) {
        world.state = STATE_PAUSED;
        setStatus('Paused.');
      } else if (input.pressed('KeyR')) {
        startMission(selected);
      } else if (input.pressed('KeyM')) {
        goMenu();
      } else if (input.pressed('KeyN')) {
        sound.setMuted(!sound.muted);
      }
    } else if (world.state === STATE_PAUSED) {
      sound.update(0, 0, false);
      if (input.pressed('KeyP')) {
        world.state = STATE_FLYING;
        setStatus(`Flying ${world.mission.name}.`);
      } else if (input.pressed('KeyR')) {
        startMission(selected);
      } else if (input.pressed('KeyM')) {
        goMenu();
      }
    } else if (world.state === STATE_OVER || world.state === STATE_DONE) {
      sound.update(0, 0, false);
      if (hit(endRects[0], click)) startMission(selected);
      else if (hit(endRects[1], click)) goMenu();
      else if (input.pressed('KeyR')) startMission(selected);
      else if (input.pressed('KeyM')) goMenu();
    }
    if (world.state !== lastState) {
      if (world.state === STATE_OVER) setStatus(`Crashed. ${world.overReason || ''} Score ${world.score}.`);
      if (world.state === STATE_DONE) setStatus(`Mission complete. Score ${world.score}.`);
      lastState = world.state;
    }
  }

  const snap = snapshot(world);
  const inMenu = world.state === STATE_MENU;
  renderScene(ctx, world, sky, view, time, inMenu);
  if (world.state === STATE_MENU) {
    menuRects = drawMenu(ctx, view, MISSIONS, selected);
  } else {
    drawHud(ctx, view.w, view.h, snap);
    if (world.state === STATE_PAUSED) drawPaused(ctx, view);
    else if (world.state === STATE_OVER || world.state === STATE_DONE) {
      endRects = drawEnd(ctx, view, snap);
    }
  }

  if (shotName && !window.__shotReady) {
    window.__shotReady = true;
  }
  input.endFrame();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

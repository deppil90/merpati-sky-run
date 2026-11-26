// Merpati Sky Run — the world: flight, missions, rings and crashes.
// One fixed step at a time: throttle, pitch and bank in, a new aircraft
// state out, plus the events the game answers with sound and toasts.

import { PLANE, FUEL, RINGS, SCORE, MISSIONS } from './config.js';
import { createTerrain, heightAt, riverXAt, onRunway, inRiver, RUNWAY_LENGTH } from './terrain.js';
import { mulberry32, range } from './random.js';

export const STATE_MENU = 'menu';
export const STATE_FLYING = 'flying';
export const STATE_PAUSED = 'paused';
export const STATE_OVER = 'over';
export const STATE_DONE = 'done';

const ROTATE_SPEED = 34;
const LAND_SPEED_MAX = 58;
const LAND_SPEED_MIN = 20;
const LAND_SINK_MAX = 7;

function formatTime(seconds) {
  const m = Math.floor(seconds / 60);
  const s = Math.floor(seconds % 60);
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

/** Lay the rings for a mission along the valley. */
function buildRings(terrain, mission, rng) {
  const rings = [];
  if (mission.id === 'landing') {
    const spots = [
      { z: 1200, dx: 0, y: 80 },
      { z: 2200, dx: 50, y: 95 },
      { z: 2700, dx: 0, y: 110 },
      { z: 1500, dx: 0, y: 55 },
    ];
    for (const s of spots) {
      rings.push({
        x: riverXAt(terrain, s.z) * 0.4 + s.dx,
        y: s.y,
        z: s.z,
        radius: RINGS.radius,
        passed: false,
      });
    }
    return rings;
  }
  const count = mission.rings;
  const low = mission.id === 'river';
  const startZ = 1100;
  const spacing = low ? 380 : 430;
  for (let i = 0; i < count; i++) {
    const z = startZ + i * spacing;
    const dx = low ? range(rng, -28, 28) : range(rng, -70, 70);
    rings.push({
      x: riverXAt(terrain, z) + dx,
      y: low ? range(rng, 26, 58) : range(rng, 55, 115),
      z,
      radius: RINGS.radius,
      passed: false,
    });
  }
  return rings;
}

export function createWorld(seed, missionId) {
  const mission = MISSIONS.find((m) => m.id === missionId) || MISSIONS[0];
  const terrain = createTerrain(seed);
  const rng = mulberry32(seed ^ 0x9e3779b9);
  const world = {
    seed,
    mission,
    terrain,
    state: STATE_MENU,
    x: 0,
    y: 0.6,
    z: 60,
    heading: 0,
    speed: 0,
    throttle: 0,
    pitch: 0,
    bank: 0,
    fuel: FUEL.capacity,
    score: 0,
    rings: buildRings(terrain, mission, rng),
    ringsPassed: 0,
    time: 0,
    toast: null,
    toastAge: 99,
    warning: null,
    overReason: null,
    landed: false,
    bursts: [],
    events: [],
    shake: 0,
    verticalSpeed: 0,
    lowFuelWarned: false,
  };
  return world;
}

/** Start flying from the menu: back on the runway, engines idle. */
export function launch(world) {
  world.state = STATE_FLYING;
  world.x = 0;
  world.y = 0.6;
  world.z = 60;
  world.heading = 0;
  world.speed = 0;
  world.throttle = 0.35;
  world.pitch = 0;
  world.bank = 0;
  world.fuel = FUEL.capacity;
  world.score = 0;
  world.time = 0;
  world.toast = null;
  world.toastAge = 99;
  world.warning = null;
  world.overReason = null;
  world.landed = false;
  world.bursts = [];
  world.events = [];
  world.lowFuelWarned = false;
  for (const r of world.rings) r.passed = false;
  world.ringsPassed = 0;
}

function nextRing(world) {
  return world.rings.find((r) => !r.passed) || null;
}

function crash(world, reason) {
  if (world.state !== STATE_FLYING) return;
  world.state = STATE_OVER;
  world.overReason = reason;
  world.events.push('crash');
  world.shake = 1;
}

function passRing(world, ring) {
  ring.passed = true;
  world.ringsPassed += 1;
  let gained = SCORE.ring;
  let note = `+${SCORE.ring}  RING ${world.ringsPassed}/${world.rings.length}`;
  if (world.y < RINGS.lowAltitudeMax) {
    gained += RINGS.lowAltitudeBonus;
    note = `+${gained}  LOW PASS!`;
  }
  world.score += gained;
  world.fuel = Math.min(FUEL.capacity, world.fuel + FUEL.ringBonus);
  world.toast = note;
  world.toastAge = 0;
  world.bursts.push({ x: ring.x, y: ring.y, z: ring.z, age: 0 });
  world.events.push('ring');
  if (world.ringsPassed === world.rings.length && world.mission.id !== 'landing') {
    world.state = STATE_DONE;
    world.score += Math.max(0, Math.round(600 - world.time) * SCORE.timeBonusPerSecond);
    world.events.push('done');
  }
}

/** One fixed step of flight. `ctl` is { pitch, bank, throttle, brake }. */
export function stepWorld(world, dt, ctl) {
  if (world.state !== STATE_FLYING) return;
  world.time += dt;
  world.toastAge += dt;
  for (const b of world.bursts) b.age += dt;
  world.bursts = world.bursts.filter((b) => b.age < 1.2);
  world.shake = Math.max(0, world.shake - dt * 1.4);

  // Throttle.
  world.throttle = Math.max(0, Math.min(1, world.throttle + ctl.throttle * dt * 0.55));
  if (world.fuel <= 0) world.throttle = Math.min(world.throttle, 0.12);
  if (ctl.brake) world.throttle = Math.max(0, world.throttle - dt * 0.8);

  // Speed chases the throttle, with drag.
  const target = world.throttle * PLANE.maxSpeed;
  const rate = target > world.speed ? PLANE.accel : PLANE.accel * 1.6;
  world.speed += Math.max(-rate * dt, Math.min(rate * dt, target - world.speed));
  if (ctl.brake) world.speed = Math.max(PLANE.minSpeed, world.speed - 26 * dt);
  world.speed = Math.max(0, world.speed);

  // Pitch and bank ease toward the stick.
  const pitchTarget = ctl.pitch * PLANE.pitchMax;
  const bankTarget = ctl.bank * PLANE.bankMax;
  const ease = 1 - Math.exp(-dt * 4.5);
  world.pitch += (pitchTarget - world.pitch) * ease;
  world.bank += (bankTarget - world.bank) * ease;

  // Turning follows the bank, weaker when slow. A right bank (positive
  // roll) turns the nose right, toward +X, so the heading grows.
  const speedFactor = Math.min(1, world.speed / PLANE.cruiseSpeed);
  const turn = world.bank * PLANE.turnRate * speedFactor;
  world.heading += turn * dt;

  // Climb follows the pitch; slow flight sinks, stalled flight sinks hard.
  const stalled = world.speed < PLANE.stallSpeed;
  let climb = Math.sin(world.pitch) * PLANE.climbRate * (0.35 + 0.65 * speedFactor);
  climb -= PLANE.sinkRate * (1 - speedFactor * 0.6);
  if (stalled) climb -= PLANE.stallSink;
  world.verticalSpeed = climb;

  // Advance along the heading.
  world.x += Math.sin(world.heading) * world.speed * dt;
  world.z += Math.cos(world.heading) * world.speed * dt;
  world.y += climb * dt;

  // Ground contact, in order: landing, runway roll, terrain, water.
  // The landing check reads the vertical speed before the roll clamps it.
  const ground = heightAt(world.terrain, world.x, world.z);
  if (world.mission.id === 'landing' && world.ringsPassed === world.rings.length) {
    if (onRunway(world.x, world.z) && world.y <= ground + 1.4) {
      const vs = world.verticalSpeed;
      if (vs > -LAND_SINK_MAX && world.speed >= LAND_SPEED_MIN && world.speed <= LAND_SPEED_MAX && Math.abs(world.bank) < 0.3) {
        world.state = STATE_DONE;
        world.landed = true;
        world.score += SCORE.landing;
        world.toast = `+${SCORE.landing}  LANDED!`;
        world.toastAge = 0;
        world.events.push('done');
        return;
      }
      if (vs <= -LAND_SINK_MAX) {
        crash(world, 'Hard landing — you came down too fast.');
        return;
      }
    }
  }
  if (onRunway(world.x, world.z) && world.y <= ground + 0.6) {
    // Wheels on the runway: rolling is safe at any speed until the end.
    world.y = ground + 0.6;
    world.verticalSpeed = 0;
    if (world.z > RUNWAY_LENGTH + 30 && world.speed > 8) {
      crash(world, 'You ran off the end of the runway.');
      return;
    }
  } else if (world.y <= ground + 0.3) {
    // Actually touching the ground off the runway: a crash, unless the
    // aircraft is barely moving. The 0.3 m band is the contact itself;
    // anything above it is flying, however low, and the PULL UP warning
    // covers the approach.
    if (inRiver(world.terrain, world.x, world.z)) {
      crash(world, 'Ditched in the river.');
    } else if (world.speed > 4) {
      crash(world, 'You hit the terrain.');
    } else {
      world.y = ground + 0.6;
    }
    return;
  }

  // Fuel burns with throttle.
  world.fuel -= (FUEL.drainPerSecond + world.throttle * FUEL.throttleDrain) * dt;
  if (world.fuel <= 0) {
    world.fuel = 0;
    if (!world.lowFuelWarned) {
      world.lowFuelWarned = true;
      world.events.push('fuel-low');
    }
  }

  // Warnings.
  world.warning = null;
  const clearance = world.y - ground;
  if (world.state === STATE_FLYING) {
    if (clearance < 14 && world.speed > 30) world.warning = 'PULL UP';
    else if (stalled && world.y > ground + 8) world.warning = 'STALL';
    else if (world.fuel < FUEL.lowWarning) world.warning = 'LOW FUEL';
  }

  // Rings: crossing a ring's plane inside its circle passes it.
  const ring = nextRing(world);
  if (ring) {
    const prevZ = world.z - Math.cos(world.heading) * world.speed * dt;
    const crossed = (prevZ - ring.z) * (world.z - ring.z) <= 0 && world.speed > 1;
    if (crossed) {
      const dx = world.x - ring.x;
      const dy = world.y - ring.y;
      if (Math.sqrt(dx * dx + dy * dy) < ring.radius + 3) {
        passRing(world, ring);
        if (world.state !== STATE_FLYING) return;
      }
    }
  }

  // The world edge and the ceiling.
  if (world.z < -200 || Math.abs(world.x) > 2400) {
    crash(world, 'You left the valley.');
    return;
  }
  if (world.y > 420) {
    world.y = 420;
    world.warning = 'CEILING';
  }
}

/** A scripted pilot for the screenshot scenes: steer at the next ring. */
export function autopilot(world) {
  const ring = nextRing(world);
  const ctl = { pitch: 0, bank: 0, throttle: 0, brake: false };
  if (!ring) {
    // Landing phase: no rings left — fly the glide path to the runway.
    if (world.mission.id !== 'landing') return ctl;
    const dx = 0 - world.x;
    const dz = 450 - world.z;
    const dist = Math.hypot(dx, dz);
    const wantHeading = Math.atan2(dx, dz);
    let diff = wantHeading - world.heading;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    ctl.bank = Math.max(-1, Math.min(1, diff * 2.2));
    const desiredY = 8 + dist * 0.05;
    ctl.pitch = Math.max(-1, Math.min(1, (desiredY - world.y) * 0.03));
    ctl.throttle = world.speed < 32 ? 0.4 : world.speed > 48 ? -0.3 : 0;
    return ctl;
  }
  // Terrain-aware: never aim below the ground ahead plus a margin, so a
  // ridge between the aircraft and its ring is climbed over, not flown into.
  // And descend on a glide slope: arrive at the ring's altitude as you
  // arrive at the ring, instead of diving early and skimming the valley.
  const ahead = 200;
  const ax = world.x + Math.sin(world.heading) * ahead;
  const az = world.z + Math.cos(world.heading) * ahead;
  const groundAhead = heightAt(world.terrain, ax, az);
  const groundAtRing = heightAt(world.terrain, ring.x, ring.z);
  const dx = ring.x - world.x;
  const dz = ring.z - world.z;
  const dist = Math.hypot(dx, dz);
  const glideY = ring.y + dist * 0.045;
  const desiredY = Math.max(glideY, groundAhead + 30, groundAtRing + 25);
  const wantHeading = Math.atan2(dx, dz);
  let diff = wantHeading - world.heading;
  while (diff > Math.PI) diff -= Math.PI * 2;
  while (diff < -Math.PI) diff += Math.PI * 2;
  ctl.bank = Math.max(-1, Math.min(1, diff * 2.2));
  ctl.pitch = Math.max(-1, Math.min(1, (desiredY - world.y) * 0.03));
  ctl.throttle = world.speed < 58 ? 0.6 : world.speed > 72 ? -0.4 : 0;
  return ctl;
}

/** The snapshot the renderer and the HUD draw from. */
export function snapshot(world) {
  const headingDeg = ((world.heading * 180) / Math.PI % 360 + 360) % 360;
  return {
    state: world.state,
    missionName: world.mission.name,
    goal: world.mission.goal,
    ringsTotal: world.rings.length,
    ringsPassed: world.ringsPassed,
    score: world.score,
    timeText: formatTime(world.time),
    time: world.time,
    altitude: Math.max(0, Math.round(world.y)),
    speedKmh: Math.round(world.speed * 3.6),
    headingDeg,
    throttle: world.throttle,
    fuel: Math.max(0, world.fuel),
    fuelFrac: Math.max(0, Math.min(1, world.fuel / FUEL.capacity)),
    bank: world.bank,
    pitchNorm: Math.max(-1, Math.min(1, world.pitch / PLANE.pitchMax)),
    warning: world.warning,
    toast: world.toast,
    toastAge: world.toastAge,
    overReason: world.overReason,
    landed: world.landed,
  };
}

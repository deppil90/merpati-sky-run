// Merpati Sky Run — the screenshot scenes behind ?shot=cover|canyon|runway|ring.
// Each one flies the real rules forward from a fresh world with a scripted
// pilot, then freezes the frame: what a short game really looks like, and
// the same seed always gives the same frame.

import { stepWorld, autopilot, STATE_FLYING } from './world.js';

const STEP = 1 / 60;

function distanceToRing(world, ring) {
  const dx = ring.x - world.x;
  const dy = ring.y - world.y;
  const dz = ring.z - world.z;
  return Math.sqrt(dx * dx + dy * dy + dz * dz);
}

function flyUntil(world, stop, capSeconds) {
  const cap = Math.floor(capSeconds / STEP);
  for (let i = 0; i < cap; i++) {
    if (world.state !== STATE_FLYING) break;
    if (stop(world)) break;
    stepWorld(world, STEP, autopilot(world));
  }
}

/**
 * Stage `world` (already launched) into the named scene and freeze it.
 * The world is left in the flying state at the composed moment.
 */
export function stageShot(name, world) {
  if (name === 'canyon') {
    // Low over the river, banking toward the second river ring.
    flyUntil(
      world,
      (w) => {
        const next = w.rings.find((r) => !r.passed);
        return next === w.rings[1] && distanceToRing(w, next) < 230 && w.y < 70;
      },
      150,
    );
    return;
  }
  if (name === 'runway') {
    // Final approach: last ring passed, turned back toward the runway, low
    // and close enough that the strip reads in the frame.
    flyUntil(
      world,
      (w) => w.ringsPassed === 4 && w.z < 1150 && Math.cos(w.heading) < -0.2 && w.y < 55,
      260,
    );
    return;
  }
  if (name === 'ring') {
    // A breath before the first ring: the ring fills the frame.
    flyUntil(
      world,
      (w) => {
        const next = w.rings.find((r) => !r.passed);
        return next === w.rings[0] && distanceToRing(w, next) < 58;
      },
      150,
    );
    return;
  }
  // Cover: mid-course, the second ring big ahead, the runway far below.
  flyUntil(
    world,
    (w) => {
      const next = w.rings.find((r) => !r.passed);
      return next === w.rings[1] && distanceToRing(w, next) < 300 && w.y > 55;
    },
    150,
  );
}

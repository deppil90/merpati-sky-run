// Merpati Sky Run — the valley: ridges, a winding river and a runway.
// Everything about the ground is a pure function of the seed, so the same
// seed always builds the same valley.

import { mulberry32, hash2, smooth } from './random.js';
import { TERRAIN } from './config.js';

const RIVER_HALF = 26;
const RUNWAY_HALF = 15;
export const RUNWAY_LENGTH = 900;
const WATER_LEVEL = 2;

/** The river's centreline x at distance z: two slow sines, seeded. */
function riverCentre(t, z) {
  return (
    t.riverAmpA * Math.sin(z * t.riverFreqA + t.riverPhaseA) +
    t.riverAmpB * Math.sin(z * t.riverFreqB + t.riverPhaseB)
  );
}

/** Rolling ridge height from layered sines, seeded per valley. */
function ridgeHeight(t, x, z) {
  const a =
    Math.sin(x * 0.004 + z * 0.0016 + t.ridgePhase1) * 26 +
    Math.sin(x * 0.011 - z * 0.0021 + t.ridgePhase2) * 12 +
    Math.sin(z * 0.0035 + t.ridgePhase3) * 18;
  return a;
}

/** Build a valley from a seed. */
export function createTerrain(seed) {
  const rng = mulberry32(seed);
  const t = {
    seed,
    riverAmpA: 150 + rng() * 90,
    riverFreqA: 0.00042 + rng() * 0.0002,
    riverPhaseA: rng() * Math.PI * 2,
    riverAmpB: 55 + rng() * 40,
    riverFreqB: 0.0011 + rng() * 0.0005,
    riverPhaseB: rng() * Math.PI * 2,
    ridgePhase1: rng() * Math.PI * 2,
    ridgePhase2: rng() * Math.PI * 2,
    ridgePhase3: rng() * Math.PI * 2,
    fieldSeed: Math.floor(rng() * 100000),
  };
  return t;
}

/** The river centreline x at forward distance z. */
export function riverXAt(t, z) {
  return riverCentre(t, z);
}

/** Ground height at world (x, z). The runway strip is flat at zero. */
export function heightAt(t, x, z) {
  if (z >= -40 && z <= RUNWAY_LENGTH && Math.abs(x) < RUNWAY_HALF + 24) {
    const edge = smooth(Math.max(0, Math.min(1, (Math.abs(x) - RUNWAY_HALF) / 24)));
    const ground = terrainHeight(t, x, z);
    return ground * edge;
  }
  return terrainHeight(t, x, z);
}

function terrainHeight(t, x, z) {
  const riverX = riverCentre(t, z);
  const d = Math.abs(x - riverX);
  // The valley floor is low near the river and rises into ridges away from it.
  const valleyRise = smooth(Math.min(1, d / 320)) * 46;
  let h = ridgeHeight(t, x, z) * (0.25 + 0.75 * smooth(Math.min(1, d / 260))) + valleyRise;
  // Carve the river channel down to the water.
  const carve = smooth(Math.min(1, Math.max(0, (RIVER_HALF + 14 - d) / (RIVER_HALF + 14))));
  h = h * (1 - carve) + (WATER_LEVEL - 1.5) * carve;
  return h;
}

/** Is world (x, z) on the runway strip? */
export function onRunway(x, z) {
  return z >= 0 && z <= RUNWAY_LENGTH && Math.abs(x) <= RUNWAY_HALF;
}

/** Is world (x, z) in the river? Never on the runway strip. */
export function inRiver(t, x, z) {
  if (onRunway(x, z)) return false;
  return Math.abs(x - riverCentre(t, z)) < RIVER_HALF && heightAt(t, x, z) < WATER_LEVEL + 0.6;
}

function shade(hex, f) {
  const n = parseInt(hex.slice(1), 16);
  const r = Math.min(255, Math.max(0, Math.round(((n >> 16) & 255) * f)));
  const g = Math.min(255, Math.max(0, Math.round(((n >> 8) & 255) * f)));
  const b = Math.min(255, Math.max(0, Math.round((n & 255) * f)));
  return `rgb(${r},${g},${b})`;
}

/** The ground colour at world (x, z), for one rendered strip sample. */
export function groundColor(t, x, z) {
  if (onRunway(x, z)) {
    // Centreline dashes and edge lines read as a runway from the air.
    const dash = Math.floor(z / 24) % 2 === 0;
    if (Math.abs(x) < 1.6 && dash) return TERRAIN.runwayLine;
    if (Math.abs(x) > RUNWAY_HALF - 1.4) return TERRAIN.runwayLine;
    return TERRAIN.runway;
  }
  const riverX = riverCentre(t, z);
  const d = Math.abs(x - riverX);
  const h = heightAt(t, x, z);
  if (d < RIVER_HALF && h < WATER_LEVEL + 0.6) {
    const shimmer = hash2(Math.floor(x / 14), Math.floor(z / 14));
    return shade(shimmer > 0.5 ? TERRAIN.water : TERRAIN.waterDeep, 0.92 + shimmer * 0.16);
  }
  if (d < RIVER_HALF + 6) return TERRAIN.sand;
  // Patchwork fields: a coarse seeded grid picks a crop colour per cell.
  const cell = hash2(Math.floor((x + t.fieldSeed) / 110), Math.floor(z / 110));
  const patch = hash2(Math.floor((x + t.fieldSeed) / 330), Math.floor(z / 330));
  let base;
  if (patch > 0.82) base = TERRAIN.forest;
  else if (cell > 0.66) base = TERRAIN.fieldA;
  else if (cell > 0.4) base = TERRAIN.fieldB;
  else base = cell > 0.18 ? TERRAIN.grassA : TERRAIN.grassB;
  if (h > 78) base = TERRAIN.rock;
  if (h > 105) base = TERRAIN.snow;
  // Gentle height shading so ridges read in the render.
  const light = 0.9 + Math.min(0.18, Math.max(0, h) / 420);
  return shade(base, light);
}

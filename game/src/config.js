// Merpati Sky Run — tuning, colours and mission definitions.
// One place for every number a designer would tweak: physics, scoring,
// the look of the sky and the ground, and the three missions.

export const VIEW = {
  width: 1280,
  height: 800,
  horizonFraction: 0.42,
  fovScale: 620,
};

export const PLANE = {
  maxSpeed: 96,
  cruiseSpeed: 62,
  stallSpeed: 26,
  minSpeed: 18,
  accel: 26,
  drag: 0.22,
  climbRate: 26,
  sinkRate: 9,
  stallSink: 22,
  turnRate: 0.55,
  bankMax: 1.05,
  pitchMax: 0.42,
  groundClearance: 3,
};

export const FUEL = {
  capacity: 140,
  drainPerSecond: 0.8,
  throttleDrain: 1.1,
  ringBonus: 12,
  lowWarning: 22,
};

export const RINGS = {
  score: 100,
  lowAltitudeBonus: 50,
  lowAltitudeMax: 45,
  radius: 16,
  glow: 'rgba(255, 214, 90, 0.9)',
  passed: 'rgba(110, 231, 140, 0.9)',
};

export const SCORE = {
  ring: 100,
  landing: 500,
  timeBonusPerSecond: 4,
  crashPenalty: 0,
};

export const SKY = {
  dayTop: '#2f6fb4',
  dayMid: '#7fb2dd',
  dayLow: '#cfe6f2',
  sunsetTop: '#3a2a63',
  sunsetMid: '#c65f4e',
  sunsetLow: '#f2a95c',
  sunColor: '#fff3c4',
  fogColor: '#cfe0ea',
};

export const TERRAIN = {
  grassA: '#4d8a3f',
  grassB: '#6da24a',
  fieldA: '#9aa860',
  fieldB: '#7fae62',
  forest: '#2f6b2e',
  sand: '#cbb98a',
  water: '#3a76ad',
  waterDeep: '#2c5f92',
  runway: '#4a4d52',
  runwayLine: '#e8e8e8',
  rock: '#7d7468',
  snow: '#e8eef2',
};

// The three missions. Each names its rings (laid out by world.js), its sky
// and its goal line for the HUD.
export const MISSIONS = [
  {
    id: 'rings',
    name: 'Ring Run',
    blurb: 'Thread 10 rings over the valley. Fast and clean wins.',
    rings: 10,
    sky: 'day',
    goal: 'Fly through all 10 rings',
  },
  {
    id: 'river',
    name: 'River Run',
    blurb: 'Stay low over the river and thread 8 rings. Low passes pay extra.',
    rings: 8,
    sky: 'day',
    goal: 'Thread 8 river rings — stay under 45 m for a bonus',
  },
  {
    id: 'landing',
    name: 'Sunset Landing',
    blurb: 'Take off, fly the circuit, and put her down on the runway.',
    rings: 4,
    sky: 'sunset',
    goal: 'Pass 4 rings, then land on the runway',
  },
];

export const SHOTS = ['cover', 'canyon', 'runway', 'ring'];

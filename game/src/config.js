// TUMBLEWORKS — Gravity Yard: every tunable number lives here, so the
// physics, the challenges and the renderer all agree on one set of facts.
// Units are pixels, seconds and (for forces) pixels per second squared.

export const WORLD = {
  width: 1280,
  height: 720,
  groundY: 620,
  skyLineY: 190,
  maxParts: 42,
  // The chasm in BRIDGE mode: no ground between these x values.
  chasm: { x0: 560, x1: 780 },
  // The cart's start and the far cliff it must reach in BRIDGE mode.
  cartStartX: 180,
  cartGoalX: 800,
};

// Gravity pulls down at this rate; flipping it (key G) pulls up instead.
export const GRAVITY = 1500;
// Verlet substeps per frame and constraint-relaxation passes per substep.
// More passes make towers stiffer; the quake is tuned against this value.
export const SUBSTEPS = 2;
export const CONSTRAINT_PASSES = 6;
// How much of a stick's needed correction one relaxation pass applies.
// Below 1 the structure is springy: it flexes under a quake instead of
// moving as one rigid body, so a weak tower bends and breaks while a
// triangulated bunker holds. Static loads still converge (12 passes a
// frame), so a tower stands straight when nothing shakes it.
export const STIFFNESS = 0.35;

// How far a stick may stretch past its rest length before it snaps.
// Wood snaps early, steel holds longer, crates sit in between.
export const BREAK_STRAIN = {
  beam: 0.16,
  steel: 0.32,
  crate: 0.28,
  rope: 0.45,
  weld: 0.2,
  cart: 0.4,
};

// The quake test: 10 seconds of shaking. A weak, unbraced tower must lose
// more than 30% of its joints to this; a low triangulated bunker must keep
// at least 70%. Tune amplitude here, never by special-casing a challenge.
// Physics note: a sinusoid's displacement is amp / (2πf)², and joints
// break on the strain the solver sees BEFORE its first correction pass —
// a tall wood truss shears and cascades, while a low steel frame pinned
// with anchors rides it out untouched (measured: weak tower 0.04–0.39,
// steel frame 1.00, three runs each at amp 16000).
export const QUAKE = {
  durationSec: 10,
  amplitude: 16000,
  frequencyHz: 1.5,
  verticalJitter: 150,
  passIntegrity: 0.7,
};

// Tower challenge: reach the sky line, then hold still for this long.
export const TOWER_HOLD_SEC = 3;
// A part counts as "above the line" when any of its particles is above it.
export const TOWER_LINE_Y = WORLD.skyLineY;

// Scoring: height in tower mode, distance in bridge mode, seconds in quake.
export const SCORE = {
  heightPerPx: 0.1,
  cartPerPx: 0.1,
  quakePerSec: 100,
  winBonus: 500,
};

// Part catalogue: what the build palette offers. Mass is inverse mass here
// (lower number = heavier). Radius is the collision circle of each joint.
export const PARTS = {
  beam: { label: 'Beam', mass: 1.0, radius: 5, kind: 'beam' },
  steel: { label: 'Steel', mass: 1.6, radius: 5, kind: 'steel' },
  crate: { label: 'Crate', mass: 1.2, radius: 4, kind: 'crate', size: 48 },
  wheel: { label: 'Wheel', mass: 0.5, radius: 18, kind: 'wheel' },
  boulder: { label: 'Boulder', mass: 0.35, radius: 22, kind: 'boulder' },
  rope: { label: 'Rope', mass: 1.0, radius: 3, kind: 'rope' },
  anchor: { label: 'Anchor', mass: 0, radius: 6, kind: 'anchor' },
};

// How long a beam drag must be to count as a placement (pixels).
export const MIN_BEAM_LEN = 24;
export const MAX_BEAM_LEN = 260;
// Snapping: a beam end snaps to a nearby joint within this distance.
export const SNAP_DIST = 26;
// A weld only forms when two parts actually touch (their joints overlap).
export const WELD_DIST = 14;

// Colours: night yard, amber timber, steel grey, hazard yellow.
export const COLORS = {
  skyTop: '#1b2340',
  skyBottom: '#12172b',
  ground: '#3a3f4d',
  groundTop: '#565d6e',
  skyline: '#0d1120',
  beam: '#d99a3d',
  beamEdge: '#8a5f1d',
  steel: '#9aa7b8',
  steelEdge: '#5d6b7d',
  crate: '#e0a83c',
  crateEdge: '#7a5514',
  wheel: '#c8ccd4',
  boulder: '#8d8fa3',
  rope: '#d8c49a',
  anchor: '#e8ecf2',
  joint: '#f5f0dc',
  broken: '#ff5d4d',
  accent: '#f2c230',
  text: '#f2ead8',
  muted: '#9aa3b5',
};

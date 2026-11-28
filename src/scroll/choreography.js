import { PHASES } from '../data/portfolioData.js';

function clamp(v, min, max) {
  return v < min ? min : v > max ? max : v;
}

function smoothstep(edge0, edge1, x) {
  const t = clamp((x - edge0) / (edge1 - edge0), 0, 1);
  return t * t * (3 - 2 * t);
}

function lerp(a, b, t) {
  return a + (b - a) * t;
}

/**
 * Computes piecewise-interpolated 3D rig + camera state for normalized scroll p in [0, 1].
 * Keyframe centers align directly with the 7 required scroll choreography waypoints:
 *   00 [0.00 - 0.15] Hero Assembled Hover
 *   01 [0.15 - 0.32] Airframe Focus (glides left, payload tilt, orange CAD wireframe glow)
 *   02 [0.32 - 0.48] Rotors & Flow Field (camera zooms to right rotors + cyan streamlines)
 *   03 [0.48 - 0.66] Full CAD Exploded View (centered, vertical + radial separation)
 *   04 [0.66 - 0.82] Subsystem Callouts (slow orbit around exploded drone)
 *   05 [0.82 - 0.93] Reassembly Flight (parts snap back, orange pulse, banking)
 *   06 [0.93 - 1.00] Final Hover (clean top-down/profile hover, drag-to-orbit enabled)
 */
const WAYPOINTS = [
  {
    p: 0.0,
    dronePos: [1.55, 0.08, 0.0],
    droneRot: [0.22, -0.58, -0.08],
    camPos: [0.0, 0.72, 6.1],
    camLook: [0.42, -0.05, 0.0]
  },
  {
    p: 0.11,
    dronePos: [1.45, 0.1, 0.05],
    droneRot: [0.24, -0.5, -0.06],
    camPos: [0.0, 0.68, 5.95],
    camLook: [0.38, -0.05, 0.0]
  },
  {
    p: 0.235,
    dronePos: [-1.42, 0.08, 0.18],
    droneRot: [0.36, 0.64, 0.18],
    camPos: [0.0, 0.44, 5.25],
    camLook: [-0.36, -0.14, 0.0]
  },
  {
    p: 0.4,
    dronePos: [1.05, -0.12, 0.48],
    droneRot: [0.38, -0.34, -0.14],
    camPos: [0.82, 0.92, 3.65],
    camLook: [1.38, 0.12, 0.38]
  },
  {
    p: 0.56,
    dronePos: [0.0, 0.08, 0.0],
    droneRot: [0.18, 0.44, 0.0],
    camPos: [0.0, 0.72, 7.15],
    camLook: [0.0, 0.04, 0.0]
  },
  {
    p: 0.68,
    dronePos: [0.0, 0.34, 0.0],
    droneRot: [0.16, -0.36, 0.0],
    camPos: [-1.5, 1.08, 6.45],
    camLook: [0.0, 0.26, 0.0]
  },
  {
    p: 0.79,
    dronePos: [0.0, 0.34, 0.0],
    droneRot: [0.18, 0.62, 0.0],
    camPos: [1.75, 1.15, 6.35],
    camLook: [0.0, 0.26, 0.0]
  },
  {
    p: 0.875,
    dronePos: [0.0, 0.14, 0.15],
    droneRot: [0.24, -0.36, -0.26],
    camPos: [0.0, 0.78, 5.65],
    camLook: [0.0, 0.05, 0.0]
  },
  {
    p: 0.975,
    dronePos: [0.0, 0.22, -0.35],
    droneRot: [0.12, 0.15, 0.0],
    camPos: [0.0, 2.35, 5.15],
    camLook: [0.0, -0.1, -0.25]
  }
];

function sampleTrack(p, compactMode) {
  const clamped = clamp(p, 0, 1);
  let k0 = WAYPOINTS[0];
  let k1 = WAYPOINTS[WAYPOINTS.length - 1];

  for (let i = 0; i < WAYPOINTS.length - 1; i++) {
    if (clamped >= WAYPOINTS[i].p && clamped <= WAYPOINTS[i + 1].p) {
      k0 = WAYPOINTS[i];
      k1 = WAYPOINTS[i + 1];
      break;
    }
  }

  const span = Math.max(0.0001, k1.p - k0.p);
  const rawT = clamp((clamped - k0.p) / span, 0, 1);
  const t = rawT * rawT * (3 - 2 * rawT); // cubic smoothstep between keyframes

  const xScale = compactMode ? 0.28 : 1.0;
  const yLift = compactMode ? 0.56 : 0.0;
  const zPull = compactMode ? 1.28 : 1.0;

  return {
    dronePos: [
      lerp(k0.dronePos[0], k1.dronePos[0], t) * xScale,
      lerp(k0.dronePos[1], k1.dronePos[1], t) + yLift,
      lerp(k0.dronePos[2], k1.dronePos[2], t)
    ],
    droneRot: [
      lerp(k0.droneRot[0], k1.droneRot[0], t),
      lerp(k0.droneRot[1], k1.droneRot[1], t),
      lerp(k0.droneRot[2], k1.droneRot[2], t)
    ],
    camPos: [
      lerp(k0.camPos[0], k1.camPos[0], t) * xScale,
      lerp(k0.camPos[1], k1.camPos[1], t),
      lerp(k0.camPos[2], k1.camPos[2], t) * zPull
    ],
    camLook: [
      lerp(k0.camLook[0], k1.camLook[0], t) * xScale,
      lerp(k0.camLook[1], k1.camLook[1], t) + (compactMode ? 0.14 : 0),
      lerp(k0.camLook[2], k1.camLook[2], t)
    ]
  };
}

export function evaluateChoreography(p, elapsed, compactMode = false) {
  const base = sampleTrack(p, compactMode);

  // Exploded View factor: ramps 0->1 across [0.46, 0.54], stays 1 through 0.815, snaps 1->0 across [0.815, 0.865]
  const explodeIn = smoothstep(0.46, 0.54, p);
  const explodeOut = 1 - smoothstep(0.815, 0.865, p);
  const scrollExplode = clamp(Math.min(explodeIn, explodeOut), 0, 1);

  // Section 01 [15%-32%] Airframe & Payload orange CAD highlight
  const airframeWindow =
    smoothstep(0.14, 0.2, p) * (1 - smoothstep(0.28, 0.33, p));
  const airframePulse = 0.55 + 0.45 * Math.sin(elapsed * 3.8);
  const airframeHighlight = airframeWindow * (0.42 + 0.52 * airframePulse);

  // Section 02 [32%-48%] Rotors & Flow Field cyan streamlines
  const streamlineIntensity =
    smoothstep(0.3, 0.36, p) * (1 - smoothstep(0.45, 0.5, p));

  // Section 05 [82%-93%] Reassembly orange flash pulse
  const reassemblyWindow =
    smoothstep(0.835, 0.862, p) * (1 - smoothstep(0.875, 0.915, p));

  // Section 06 [93%-100%] Nav light beacon pulse & drag-to-orbit enable
  const navBeaconPulse = smoothstep(0.91, 0.96, p);

  return {
    ...base,
    scrollExplode,
    airframeHighlight,
    streamlineIntensity,
    reassemblyPulse: reassemblyWindow,
    navBeaconPulse,
    orbitUnlocked: p >= 0.9
  };
}

/**
 * Returns active phase index (0..6) and per-section visibility weight in [0, 1].
 */
export function getActivePhaseIndex(p) {
  for (let i = PHASES.length - 1; i >= 0; i--) {
    if (p >= PHASES[i].range[0]) return i;
  }
  return 0;
}

const SECTION_WINDOWS = [
  { fadeInStart: -0.05, fullStart: 0.0, fullEnd: 0.135, fadeOutEnd: 0.165 },  // 00 Hover
  { fadeInStart: 0.135, fullStart: 0.165, fullEnd: 0.305, fadeOutEnd: 0.335 }, // 01 Airframe
  { fadeInStart: 0.305, fullStart: 0.335, fullEnd: 0.465, fadeOutEnd: 0.495 }, // 02 Aerodynamics
  { fadeInStart: 0.465, fullStart: 0.495, fullEnd: 0.645, fadeOutEnd: 0.675 }, // 03 Exploded CAD
  { fadeInStart: 0.645, fullStart: 0.675, fullEnd: 0.805, fadeOutEnd: 0.835 }, // 04 Avionics
  { fadeInStart: 0.805, fullStart: 0.835, fullEnd: 0.915, fadeOutEnd: 0.945 }, // 05 Leadership
  { fadeInStart: 0.915, fullStart: 0.945, fullEnd: 1.05, fadeOutEnd: 1.1 }     // 06 Comms
];

export function getSectionVisibility(p, index) {
  const w = SECTION_WINDOWS[index];
  if (!w) return 0;
  if (p <= w.fadeInStart || p >= w.fadeOutEnd) return 0;
  if (p < w.fullStart) return smoothstep(w.fadeInStart, w.fullStart, p);
  if (p > w.fullEnd) return 1 - smoothstep(w.fullEnd, w.fadeOutEnd, p);
  return 1;
}

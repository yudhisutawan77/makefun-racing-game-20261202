// The circuit: a closed Catmull-Rom spline through TRACK_POINTS, sampled
// into a centreline the cars, the AI and the renderer all share. Every
// query is in sample space: a car's place on the track is one number,
// its progress, which makes laps, positions and the minimap trivial.

import { TRACK, TRACK_POINTS } from './config.js';

function catmullRom(p0, p1, p2, p3, t) {
  const t2 = t * t;
  const t3 = t2 * t;
  return [
    0.5 * (2 * p1[0] + (-p0[0] + p2[0]) * t + (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2 + (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3),
    0.5 * (2 * p1[1] + (-p0[1] + p2[1]) * t + (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 + (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3),
  ];
}

/** Sample the closed spline into evenly spaced centreline points. */
export function buildCentreline() {
  const pts = TRACK_POINTS;
  const n = pts.length;
  const raw = [];
  const per = TRACK.samples / n;
  for (let i = 0; i < n; i += 1) {
    const p0 = pts[(i - 1 + n) % n];
    const p1 = pts[i];
    const p2 = pts[(i + 1) % n];
    const p3 = pts[(i + 2) % n];
    for (let j = 0; j < per; j += 1) raw.push(catmullRom(p0, p1, p2, p3, j / per));
  }
  // Resample by arc length so one sample is one unit of progress.
  const cum = [0];
  for (let i = 1; i <= raw.length; i += 1) {
    const a = raw[i - 1];
    const b = raw[i % raw.length];
    cum.push(cum[i - 1] + Math.hypot(b[0] - a[0], b[1] - a[1]));
  }
  const total = cum[raw.length];
  const step = total / TRACK.samples;
  const line = [];
  let seg = 0;
  for (let s = 0; s < TRACK.samples; s += 1) {
    const d = s * step;
    while (seg < raw.length - 1 && cum[seg + 1] < d) seg += 1;
    const a = raw[seg];
    const b = raw[(seg + 1) % raw.length];
    const span = cum[seg + 1] - cum[seg] || 1;
    const t = (d - cum[seg]) / span;
    line.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]);
  }
  // Tangents, normals and curvature per sample, for driving and drawing.
  const tangents = [];
  const normals = [];
  const curve = [];
  for (let s = 0; s < TRACK.samples; s += 1) {
    const a = line[(s - 2 + TRACK.samples) % TRACK.samples];
    const b = line[(s + 2) % TRACK.samples];
    const dx = b[0] - a[0];
    const dy = b[1] - a[1];
    const len = Math.hypot(dx, dy) || 1;
    tangents.push([dx / len, dy / len]);
    normals.push([-dy / len, dx / len]);
  }
  for (let s = 0; s < TRACK.samples; s += 1) {
    const t0 = tangents[(s - 4 + TRACK.samples) % TRACK.samples];
    const t1 = tangents[(s + 4) % TRACK.samples];
    const dot = Math.max(-1, Math.min(1, t0[0] * t1[0] + t0[1] * t1[1]));
    curve.push(Math.acos(dot));
  }
  return { points: line, tangents, normals, curve, length: total, count: TRACK.samples };
}

export class Track {
  constructor() {
    this.line = buildCentreline();
    this.count = this.line.count;
    this.halfWidth = TRACK.halfWidth;
  }

  pointAt(sample) {
    const s = ((Math.round(sample) % this.count) + this.count) % this.count;
    return this.line.points[s];
  }

  tangentAt(sample) {
    const s = ((Math.round(sample) % this.count) + this.count) % this.count;
    return this.line.tangents[s];
  }

  normalAt(sample) {
    const s = ((Math.round(sample) % this.count) + this.count) % this.count;
    return this.line.normals[s];
  }

  /** Sharpness of the road ahead, 0 on a straight, ~0.5 in the hairpin. */
  curveAhead(sample, ahead) {
    let worst = 0;
    for (let i = 0; i < ahead; i += 4) {
      const c = this.line.curve[((Math.round(sample) + i) % this.count + this.count) % this.count];
      if (c > worst) worst = c;
    }
    return worst;
  }

  /**
   * Nearest centreline sample to (x, y), searching near `hint` first and
   * falling back to a full scan (used once, at spawn).
   */
  nearest(x, y, hint = 0) {
    const n = this.count;
    const pts = this.line.points;
    let best = hint;
    let bestD = Infinity;
    const window = 60;
    for (let k = -window; k <= window; k += 1) {
      const s = ((hint + k) % n + n) % n;
      const dx = pts[s][0] - x;
      const dy = pts[s][1] - y;
      const d = dx * dx + dy * dy;
      if (d < bestD) { bestD = d; best = s; }
    }
    if (bestD > 40000) {
      for (let s = 0; s < n; s += 1) {
        const dx = pts[s][0] - x;
        const dy = pts[s][1] - y;
        const d = dx * dx + dy * dy;
        if (d < bestD) { bestD = d; best = s; }
      }
    }
    const p = pts[best];
    const t = this.line.tangents[best];
    const nx = this.line.normals[best];
    const lateral = (x - p[0]) * nx[0] + (y - p[1]) * nx[1];
    const along = (x - p[0]) * t[0] + (y - p[1]) * t[1];
    return { sample: best, lateral, along, dist: Math.sqrt(bestD) };
  }

  /** True when the nearest sample lies inside one of the boost zones. */
  onBoost(sample) {
    const s = ((Math.round(sample) % this.count) + this.count) % this.count;
    return TRACK.boostZones.some(([a, b]) => s >= a && s <= b);
  }

  /** Is sample `s` within `half` samples of a corner (for red/white curbs)? */
  isCorner(sample) {
    const s = ((Math.round(sample) % this.count) + this.count) % this.count;
    return this.line.curve[s] > 0.055;
  }
}

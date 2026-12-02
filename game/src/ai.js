// The rivals' brains, and the autopilot that stages the screenshots.
// Each driver chases a point up the road, brakes for the corner it can
// see coming, and drifts the hairpin on purpose. Skill scales the top
// speed and how late they dare to brake, so the field stays close.

import { CAR, RACE } from './config.js';

/**
 * Drive inputs for `car` on `track`: { throttle, steer, drift }.
 * `skill` 0..1 scales bravery; `random` adds a human wobble.
 */
export function driveCar(car, track, skill, random, raceTime) {
  const look = 26 + Math.abs(car.speed) * 0.055;
  const targetSample = car.sample + look;
  const tp = track.pointAt(targetSample);
  // Aim slightly inside the corner: cut toward the apex when it bends.
  const ahead = track.curveAhead(car.sample, 90);
  const tt = track.tangentAt(targetSample);
  const tn = track.normalAt(targetSample);
  const inside = ahead > 0.09 ? 14 : 0;
  const tx = tp[0] - tn[0] * inside;
  const ty = tp[1] - tn[1] * inside;

  // Off the road: forget the racing line, steer back to the centreline.
  let dx;
  let dy;
  if (car.offTrack) {
    const cp = track.pointAt(car.sample);
    dx = cp[0] - car.x;
    dy = cp[1] - car.y;
  } else {
    dx = tx - car.x;
    dy = ty - car.y;
  }
  const want = Math.atan2(dy, dx);
  let diff = want - car.angle;
  while (diff > Math.PI) diff -= Math.PI * 2;
  while (diff < -Math.PI) diff += Math.PI * 2;
  const steer = Math.max(-1, Math.min(1, diff * 2.4));

  // Corner speed: slow for what is coming, flat out on the straight.
  const corner = track.curveAhead(car.sample, 70);
  let targetSpeed = CAR.maxSpeed * skill;
  if (corner > 0.16) targetSpeed = 215 * skill;
  else if (corner > 0.09) targetSpeed = 330 * skill;
  else if (corner > 0.05) targetSpeed = 430 * skill;
  if (car.offTrack) targetSpeed = Math.min(targetSpeed, CAR.offTrackMax);

  const throttle = car.speed < targetSpeed ? 1 : car.speed > targetSpeed + 40 ? -0.7 : 0;
  // Drift the hairpin: turn in hard and kick the tail out.
  const drift = corner > 0.16 && Math.abs(car.speed) > 250 && Math.abs(steer) > 0.35;
  const wobble = random ? (random() - 0.5) * 0.06 : 0;
  return { throttle, steer: Math.max(-1, Math.min(1, steer + wobble)), drift };
}

/** Where the field stands: cars sorted by progress, best first. */
export function racePositions(cars) {
  return [...cars].sort((a, b) => b.progress - a.progress);
}

/** Format a race time as M:SS.cc for the HUD and results. */
export function formatTime(seconds) {
  if (seconds === null || seconds === undefined || !Number.isFinite(seconds)) return '--:--.--';
  const m = Math.floor(seconds / 60);
  const s = seconds - m * 60;
  return `${m}:${s.toFixed(2).padStart(5, '0')}`;
}

/** Ordinal for a race position: 1st, 2nd, 3rd, 4th. */
export function ordinal(n) {
  return n === 1 ? '1st' : n === 2 ? '2nd' : n === 3 ? '3rd' : `${n}th`;
}

export { RACE };

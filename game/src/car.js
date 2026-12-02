// One racing car: arcade physics with a drift mode. The car has a
// forward speed and a sideways slide; steering turns the nose, grip
// pulls the slide back in line. Drifting loosens the grip and sharpens
// the turn, so a hairpin taken sideways is faster than one taken neat.

import { CAR, RACE, TRACK } from './config.js';

export class Car {
  constructor(def, track, gridSlot) {
    this.def = def;
    this.track = track;
    this.name = def.name;
    this.number = def.number;
    this.isPlayer = !!def.player;
    // Grid slots stagger behind the start line, two abreast.
    const back = 26 + Math.floor(gridSlot / 2) * 52;
    const side = gridSlot % 2 === 0 ? -34 : 34;
    const pxPerSample = track.line.length / track.count;
    const sample = (TRACK.startSample - back / pxPerSample + track.count) % track.count;
    const p = track.pointAt(sample);
    const t = track.tangentAt(sample);
    const n = track.normalAt(sample);
    this.x = p[0] + n[0] * side;
    this.y = p[1] + n[1] * side;
    this.angle = Math.atan2(t[1], t[0]);
    this.speed = 0;
    this.slideX = 0;
    this.slideY = 0;
    this.sample = sample;
    this.progress = -back / pxPerSample;
    this.lap = 1;
    this.finished = false;
    this.finishTime = null;
    this.offTrack = false;
    this.onBoost = false;
    this.drifting = false;
    this.lastLapTime = null;
    this.bestLap = null;
    this.lapStart = 0;
    this.wrongWay = false;
    this.skid = 0;
  }

  /**
   * Drive one step. `drive` is { throttle: -1..1, steer: -1..1, drift }.
   * Returns true while the car is laying rubber (for skid marks + smoke).
   */
  step(dt, drive, raceTime) {
    const top = this.offTrack ? CAR.offTrackMax : CAR.maxSpeed;
    const accel = drive.throttle > 0 ? CAR.accel : CAR.brake;
    if (drive.throttle > 0) this.speed += accel * dt;
    else if (drive.throttle < 0) {
      this.speed = this.speed > 30 ? this.speed - CAR.brake * dt : Math.max(this.speed - CAR.accel * 0.6 * dt, -CAR.reverseMax);
    } else {
      this.speed -= Math.sign(this.speed) * Math.min(Math.abs(this.speed), 160 * dt);
    }
    if (this.onBoost) this.speed += 260 * dt;
    this.speed = Math.max(-CAR.reverseMax, Math.min(this.speed, top + (this.onBoost ? 130 : 0)));
    if (this.offTrack) this.speed -= Math.sign(this.speed) * Math.min(Math.abs(this.speed), 260 * dt);

    // Steering bites harder the faster you go, until it washes out.
    const speedFactor = Math.min(1, Math.abs(this.speed) / 260);
    this.drifting = !!drive.drift && Math.abs(this.speed) > 120 && drive.steer !== 0;
    const turn = (this.drifting ? CAR.driftTurnRate : CAR.turnRate) * speedFactor;
    this.angle += drive.steer * turn * dt * Math.sign(this.speed || 1);

    const grip = this.drifting ? CAR.driftGrip : CAR.grip;
    const fx = Math.cos(this.angle);
    const fy = Math.sin(this.angle);
    const forwardSpeed = this.speed;
    // Velocity = forward motion + a sideways slide that grip bleeds away.
    const vx = fx * forwardSpeed + this.slideX;
    const vy = fy * forwardSpeed + this.slideY;
    this.x += vx * dt;
    this.y += vy * dt;
    // Bleed the slide: velocity eases back onto the nose direction.
    const sideX = vx - fx * (vx * fx + vy * fy);
    const sideY = vy - fy * (vx * fx + vy * fy);
    const bleed = Math.exp(-grip * dt);
    this.slideX = sideX * bleed;
    this.slideY = sideY * bleed;
    // A drift shoves the tail out: keep a little of the slide on purpose.
    if (this.drifting) {
      this.slideX += -fy * drive.steer * 26 * dt;
      this.slideY += fx * drive.steer * 26 * dt;
    }

    const near = this.track.nearest(this.x, this.y, Math.round(this.sample));
    const delta = unwrapDelta(near.sample - Math.round(this.sample), this.track.count);
    this.sample = near.sample;
    this.progress += delta;
    this.offTrack = Math.abs(near.lateral) > this.track.halfWidth;
    this.onBoost = !this.offTrack && this.track.onBoost(near.sample);
    this.wrongWay = delta < 0 && Math.abs(delta) > 0.5 && this.speed > 60;

    // Lap counting: progress crosses a whole loop past the start line.
    const lapLen = this.track.count;
    const lapNow = Math.floor(this.progress / lapLen) + 1;
    if (lapNow > this.lap && !this.finished) {
      const lapTime = raceTime - this.lapStart;
      this.lastLapTime = lapTime;
      if (this.bestLap === null || lapTime < this.bestLap) this.bestLap = lapTime;
      this.lapStart = raceTime;
      this.lap = lapNow;
      if (this.lap > RACE.laps) {
        this.finished = true;
        this.finishTime = raceTime;
        this.lap = RACE.laps;
      }
    }

    const layingRubber = this.drifting || (Math.abs(drive.steer) > 0.7 && Math.abs(this.speed) > 380);
    this.skid = layingRubber ? Math.min(1, this.skid + dt * 6) : Math.max(0, this.skid - dt * 4);
    return layingRubber;
  }

  kmh() {
    return Math.round(Math.abs(this.speed) * RACE.kmhPerPx);
  }
}

/** Shortest signed step between two sample indices on a closed loop. */
export function unwrapDelta(delta, count) {
  if (delta > count / 2) return delta - count;
  if (delta < -count / 2) return delta + count;
  return delta;
}

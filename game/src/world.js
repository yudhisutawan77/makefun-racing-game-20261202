// The race itself: states, timing, and everything the cars share —
// skid marks on the asphalt, drift smoke, and the standings. The world
// owns the clock; the renderer only draws what the world holds.

import { CAR, RACE, RACERS } from './config.js';
import { Car } from './car.js';
import { Track } from './track.js';
import { driveCar, racePositions } from './ai.js';
import { makeRandom } from './random.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_COUNTDOWN = 'countdown';
export const SCREEN_RACE = 'race';
export const SCREEN_RESULTS = 'results';

export const STEP = 1 / 60;
const MAX_SKIDS = 420;
const MAX_SMOKE = 90;

export class World {
  constructor(seed = 1) {
    this.track = new Track();
    this.random = makeRandom(seed);
    this.seed = seed;
    this.reset();
  }

  reset() {
    this.cars = RACERS.map((def, i) => new Car(def, this.track, i));
    this.player = this.cars[0];
    this.screen = SCREEN_TITLE;
    this.raceTime = 0;
    this.countdown = RACE.countdownSeconds;
    this.lastCount = RACE.countdownSeconds + 1;
    this.skids = [];
    this.smoke = [];
    this.message = null;
    this.messageUntil = 0;
    this.finishedAt = null;
    this.onCount = null;
    this.onGo = null;
    this.onLap = null;
    this.onFinish = null;
  }

  startRace() {
    this.reset();
    this.screen = SCREEN_COUNTDOWN;
    this.countdown = RACE.countdownSeconds;
    this.lastCount = RACE.countdownSeconds + 1;
  }

  /** One fixed step of the race. `input` is the player's drive state. */
  step(dt, input) {
    if (this.screen === SCREEN_COUNTDOWN) {
      this.countdown -= dt;
      const whole = Math.ceil(this.countdown);
      if (whole !== this.lastCount && whole > 0) {
        this.lastCount = whole;
        if (this.onCount) this.onCount();
      }
      if (this.countdown <= 0) {
        this.screen = SCREEN_RACE;
        this.raceTime = 0;
        this.cars.forEach((c) => { c.lapStart = 0; });
        if (this.onGo) this.onGo();
      }
      return;
    }
    if (this.screen !== SCREEN_RACE) return;
    this.raceTime += dt;

    for (const car of this.cars) {
      const drive = car.isPlayer
        ? input
        : driveCar(car, this.track, car.def.skill, this.random, this.raceTime);
      const wasLap = car.lap;
      const laying = car.step(dt, drive, this.raceTime);
      if (car.isPlayer && car.lap > wasLap && car.lap <= RACE.laps) {
        this.flash(car.lap === RACE.laps ? 'FINAL LAP!' : `LAP ${car.lap}/${RACE.laps}`);
        if (this.onLap) this.onLap();
      }
      if (laying) this.leaveSkid(car);
      if (car.drifting) this.leaveSmoke(car);
    }

    // Car-to-car bumps: a soft push apart, no spins, no pile-ups.
    for (let i = 0; i < this.cars.length; i += 1) {
      for (let j = i + 1; j < this.cars.length; j += 1) {
        const a = this.cars[i];
        const b = this.cars[j];
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const d = Math.hypot(dx, dy);
        if (d > 0.1 && d < 40) {
          const push = (40 - d) * 0.5;
          const nx = dx / d;
          const ny = dy / d;
          a.x -= nx * push * 0.5;
          a.y -= ny * push * 0.5;
          b.x += nx * push * 0.5;
          b.y += ny * push * 0.5;
        }
      }
    }

    if (this.player.finished && this.finishedAt === null) {
      this.finishedAt = this.raceTime;
      if (this.onFinish) this.onFinish();
    }
    // Results once the player is home and the field has settled.
    if (this.finishedAt !== null && this.raceTime - this.finishedAt > 2.5) {
      this.screen = SCREEN_RESULTS;
    }
    // Fade old marks and smoke.
    for (const s of this.skids) s.life -= dt * 0.12;
    this.skids = this.skids.filter((s) => s.life > 0);
    for (const p of this.smoke) {
      p.life -= dt * 0.9;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.r += dt * 22;
    }
    this.smoke = this.smoke.filter((p) => p.life > 0);
  }

  flash(text) {
    this.message = text;
    this.messageUntil = this.raceTime + 2.2;
  }

  leaveSkid(car) {
    const fx = Math.cos(car.angle);
    const fy = Math.sin(car.angle);
    const px = -fy;
    const py = fx;
    for (const side of [-1, 1]) {
      this.skids.push({
        x: car.x - fx * 14 + px * side * 9,
        y: car.y - fy * 14 + py * side * 9,
        angle: car.angle,
        life: 1,
      });
    }
    if (this.skids.length > MAX_SKIDS) this.skids.splice(0, this.skids.length - MAX_SKIDS);
  }

  leaveSmoke(car) {
    const fx = Math.cos(car.angle);
    const fy = Math.sin(car.angle);
    this.smoke.push({
      x: car.x - fx * 20 + (this.random() - 0.5) * 10,
      y: car.y - fy * 20 + (this.random() - 0.5) * 10,
      vx: -fx * 30,
      vy: -fy * 30,
      r: 6,
      life: 1,
    });
    if (this.smoke.length > MAX_SMOKE) this.smoke.shift();
  }

  /** Standings, best first, with each car's place number. */
  standings() {
    const ordered = racePositions(this.cars);
    return ordered.map((car, i) => ({ car, place: i + 1 }));
  }

  playerPlace() {
    return this.standings().find((s) => s.car.isPlayer).place;
  }

  /** Race time of the leader's finish, or the player's when they finish. */
  results() {
    const ordered = [...this.cars].sort((a, b) => {
      if (a.finished && b.finished) return a.finishTime - b.finishTime;
      if (a.finished) return -1;
      if (b.finished) return 1;
      return b.progress - a.progress;
    });
    return ordered.map((car, i) => ({
      place: i + 1,
      name: car.name,
      color: car.def.color,
      time: car.finished ? car.finishTime : null,
      bestLap: car.bestLap,
      isPlayer: car.isPlayer,
    }));
  }
}

export { CAR };

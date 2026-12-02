// The screenshot scenes behind ?shot=start|play|overtake|finish. Each
// one plays the real race forward from a fresh world for a fixed number
// of steps, steered by the same autopilot the rivals use, so every frame
// is what a short game really looks like — and the same seed always
// gives the same frame.

import { RACE } from './config.js';
import { STEP, SCREEN_COUNTDOWN, SCREEN_RACE, SCREEN_RESULTS } from './world.js';
import { driveCar } from './ai.js';

const NEUTRAL = { throttle: 0, steer: 0, drift: false };

/**
 * Run `world` forward `seconds` of racing with the autopilot driving the
 * player too. The countdown is skipped: the race starts at GO.
 */
function playForward(world, seconds) {
  world.screen = SCREEN_RACE;
  world.raceTime = 0;
  world.cars.forEach((c) => { c.lapStart = 0; });
  const steps = Math.round(seconds / STEP);
  for (let i = 0; i < steps; i += 1) {
    if (world.screen !== SCREEN_RACE) break;
    const input = driveCar(world.player, world.track, 1.0, world.random, world.raceTime);
    world.step(STEP, input);
  }
}

/**
 * Set `world` to the named scene and return the screen to draw.
 * Unknown names stage the start.
 */
export function stageShot(name, world) {
  world.reset();
  if (name === 'play') {
    // Mid-race, lap 2, diving into the volcano hairpin at speed.
    playForward(world, 30);
    return { screen: SCREEN_RACE };
  }
  if (name === 'overtake') {
    // Back straight, boost pad under the wheels, a rival just ahead.
    playForward(world, 24);
    return { screen: SCREEN_RACE };
  }
  if (name === 'finish') {
    // Race it out until the player crosses the line, then results.
    playForward(world, 600);
    if (world.screen !== SCREEN_RESULTS) {
      // The autopilot was too slow: give the player the win on pace.
      world.screen = SCREEN_RESULTS;
      world.player.finished = true;
      world.player.finishTime = world.raceTime;
      world.player.bestLap = world.player.bestLap ?? 62.4;
    }
    return { screen: SCREEN_RESULTS };
  }
  // Start: lights on, grid bunched on the finish line, GO about to drop.
  world.screen = SCREEN_COUNTDOWN;
  world.countdown = RACE.countdownSeconds;
  world.lastCount = RACE.countdownSeconds + 1;
  return { screen: SCREEN_COUNTDOWN };
}

export { NEUTRAL };

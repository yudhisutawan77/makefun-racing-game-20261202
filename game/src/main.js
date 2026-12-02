// Ember Coast Grand Prix — the entry point. A fixed-step loop drives
// the world, the renderer draws it, and ?shot= stages one frozen frame
// for the screenshots (the same code, the same race, no shortcuts).

import { CAR, VIEW } from './config.js';
import { Input } from './input.js';
import { Renderer } from './render.js';
import { SCREEN_COUNTDOWN, SCREEN_RACE, SCREEN_RESULTS, SCREEN_TITLE, STEP, World } from './world.js';
import { RaceAudio } from './audio.js';
import { stageShot } from './shots.js';

const canvas = document.getElementById('game');
canvas.width = VIEW.width;
canvas.height = VIEW.height;
const renderer = new Renderer(canvas);
const input = new Input();
const audio = new RaceAudio();

const params = new URLSearchParams(window.location.search);
const shotName = params.get('shot');
const seed = Number(params.get('seed') || '1') || 1;
const world = new World(seed);

if (shotName) {
  // A staged screenshot: freeze the scene exactly as staged, no clock.
  stageShot(shotName, world);
  if (shotName === 'start') {
    // The cover stays wide: the whole circuit, the grid, the lights.
    renderer.camera = { x: 1430, y: 960, zoom: 0.42 };
  } else {
    // Chase shots settle the camera onto the player before the frame.
    for (let i = 0; i < 120; i += 1) renderer.frameCamera(world);
  }
  renderer.draw(world, input);
} else {
  world.onCount = () => audio.beep(440, 0.14);
  world.onGo = () => audio.go();
  world.onLap = () => audio.lapChime();
  world.onFinish = () => audio.finishFanfare();

  let last = performance.now();
  let acc = 0;
  let muted = false;

  function frame(now) {
    const dt = Math.min(0.1, (now - last) / 1000);
    last = now;
    acc += dt;

    if (input.anyPressed(['KeyM'])) {
      muted = !muted;
      audio.setMuted(muted);
    }

    if (world.screen === SCREEN_TITLE) {
      if (input.wasClicked() || input.anyPressed(['Enter', 'Space'])) {
        audio.unlock();
        world.startRace();
      }
    } else if (world.screen === SCREEN_RESULTS) {
      if (input.wasClicked() || input.anyPressed(['KeyR', 'Enter', 'Space'])) {
        world.startRace();
      }
    } else {
      if (input.anyPressed(['KeyR'])) world.startRace();
      const drive = input.poll();
      while (acc >= STEP) {
        world.step(STEP, drive);
        acc -= STEP;
      }
      audio.update(world.player.speed, CAR.maxSpeed, world.player.drifting);
    }
    renderer.draw(world, input);
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}

// Keep the page from scrolling on arrows/space while racing.
window.addEventListener('keydown', (event) => {
  if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(event.code)) {
    event.preventDefault();
  }
});

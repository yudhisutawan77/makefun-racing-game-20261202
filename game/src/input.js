// Keyboard and mouse, boiled down to one drive state per frame:
// throttle, steer, drift — plus the buttons the menus listen for.

import { KEYS } from './config.js';

export class Input {
  constructor() {
    this.keys = new Set();
    this.pressed = new Set();
    this.clicked = false;
    this.drift = false;
    this.throttle = 0;
    this.steer = 0;
    window.addEventListener('keydown', (event) => {
      if (KEYS.drift.includes(event.code)) event.preventDefault();
      if (event.repeat) return;
      this.keys.add(event.code);
      this.pressed.add(event.code);
    });
    window.addEventListener('keyup', (event) => {
      this.keys.delete(event.code);
    });
    window.addEventListener('blur', () => {
      this.keys.clear();
    });
    window.addEventListener('mousedown', () => {
      this.clicked = true;
    });
  }

  /** Read the drive state for this frame from the held keys. */
  poll() {
    const held = (list) => list.some((code) => this.keys.has(code));
    const up = held(KEYS.up);
    const down = held(KEYS.down);
    const left = held(KEYS.left);
    const right = held(KEYS.right);
    this.throttle = up ? 1 : down ? -1 : 0;
    this.steer = (left ? -1 : 0) + (right ? 1 : 0);
    this.drift = held(KEYS.drift);
    return { throttle: this.throttle, steer: this.steer, drift: this.drift };
  }

  /** True once when a key was pressed since the last call. */
  wasPressed(code) {
    if (this.pressed.has(code)) {
      this.pressed.delete(code);
      return true;
    }
    return false;
  }

  /** True once when the mouse was clicked since the last call. */
  wasClicked() {
    if (this.clicked) {
      this.clicked = false;
      return true;
    }
    return false;
  }

  /** Any of the given codes pressed since the last check. */
  anyPressed(codes) {
    return codes.some((code) => this.wasPressed(code));
  }
}

import type { Vec2 } from './types';

const MOVE_KEYS = new Set([
  'ArrowUp',
  'ArrowDown',
  'ArrowLeft',
  'ArrowRight',
  'KeyW',
  'KeyA',
  'KeyS',
  'KeyD',
]);

const JOY_DEADZONE = 0.2;
const JOY_KNOB_TRAVEL = 36;

/**
 * Keyboard + on-screen joystick. Keyboard movement feeds `getMove()` the same
 * normalized vector as touch, so the engine does not care which one is active.
 */
export class InputController {
  private readonly keys = new Set<string>();
  private readonly joy = { pointerId: -1, x: 0, y: 0 };

  constructor(
    private readonly zone: HTMLElement,
    private readonly knob: HTMLElement,
  ) {
    window.addEventListener('keydown', this.handleKeyDown);
    window.addEventListener('keyup', this.handleKeyUp);
    window.addEventListener('blur', this.clear);

    this.zone.addEventListener('pointerdown', this.handlePointerDown);
    this.zone.addEventListener('pointermove', this.handlePointerMove);
    this.zone.addEventListener('pointerup', this.handlePointerEnd);
    this.zone.addEventListener('pointercancel', this.handlePointerEnd);
    this.zone.addEventListener('lostpointercapture', this.handlePointerEnd);

    this.renderKnob();
  }

  getMove(): Vec2 {
    const joyMagnitude = Math.hypot(this.joy.x, this.joy.y);
    if (joyMagnitude > JOY_DEADZONE) {
      return { x: this.joy.x, y: this.joy.y };
    }

    let x = 0;
    let y = 0;
    if (this.keys.has('ArrowLeft') || this.keys.has('KeyA')) x -= 1;
    if (this.keys.has('ArrowRight') || this.keys.has('KeyD')) x += 1;
    if (this.keys.has('ArrowUp') || this.keys.has('KeyW')) y -= 1;
    if (this.keys.has('ArrowDown') || this.keys.has('KeyS')) y += 1;

    const length = Math.hypot(x, y);
    if (length === 0) {
      return { x: 0, y: 0 };
    }
    return { x: x / length, y: y / length };
  }

  clear = (): void => {
    this.keys.clear();
    this.joy.pointerId = -1;
    this.joy.x = 0;
    this.joy.y = 0;
    this.renderKnob();
  };

  private readonly handleKeyDown = (event: KeyboardEvent): void => {
    if (!MOVE_KEYS.has(event.code)) {
      return;
    }
    if (event.code.startsWith('Arrow')) {
      event.preventDefault();
    }
    this.keys.add(event.code);
  };

  private readonly handleKeyUp = (event: KeyboardEvent): void => {
    this.keys.delete(event.code);
  };

  private readonly handlePointerDown = (event: PointerEvent): void => {
    if (this.joy.pointerId !== -1) {
      return;
    }
    this.joy.pointerId = event.pointerId;
    try {
      this.zone.setPointerCapture(event.pointerId);
    } catch {
      // Pointer capture is optional (for example, in synthetic tests).
    }
    this.updateJoystickFromEvent(event);
    event.preventDefault();
  };

  private readonly handlePointerMove = (event: PointerEvent): void => {
    if (event.pointerId !== this.joy.pointerId) {
      return;
    }
    this.updateJoystickFromEvent(event);
    event.preventDefault();
  };

  private readonly handlePointerEnd = (event: PointerEvent): void => {
    if (event.pointerId !== this.joy.pointerId) {
      return;
    }
    this.joy.pointerId = -1;
    this.joy.x = 0;
    this.joy.y = 0;
    this.renderKnob();
  };

  private updateJoystickFromEvent(event: PointerEvent): void {
    const rect = this.zone.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) {
      return;
    }
    const centerX = rect.left + rect.width / 2;
    const centerY = rect.top + rect.height / 2;
    const maxTravel = rect.width * 0.34;
    const dx = (event.clientX - centerX) / maxTravel;
    const dy = (event.clientY - centerY) / maxTravel;
    const magnitude = Math.hypot(dx, dy);
    const scale = magnitude > 1 ? 1 / magnitude : 1;
    this.joy.x = dx * scale;
    this.joy.y = dy * scale;
    this.renderKnob();
  }

  private renderKnob(): void {
    this.knob.style.setProperty('--jx', (this.joy.x * JOY_KNOB_TRAVEL).toFixed(2));
    this.knob.style.setProperty('--jy', (this.joy.y * JOY_KNOB_TRAVEL).toFixed(2));
  }
}

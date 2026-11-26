// Merpati Sky Run — keyboard and mouse input.
// Keys drive the aircraft; the mouse clicks the menu buttons. The game
// never reads a key it has not claimed, and it stops the page scrolling
// under the arrow keys.

const GAME_KEYS = new Set([
  'ArrowUp',
  'ArrowDown',
  'ArrowLeft',
  'ArrowRight',
  'Space',
  'KeyW',
  'KeyA',
  'KeyS',
  'KeyD',
]);

export class Input {
  constructor() {
    this.keys = new Set();
    this.justPressed = new Set();
    this.mouse = { x: 0, y: 0 };
    this.clicked = null;
    this.onFirstGesture = null;
  }

  attach(canvas) {
    window.addEventListener('keydown', (e) => {
      if (GAME_KEYS.has(e.code)) e.preventDefault();
      if (!e.repeat) {
        this.keys.add(e.code);
        this.justPressed.add(e.code);
      }
      if (this.onFirstGesture) this.onFirstGesture();
    });
    window.addEventListener('keyup', (e) => {
      this.keys.delete(e.code);
    });
    window.addEventListener('blur', () => this.keys.clear());
    canvas.addEventListener('mousemove', (e) => {
      const r = canvas.getBoundingClientRect();
      this.mouse.x = e.clientX - r.left;
      this.mouse.y = e.clientY - r.top;
    });
    canvas.addEventListener('mousedown', (e) => {
      const r = canvas.getBoundingClientRect();
      this.clicked = { x: e.clientX - r.left, y: e.clientY - r.top };
      if (this.onFirstGesture) this.onFirstGesture();
    });
  }

  down(code) {
    return this.keys.has(code);
  }

  /** -1, 0 or 1 from a pair of keys. */
  axis(neg, pos) {
    return (this.down(pos) ? 1 : 0) - (this.down(neg) ? 1 : 0);
  }

  /** The pitch stick: ArrowUp pulls up, ArrowDown pushes down. */
  pitchInput() {
    return this.axis('ArrowDown', 'ArrowUp');
  }

  /** The bank stick: ArrowLeft banks left, ArrowRight banks right. */
  bankInput() {
    return this.axis('ArrowLeft', 'ArrowRight');
  }

  /** Throttle trim: W spools up, S spools down. */
  throttleInput() {
    return this.axis('KeyS', 'KeyW');
  }

  brake() {
    return this.down('Space');
  }

  /** Take the latest click, if any, and clear it. */
  takeClick() {
    const c = this.clicked;
    this.clicked = null;
    return c;
  }

  /** Was a one-shot key pressed since the last frame? Edge-triggered. */
  pressed(code) {
    return this.justPressed.has(code);
  }

  /** Clear the edge set; call once per frame after handling input. */
  endFrame() {
    this.justPressed.clear();
  }
}

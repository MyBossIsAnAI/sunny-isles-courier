// Keyboard + mouse-drag camera input, exposed as one analog move vector.
export class InputSystem {
  constructor(canvas) {
    this.keys = new Set();
    this.moveX = 0; this.moveZ = 0; this.run = false;
    this.jumpPressed = false; this.interactPressed = false;
    this.dragging = false; this.lastX = 0; this.lastY = 0;
    this.yawDelta = 0; this.pitchDelta = 0;
    addEventListener('keydown', (e) => {
      if (['Space', 'ArrowUp', 'ArrowDown'].includes(e.code)) e.preventDefault();
      if (!e.repeat) {
        if (e.code === 'Space') this.jumpPressed = true;
        if (e.code === 'KeyE') this.interactPressed = true;
      }
      this.keys.add(e.code);
    });
    addEventListener('keyup', (e) => this.keys.delete(e.code));
    canvas.addEventListener('pointerdown', (e) => {
      this.dragging = true; this.lastX = e.clientX; this.lastY = e.clientY;
      canvas.setPointerCapture(e.pointerId);
    });
    canvas.addEventListener('pointermove', (e) => {
      if (!this.dragging) return;
      this.yawDelta -= (e.clientX - this.lastX) * 0.005;
      this.pitchDelta += (e.clientY - this.lastY) * 0.004;
      this.lastX = e.clientX; this.lastY = e.clientY;
    });
    const end = () => { this.dragging = false; };
    canvas.addEventListener('pointerup', end);
    canvas.addEventListener('pointercancel', end);
    canvas.addEventListener('wheel', (e) => { this.zoomDelta = (this.zoomDelta || 0) + Math.sign(e.deltaY); }, { passive: true });
  }
  poll() {
    const k = this.keys;
    this.moveX = (k.has('KeyD') || k.has('ArrowRight') ? 1 : 0) - (k.has('KeyA') || k.has('ArrowLeft') ? 1 : 0);
    this.moveZ = (k.has('KeyW') || k.has('ArrowUp') ? 1 : 0) - (k.has('KeyS') || k.has('ArrowDown') ? 1 : 0);
    this.run = k.has('ShiftLeft') || k.has('ShiftRight');
    const out = {
      moveX: this.moveX, moveZ: this.moveZ, run: this.run,
      jump: this.jumpPressed, interact: this.interactPressed,
      yawDelta: this.yawDelta, pitchDelta: this.pitchDelta, zoomDelta: this.zoomDelta || 0,
    };
    this.jumpPressed = false; this.interactPressed = false;
    this.yawDelta = 0; this.pitchDelta = 0; this.zoomDelta = 0;
    return out;
  }
}

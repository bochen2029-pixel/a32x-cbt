// tv-yaw.js — a yaw for a phone. The screen's stick is pitch and bank and nothing else, and half of what thrust vectoring
// does is done with the yaw: the nose right round on the level, the turn on the spot. So while the mode is on and a
// person flies on a touch screen, a strip over the buttons, under either thumb: slid, it yaws, as far as it is slid; let
// go, it springs back to nothing. input.js adds what it gives to the keys' and the pad's. MIT.

const CSS = `
#yaw { display: none; position: absolute; left: calc(var(--edge-l) + 138px); right: calc(var(--edge-r) + 56px); bottom: calc(var(--edge-b) + 170px); height: 40px; box-sizing: border-box;
  border-radius: 20px; border: 1px solid var(--line); background: var(--glass); pointer-events: auto; touch-action: none; user-select: none; -webkit-user-select: none; }
#yaw.shown { display: block; }
#yaw::before { content: "YAW"; position: absolute; inset: 0; text-align: center; font: 600 10px/38px var(--sans); letter-spacing: 0.08em; color: var(--dim); }
#yaw::after { content: ""; position: absolute; left: 14px; right: 14px; top: 50%; height: 0; border-top: 1px dashed var(--line); opacity: 0.6; }
#yaw i { position: absolute; left: calc(50% - 16px); top: 3px; width: 32px; height: 32px; box-sizing: border-box; border-radius: 50%; background: rgba(124, 199, 255, 0.35); border: 2px solid var(--vector); z-index: 1; opacity: 0.75; }
#yaw.held i { opacity: 1; }
/* on its side: short of the instrument at the right (tv-view.js), and what the readouts would say under it is left off */
@media (pointer: coarse) and (orientation: landscape) {
  #yaw { left: calc(var(--edge-l) + 140px); right: calc(var(--edge-r) + 222px); max-width: 320px; margin: 0 auto; bottom: calc(var(--edge-b) + 86px); }
  body.yawing #readouts { max-height: 88px; box-sizing: border-box; overflow: hidden; }
}
`;

// How far across the strip a thumb is, -1 to 1: nothing for the middle's few pixels, and all of it a little before the end.
export function slid(x, left, width) {
  const half = width / 2 - 20, at = (x - left - width / 2) / Math.max(1, half);
  const past = Math.max(0, Math.abs(at) - 0.06) / 0.88;
  return Math.sign(at) * Math.min(1, past);
}

export class YawStrip {
  // under: the page's touch controls, #touch, shown only where the pointer is a finger. input: input.js's Input.
  constructor(under, input) {
    this.input = input;
    this.held = null;
    const style = document.createElement('style');
    style.textContent = CSS;
    document.head.append(style);
    const strip = this.strip = document.createElement('div');
    strip.id = 'yaw';
    strip.setAttribute('role', 'slider');
    strip.setAttribute('aria-label', 'Yaw: the nose left and right');
    strip.setAttribute('aria-valuemin', '-1');
    strip.setAttribute('aria-valuemax', '1');
    this.knob = document.createElement('i');
    strip.append(this.knob);
    under.append(strip);
    window.addEventListener('resize', () => { if (this.shown) this.place(); });
    const move = (e) => { const r = strip.getBoundingClientRect(); this.set(slid(e.clientX, r.left, r.width), r.width / 2 - 20); };
    strip.addEventListener('pointerdown', (e) => {
      if (this.held !== null) return;   // another thumb has it
      this.held = e.pointerId;
      strip.setPointerCapture(e.pointerId);
      strip.classList.add('held');
      move(e);
      e.stopPropagation();
    });
    strip.addEventListener('pointermove', (e) => { if (e.pointerId === this.held) move(e); });
    for (const over of ['pointerup', 'pointercancel', 'lostpointercapture']) strip.addEventListener(over, (e) => { if (e.pointerId === this.held) this.release(); });
  }

  set(yaw, reach = 0) {
    this.input.touchYaw = yaw;
    this.knob.style.transform = yaw ? `translateX(${(yaw * reach).toFixed(1)}px)` : '';
    this.strip.setAttribute('aria-valuenow', yaw.toFixed(2));
  }

  release() {
    this.held = null;
    this.strip.classList.remove('held');
    this.set(0);
  }

  show(on) {
    if (on === this.shown) return;
    this.shown = on;
    this.strip.classList.toggle('shown', on);
    document.body.classList.toggle('yawing', on);
    if (on) this.place();
    else this.release();   // taken away from under a thumb, it gives nothing
  }

  // Just over the buttons under the thumbs, however many rows of them there are.
  place() {
    const buttons = document.getElementById('buttons');
    if (!buttons || buttons.classList.contains('open')) return;
    const top = buttons.getBoundingClientRect().top;
    if (top > 0) this.strip.style.bottom = `${(window.innerHeight - top + 7).toFixed(0)}px`;
  }

  // px over the foot of the screen that it and what is under it take, so that the instrument can stand clear of it
  top() { return this.shown ? window.innerHeight - this.strip.getBoundingClientRect().top : 0; }
}

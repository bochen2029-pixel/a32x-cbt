// The cockpit's three displays, live: the drive and the craft on the left, the flight in the middle, the way on the
// right. One canvas, three pictures side by side, painted a few times a second from the core's readouts and nothing else,
// and shown on the panel by the craft's own material (craft-skin.js, uPanel). What each number says is worked out in
// `readings`, without a browser, so the tests can hold it to the readouts. MIT.

import * as THREE from 'three';

const D2R = Math.PI / 180, RE = 6371000;
const GREEN = '#5dff9a', CYAN = '#6fdcff', AMBER = '#ffb545', WHITE = '#eef5f8', DIM = '#5d7480', RED = '#ff5a48', MAGENTA = '#ff7df0';

const fixed = (v, n = 0) => (Number.isFinite(v) ? v.toFixed(n) : '---');
// A height as a pilot reads it: metres to 20 km, then kilometres.
const height = (m) => (m < 20000 ? `${fixed(Math.round(m / 5) * 5)}` : `${fixed(m / 1000, m < 99950 ? 1 : 0)}k`);
const way = (m) => (m < 1000 ? `${fixed(m)} m` : m < 1e5 ? `${fixed(m / 1000, 1)} km` : m < 1e9 ? `${fixed(m / 1000)} km` : 'escape');

// What the displays say, from the readouts: s the flight's, and docking's, the deck's and the flight home's where there
// are any. The speed is through the air while there is any to speak of, and else the speed in space.
export function readings(s, { deck = null, ret = null, dock = null } = {}) {
  const air = s.qbar > 20 || s.alt < 60000, near = s.ringRange < 2e5;
  return {
    speed: fixed(air ? s.tas : s.vorb), speedIs: air ? 'AIR m/s' : 'SPACE m/s', mach: s.mach > 0.3 && s.alt < 1.2e5 ? `M ${fixed(s.mach, 2)}` : '',
    height: height(s.alt), climb: `${s.vs >= 0 ? '+' : ''}${fixed(s.vs, Math.abs(s.vs) < 10 ? 1 : 0)}`, heading: fixed(((Math.round(s.hdg) % 360) + 360) % 360).padStart(3, '0'),
    attack: `${fixed(s.alpha, 1)}°`, load: `${fixed(s.g, 2)} g`,
    thrust: Math.round(s.throttle * 100), propellant: `${fixed(s.prop / 1000, 1)} t`, share: Math.min(1, Math.max(0, s.prop / 30000)), swivel: deck && Number.isFinite(deck.nozzle) ? deck.nozzle : 0,
    gear: s.gear > 0.5 ? 'DOWN' : 'UP', skin: ret && ret.temp > 0 ? `${fixed(ret.temp)} K` : '', hot: ret && ret.heat > 1e5,
    top: s.apo > 1e9 ? 'escape' : way(Math.max(0, s.apo)), bottom: s.peri > 0 ? way(s.peri) : 'ground', tilt: `${fixed(s.inc, 1)}°`,
    ring: way(near && dock ? dock.range : s.ringRange), closing: `${s.ringRate > 0 ? '+' : ''}${fixed(s.ringRate, Math.abs(s.ringRate) < 10 ? 2 : 0)} m/s`, near,
    orbit: s.alt > 80000 && s.apo < 1e9 && s.peri > -RE,
  };
}

export class PanelScreens {
  // size: pixels across the three displays together
  constructor(size = 1200) {
    this.canvas = document.createElement('canvas');
    this.canvas.width = size;
    this.canvas.height = Math.round(size * 0.29);
    this.g = this.canvas.getContext('2d');
    this.texture = new THREE.CanvasTexture(this.canvas);
    this.texture.colorSpace = THREE.SRGBColorSpace;
    this.texture.anisotropy = 4;
    this.last = -1e9;
  }

  // Painted again when `every` seconds have gone since the last time (by whatever clock the caller keeps).
  update(clock, every, s, blocks) {
    if (clock >= this.last && clock - this.last < every) return;
    this.last = clock;
    const { g, canvas } = this, w = canvas.width / 3, h = canvas.height, k = w / 400;
    const r = readings(s, blocks);
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.fillStyle = '#04080a';
    g.fillRect(0, 0, canvas.width, h);
    [this.drive, this.flight, this.way].forEach((draw, i) => {
      g.save();
      g.setTransform(k, 0, 0, k, i * w, 0);
      g.beginPath(); g.rect(4, 4, 392, h / k - 8); g.clip();
      draw.call(this, g, r, s, blocks, h / k);
      g.restore();
    });
    this.texture.needsUpdate = true;
  }

  text(g, t, x, y, size, colour, align = 'left', weight = 600) {
    g.font = `${weight} ${size}px ui-monospace, "SF Mono", Menlo, Consolas, "Liberation Mono", monospace`;
    g.textAlign = align;
    g.textBaseline = 'middle';
    g.fillStyle = colour;
    g.fillText(t, x, y);
  }

  drive(g, r, s, { deck }, H) {
    this.text(g, 'DRIVE', 16, 22, 17, DIM);
    // the thrust, a dial from seven round to five
    const cx = 112, cy = 138, R = 82, a0 = 0.75 * Math.PI, a = a0 + 1.5 * Math.PI * (r.thrust / 100);
    g.lineWidth = 15; g.strokeStyle = '#14262d';
    g.beginPath(); g.arc(cx, cy, R, a0, a0 + 1.5 * Math.PI); g.stroke();
    if (r.thrust > 0) { g.strokeStyle = r.thrust > 96 ? AMBER : CYAN; g.beginPath(); g.arc(cx, cy, R, a0, a); g.stroke(); }
    this.text(g, String(r.thrust), cx, cy - 4, 50, WHITE, 'center', 700);
    this.text(g, '% THRUST', cx, cy + 30, 14, DIM, 'center');
    // where the ducts point: aft to straight down
    const nx = 296, ny = 84, n = r.swivel * D2R;
    g.strokeStyle = '#22424d'; g.lineWidth = 2;
    g.beginPath(); g.arc(nx, ny, 58, 0, Math.PI / 2); g.stroke();
    g.strokeStyle = r.swivel > 2 ? AMBER : GREEN; g.lineWidth = 7;
    g.beginPath(); g.moveTo(nx, ny); g.lineTo(nx + 54 * Math.cos(n), ny + 54 * Math.sin(n)); g.stroke();
    this.text(g, `NOZZLE ${fixed(r.swivel)}°`, 306, 164, 15, WHITE, 'center');
    // the tank
    this.text(g, 'PROPELLANT', 16, H - 66, 14, DIM);
    this.text(g, r.propellant, 212, H - 66, 17, r.share < 0.08 ? RED : WHITE, 'right');
    g.fillStyle = '#14262d'; g.fillRect(16, H - 52, 196, 12);
    g.fillStyle = r.share < 0.08 ? RED : GREEN; g.fillRect(16, H - 52, 196 * r.share, 12);
    this.text(g, `LOAD ${r.load}`, 16, H - 22, 15, WHITE);
    this.text(g, 'GEAR', 236, H - 66, 14, DIM);
    this.text(g, r.gear, 384, H - 66, 17, r.gear === 'DOWN' ? GREEN : DIM, 'right');
    this.text(g, 'SKIN', 236, H - 44, 14, DIM);
    this.text(g, r.skin || '---', 384, H - 44, 17, r.hot ? AMBER : WHITE, 'right');
    this.text(g, 'BRAKE', 236, H - 22, 14, DIM);
    this.text(g, this.brake > 0.05 ? 'ON' : 'OFF', 384, H - 22, 17, this.brake > 0.05 ? AMBER : DIM, 'right');
  }

  flight(g, r, s, _, H) {
    const x0 = 76, x1 = 324, y0 = 14, y1 = H - 44, cx = 200, cy = (y0 + y1) / 2, k = 5.2;   // px a degree
    g.save();
    g.beginPath(); g.rect(x0, y0, x1 - x0, y1 - y0); g.clip();
    g.translate(cx, cy);
    g.rotate(-s.roll * D2R);
    g.translate(0, s.pitch * k);
    g.fillStyle = '#1b5ea8'; g.fillRect(-400, -1400, 800, 1400);
    g.fillStyle = '#6a4520'; g.fillRect(-400, 0, 800, 1400);
    g.strokeStyle = WHITE; g.lineWidth = 2.5;
    g.beginPath(); g.moveTo(-400, 0); g.lineTo(400, 0); g.stroke();
    g.lineWidth = 1.6;
    for (let d = -90; d <= 90; d += 5) {
      if (d === 0 || Math.abs(d - s.pitch) > 26) continue;
      const w = d % 10 === 0 ? 38 : 19, y = -d * k;
      g.beginPath(); g.moveTo(-w, y); g.lineTo(w, y); g.stroke();
      if (d % 10 === 0) { this.text(g, String(Math.abs(d)), -w - 7, y, 13, WHITE, 'right'); this.text(g, String(Math.abs(d)), w + 7, y, 13, WHITE); }
    }
    g.restore();
    g.save();
    g.beginPath(); g.rect(x0, y0, x1 - x0, y1 - y0); g.clip();
    // where the craft goes, below the nose by its attack; the crew's guidance; the nose itself
    const px = cx + Math.max(-20, Math.min(20, s.beta)) * k, py = cy + Math.max(-26, Math.min(26, s.alpha)) * k;
    g.strokeStyle = GREEN; g.lineWidth = 3;
    g.beginPath(); g.arc(px, py, 8, 0, Math.PI * 2); g.moveTo(px - 20, py); g.lineTo(px - 8, py); g.moveTo(px + 8, py); g.lineTo(px + 20, py); g.moveTo(px, py - 8); g.lineTo(px, py - 17); g.stroke();
    if (s.fdValid > 0.5) {
      const dy = Math.max(-80, Math.min(80, (s.pitch - s.fdPitch) * k));
      g.strokeStyle = MAGENTA; g.lineWidth = 3;
      g.beginPath(); g.moveTo(cx - 46, cy + dy); g.lineTo(cx + 46, cy + dy); g.stroke();
    }
    g.strokeStyle = '#101010'; g.lineWidth = 8;
    const wings = () => { g.beginPath(); g.moveTo(cx - 66, cy); g.lineTo(cx - 28, cy); g.lineTo(cx - 28, cy + 9); g.moveTo(cx + 66, cy); g.lineTo(cx + 28, cy); g.lineTo(cx + 28, cy + 9); g.stroke(); };
    wings();
    g.strokeStyle = AMBER; g.lineWidth = 4;
    wings();
    g.fillStyle = AMBER; g.fillRect(cx - 3, cy - 3, 6, 6);
    // the bank, on an arc at the top
    g.strokeStyle = WHITE; g.lineWidth = 2;
    for (const d of [-60, -45, -30, -20, -10, 0, 10, 20, 30, 45, 60]) {
      const a = (d - 90) * D2R, R = 92, l = d % 30 === 0 ? 12 : 7;
      g.beginPath(); g.moveTo(cx + R * Math.cos(a), cy + R * Math.sin(a)); g.lineTo(cx + (R + l) * Math.cos(a), cy + (R + l) * Math.sin(a)); g.stroke();
    }
    g.translate(cx, cy); g.rotate(-Math.max(-65, Math.min(65, s.roll)) * D2R);
    g.fillStyle = AMBER; g.beginPath(); g.moveTo(0, -90); g.lineTo(-7, -77); g.lineTo(7, -77); g.fill();
    g.restore();
    // the speed to the left, the height to the right, each in its box over a moving scale
    const tape = (x, w, value, step, unit) => {
      g.save(); g.beginPath(); g.rect(x, y0, w, y1 - y0); g.clip();
      g.fillStyle = '#0b1519'; g.fillRect(x, y0, w, y1 - y0);
      g.strokeStyle = DIM; g.lineWidth = 1.5;
      const first = Math.floor(value / step) - 5;
      for (let i = first; i < first + 12; i++) { const y = cy + (value / step - i) * 24; g.beginPath(); g.moveTo(unit < 0 ? x + w - 9 : x, y); g.lineTo(unit < 0 ? x + w : x + 9, y); g.stroke(); }
      g.restore();
    };
    tape(6, 66, Number(r.speed) || 0, Number(r.speed) > 1500 ? 50 : 10, -1);
    tape(328, 66, s.alt, s.alt < 3000 ? 50 : s.alt < 30000 ? 500 : 5000, 1);
    for (const [x, t] of [[6, r.speed], [328, r.height]]) {
      g.fillStyle = '#000'; g.fillRect(x, cy - 17, 66, 34);
      g.strokeStyle = WHITE; g.lineWidth = 2; g.strokeRect(x + 1, cy - 16, 64, 32);
      this.text(g, t, x + 33, cy + 1, t.length > 4 ? 18 : 23, WHITE, 'center', 700);
    }
    this.text(g, r.speedIs, 39, y0 + 9, 11, CYAN, 'center');
    this.text(g, 'HEIGHT', 361, y0 + 9, 11, CYAN, 'center');
    this.text(g, r.mach || r.attack, 39, H - 22, 17, GREEN, 'center');
    this.text(g, r.climb, 361, H - 22, 17, s.vs < -30 && s.alt < 1500 ? RED : GREEN, 'center');
    this.text(g, r.heading, cx, H - 22, 24, WHITE, 'center', 700);
    this.text(g, `α ${r.attack}`, cx - 86, H - 22, 14, DIM, 'center');
  }

  way(g, r, s, { ret }, H) {
    this.text(g, r.orbit ? 'ORBIT' : 'FIELD', 16, 22, 17, DIM);
    const cx = 132, cy = 142, R = 96;
    if (r.orbit) {   // the Earth, the path round it, the craft on it
      const a = (s.apo + s.peri) / 2 + RE, e = (s.apo - s.peri) / (s.apo + s.peri + 2 * RE), scale = R / Math.max(a * (1 + e), RE * 1.06);
      g.fillStyle = '#123e63'; g.beginPath(); g.arc(cx, cy, RE * scale, 0, Math.PI * 2); g.fill();
      g.strokeStyle = '#2f7fb8'; g.lineWidth = 2; g.stroke();
      g.strokeStyle = GREEN; g.lineWidth = 2.5;
      g.beginPath(); g.ellipse(cx + a * e * scale, cy, a * scale, a * Math.sqrt(1 - e * e) * scale, 0, 0, Math.PI * 2); g.stroke();
      // where on it: from its height, on the way up or down
      const q = e > 1e-5 ? Math.acos(Math.max(-1, Math.min(1, (a * (1 - e * e) / (s.alt + RE) - 1) / e))) * (s.vs >= 0 ? 1 : -1) : 0, rr = (s.alt + RE) * scale;
      g.fillStyle = AMBER; g.beginPath(); g.arc(cx - rr * Math.cos(q), cy - rr * Math.sin(q), 6, 0, Math.PI * 2); g.fill();
    } else {          // the field seen from above, north up: the runway, the craft and its heading
      const d = Math.hypot(s.siteE, s.siteN), span = Math.max(4000, d * 1.25), k = R / span;
      g.strokeStyle = '#1d3a44'; g.lineWidth = 1.5;
      for (const f of [0.5, 1]) { g.beginPath(); g.arc(cx, cy, R * f, 0, Math.PI * 2); g.stroke(); }
      g.strokeStyle = WHITE; g.lineWidth = 5;
      g.beginPath(); g.moveTo(cx, cy); g.lineTo(cx, cy + Math.max(6, 4085 * k)); g.stroke();
      const x = cx + s.siteE * k, y = cy - s.siteN * k, h = s.hdg * D2R;
      g.save(); g.translate(x, y); g.rotate(h);
      g.fillStyle = AMBER; g.beginPath(); g.moveTo(0, -11); g.lineTo(7, 9); g.lineTo(-7, 9); g.fill();
      g.restore();
      this.text(g, way(span), cx + R - 4, cy + R + 2, 12, DIM, 'right');
    }
    const row = (i, name, value, colour = WHITE) => { this.text(g, name, 248, 56 + i * 40, 13, DIM); this.text(g, value, 384, 74 + i * 40, 18, colour, 'right'); };
    if (r.orbit) { row(0, 'HIGHEST', r.top); row(1, 'LOWEST', r.bottom, s.peri < 1e5 ? AMBER : WHITE); row(2, 'TILT', r.tilt); }
    else { row(0, 'FROM THE FIELD', way(Math.hypot(s.siteE, s.siteN))); row(1, 'HIGHEST', r.top); row(2, 'PATH TO GO', ret && ret.togo > 0 ? way(ret.togo) : '---'); }
    this.text(g, 'THE RING', 16, H - 22, 14, DIM);
    this.text(g, r.ring, 214, H - 22, 18, r.near ? GREEN : WHITE, 'right');
    this.text(g, r.closing, 384, H - 22, 18, s.ringRate < 0 ? GREEN : WHITE, 'right');
  }

  dispose() { this.texture.dispose(); }
}

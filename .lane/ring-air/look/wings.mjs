// By real keys: off the pad in the hold, round against the spin, up to speed, onto the wings (1), a turn, and back to the hover (6).
import { open } from './keys.mjs';
const { p, browser, read, until, shot, errs } = await open('&scene=deck', { q: 'low', w: 960, h: 540 });
const brief = (r) => `t ${r.t} ${r.on ? 'ON' : 'up'} h ${r.h} along ${r.along} across ${r.across} up ${r.up} head ${r.head} pitch ${r.pitch} bank ${r.bank} thr ${r.thr} c ${r.c} | ${r.line} | ${r.hint}`;
const show = (n, r) => console.log(n.padEnd(24), brief(r));
await p.waitForTimeout(500); await p.keyboard.press('6');
await p.keyboard.down('='); let r = await until((r) => r.h > 12); await p.keyboard.up('='); show('lifted', r);
await p.keyboard.down('e'); r = await until((r) => Math.abs(r.head) > 172, 90000); await p.keyboard.up('e'); show('turned', r); await shot('turned');
await p.keyboard.down('w'); r = await until((r) => r.along < -30, 90000); show('30 m/s', r); await shot('going');
r = await until((r) => r.along < -92, 200000); show('92 m/s', r); await shot('fast'); await p.keyboard.up('w');
await p.keyboard.press('1'); const t1 = r.t; for (const k of [1, 2, 4, 6, 9, 12]) { r = await until((q) => q.t > t1 + k, 60000); show(`1 pressed, +${k} s`, r); }
await shot('wings');
await p.keyboard.down('s'); r = await until((q) => q.pitch > 6 || q.t > r.t + 4, 20000); await p.keyboard.up('s'); show('nose up', r);
for (const k of [15, 20, 25]) { r = await until((q) => q.t > t1 + k, 60000); show(`+${k} s`, r); }
await p.keyboard.down('d'); r = await until((q) => q.bank > 18, 20000); await p.keyboard.up('d'); show('banked', r); await shot('banked');
const t2 = r.t; for (const k of [2, 4]) { r = await until((q) => q.t > t2 + k, 60000); show(`+${k} s`, r); }
await p.keyboard.press('6'); const t3 = r.t; for (const k of [1, 3, 6, 10, 20, 40]) { r = await until((q) => q.t > t3 + k, 100000); show(`6 pressed, +${k} s`, r); }
await shot('hover-again');
if (errs.length) console.log('ERRORS', [...new Set(errs)].slice(0, 4));
await browser.close();

import { open } from './keys.mjs';
const { p, browser, read, until, shot, errs } = await open('&scene=deck', { q: 'low' });
const show = (n, r) => console.log(n.padEnd(22), JSON.stringify(r));
await p.waitForTimeout(500); let r = await read(); show('on the pad', r);
await p.keyboard.press('6'); await p.waitForTimeout(200); show('6 pressed', await read());
await p.keyboard.down('='); r = await until((r) => r.h > 9); await p.keyboard.up('='); show('lifted', r);
r = await until((r) => Math.abs(r.up) < 0.05 && r.h > 8, 20000); show('hovering', r); await shot('hover');
for (const [key, name] of [['w', 'W'], ['d', 'D']]) {
  const a = await read(); await p.keyboard.down(key); const b = await until((q) => q.t > a.t + 6, 40000); await p.keyboard.up(key); show(`${name} for 6 s`, b); await shot(`after-${name}`);
  const c = await until((q) => Math.hypot(q.along, q.across) < 0.1, 40000); show('let go', c);
}
if (errs.length) console.log('ERRORS', [...new Set(errs)].slice(0, 4));
await browser.close();

// how deep the built core's stack goes: the stack painted, everything the page flies flown, and the paint looked at
import { createRequire } from 'node:module';
const make = createRequire(import.meta.url)(process.argv[2]);
const m = await make();
const sp = m._emscripten_stack_get_current ? m._emscripten_stack_get_current() : null, base = m._emscripten_stack_get_base ? m._emscripten_stack_get_base() : null, end = m._emscripten_stack_get_end ? m._emscripten_stack_get_end() : null;
console.log('stack', sp, base, end, base && end ? `${(base - end) / 1024} KB` : 'not exported');

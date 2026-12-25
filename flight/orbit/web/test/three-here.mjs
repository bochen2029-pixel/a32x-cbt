// Lets a node test import the page's modules that import three.js, from flight/web's packages. `why`: a reason to
// skip where they are not installed, else false. MIT.
import { existsSync } from 'node:fs';
import { register } from 'node:module';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const three = join(dirname(fileURLToPath(import.meta.url)), '..', '..', '..', 'web', 'node_modules', 'three');
export const why = !existsSync(join(three, 'build', 'three.module.js')) && `three.js is not at ${three}: npm ci in flight/web`;
if (!why) {
  const main = pathToFileURL(join(three, 'build', 'three.module.js')).href, addons = pathToFileURL(join(three, 'examples', 'jsm')).href;
  register(`data:text/javascript,export async function resolve(s, c, next) {
    if (s === 'three') return { url: ${JSON.stringify(main)}, shortCircuit: true };
    if (s.startsWith('three/addons/')) return { url: ${JSON.stringify(addons)} + s.slice('three/addons'.length), shortCircuit: true };
    return next(s, c);
  }`);
}

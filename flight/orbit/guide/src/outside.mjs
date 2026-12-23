// outside.mjs: the two things the manual borrows from outside flight/orbit, named in one place: this repository's own driver
// for a Chromium-family browser, and the survey of the airfield. tools/standalone.mjs points them inward. MIT.

import { fileURLToPath } from 'node:url';

export { Browser } from '../../../../app/tools/chrome.mjs';
export const KDFW = fileURLToPath(new URL('../../../web/data/kdfw.json', import.meta.url));

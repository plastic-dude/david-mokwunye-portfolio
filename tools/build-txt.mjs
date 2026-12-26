// Writes david.txt (the ANSI-coloured transmission: `curl -s <site>/david.txt`) from js/txt.js.
// Run from the repository root: node tools/build-txt.mjs
import { writeFileSync } from 'node:fs';
import { transmission } from '../js/txt.js';
writeFileSync(new URL('../david.txt', import.meta.url), transmission(true));
console.log('david.txt written');

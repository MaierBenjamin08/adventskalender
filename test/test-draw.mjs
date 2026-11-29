// Aufruf: node test/test-draw.mjs [anzahlSaisons]
import { runSuite } from './draw-suite.js';

const seasons = Number(process.argv[2]) || 10000;
const failures = runSuite({ seasons });
process.exit(failures ? 1 : 0);

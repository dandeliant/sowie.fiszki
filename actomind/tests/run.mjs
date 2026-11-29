// Runs all ActoMind unit/integration tests: `node actomind/tests/run.mjs [filter]`
// (Sowie Fiszki: without server.test.mjs – the Google Cloud TTS Node server is not part of Sowie Fiszki.)
import { run } from './harness.mjs';
import './core.test.mjs';
import './audio.test.mjs';
import './app.test.mjs';
import './voices.test.mjs';

const failed = await run(process.argv[2]);
process.exit(failed ? 1 : 0);

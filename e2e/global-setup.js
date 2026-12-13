import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

// The e2e and performance checks expect the build WITHOUT demo content (the placeholders). The
// web server in playwright.config.js builds with VITE_DEMO_CONTENT=false, whatever .env.local
// says. A server that is already running on port 4173 is reused as it is, though, so this stops
// the run when the build it serves (dist/) holds the demo content, for example after a plain
// `npm run build` while .env.local turns demo mode on. A run against a deployed preview
// (PERF_BASE_URL on https) is not checked: the staging site shows the demo content on purpose.
const ASSETS = fileURLToPath(new URL('../dist/assets/', import.meta.url));
// Only src/content/demo-content.js has this text, and it reaches the bundle only in demo mode.
const DEMO_MARKER = 'NCMH Crisis Hotline';

export default function globalSetup() {
  const perfBase = process.env.PERF_BASE_URL;
  if (perfBase && !/^http:\/\/(localhost|127\.0\.0\.1)[:/]/.test(perfBase)) return;
  if (!existsSync(ASSETS)) return;
  const demoFile = readdirSync(ASSETS)
    .filter((name) => name.endsWith('.js'))
    .find((name) => readFileSync(ASSETS + name, 'utf8').includes(DEMO_MARKER));
  if (demoFile) {
    throw new Error(
      `dist/ is a demo build (dist/assets/${demoFile} holds the demo content), and the e2e ` +
        'checks expect the placeholders. Stop the server on port 4173 and run the tests again: ' +
        'the web server then builds with VITE_DEMO_CONTENT=false. Or build with ' +
        'VITE_DEMO_CONTENT=false yourself before starting the server.',
    );
  }
}

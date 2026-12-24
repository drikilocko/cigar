#!/usr/bin/env node
/**
 * Auto-build: watches the app sources and rebuilds the web export into dist/ after each
 * change, so http://localhost:5055 (npm run pc:serve) always serves the latest version.
 *
 *   npm run pc:watch
 *
 * Changes are grouped (4 s of quiet), one build at a time; a change during a build queues
 * exactly one more. The new build goes to .dist-next first and replaces dist/ only when it
 * succeeded, so a broken edit never takes the running app down.
 */
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const WATCH = ['src', 'assets', 'public', 'app.json'];
const NEXT = path.join(root, '.dist-next');
const DIST = path.join(root, 'dist');
const QUIET_MS = 4000;

let timer = null;
let building = false;
let again = false;
const stamp = () => new Date().toLocaleTimeString('fr-FR');

function build() {
  if (building) {
    again = true;
    return;
  }
  building = true;
  const t0 = Date.now();
  console.log(`[${stamp()}] build…`);
  fs.rmSync(NEXT, { recursive: true, force: true });
  const p = spawn('npx', ['expo', 'export', '-p', 'web', '--output-dir', '.dist-next'], { cwd: root, shell: true, env: { ...process.env, CI: '1' } });
  let log = '';
  p.stdout.on('data', (d) => (log += d));
  p.stderr.on('data', (d) => (log += d));
  p.on('close', (code) => {
    if (code === 0 && fs.existsSync(path.join(NEXT, 'index.html'))) {
      try {
        // Copy over the live folder first (index.html last), then drop stale files: dist/ is never empty.
        fs.mkdirSync(DIST, { recursive: true });
        fs.cpSync(NEXT, DIST, { recursive: true, filter: (src) => src !== path.join(NEXT, 'index.html') }); // only the ROOT index.html waits (nested tools/, guides/ index.html must be copied)
        fs.cpSync(path.join(NEXT, 'index.html'), path.join(DIST, 'index.html'));
        const keep = new Set();
        const walk = (dir, rel = '') => {
          for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
            const r = path.join(rel, e.name);
            keep.add(r);
            if (e.isDirectory()) walk(path.join(dir, e.name), r);
          }
        };
        walk(NEXT);
        const prune = (dir, rel = '') => {
          for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
            const r = path.join(rel, e.name);
            if (!keep.has(r)) fs.rmSync(path.join(dir, e.name), { recursive: true, force: true });
            else if (e.isDirectory()) prune(path.join(dir, e.name), r);
          }
        };
        prune(DIST);
        fs.rmSync(NEXT, { recursive: true, force: true });
        console.log(`[${stamp()}] ✓ en ligne (${((Date.now() - t0) / 1000).toFixed(0)} s) — rechargez la page`);
      } catch (e) {
        console.log(`[${stamp()}] ✗ copie impossible: ${e.message}`);
      }
    } else {
      const err = log.split('\n').filter((l) => /error/i.test(l)).slice(0, 8).join('\n');
      console.log(`[${stamp()}] ✗ build en échec — l'ancienne version reste en ligne\n${err}`);
    }
    building = false;
    if (again) {
      again = false;
      build();
    }
  });
}

function schedule(file) {
  if (/\.(swp|tmp)$|~$/.test(file || '')) return;
  clearTimeout(timer);
  timer = setTimeout(build, QUIET_MS);
}

for (const w of WATCH) {
  const p = path.join(root, w);
  if (!fs.existsSync(p)) continue;
  fs.watch(p, { recursive: fs.statSync(p).isDirectory() }, (_e, f) => schedule(f));
}
console.log(`Auto-build actif : ${WATCH.join(', ')} → dist/ (Ctrl+C pour arrêter)`);
build();

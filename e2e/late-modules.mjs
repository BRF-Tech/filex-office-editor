// SPDX-License-Identifier: AGPL-3.0-or-later
// Copyright (C) 2026 BRF Tech. Part of filex-office-editor (see README.md and NOTICE).
//
// The editors' modules, arriving in the worst order. web-apps loads about 190
// scripts one by one; a module that uses another while it loads and does not
// declare it works only while the other happens to come first. When it did
// not, the editor stopped and the page stayed at "Opening ..." (0.5.4:
// ColorPaletteExt without BaseView, about one presentation in thirty).
//
// Here the order is made, not waited for: the scripts a case names are held
// back until nothing else is on its way, so every module that forgot to
// declare them runs before them. Each case must open the document without a
// page error. The names come from scripts/editor/scan-modules.mjs.
//
//   node e2e/late-modules.mjs [--ui DIR] [--shuffles N]

import { existsSync, mkdirSync, readFileSync, readdirSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import * as pw from 'playwright-core';
import { APP_PATH, startServer } from './harness/server.mjs';
import { makeDocs } from './make-docs.mjs';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const DIST = path.join(ROOT, 'dist');
const OPEN_MS = 30_000;
const QUIET_MS = 700;
const arg = (name, or) => (process.argv.includes(name) ? process.argv[process.argv.indexOf(name) + 1] : or);
const ui = path.resolve(arg('--ui', path.join(DIST, 'ui')));
const shuffles = Number(arg('--shuffles', 5));
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const APPS = path.join(ui, 'editor', 'web-apps', 'apps');
/** The modules that create a namespace (Common.Views, ...), by their address under apps/. */
function creators(name) {
  const re = new RegExp(`Common\\.${name}\\s*=\\s*(Common\\.${name}\\s*\\|\\||\\{\\})`);
  return readdirSync(path.join(APPS, 'common/main/lib'), { recursive: true })
    .map((f) => `common/main/lib/${String(f).replace(/\\/g, '/')}`)
    .filter((f) => f.endsWith('.js') && re.test(readFileSync(path.join(APPS, f), 'utf8')));
}
const LATE = {
  BaseView: ['common/main/lib/component/BaseView.js'],
  Window: ['common/main/lib/component/Window.js'],
  utils: ['common/main/lib/util/utils.js'],
  Desktop: ['common/main/lib/controller/Desktop.js'],
  'every module that creates Common.Views': creators('Views'),
  'every module that creates Common.Controllers': creators('Controllers'),
};

/** A repeatable random number per script address: its place in a shuffled order. */
function place(url, seed) {
  let h = 2166136261 ^ seed;
  for (const c of url) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  return ((h ^ (h >>> 13)) >>> 0) % 1000;
}

async function open(browser, server, doc, { held = null, seed = 0 }) {
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 } });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e.stack ?? e).split('\n').slice(0, 2).join(' ').slice(0, 260)));
  let last = Date.now();
  const waiting = [];
  let late = 0;
  page.on('request', () => (last = Date.now()));
  page.on('requestfinished', () => (last = Date.now()));
  await page.route(/\/web-apps\/apps\/.*\.js(\?|$)/, async (route) => {
    const file = new URL(route.request().url()).pathname.split('/web-apps/apps/')[1];
    if (held?.includes(file)) {
      late++;
      waiting.push(route);
      return;
    }
    if (seed) await sleep(place(file, seed) / 3);
    await route.continue().catch(() => {});
  });
  const app = () => page.frames().find((f) => f.url().includes(APP_PATH) && !f.url().includes('/editor/') && /\/index\.html$/.test(new URL(f.url()).pathname));
  const t0 = Date.now();
  let phase = '';
  await page.goto(`${server.origin}/?doc=${encodeURIComponent(doc)}&locale=en&tag=late`);
  while (Date.now() - t0 < OPEN_MS && phase !== 'ready' && phase !== 'failed') {
    await sleep(100);
    if (waiting.length && Date.now() - last > QUIET_MS) for (const r of waiting.splice(0)) await r.continue().catch(() => {});
    phase = (await app()?.evaluate(() => document.documentElement.dataset.fxPhase ?? '').catch(() => '')) ?? '';
    // An error ends the loading of modules for good: no need to wait it out.
    if (errors.length && !waiting.length && Date.now() - last > 5000) break;
  }
  await ctx.close();
  const problems = [...new Set(errors)];
  if (phase !== 'ready') problems.unshift(`not open (${phase || 'no page'})`);
  if (held && !late) problems.push('none of the held scripts was asked for: the case tests nothing');
  return { problems, ms: Date.now() - t0 };
}

if (!existsSync(path.join(ui, 'index.html'))) throw new Error(`${ui} is not a built bundle: node scripts/build-app.mjs`);
const { TR } = await makeDocs();
void TR;
mkdirSync(path.join(DIST, 'late-out'), { recursive: true });
const server = await startServer({ port: 0, ui, docs: path.join(DIST, 'e2e-docs'), out: path.join(DIST, 'late-out') });
const browser = await pw.chromium.launch({ headless: true });
let n = 0;
let failed = 0;
const say = (doc, what, r) => {
  n++;
  if (r.problems.length) failed++;
  console.log(`${r.problems.length ? 'FAIL' : 'ok  '} ${doc}, ${what}${r.problems.length ? `: ${r.problems.join('; ')}` : ` (${(r.ms / 1000).toFixed(1)} s)`}`);
};
for (const doc of ['tr.docx', 'tr.xlsx', 'tr.pptx']) {
  for (const [what, held] of Object.entries(LATE)) say(doc, `last: ${what}`, await open(browser, server, doc, { held }));
  for (let seed = 1; seed <= shuffles; seed++) say(doc, `shuffled, seed ${seed}`, await open(browser, server, doc, { seed }));
}
await browser.close();
server.server.close();
console.log(`${n - failed}/${n} orders opened the document`);
process.exit(failed ? 1 : 0);

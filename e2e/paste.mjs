// SPDX-License-Identifier: AGPL-3.0-or-later
// Copyright (C) 2026 BRF Tech. Part of filex-office-editor (see README.md and NOTICE).
//
// Pasting from outside (PR #24), with the browser's own clipboard and Ctrl+V,
// in the three editors: what another page copied, then a word typed after it,
// then the editor's Save. The saved file says what came in, and the word that
// the editor still takes keys. Up to 0.5.6 each of these froze the editor.
//
//   inline    bold, a colour written on the element, a table
//   classes   a cell whose colours and bold are in a class, as Excel copies
//   data      a picture written into the HTML
//   shot      a picture alone, as a screenshot is copied
//   copied    "Copy image" in a browser: the picture and its web address
//   remote    a text with a picture on a web server: the text comes, the
//             picture cannot (no way out to the network)
//   hostile   handlers, scripts, frames and page-wide styles: none has effect
//
//   node e2e/paste.mjs [--ui DIR] [--engines chromium,...] [--docs docx,...] [--cases inline,...] [--shots DIR]

import { mkdirSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { createServer } from 'node:http';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import * as pw from 'playwright-core';

import { readZip } from '../scripts/lib/zip.mjs';
import { APP_PATH, startServer } from './harness/server.mjs';
import { makeDocs } from './make-docs.mjs';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const arg = (name, or) => (process.argv.includes(name) ? process.argv[process.argv.indexOf(name) + 1] : or);
const ui = path.resolve(arg('--ui', path.join(ROOT, 'dist', 'ui')));
const shots = arg('--shots', '');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function until(what, fn, ms) {
  const end = Date.now() + ms;
  while (Date.now() < end) {
    const v = await Promise.resolve().then(fn).catch(() => null);
    if (v) return v;
    await sleep(100);
  }
  throw new Error(`timed out waiting for ${what}`);
}

const out = mkdtempSync(path.join(tmpdir(), 'fx-paste-'));
await makeDocs({ ui, out: path.join(out, 'docs') });
/** The picture of pictures.docx (make-docs.mjs). */
const PNG = readZip(readFileSync(path.join(out, 'docs', 'pictures.docx')))
  .find((e) => e.name.endsWith('.png'))
  .read()
  .toString('base64');
const AWAY = 'http://127.0.0.1:9/away.png';
const HTML = {
  inline: '<p><b>BOLDTEXT</b> and <span style="color:#00ff00">GREENTEXT</span></p><table border=1><tr><td>CELL1</td><td>CELL2</td></tr></table>',
  classes: '<html><head><meta name=ProgId content=Excel.Sheet><style>.xl65{color:red;font-weight:700;background:yellow}</style></head><body><table><tr><td class=xl65>CLASSY</td><td>42</td></tr></table></body></html>',
  data: `<p>PICTURED</p><img width=40 height=40 src="data:image/png;base64,${PNG}">`,
  copied: `<img src="${AWAY}">`,
  remote: `<p>REMOTETEXT</p><img src="${AWAY}">`,
  hostile:
    '<html><head><style>body,#toolbar{outline:7px solid red!important}</style></head><body><p>HOSTILE</p><svg onload="window.__ran=1"></svg><details open ontoggle="window.__ran=2">d</details>' +
    '<iframe srcdoc="&lt;script&gt;parent.__ran=3&lt;/script&gt;"></iframe><script>window.__ran=4</script></body></html>',
};
const WANT = {
  inline: ['BOLDTEXT', 'GREENTEXT', 'CELL1', 'CELL2', 'bold', 'green'],
  classes: ['CLASSY', 'bold', 'red', 'yellow'],
  data: ['PICTURED', 'picture'],
  shot: ['picture'],
  copied: ['picture'],
  remote: ['REMOTETEXT'],
  hostile: ['HOSTILE'],
};
const AFTER = 'STILLTYPING';

/** What a saved file holds: its words, and the marks WANT names. */
function facts(bytes, ext) {
  const zip = readZip(bytes);
  const xml = (re) => zip.filter((e) => re.test(e.name)).map((e) => e.read().toString('utf8')).join('\n');
  const body = xml(ext === 'docx' ? /^word\/document\.xml$/ : ext === 'xlsx' ? /^xl\/(sharedStrings|worksheets\/sheet\d+)\.xml$/ : /^ppt\/slides\/slide\d+\.xml$/);
  const style = ext === 'xlsx' ? body + xml(/^xl\/styles\.xml$/) : body;
  const color = (rgb, indexed) => new RegExp(`${rgb}|indexed="${indexed}"`, 'i').test(style);
  const has = {
    bold: /<(w:b|b)\s*\/>|<w:b w:val="(1|true)"|\bb="(1|true)"/.test(style),
    red: color('FF0000', 2),
    green: color('00FF00', 3),
    yellow: color('FFFF00', 5),
    picture: zip.some((e) => /\/media\/image/.test(e.name) && !e.isDir),
  };
  const words = body.replace(/<[^>]+>/g, '');
  return (w) => has[w] ?? words.includes(w);
}

async function copy(ctx, origin, kase) {
  const src = await ctx.newPage();
  await src.goto(origin);
  await src.evaluate(
    ({ kase, html, png }) => {
      const image = new Blob([Uint8Array.from(atob(png), (c) => c.charCodeAt(0))], { type: 'image/png' });
      const held = (type, v) => new Blob([v], { type });
      document.getElementById('b').addEventListener('click', () => {
        // In the click itself: WebKit asks for it.
        const item = kase === 'shot' ? { 'image/png': image } : { 'image/png': image, 'text/html': held('text/html', html) };
        navigator.clipboard.write([new ClipboardItem(item)]).then(
          () => (window.done = 'ok'),
          (e) => (window.done = String(e)),
        );
      });
      document.addEventListener('copy', (e) => {
        e.clipboardData.setData('text/html', html);
        e.clipboardData.setData('text/plain', 'plain');
        e.preventDefault();
        window.done = 'ok';
      });
    },
    { kase, html: HTML[kase] ?? '', png: PNG },
  );
  await src.bringToFront();
  await src.click('#t');
  if (kase === 'shot' || kase === 'copied') await src.click('#b');
  else {
    await src.keyboard.press('Control+A');
    await src.keyboard.press('Control+C');
  }
  const done = await until('the copy', () => src.evaluate(() => window.done), 5_000);
  if (done !== 'ok') throw new Error(`the browser did not copy: ${done}`);
}

async function one(browser, engine, server, origin, ext, kase) {
  const tag = `${engine}-${ext}-${kase}`;
  const problems = [];
  const errors = [];
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 } });
  try {
    if (engine === 'chromium') await ctx.grantPermissions(['clipboard-read', 'clipboard-write'], { origin });
    const page = await ctx.newPage();
    page.on('pageerror', (e) => errors.push(String(e.message).slice(0, 160)));
    await page.goto(`${server.origin}/?doc=blank.${ext}&locale=en&tag=${tag}`);
    const app = () => page.frames().find((f) => f.url().includes(`${APP_PATH}index.html`));
    await until('the editor to open', () => app().evaluate(() => document.documentElement.dataset.fxPhase === 'ready'), 90_000);
    await copy(ctx, origin, kase);
    await page.bringToFront();
    const editor = page.frameLocator('iframe[title]').frameLocator('iframe[name="frameEditor"]');
    const box = await editor.locator(ext === 'xlsx' ? '#ws-canvas-outer' : ext === 'pptx' ? '#id_main_view' : '#editor_sdk').first().boundingBox();
    await sleep(500);
    await page.mouse.click(box.x + (ext === 'xlsx' ? 260 : box.width / 2), box.y + (ext === 'pptx' ? box.height * 0.42 : 130));
    await sleep(500);
    errors.length = 0;
    await page.keyboard.press('Control+V');
    await sleep(2000);
    // The workbook editor says it could not have a picture: closed as a person does.
    const warned = editor.locator('.asc-window.alert .footer button').first();
    if (await warned.isVisible()) {
      await warned.click();
      // Until its mask is gone, a click on the sheet is not one.
      await sleep(700);
      if (kase !== 'remote') problems.push('the editor shows a warning');
    }
    if (shots) await page.screenshot({ path: path.join(shots, `${tag}.png`) });
    if (ext === 'docx') await page.keyboard.press('Control+End');
    else if (ext === 'xlsx') await page.mouse.click(box.x + 700, box.y + 400);
    else {
      await page.keyboard.press('Escape');
      await page.keyboard.press('Escape');
      await page.keyboard.press('Control+M');
      await sleep(500);
      await page.mouse.click(box.x + box.width / 2, box.y + box.height * 0.42);
    }
    await sleep(300);
    await page.keyboard.type(AFTER, { delay: 20 });
    if (ext === 'xlsx') await page.keyboard.press('Enter');
    await sleep(300);
    const inside = await page.frames().find((f) => f.url().includes('/main/index.html')).evaluate(() => ({ ran: window.__ran ?? null, outline: getComputedStyle(document.body).outlineStyle }));
    if (inside.ran !== null) problems.push(`the clipboard's code ran (${inside.ran})`);
    if (inside.outline === 'solid') problems.push("the clipboard's styles reached the editor's page");
    await page.keyboard.press('Control+S');
    const saved = await until('the save', () => server.saves.find((s) => s.tag === tag), 12_000);
    const has = facts(readFileSync(saved.file), ext);
    for (const w of [...WANT[kase], AFTER]) if (!has(w)) problems.push(`the saved file has no ${w}`);
  } catch (e) {
    problems.push(String(e?.message ?? e).slice(0, 300));
  }
  await ctx.close();
  if (errors.length) problems.push(`page errors: ${[...new Set(errors)].slice(0, 2).join(' | ')}`);
  return problems;
}

if (shots) mkdirSync(shots, { recursive: true });
const source = createServer((_, res) => res.writeHead(200, { 'Content-Type': 'text/html' }).end('<textarea id=t>a</textarea><button id=b>copy</button>'));
await new Promise((r) => source.listen(0, '127.0.0.1', r));
const origin = `http://127.0.0.1:${source.address().port}`;
const server = await startServer({ port: 0, ui, docs: path.join(out, 'docs'), out: path.join(out, 'saves') });
let failed = 0;
let n = 0;
for (const engine of arg('--engines', 'chromium,firefox,webkit').split(',')) {
  const browser = await pw[engine].launch({ headless: true });
  for (const ext of arg('--docs', 'docx,xlsx,pptx').split(','))
    for (const kase of arg('--cases', Object.keys(WANT).join()).split(',')) {
      const problems = await one(browser, engine, server, origin, ext, kase);
      n++;
      if (problems.length) failed++;
      console.log(`${problems.length ? 'FAIL' : 'ok  '} ${engine} ${ext} ${kase}${problems.length ? `: ${problems.join('; ')}` : ''}`);
    }
  await browser.close();
}
server.server.close();
source.close();
rmSync(out, { recursive: true, force: true });
console.log(`${n - failed}/${n} passed`);
process.exit(failed ? 1 : 0);

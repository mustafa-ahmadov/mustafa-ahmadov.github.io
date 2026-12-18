#!/usr/bin/env node
/**
 * SOFAZ: turns the site into plain files (in dist/) that any static host can serve, e.g. GitHub
 * Pages. Run by the GitHub deploy workflow on every push; can also be run by hand:
 *
 *   node tools/export.js --site https://mustafa-ahmadov.github.io/
 *   node tools/export.js --site http://localhost:9000/      (to test dist/ on this computer)
 *
 * How it works:
 *   1. Starts the dev server (serve.js) on spare ports, so a running local server is not touched.
 *   2. Copies the plain asset folders (photos, music, images, sounds) as they are.
 *   3. Opens the site in a headless browser and plays every game through, saving each file the
 *      browser receives. The dev server converts some files on the fly (styles, scripts,
 *      messages), so saving what the browser got gives exactly the working versions.
 *   4. Replaces the dev server's addresses with the real site address.
 * It stops with an error if anything looks wrong, so a broken site is never published.
 */

const {spawn} = require('child_process');
const fs = require('fs');
const path = require('path');
const http = require('http');

const ROOT = path.resolve(__dirname, '..');
const OUT = path.join(ROOT, 'dist');
const PORT = 8100;           // pages; static files are on PORT + 80 (see serve.js)
const STATIC_PORT = PORT + 80;
const GAMES = ['aristocrat', 'aristoblur', 'aristofade'];

const args = process.argv.slice(2);
const siteArg = args[args.indexOf('--site') + 1];
if (!args.includes('--site') || !siteArg) {
  fail('give the site address, e.g. --site https://mustafa-ahmadov.github.io/');
}
const SITE = siteArg.endsWith('/') ? siteArg : siteArg + '/';

/** Folders copied as they are (relative to the project; [from, to inside dist]). */
const COPY = [
  ...['_party', 'modvil', ...GAMES].map((s) => [`static/scenes/${s}`, `st/scenes/${s}`]),
  ['static/img', 'st/img'],
  ['static/audio', 'st/audio'],
  ['prod/images', 'images'],
  ['prod/manifest.json', 'manifest.json'],
  ['prod/robots.txt', 'robots.txt'],
  ['prod/sw.js', 'sw.js'],
];

/** The dev server's addresses, and what each becomes on the real site (order matters). */
const REWRITE = [
  [`http://127.0.0.1:${STATIC_PORT}/st/`, `${SITE}st/`],
  [`http://127.0.0.1:${STATIC_PORT}/`, SITE],
  [`http://localhost:${PORT}/`, SITE],
  [`http://127.0.0.1:${PORT}/`, SITE],
];
const TEXT = /\.(html|js|mjs|css|json|svg|txt|webmanifest|map)$/i;

function fail(message) {
  console.error(`\nEXPORT FAILED: ${message}\n`);
  process.exit(1);
}

function log(message) {
  console.log(`[export] ${message}`);
}

function copy(from, to) {
  const src = path.join(ROOT, from);
  if (!fs.existsSync(src)) fail(`missing ${from}`);
  fs.cpSync(src, path.join(OUT, to), {
    recursive: true,
    dereference: true,
    // never copy the node_modules links or editor junk
    filter: (p) => !/(^|\/)(node_modules|\.DS_Store)(\/|$)/.test(path.relative(ROOT, p)),
  });
}

function waitForServer(url, ms = 90000) {
  const until = Date.now() + ms;
  return new Promise((resolve, reject) => {
    const tryOnce = () => {
      http.get(url, (res) => {
        res.resume();
        resolve();
      }).on('error', () => {
        if (Date.now() > until) reject(new Error(`server did not start at ${url}`));
        else setTimeout(tryOnce, 500);
      });
    };
    tryOnce();
  });
}

/** Where a URL from the dev server belongs inside dist/ (null = not ours). */
function outPath(url) {
  const u = new URL(url);
  if (u.hostname !== 'localhost' && u.hostname !== '127.0.0.1') return null;
  let p = decodeURIComponent(u.pathname);
  if (p.endsWith('/')) p += 'index.html';
  if (Number(u.port) === STATIC_PORT) {
    if (!p.startsWith('/st/')) return null;  // only the static prefix is part of the site
  } else if (Number(u.port) !== PORT) {
    return null;
  }
  const file = path.normalize(path.join(OUT, p));
  if (!file.startsWith(OUT + path.sep)) return null;
  return file;
}

async function crawl() {
  const {chromium} = require('playwright');
  const browser = await chromium.launch();
  const page = await browser.newPage({viewport: {width: 1440, height: 900}});
  const saved = new Map();  // file -> body
  const pending = [];
  const problems = [];

  page.on('response', (res) => {
    const req = res.request();
    let file = outPath(res.url());
    if (!file || req.method() !== 'GET') return;
    // Styles and messages imported as scripts ("x.css?module") arrive as JavaScript. A static host
    // picks the type from the file name, so they are saved as "x.css.js" (imports fixed below).
    const type = res.headers()['content-type'] || '';
    if (/javascript/.test(type) && !/\.m?js$/.test(file)) file += '.js';
    if (res.status() === 206 || res.status() === 304) return;  // partial media: copied as-is
    if (res.status() >= 400) {
      problems.push(`${res.status()} ${res.url()}`);
      return;
    }
    if (res.status() !== 200) return;
    pending.push(res.body().then((body) => {
      const before = saved.get(file);
      if (before && !before.equals(body)) {
        problems.push(`two different versions of ${path.relative(OUT, file)}`);
      }
      saved.set(file, body);
    }).catch(() => {}));  // a body the browser dropped (e.g. navigation): fine, others cover it
  });
  page.on('pageerror', (err) => problems.push(`page error: ${err.message}`));

  const base = `http://localhost:${PORT}/`;
  const frame = async (name) => {
    for (let i = 0; i < 240; i++) {
      const f = page.frames().find((x) => x.url().includes(`/scenes/${name}/`));
      if (f) return f;
      await page.waitForTimeout(250);
    }
    throw new Error(`the ${name} page did not open`);
  };
  const home = async () => {
    await page.goto(base);
    const f = await frame('modvil');
    await f.waitForSelector('#play');
    await page.waitForTimeout(2500);
    const later = page.locator('.sound-prompt .sp-later');
    if (await later.isVisible().catch(() => false)) await later.click();
    return f;
  };

  log('opening the homepage');
  let f = await home();
  await f.click('#play');  // shows the game cards (and loads their pictures)
  await page.waitForTimeout(1500);

  for (const game of GAMES) {
    log(`playing ${game}`);
    await f.click(`#games santa-card#${game}`);
    const g = await frame(game);
    await g.waitForSelector('#action');
    await page.waitForTimeout(2000);
    let state = '';
    for (let i = 0; i < 200; i++) {
      state = await g.evaluate(() => document.querySelector('#counter').textContent + ' ' +
          document.querySelector('#action').textContent);
      if (/^8 \/ 8 .*Son/.test(state)) break;
      await page.keyboard.press('PageDown');
      await page.waitForTimeout(150);
    }
    if (!/Son/.test(state)) throw new Error(`${game} did not reach the end (at "${state}")`);
    f = await home();
    await f.click('#play');
    await page.waitForTimeout(800);
  }
  log('opening the error page');
  await page.goto(`${base}error.html`);
  await page.waitForTimeout(1500);

  await Promise.all(pending);
  await browser.close();
  if (problems.length) fail(`problems while visiting the site:\n  ${problems.join('\n  ')}`);
  return saved;
}

function walk(dir, list = []) {
  for (const entry of fs.readdirSync(dir, {withFileTypes: true})) {
    const p = path.join(dir, entry.name);
    if (entry.isDirectory()) walk(p, list);
    else list.push(p);
  }
  return list;
}

async function main() {
  fs.rmSync(OUT, {recursive: true, force: true});
  fs.mkdirSync(OUT, {recursive: true});

  log('copying photos, music, images and sounds');
  COPY.forEach(([from, to]) => copy(from, to));

  log(`starting the dev server on ports ${PORT}/${STATIC_PORT}`);
  const server = spawn(process.execPath, ['serve.js', '--port', String(PORT), '--no-clipboard'], {
    cwd: ROOT,
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  let serverLog = '';
  server.stdout.on('data', (d) => (serverLog += d));
  server.stderr.on('data', (d) => (serverLog += d));
  const stop = () => server.kill();
  process.on('exit', stop);

  let saved;
  try {
    await waitForServer(`http://localhost:${PORT}/`);
    saved = await crawl();
  } catch (err) {
    stop();
    console.error(serverLog.split('\n').slice(-30).join('\n'));
    fail(err.message);
  }
  stop();

  for (const [file, body] of saved) {
    fs.mkdirSync(path.dirname(file), {recursive: true});
    fs.writeFileSync(file, body);
  }
  log(`saved ${saved.size} files from the browser`);

  // the game addresses show the same shell page as the homepage (as the dev server does)
  const shell = path.join(OUT, 'index.html');
  if (!fs.existsSync(shell)) fail('the homepage was not saved');
  GAMES.forEach((g) => fs.copyFileSync(shell, path.join(OUT, `${g}.html`)));
  // unknown addresses: back to the homepage
  fs.writeFileSync(path.join(OUT, '404.html'),
      '<!doctype html><meta charset="utf-8"><title>Yeni İl Gecəsi</title>' +
      `<meta http-equiv="refresh" content="0; url=${SITE}"><a href="${SITE}">→</a>\n`);
  fs.writeFileSync(path.join(OUT, '.nojekyll'), '');  // serve files as they are

  // dev addresses -> the real site
  let rewritten = 0;
  const leftovers = [];
  for (const file of walk(OUT)) {
    if (!TEXT.test(file)) continue;
    let text = fs.readFileSync(file, 'utf-8');
    const before = text;
    for (const [from, to] of REWRITE) text = text.split(from).join(to);
    // imports of styles/messages as scripts point at the saved ".js" copies (see crawl)
    text = text.replace(/([^'"\s?()]+\.(?:css|scss|json|json5))\?module/g, '$1.js');
    if (text !== before) {
      fs.writeFileSync(file, text);
      rewritten++;
    }
    if (/127\.0\.0\.1|localhost:(8000|8080|8100|8180)/.test(text)) {
      leftovers.push(path.relative(OUT, file));
    }
  }
  log(`set the site address in ${rewritten} files`);
  if (leftovers.length) fail(`dev addresses left in:\n  ${leftovers.join('\n  ')}`);

  const files = walk(OUT);
  const mb = files.reduce((n, f) => n + fs.statSync(f).size, 0) / 1e6;
  log(`done: ${files.length} files, ${mb.toFixed(1)} MB in dist/ for ${SITE}`);
}

main().catch((err) => fail(err.stack || err.message));

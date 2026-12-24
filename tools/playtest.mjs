// Headless playtest: serves game/, drives the real page in Chrome, plays
// through quest logic via the game's own hooks, and captures the four
// submission screenshots. Zero page errors / external requests required.
import { createServer } from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';
const puppeteer = (await import(process.env.PUPPETEER_CORE ||
  '/home/hatch/workspace/makefun-token-radar/tools/node_modules/puppeteer-core/lib/puppeteer/puppeteer-core.js')).default;

const repo = new URL('..', import.meta.url).pathname;
const gameDir = join(repo, 'game'), shotDir = join(repo, 'screenshots');
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg' };
const server = createServer(async (req, res) => {
  try {
    let path = decodeURIComponent(new URL(req.url, 'http://x').pathname);
    if (path === '/') path = '/index.html';
    const file = normalize(join(gameDir, path));
    if (!file.startsWith(gameDir)) throw new Error('escape');
    const body = await readFile(file);
    res.writeHead(200, { 'content-type': MIME[extname(file)] || 'application/octet-stream' });
    res.end(body);
  } catch { res.writeHead(404); res.end('not found'); }
});
await new Promise(r => server.listen(0, '127.0.0.1', r));
const base = `http://127.0.0.1:${server.address().port}/`;
console.log('serving', base);

const browser = await puppeteer.launch({
  executablePath: process.env.CHROME || `${process.env.HOME}/.cache/puppeteer/chrome/linux-160.0.8195.19/chrome-linux64/chrome`,
  headless: true,
  args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--autoplay-policy=no-user-gesture-required'],
});
const page = await browser.newPage();
await page.setViewport({ width: 1280, height: 720 });
const errors = [], external = [];
page.on('pageerror', e => errors.push(String(e)));
page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
page.on('request', r => { if (!r.url().startsWith(base) && !r.url().startsWith('data:')) external.push(r.url()); });
const sleep = ms => new Promise(r => setTimeout(r, ms));
const check = (name, ok) => console.log(`${ok ? 'PASS' : 'FAIL'} ${name}`) || ok;
let allOk = true;
const assert = (name, ok) => { allOk = check(name, ok) && allOk; };

await page.goto(base, { waitUntil: 'networkidle0', timeout: 60000 });
await page.waitForFunction(() => window.__si, { timeout: 30000 });
await sleep(1500);
assert('game boots, hooks exposed', true);
await page.evaluate(() => window.__si.start());
await sleep(600);

// Walk forward with real keys for a moment.
await page.keyboard.down('KeyW'); await sleep(3000); await page.keyboard.up('KeyW');
const walked = await page.evaluate(() => ({ x: __si.state.player.x, z: __si.state.player.z }));
assert(`WASD walking moves courier (${walked.x.toFixed(1)},${walked.z.toFixed(1)})`, walked.z < 51);

// Quest flow: teleport to pickup, step, expect carrying; then dropoff.
const flow = await page.evaluate(async () => {
  const si = window.__si, out = [];
  const step = () => si.game.step(0.05);
  for (let q = 0; q < 5; q++) {
    const g = si.game;
    g.quests.start(q); si.pose({ x: g.quests.target.x, z: g.quests.target.z });
    step(); out.push(`q${q} carrying=${si.state.carrying} pos=${si.state.player.x.toFixed(1)},${si.state.player.z.toFixed(1)} tgt=${g.quests.target.x},${g.quests.target.z} dist=${g.quests.distanceToTarget().toFixed(1)} mode=${si.state.mode}`);
    si.pose({ x: g.quests.target.x, z: g.quests.target.z });
    step(); out.push(`q${q} done stars=${si.state.stars} finished=${si.state.finished}`);
  }
  return out;
});
console.log(flow.join('\n'));
assert('all 5 quests completable, game finishes', flow.at(-1).includes('finished=true'));

// Coin + vehicle checks on a fresh run.
await page.evaluate(() => { __si.game.restart(); });
await sleep(300);
const misc = await page.evaluate(() => {
  const si = window.__si, g = si.game;
  const coin = g.level.coinPositions[0];
  si.pose({ x: coin.x, z: coin.z }); g.step(0.05);
  const coins = si.state.coins;
  si.pose({ x: 7, z: 43 }); // beside the car
  return { coins };
});
assert(`coin collection works (${misc.coins})`, misc.coins >= 1);
await page.keyboard.press("KeyE"); await sleep(1800);
const mode = await page.evaluate(() => __si.state.mode);
assert(`E enters car (mode=${mode})`, mode === 'car');
const drove = await page.evaluate(() => {
  // Headless swiftshader runs far below real time; drive through the game's
  // own step() with a synthetic held key instead of wall-clock waiting.
  dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyW' }));
  for (let i = 0; i < 120; i++) __si.game.step(0.05);
  dispatchEvent(new KeyboardEvent('keyup', { code: 'KeyW' }));
  return { ...__si.game.vehicles.carPos };
});
assert(`car drives (${drove.x.toFixed(1)},${drove.z.toFixed(1)})`, Math.hypot(drove.x - 7, drove.z - 40) > 2);

// Stage the four submission screenshots.
await page.evaluate(() => { __si.game.restart(); });
await sleep(400);
const shots = [
  ['01-panorama.jpg', { x: 28, z: 60, heading: Math.PI, yaw: 0.8, pitch: 0.52, dist: 68, quest: 0, carrying: false }, [4.5, 49]],
  ['02-market.jpg', { x: 2, z: 56, heading: Math.PI, yaw: -0.3, pitch: 0.28, dist: 15, quest: 0, carrying: true }, [-69.5, 11]],
  ['03-driving.jpg', { x: 30, z: 43, heading: -1.15, yaw: 1.95, pitch: 0.36, dist: 16, mode: 'car', quest: 1, carrying: true }, [64.5, -13]],
  ['04-sailing.jpg', { x: 126, z: 60, heading: Math.PI / 2, yaw: -2.35, pitch: 0.38, dist: 20, mode: 'boat', quest: 3, carrying: true }, [182.5, 69]],
];
for (const [name, pose, target] of shots) {
  await page.evaluate((p, t) => { window.__si.pose(p); window.__si.setTarget(t[0], t[1]); window.__si.render(); }, pose, target);
  await sleep(500);
  await page.evaluate(() => window.__si.render());
  await page.screenshot({ path: join(shotDir, name), type: 'jpeg', quality: 80 });
  const { size } = await stat(join(shotDir, name));
  console.log(`shot ${name} ${(size / 1024).toFixed(0)} KiB`);
  assert(`${name} <= 256KiB`, size <= 262144);
}
assert('zero page errors', errors.length === 0);
if (errors.length) console.log(errors.join('\n'));
assert('zero external requests', external.length === 0);
if (external.length) console.log(external.join('\n'));
await browser.close();
server.close();
console.log(allOk ? 'ALL CHECKS PASS' : 'SOME CHECKS FAILED');
process.exit(allOk ? 0 : 1);

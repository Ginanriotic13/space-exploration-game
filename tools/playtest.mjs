// Development-only automated play-test through Chrome DevTools Protocol. It drives the real
// page with keyboard and mouse events, reads the debug snapshot exposed by ?debug=1, and checks
// movement, fuel burn, scanning, docking, shards, the win screen, pause, restart and mouse input.
//
// Usage: node tools/playtest.mjs [port]
const port = Number(process.argv[2] ?? 9333);
const base = 'http://127.0.0.1:8080/?seed=42&debug=1';

const targets = await (await fetch(`http://127.0.0.1:${port}/json/list`)).json();
const page = targets.find((target) => target.type === 'page');
if (!page) {
  console.error('no page target; start Chrome with --remote-debugging-port', port);
  process.exit(3);
}

const socket = new WebSocket(page.webSocketDebuggerUrl);
let nextId = 1;
const pending = new Map();
const exceptions = [];
const consoleErrors = [];

function send(method, params = {}) {
  return new Promise((resolve, reject) => {
    const id = nextId++;
    pending.set(id, { resolve, reject });
    socket.send(JSON.stringify({ id, method, params }));
  });
}

socket.addEventListener('message', (event) => {
  const message = JSON.parse(event.data);
  if (message.id && pending.has(message.id)) {
    const { resolve, reject } = pending.get(message.id);
    pending.delete(message.id);
    if (message.error) reject(new Error(message.error.message));
    else resolve(message.result);
    return;
  }
  if (message.method === 'Runtime.exceptionThrown') {
    exceptions.push(message.params.exceptionDetails.exception?.description ?? message.params.exceptionDetails.text);
  }
  if (message.method === 'Runtime.consoleAPICalled' && message.params.type === 'error') {
    consoleErrors.push(message.params.args.map((arg) => arg.value ?? arg.description ?? '').join(' '));
  }
});

await new Promise((resolve, reject) => {
  socket.addEventListener('open', resolve, { once: true });
  socket.addEventListener('error', reject, { once: true });
});

await send('Page.enable');
await send('Runtime.enable');
await send('Emulation.setDeviceMetricsOverride', { width: 1280, height: 720, deviceScaleFactor: 1, mobile: false });

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

async function evaluate(expression) {
  const result = await send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true });
  if (result.exceptionDetails) throw new Error(result.exceptionDetails.text);
  return result.result.value;
}

async function waitReady() {
  const deadline = Date.now() + 12000;
  while (Date.now() < deadline) {
    await sleep(120);
    try {
      if (await evaluate('window.__GAME_READY__ === true && !!window.__KESTREL_DEBUG__')) return;
    } catch {
      // navigating
    }
  }
  throw new Error('page never became ready');
}

async function navigate(url) {
  await send('Page.navigate', { url });
  await waitReady();
}

async function snapshot() {
  return evaluate('window.__KESTREL_DEBUG__.snapshot()');
}

async function key(code, keyValue, keyCode, holdMs = 40) {
  await send('Input.dispatchKeyEvent', { type: 'keyDown', code, key: keyValue, windowsVirtualKeyCode: keyCode, nativeVirtualKeyCode: keyCode });
  await sleep(holdMs);
  await send('Input.dispatchKeyEvent', { type: 'keyUp', code, key: keyValue, windowsVirtualKeyCode: keyCode, nativeVirtualKeyCode: keyCode });
}

async function holdKey(code, keyValue, keyCode, ms) {
  await send('Input.dispatchKeyEvent', { type: 'keyDown', code, key: keyValue, windowsVirtualKeyCode: keyCode, nativeVirtualKeyCode: keyCode });
  await sleep(ms);
  await send('Input.dispatchKeyEvent', { type: 'keyUp', code, key: keyValue, windowsVirtualKeyCode: keyCode, nativeVirtualKeyCode: keyCode });
}

async function mouse(type, x, y) {
  await send('Input.dispatchMouseEvent', { type, x, y, button: 'left', clickCount: 1, buttons: type === 'mousePressed' ? 1 : 0 });
}

const results = [];
function check(name, condition, detail = '') {
  results.push({ name, pass: Boolean(condition), detail });
  console.log(`${condition ? 'PASS' : 'FAIL'}  ${name}${detail ? `  (${detail})` : ''}`);
}

await navigate(base);
let snap = await snapshot();
check('starts on title screen', snap.screen === 'title', snap.screen);

await key('Space', ' ', 32);
await sleep(350);
snap = await snapshot();
check('Space launches from title', snap.screen === 'play', snap.screen);

const before = snap;
await holdKey('KeyW', 'w', 87, 900);
await sleep(120);
snap = await snapshot();
const moved = Math.hypot(snap.x - before.x, snap.y - before.y);
check('W thrusts the ship', moved > 8, `moved ${moved.toFixed(1)}px`);
check('thrust burns fuel', snap.fuel < before.fuel - 1, `${before.fuel.toFixed(1)} -> ${snap.fuel.toFixed(1)}`);

await evaluate('window.__KESTREL_DEBUG__.moveTo(322, 236)');
await sleep(80);
await holdKey('Space', ' ', 32, 2400);
await sleep(150);
snap = await snapshot();
const ember = snap.sites.find((site) => site.id === 'ember');
check('holding Space scans Ember', ember && ember.scanned, ember ? `progress ${ember.progress}` : 'missing');
check('scan writes a discovery to the log', snap.logCount > 2, `${snap.logCount} entries`);
check('scan raises salvage', snap.salvage > 0, `${snap.salvage}`);

await evaluate('window.__KESTREL_DEBUG__.moveTo(190, 384)');
await sleep(120);
await key('KeyE', 'e', 69);
await sleep(250);
snap = await snapshot();
check('E docks at Halcyon and refuels', snap.fuel === 100, `${snap.fuel}`);
check('dock repairs the hull', snap.hull === 100, `${snap.hull}`);

await evaluate('window.__KESTREL_DEBUG__.applyDiscovery("thalassa", 5)');
await evaluate('window.__KESTREL_DEBUG__.applyDiscovery("vesper", 8)');
await evaluate('window.__KESTREL_DEBUG__.applyDiscovery("khepri", 12)');
await evaluate('window.__KESTREL_DEBUG__.applyDiscovery("orpheus", 16)');
await evaluate('window.__KESTREL_DEBUG__.applyDiscovery("lodestar", 19)');
snap = await snapshot();
check('three shard sites grant 3 shards', snap.shards === 3, `${snap.shards}`);
check('scanner upgrade reveals hidden sites', snap.sites.filter((site) => site.visible).length >= 8, `${snap.sites.filter((site) => site.visible).length} visible`);

await key('KeyP', 'p', 80);
await sleep(200);
snap = await snapshot();
check('P pauses the game', snap.screen === 'paused', snap.screen);
await key('KeyP', 'p', 80);
await sleep(200);
snap = await snapshot();
check('P resumes the game', snap.screen === 'play', snap.screen);

await evaluate('window.__KESTREL_DEBUG__.applyDiscovery("nadir", 24)');
await sleep(300);
snap = await snapshot();
check('opening the gate wins', snap.won === true && snap.screen === 'win', `${snap.won}/${snap.screen}`);

await key('KeyR', 'r', 82);
await sleep(300);
snap = await snapshot();
check('R restarts a fresh run', snap.screen === 'play' && snap.shards === 0 && snap.scanned === 0, `${snap.screen} shards=${snap.shards}`);

// Mouse path: fresh page, click to launch, click a site to select it, hold the action button to scan.
await navigate(base);
await mouse('mousePressed', 640, 420);
await mouse('mouseReleased', 640, 420);
await sleep(300);
snap = await snapshot();
check('mouse click launches from title', snap.screen === 'play', snap.screen);

await mouse('mousePressed', 322, 176);
await mouse('mouseReleased', 322, 176);
await sleep(200);
snap = await snapshot();
check('clicking a site selects it', snap.selected === 'ember', snap.selected);

await evaluate('window.__KESTREL_DEBUG__.moveTo(322, 236)');
await sleep(100);
await mouse('mousePressed', 850, 644);
await sleep(2400);
await mouse('mouseReleased', 850, 644);
await sleep(150);
snap = await snapshot();
const emberMouse = snap.sites.find((site) => site.id === 'ember');
check('holding the Scan button scans with the mouse', emberMouse && emberMouse.scanned, emberMouse ? `progress ${emberMouse.progress}` : 'missing');

check('no runtime exceptions', exceptions.length === 0, exceptions.join(' | '));
check('no console errors', consoleErrors.length === 0, consoleErrors.join(' | '));

const failed = results.filter((result) => !result.pass);
console.log(`\n${results.length - failed.length}/${results.length} checks passed`);
socket.close();
process.exit(failed.length === 0 ? 0 : 1);

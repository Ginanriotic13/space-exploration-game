// Development-only Chrome DevTools capture: navigates a page in the headless Chrome already
// listening on --remote-debugging-port (default 9333), waits for window.__GAME_READY__, prints
// console and exception messages, and writes a PNG. Not part of the game and not shipped.
//
// Usage: node tools/capture.mjs <url> <out.png> [width] [height] [port]
import { writeFileSync, mkdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';

const url = process.argv[2];
const out = resolve(process.argv[3] ?? 'shot.png');
const width = Number(process.argv[4] ?? 1280);
const height = Number(process.argv[5] ?? 720);
const port = Number(process.argv[6] ?? 9333);
if (!url) {
  console.error('usage: node tools/capture.mjs <url> <out.png> [width] [height] [port]');
  process.exit(2);
}

const targets = await (await fetch(`http://127.0.0.1:${port}/json/list`)).json();
const page = targets.find((target) => target.type === 'page');
if (!page) {
  console.error('no page target; is Chrome listening on', port, '?');
  process.exit(3);
}

const socket = new WebSocket(page.webSocketDebuggerUrl);
let nextId = 1;
const pending = new Map();
const errors = [];
const logs = [];

function send(method, params = {}) {
  return new Promise((resolvePromise, rejectPromise) => {
    const id = nextId++;
    pending.set(id, { resolve: resolvePromise, reject: rejectPromise });
    socket.send(JSON.stringify({ id, method, params }));
  });
}

socket.addEventListener('message', (event) => {
  const message = JSON.parse(event.data);
  if (message.id && pending.has(message.id)) {
    const { resolve: resolvePromise, reject: rejectPromise } = pending.get(message.id);
    pending.delete(message.id);
    if (message.error) rejectPromise(new Error(`${message.error.message} (${message.error.code})`));
    else resolvePromise(message.result);
    return;
  }
  if (message.method === 'Runtime.exceptionThrown') {
    const detail = message.params.exceptionDetails;
    errors.push(`${detail.text} ${detail.exception?.description ?? ''}`.trim());
  }
  if (message.method === 'Log.entryAdded') {
    const entry = message.params.entry;
    if (entry.level === 'error' || entry.level === 'warning') logs.push(`${entry.level}: ${entry.text}`);
  }
  if (message.method === 'Runtime.consoleAPICalled') {
    const text = message.params.args.map((arg) => arg.value ?? arg.description ?? '').join(' ');
    if (message.params.type === 'error' || message.params.type === 'warning') logs.push(`${message.params.type}: ${text}`);
  }
});

await new Promise((resolvePromise, rejectPromise) => {
  socket.addEventListener('open', resolvePromise, { once: true });
  socket.addEventListener('error', rejectPromise, { once: true });
});

await send('Page.enable');
await send('Runtime.enable');
await send('Log.enable');
await send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: false });
await send('Page.navigate', { url });

const deadline = Date.now() + 12000;
let ready = false;
while (Date.now() < deadline) {
  await new Promise((resolvePromise) => setTimeout(resolvePromise, 120));
  try {
    const result = await send('Runtime.evaluate', { expression: 'window.__GAME_READY__ === true', returnByValue: true });
    if (result.result.value === true) {
      ready = true;
      break;
    }
  } catch {
    // The execution context is being replaced during navigation.
  }
}

const diagnostic = await send('Runtime.evaluate', {
  expression: `JSON.stringify({
    title: document.title,
    ready: window.__GAME_READY__ === true,
    status: document.getElementById('status')?.textContent ?? '',
    canvas: (() => { const c = document.getElementById('game'); return c ? { width: c.width, height: c.height } : null; })(),
    viewport: { width: innerWidth, height: innerHeight, dpr: devicePixelRatio },
    resources: performance.getEntriesByType('resource').map((entry) => entry.name)
  })`,
  returnByValue: true,
});

await new Promise((resolvePromise) => setTimeout(resolvePromise, 250));
const shot = await send('Page.captureScreenshot', { format: 'png', captureBeyondViewport: false });
mkdirSync(dirname(out), { recursive: true });
writeFileSync(out, Buffer.from(shot.data, 'base64'));
console.log(`captured ${out} (${Buffer.byteLength(Buffer.from(shot.data, 'base64'))} bytes)`);
console.log(`ready: ${ready}`);
console.log(diagnostic.result.value);
if (errors.length) console.log(`exceptions:\n${errors.join('\n')}`);
if (logs.length) console.log(`console:\n${logs.join('\n')}`);
socket.close();
process.exit(ready ? 0 : 4);

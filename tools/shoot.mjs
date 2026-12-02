// Скриншоты живой игры через headless Chrome (CDP) — для материалов порталов (tools/make-portal-art.py).
// node tools/shoot.mjs jobs.json, где jobs.json = [{ "url": "...", "w": 1920, "h": 1080, "scale": 1, "out": "file.png", "waitMs": 3500, "steps": [] }]
// w×h — css-размер окна, scale — плотность пикселей (картинка выйдет w*scale × h*scale).
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const PORT = 9334;
const BROWSERS = ['C:/Program Files/Google/Chrome/Application/chrome.exe', 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'];
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function cdp(wsUrl) {
  const ws = new WebSocket(wsUrl);
  let id = 0;
  const pending = new Map();
  ws.onmessage = (e) => {
    const m = JSON.parse(e.data);
    if (m.id && pending.has(m.id)) {
      const { res, rej } = pending.get(m.id);
      pending.delete(m.id);
      m.error ? rej(new Error(m.error.message)) : res(m.result);
    }
  };
  await new Promise((r, j) => {
    ws.onopen = r;
    ws.onerror = j;
  });
  return {
    send: (method, params = {}) =>
      new Promise((res, rej) => {
        const i = ++id;
        pending.set(i, { res, rej });
        ws.send(JSON.stringify({ id: i, method, params }));
      }),
    close: () => ws.close(),
  };
}

async function main() {
  const jobs = JSON.parse(fs.readFileSync(process.argv[2], 'utf8'));
  const browser = BROWSERS.find((b) => fs.existsSync(b));
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'strelki-shot-'));
  const proc = spawn(browser, ['--headless=new', `--remote-debugging-port=${PORT}`, `--user-data-dir=${path.join(tmp, 'p')}`,
    '--hide-scrollbars', '--mute-audio', '--window-size=1920,1080', 'about:blank'], { stdio: 'ignore' });
  try {
    let ws = null;
    for (let i = 0; i < 50 && !ws; i++) {
      await sleep(200);
      ws = await fetch(`http://127.0.0.1:${PORT}/json`).then((r) => r.json()).then((l) => l.find((t) => t.type === 'page')?.webSocketDebuggerUrl).catch(() => null);
    }
    const c = await cdp(ws);
    await c.send('Page.enable');
    for (const j of jobs) {
      const mobile = j.w < j.h;
      await c.send('Emulation.setDeviceMetricsOverride', { width: j.w, height: j.h, deviceScaleFactor: j.scale || 1, mobile, screenWidth: j.w, screenHeight: j.h });
      await c.send('Page.navigate', { url: j.url });
      await sleep(j.waitMs || 3500); // уровень появляется анимацией — ждём по-настоящему
      // steps: [{ "js": "document.querySelector('#play').click()", "ms": 1500, "await": false }] — действия перед снимком
      for (const s of j.steps || []) {
        await c.send('Runtime.evaluate', { expression: s.js, awaitPromise: !!s.await }); // await: дождаться промиса (условие в игре)
        await sleep(s.ms ?? 1000);
      }
      const { data } = await c.send('Page.captureScreenshot', { format: 'png' });
      fs.writeFileSync(j.out, Buffer.from(data, 'base64'));
      console.log('→', j.out);
    }
    c.close();
  } finally {
    proc.kill();
    await sleep(500);
    fs.rmSync(tmp, { recursive: true, force: true, maxRetries: 3 });
  }
}

main().catch((e) => {
  console.error('ошибка:', e.message);
  process.exit(1);
});

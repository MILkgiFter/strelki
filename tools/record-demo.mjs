// Запись демо-ролика в MP4 2160×3840 (4K, 9:16) из headless Chrome — со звуками игры (без музыки).
// Нужно: Chrome или Edge, ffmpeg в PATH. Свой dev-сервер Vite скрипт поднимает сам (порт 5199).
// Запуск: node tools/record-demo.mjs [параметры] [имя]
//   по умолчанию параметры ?demo&iq&shape=lovely, имя iq-heart
// Ролик серии: node tools/record-demo.mjs iq-moon; вся серия подряд: node tools/record-demo.mjs --series (SERIES ниже)
// Только надписи (без перезаписи игры, на готовом <имя>-clean.mp4): node tools/record-demo.mjs --captions [имя]
// Выход: store/videos/<имя>-clean.mp4 (без надписей) и <имя>-ru.mp4 / <имя>-en.mp4 (с надписями «на монтаже»).
// Надписи рисуются отдельно (Chrome → прозрачный PNG) и накладываются ffmpeg — в игру не попадают.
import { spawn, execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createServer } from 'vite';
import { qrSvg } from './qr.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const VITE_PORT = 5199;
// Серия: имя → параметры демо и свой крючок (надпись во время игры и заголовок обложки)
const SERIES = {
  // &early — ошибка с красной вспышкой в первую секунду (YouTube 01.12: со статичного старта пролистывали 71–86 %)
  'iq-moon': { query: '?demo=15&iq&early&shape=moon', hook: { ru: ['ТОЛЬКО 1% ДОЙДЁТ 🌙', 'до конца этого уровня'], en: ['ONLY 1% FINISH THIS 🌙', 'tiny level, big brain'] } },
  'iq-star': { query: '?demo=13&iq&early&shape=starry', hook: { ru: ['ТВОЙ IQ ВЫШЕ? ⭐', 'чем у этого игрока'], en: ['IS YOUR IQ HIGHER? ⭐', 'than this player’s'] } },
  // «наконец-то он выиграл» (store/VIDEO-COMEBACK.md): белая плашка-заголовок весь ролик + надписи по фазам
  'comeback-cat': {
    query: '?demo=14&iq&comeback&shape=cat',
    comeback: {
      ru: { band: ['НАКОНЕЦ-ТО реклама,', 'где он ПОБЕЖДАЕТ 😭'], hook: 'Опять тупая реклама 🙄', hold: ['стоп… ✋', 'дай ему доделать 🍳'], end: ['ОН РЕАЛЬНО СМОГ 😭', 'это настоящая игра'], cover: ['НАКОНЕЦ-ТО ПОБЕДА 😭', 'реклама без обмана', 'IQ 250 👑'] },
      en: { band: ['FINALLY a puzzle ad', 'where he actually WINS 😭'], hook: 'Another stupid puzzle ad 🙄', hold: ['hold on… ✋', 'let him cook 🍳'], end: ['HE ACTUALLY DID IT 😭', 'real gameplay, no fake'], cover: ['FINALLY HE WINS 😭', 'a puzzle ad that isn’t fake', 'IQ 250 👑'] },
    },
  },
  // тот же камбэк в неоне — видео-превью для порталов (tools/make-portal-art.py); theme — тема игры на записи
  'comeback-neon': { query: '?demo=14&iq&comeback&shape=cat', theme: 'neon', comeback: null },
  'iq-bolt': { query: '?demo=11&iq&early&shape=lightning', hook: { ru: ['СПОРИМ, ОШИБЁШЬСЯ? ⚡', 'смотри до конца'], en: ['BET YOU’D FAIL TOO ⚡', 'watch till the end'] } },
};
const ARG = process.argv[2];
const ALL_SERIES = ARG === '--series';
const ONLY_CAPTIONS = ARG === '--captions';
const NAME = ONLY_CAPTIONS ? process.argv[3] || 'iq-heart' : SERIES[ARG] ? ARG : process.argv[3] || 'iq-heart';
// comeback: null — взять тексты камбэка у comeback-cat
if (SERIES['comeback-neon']) SERIES['comeback-neon'].comeback = SERIES['comeback-cat'].comeback;
const COMEBACK = !!SERIES[NAME]?.comeback;
const THEME_ID = SERIES[NAME]?.theme || '';
const QUERY = (!ONLY_CAPTIONS && ARG && !SERIES[ARG] && ARG) || SERIES[NAME]?.query || '?demo&iq&shape=lovely';
const URL_ = `http://127.0.0.1:${VITE_PORT}/` + QUERY;
const EARLY = /[?&]early\b/.test(QUERY);
// Shorts досматривают, когда ролик короткий: длиннее TARGET_S — ускоряем (картинка и звук), но не больше MAX_SPEED
const TARGET_S = 14;
const MAX_SPEED = 1.3;
const OUT = path.join(ROOT, 'store', 'videos');
const W = 390; // CSS-ширина «телефона»
const H = Math.round((W * 16) / 9); // 693 → 9:16
const OUT_W = 2160; // 4K по вертикали
const OUT_H = 3840;
const SCALE = OUT_W / W; // кадр 2160×3840
const FPS = 30;
const AUDIO_SHIFT = 0; // подстройка синхронности звука, с (+ позже)
const PORT = 9333;
const BROWSERS = ['C:/Program Files/Google/Chrome/Application/chrome.exe', 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'];

// надписи: пока идёт игра — «крючок», после проигрыша — призыв
const TEXTS = {
  ru: { hook: ['ТЕСТ ДЛЯ МОЗГА 🧠', '99% не пройдут'], end: ['А ТЫ СМОЖЕШЬ? 👇', 'пиши IQ в комменты'], qr: ['Стрелки', 'бесплатно в Google Play'], search: ['Найди в Google Play', 'Стрелки: головоломка'], cover: ['ТЕСТ ДЛЯ МОЗГА 🧠', '99% не пройдут', 'IQ 200 или 💀?'] },
  en: { hook: ['BRAIN TEST 🧠', '99% can’t finish this'], end: ['CAN YOU DO IT? 👇', 'drop your IQ below'], qr: ['Arrows: Maze Puzzle', 'free on Google Play'], search: ['Search on Google Play', 'Arrows Escape'], cover: ['BRAIN TEST 🧠', 'only 1% finish this', 'IQ 200 or 💀?'] },
};
// тексты ролика: общие + крючок серии (он же заголовок обложки)
const textsFor = (lang) => {
  const base = TEXTS[lang];
  const cb = SERIES[NAME]?.comeback?.[lang];
  if (cb) return { ...base, cb, cover: cb.cover };
  const hook = SERIES[NAME]?.hook?.[lang];
  return hook ? { ...base, hook, cover: [hook[0], hook[1], base.cover[2]] } : base;
};
const LANGS = Object.keys(TEXTS);
// QR-код после проигрыша ведёт на страницу игры в Play
const PLAY_URL = 'https://play.google.com/store/apps/details?id=io.github.milkgifter.strelki';

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// Звук игры: всё, что идёт в динамики (AudioContext.destination), дублируется в MediaRecorder.
// Музыка выключена — сверху ставится свой трек; эффекты (полёт стрелок, удар, проигрыш) остаются.
const AUDIO_HOOK = `(() => {
  try { localStorage.setItem('strelki.vol', JSON.stringify({ music: 0, sfx: 1 })); } catch {}
  const rec = (window.__rec = { chunks: [], t0: 0 });
  const connect = AudioNode.prototype.connect;
  AudioNode.prototype.connect = function (t, ...r) {
    const out = connect.call(this, t, ...r);
    if (t instanceof AudioDestinationNode && t.context.__tap) connect.call(this, t.context.__tap);
    return out;
  };
  const AC = window.AudioContext;
  window.AudioContext = class extends AC {
    constructor(...a) {
      super(...a);
      this.__tap = this.createMediaStreamDestination();
      const mr = (rec.mr = new MediaRecorder(this.__tap.stream, { mimeType: 'audio/webm;codecs=opus', audioBitsPerSecond: 256000 }));
      mr.ondataavailable = (e) => e.data.size && rec.chunks.push(e.data);
      mr.onstart = () => (rec.t0 = Date.now() / 1000);
      mr.start(200);
    }
  };
  rec.stop = () => new Promise((res) => {
    if (!rec.mr) return res(null);
    rec.mr.onstop = async () => {
      const b = new Uint8Array(await new Blob(rec.chunks).arrayBuffer());
      let s = '';
      for (let i = 0; i < b.length; i += 0x8000) s += String.fromCharCode(...b.subarray(i, i + 0x8000));
      res({ t0: rec.t0, data: btoa(s) });
    };
    rec.mr.stop();
  });
})();`;

async function cdp(wsUrl) {
  const ws = new WebSocket(wsUrl);
  let id = 0;
  const pending = new Map();
  const handlers = new Map();
  ws.onmessage = (e) => {
    const m = JSON.parse(e.data);
    if (m.id && pending.has(m.id)) {
      const { res, rej } = pending.get(m.id);
      pending.delete(m.id);
      m.error ? rej(new Error(m.error.message)) : res(m.result);
    } else if (m.method) for (const f of handlers.get(m.method) || []) f(m.params);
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
    on: (m, f) => handlers.set(m, [...(handlers.get(m) || []), f]),
    close: () => ws.close(),
  };
}

async function pageTarget() {
  for (let i = 0; i < 50; i++) {
    try {
      const list = await (await fetch(`http://127.0.0.1:${PORT}/json/list`)).json();
      const p = list.find((t) => t.type === 'page');
      if (p) return p.webSocketDebuggerUrl;
    } catch {
      /* браузер ещё стартует */
    }
    await sleep(200);
  }
  throw new Error('браузер не ответил');
}

const evaluate = async (c, expr) => (await c.send('Runtime.evaluate', { expression: expr, returnByValue: true, awaitPromise: true })).result.value;

// один дубль: кадры + момент проигрыша; null, если игрок случайно выиграл
async function take(c, dir) {
  fs.rmSync(dir, { recursive: true, force: true });
  fs.mkdirSync(dir, { recursive: true });
  await c.send('Page.navigate', { url: URL_ });
  // dev-сервер отдаёт модули по одному — первый заход без кэша бывает долгим
  let ready = false;
  for (let i = 0; i < 100 && !ready; i++) {
    await sleep(200);
    ready = await evaluate(c, `!!document.querySelector('.demo-catch')`).catch(() => false);
  }
  if (!ready) {
    const what = await evaluate(c, `location.href + ' | ' + document.title + ' | ' + document.body?.innerText.slice(0, 160)`).catch((e) => e.message);
    throw new Error(`демо не загрузилось: ${URL_} — открыто: ${what}`);
  }
  await sleep(800); // шрифты и первый кадр
  const frames = [];
  c.on('Page.screencastFrame', (p) => {
    if (dir !== take.dir) return c.send('Page.screencastFrameAck', { sessionId: p.sessionId });
    const f = path.join(dir, `f${String(frames.length).padStart(5, '0')}.jpg`);
    c.send('Page.screencastFrameAck', { sessionId: p.sessionId }); // сразу — браузер не ждёт записи файла
    const buf = Buffer.from(p.data, 'base64');
    if (!frames.length) console.log(`  кадр ${buf.length >> 10} КБ`);
    fs.writeFileSync(f, buf);
    frames.push({ f, t: p.metadata.timestamp });
  });
  take.dir = dir;
  await c.send('Page.startScreencast', { format: 'jpeg', quality: 100, maxWidth: OUT_W, maxHeight: OUT_H, everyNthFrame: 1 });
  await sleep(EARLY ? 150 : 1200); // «до» — поле и IQ 100 (&early: сразу в бой)
  await evaluate(c, `document.querySelector('.demo-catch').dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }))`);
  let death = 0;
  const marks = {}; // первая ошибка; камбэк: начало и конец паузы «стоп…», победа (с, как у кадров)
  const t0 = Date.now();
  while (Date.now() - t0 < 60000) {
    const [dead, win, hold, fin, flash] = await evaluate(c, `['iq-dead', 'iq-win', 'iq-hold'].map((k) => document.body.classList.contains(k)).concat(!document.getElementById('finale').hidden, !!document.querySelector('.iq-flash.go'))`);
    const now = Date.now() / 1000;
    if (flash && !marks.first) marks.first = now;
    if (hold && !marks.hold) marks.hold = now;
    if (!hold && marks.hold && !marks.cook) marks.cook = now;
    if (dead) {
      death = now;
      break;
    }
    if (win || (!COMEBACK && fin)) {
      marks.win = now;
      break;
    }
    await sleep(80);
  }
  await sleep(COMEBACK ? 4200 : 3200); // после краха — подержать 💀, после победы — картинку и конфетти
  const audio = await evaluate(c, 'window.__rec?.stop()');
  await c.send('Page.stopScreencast');
  take.dir = null;
  if (COMEBACK) return !death && marks.win && marks.cook ? { frames, marks, audio } : null;
  return death ? { frames, death, marks, audio } : null;
}

// прозрачная картинка OUT_W×OUT_H: белый текст на тёмной скруглённой плашке в полосе над полем
// карточка «найди в Google Play»: иконка + название крупно. QR не годится — с экрана своего телефона его не отсканировать,
// а ссылки в Shorts не нажимаются; остаётся поиск по названию
function searchCard([title, name], lang) {
  const icon = fs.readFileSync(path.join(ROOT, 'store', 'portals', lang, 'icon-512.png')).toString('base64');
  return `<div style="position:fixed;left:0;right:0;top:${Math.round(H * 0.34)}px;text-align:center">
 <div class="plate" style="display:inline-block;padding:16px 22px 14px;border-radius:24px;background:#fff;box-shadow:0 8px 24px rgba(0,0,0,.35);font-family:'Segoe UI',Arial,sans-serif;color:#1b1b24;white-space:nowrap">
  <img src="data:image/png;base64,${icon}" style="width:96px;height:96px;border-radius:22px;display:block;margin:0 auto 8px">
  <div style="font-size:15px;font-weight:700;opacity:.65">🔍 ${title}</div>
  <div class="fit" style="font-size:28px;font-weight:900;margin-top:2px">${name}</div></div></div>`;
}

async function caption(c, lines, file, card = '') {
  const html = `<html><head><meta name="viewport" content="width=device-width,initial-scale=1"></head><body style="margin:0;background:transparent">
<div style="position:fixed;left:0;right:0;top:${Math.round(H * 0.125)}px;text-align:center;white-space:nowrap">
 <div class="plate" style="display:inline-block;padding:6px 16px 8px;border-radius:16px;background:rgba(14,14,22,.82);box-shadow:0 4px 14px rgba(0,0,0,.25);
  font-family:'Segoe UI Black','Arial Black',Impact,sans-serif;font-weight:900;color:#fff;line-height:1.15;letter-spacing:.3px">
  <div class="fit" style="font-size:26px">${lines[0]}</div><div class="fit" style="font-size:17px;margin-top:2px;opacity:.88">${lines[1]}</div></div></div>${card}</body></html>`;
  await renderPng(c, html, file);
}

// длинная строка в .fit уменьшается, пока её плашка (.plate) не влезет в 94 % ширины — без переноса и обрезки
// (повторно — когда подгрузятся шрифты эмодзи и перед самим снимком)
const FIT = `<script>window.fit = () => { for (const el of document.querySelectorAll('.fit')) { const box = el.closest('.plate'); let s = parseFloat(getComputedStyle(el).fontSize); while (box.offsetWidth > innerWidth * 0.94 && s > 14) el.style.fontSize = (s -= 1) + 'px'; } }; fit(); document.fonts.ready.then(fit);</script>`;

// прозрачная картинка OUT_W×OUT_H из html (css-размер «телефона» W×H)
async function renderPng(c, html, file) {
  await c.send('Page.navigate', { url: 'data:text/html;charset=utf-8,' + encodeURIComponent(html.replace('</body>', FIT + '</body>')) });
  await sleep(600);
  // переход на data: сбрасывает эмуляцию «телефона» — ставим заново, иначе текст выйдет мелким
  await c.send('Emulation.setDeviceMetricsOverride', { width: W, height: H, deviceScaleFactor: SCALE, mobile: true, screenWidth: W, screenHeight: H });
  await c.send('Emulation.setDefaultBackgroundColorOverride', { color: { r: 0, g: 0, b: 0, a: 0 } });
  await sleep(300);
  await evaluate(c, 'document.fonts.ready.then(() => window.fit && fit())');
  await sleep(100);
  const { data } = await c.send('Page.captureScreenshot', { format: 'png', clip: { x: 0, y: 0, width: W, height: H, scale: 1 } }); // × масштаб устройства = OUT_W×OUT_H
  const png = Buffer.from(data, 'base64');
  const size = [png.readUInt32BE(16), png.readUInt32BE(20)];
  if (Math.abs(size[0] - OUT_W) > 2) throw new Error(`надпись ${size.join('×')} вместо ${OUT_W}×${OUT_H}`);
  fs.writeFileSync(file, png);
}

function ffmpeg(args) {
  execFileSync('ffmpeg', ['-hide_banner', '-loglevel', 'error', '-y', ...args], { stdio: 'inherit' });
}

// надписи «на монтаже»: крючок до краха (cut, с), призыв после
// Обложка (превью) для TikTok / Reels / Shorts: первый кадр с целой картинкой + крупный заголовок и наклейка.
// Всё важное — в средней зоне 3:4 (y 12,5–87,5 %): сетка профиля обрезает верх и низ.
const COVER_AT = EARLY ? 0.03 : 0.5; // с, кадр до первого тапа — картинка целиком
async function covers(c, tmp) {
  const clean = path.join(OUT, `${NAME}-clean.mp4`);
  const frame = path.join(tmp, 'cover-frame.png');
  ffmpeg(['-ss', String(COVER_AT), '-i', clean, '-frames:v', '1', '-update', '1', frame]);
  for (const lang of LANGS) {
    const tx = textsFor(lang);
    const [title, sub, sticker] = tx.cover;
    const over = path.join(tmp, `${lang}-cover.png`);
    await renderPng(c, `<html><head><meta name="viewport" content="width=device-width,initial-scale=1"></head><body style="margin:0;background:transparent;font-family:'Segoe UI Black','Arial Black',Impact,sans-serif;font-weight:900">
<div style="position:fixed;left:0;right:0;top:${Math.round(H * 0.13)}px;text-align:center;white-space:nowrap">
 <div class="plate" style="display:inline-block;padding:9px 18px 11px;border-radius:20px;background:rgba(14,14,22,.88);box-shadow:0 6px 18px rgba(0,0,0,.3);color:#fff;line-height:1.1">
  <div class="fit" style="font-size:32px;letter-spacing:.3px">${title}</div><div class="fit" style="font-size:21px;margin-top:4px;color:#FFD43B">${sub}</div></div></div>
<div style="position:fixed;left:0;right:0;top:${Math.round(H * 0.76)}px;text-align:center">
 <div style="display:inline-block;transform:rotate(-4deg);padding:8px 22px 10px;border-radius:16px;background:#FFD43B;color:#16161E;font-size:32px;box-shadow:0 6px 16px rgba(0,0,0,.25)">${sticker}</div></div>
</body></html>`, over);
    const out = path.join(OUT, `${NAME}-cover-${lang}.jpg`);
    ffmpeg(['-i', frame, '-i', over, '-filter_complex', '[0][1]overlay=0:0,scale=1080:1920:flags=lanczos', '-frames:v', '1', '-update', '1', '-q:v', '2', out]);
    console.log('→', path.relative(ROOT, out));
  }
}

// камбэк: белая плашка-заголовок сверху весь ролик (как в мемных «реакциях на рекламу») + надписи по фазам
const CB_BAND = 92; // css px — как DEMO.iq.comeback.bandTop
const CB_QR_AFTER = 2; // с после победы до QR-кода
const plateHtml = (lines, top, size) => `<div style="position:fixed;left:0;right:0;top:${top}px;text-align:center;white-space:nowrap">
 <div class="plate" style="display:inline-block;padding:6px 16px 8px;border-radius:16px;background:rgba(14,14,22,.82);box-shadow:0 4px 14px rgba(0,0,0,.25);
  font-family:'Segoe UI Black','Arial Black',Impact,sans-serif;font-weight:900;color:#fff;line-height:1.15">
  ${lines.map((l, i) => `<div class="fit" style="font-size:${size[Math.min(i, 1)]}px${i ? ';margin-top:2px;opacity:.9' : ''}">${l}</div>`).join('')}</div></div>`;
const page = (body) => `<html><head><meta name="viewport" content="width=device-width,initial-scale=1"></head><body style="margin:0;background:transparent">${body}</body></html>`;
async function comebackCaptions(c, tmp, m) {
  const clean = path.join(OUT, `${NAME}-clean.mp4`);
  await covers(c, tmp);
  for (const lang of LANGS) {
    const tx = textsFor(lang);
    const f = (n) => path.join(tmp, `${lang}-${n}.png`);
    await renderPng(c, page(`<div style="position:fixed;left:0;right:0;top:0;height:${CB_BAND}px;background:#fff;box-shadow:0 2px 10px rgba(0,0,0,.12);display:flex;align-items:flex-end;justify-content:center;padding-bottom:10px;box-sizing:border-box">
 <div class="plate" style="text-align:center;white-space:nowrap;font-family:'Segoe UI Black','Arial Black',Impact,sans-serif;font-weight:900;color:#111;line-height:1.15">
  <div class="fit" style="font-size:22px">${tx.cb.band[0]}</div><div class="fit" style="font-size:22px">${tx.cb.band[1]}</div></div></div>`), f('band'));
    await renderPng(c, page(plateHtml([tx.cb.hook], Math.round(H * 0.27), [21, 17])), f('hook'));
    await renderPng(c, page(plateHtml(tx.cb.hold, Math.round(H * 0.42), [34, 26])), f('hold'));
    // «он реально смог» — под шкалой IQ (👑 видно), QR — позже, когда картинку уже рассмотрели
    await renderPng(c, page(plateHtml(tx.cb.end, Math.round(H * 0.25), [26, 17])), f('end'));
    await renderPng(c, page(`<div style="position:fixed;left:0;right:0;top:${Math.round(H * 0.4)}px;text-align:center">
 <div style="display:inline-block;padding:12px 12px 10px;border-radius:20px;background:#fff;box-shadow:0 6px 20px rgba(0,0,0,.3);font-family:'Segoe UI',Arial,sans-serif;color:#1b1b24">
  ${qrSvg(PLAY_URL, 150)}
  <div style="font-size:17px;font-weight:900;margin-top:4px">${tx.qr[0]}</div><div style="font-size:13px;font-weight:600;opacity:.7">▶ ${tx.qr[1]}</div></div></div>`), f('qr'));
    const out = path.join(OUT, `${NAME}-${lang}.mp4`);
    const { hold, cook, win } = m;
    ffmpeg(['-i', clean, '-i', f('band'), '-i', f('hook'), '-i', f('hold'), '-i', f('end'), '-i', f('qr'), '-filter_complex',
      `[0][1]overlay=0:0[a];[a][2]overlay=0:0:enable='lt(t,${hold})'[b];[b][3]overlay=0:0:enable='between(t,${hold},${cook})'[c];` +
      `[c][4]overlay=0:0:enable='gte(t,${win})'[d];[d][5]overlay=0:0:enable='gte(t,${win + CB_QR_AFTER})',format=yuv420p[v]`,
      '-map', '[v]', '-map', '0:a?', '-c:a', 'copy', '-c:v', 'libx264', '-preset', 'slow', '-crf', '18', '-movflags', '+faststart', out]);
    console.log('→', path.relative(ROOT, out));
  }
}

// hookAt — с какого момента крючок (&early: после первой красной вспышки, до неё — чистое движение)
async function captions(c, tmp, cut, hookAt = 0) {
  if (cut && typeof cut === 'object') return comebackCaptions(c, tmp, cut);
  const clean = path.join(OUT, `${NAME}-clean.mp4`);
  await covers(c, tmp);
  for (const lang of LANGS) {
    const tx = textsFor(lang);
    const hook = path.join(tmp, `${lang}-hook.png`);
    const end = path.join(tmp, `${lang}-end.png`);
    await caption(c, tx.hook, hook);
    await caption(c, tx.end, end, searchCard(tx.search, lang));
    const out = path.join(OUT, `${NAME}-${lang}.mp4`);
    ffmpeg(['-i', clean, '-i', hook, '-i', end, '-filter_complex',
      `[0][1]overlay=0:0:enable='between(t,${hookAt},${cut})'[a];[a][2]overlay=0:0:enable='gte(t,${cut})',format=yuv420p[v]`,
      '-map', '[v]', '-map', '0:a?', '-c:a', 'copy', '-c:v', 'libx264', '-preset', 'slow', '-crf', '18', '-movflags', '+faststart', out]);
    console.log('→', path.relative(ROOT, out));
  }
}

function launch(browser, tmp) {
  return spawn(browser, [
    '--headless=new', `--remote-debugging-port=${PORT}`, `--user-data-dir=${path.join(tmp, 'profile')}`,
    // без --force-device-scale-factor кадры трансляции идут в css-размере 390×693
    `--window-size=${W},${H}`, `--force-device-scale-factor=${SCALE}`, '--hide-scrollbars',
    '--mute-audio', '--lang=ru', '--autoplay-policy=no-user-gesture-required', 'about:blank',
  ], { stdio: 'ignore' });
}

// только перенакрыть надписи на готовое <имя>-clean.mp4 (момент смены — из <имя>.json)
async function captionsOnly(browser) {
  const meta = path.join(OUT, `${NAME}.json`);
  if (!fs.existsSync(meta)) throw new Error(`нет ${path.relative(ROOT, meta)} — сначала запиши ролик целиком`);
  const { cut, hookAt } = JSON.parse(fs.readFileSync(meta, 'utf8'));
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'strelki-cap-'));
  const proc = launch(browser, tmp);
  try {
    const c = await cdp(await pageTarget());
    await c.send('Page.enable');
    await captions(c, tmp, cut, hookAt);
    c.close();
  } finally {
    proc.kill();
    await sleep(500);
    fs.rmSync(tmp, { recursive: true, force: true, maxRetries: 3 });
  }
}

async function main() {
  if (ALL_SERIES) {
    // каждый ролик серии — отдельный запуск этого же скрипта
    for (const name of Object.keys(SERIES)) execFileSync(process.execPath, [fileURLToPath(import.meta.url), name], { stdio: 'inherit' });
    return;
  }
  const browser = BROWSERS.find((b) => fs.existsSync(b));
  if (!browser) throw new Error('нет Chrome/Edge');
  if (ONLY_CAPTIONS) return captionsOnly(browser);
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'strelki-rec-'));
  const vite = await createServer({ root: ROOT, logLevel: 'error', server: { host: '127.0.0.1', port: VITE_PORT, strictPort: true } });
  await vite.listen();
  const proc = launch(browser, tmp);
  try {
    const c = await cdp(await pageTarget());
    await c.send('Page.enable');
    if (!process.env.NO_AUDIO) await c.send('Page.addScriptToEvaluateOnNewDocument', { source: AUDIO_HOOK });
    // тема на записи: выбрать и открыть до загрузки игры (чистый профиль браузера)
    if (THEME_ID) await c.send('Page.addScriptToEvaluateOnNewDocument', { source: `try{localStorage.setItem('strelki.theme',${JSON.stringify(JSON.stringify(THEME_ID))});localStorage.setItem('strelki.allLooks','true')}catch(e){}` });
    await c.send('Emulation.setDeviceMetricsOverride', { width: W, height: H, deviceScaleFactor: SCALE, mobile: true, screenWidth: W, screenHeight: H });

    let shot = null;
    for (let i = 1; i <= 4 && !shot; i++) {
      console.log(`дубль ${i}…`);
      shot = await take(c, path.join(tmp, `take${i}`));
      if (!shot) console.log(COMEBACK ? '  камбэк не получился — переснимаю' : '  игрок случайно прошёл уровень — переснимаю');
    }
    if (!shot) throw new Error(COMEBACK ? 'за 4 дубля камбэка не вышло — проверь DEMO.iq.comeback' : 'за 4 дубля проигрыша не вышло — возьми уровень побольше (?demo=N)');
    const { frames, death, marks, audio } = shot;
    const start = frames[0].t;
    const dur = frames[frames.length - 1].t - start;
    const at = (t) => (t - start).toFixed(1);
    console.log(`кадров ${frames.length} за ${dur.toFixed(1)} с (≈${(frames.length / dur).toFixed(0)} fps), ` +
      (COMEBACK ? `«стоп» ${at(marks.hold)}–${at(marks.cook)} с, победа ${at(marks.win)} с` : `крах на ${at(death)} с`));
    const gaps = frames.slice(1).map((f, i) => f.t - frames[i].t);
    console.log(`  пауз между кадрами > 50 мс: ${gaps.filter((g) => g > 0.05).length}, самая длинная ${(Math.max(...gaps) * 1000).toFixed(0)} мс`);
    if (process.env.GAPS) console.log(gaps.map((g, i) => [frames[i].t - start, g]).filter(([, g]) => g > 0.04).map(([t, g]) => `${t.toFixed(2)}+${(g * 1000).toFixed(0)}`).join(' '));

    // кадры с настоящими интервалами → ровные 30 fps
    const list = path.join(tmp, 'list.txt');
    const rows = ['ffconcat version 1.0'];
    frames.forEach((fr, i) => {
      const next = frames[i + 1] ? frames[i + 1].t : fr.t + 1 / FPS;
      rows.push(`file '${fr.f.replace(/\\/g, '/')}'`, `duration ${(next - fr.t).toFixed(4)}`);
    });
    rows.push(`file '${frames[frames.length - 1].f.replace(/\\/g, '/')}'`);
    fs.writeFileSync(list, rows.join('\n'));
    fs.mkdirSync(OUT, { recursive: true });
    const clean = path.join(OUT, `${NAME}-clean.mp4`);
    const speed = COMEBACK ? 1 : Math.min(MAX_SPEED, Math.max(1, dur / TARGET_S));
    if (speed > 1) console.log(`ускорение ×${speed.toFixed(2)} → ${(dur / speed).toFixed(1)} с`);
    const vf = `setpts=PTS/${speed},fps=${FPS},scale=${OUT_W}:${OUT_H}:flags=lanczos,format=yuv420p`;
    const enc = ['-c:v', 'libx264', '-preset', 'slow', '-crf', '18', '-movflags', '+faststart'];
    if (audio) {
      const wav = path.join(tmp, 'sound.webm');
      fs.writeFileSync(wav, Buffer.from(audio.data, 'base64'));
      const off = audio.t0 - start + AUDIO_SHIFT; // звук начался с первым тапом — сдвиг от первого кадра
      const af = (off >= 0 ? `adelay=${Math.round(off * 1000)}:all=1` : `atrim=start=${-off},asetpts=PTS-STARTPTS`) + `,atempo=${speed},apad`;
      console.log(`звук с ${off.toFixed(2)} с`);
      ffmpeg(['-f', 'concat', '-safe', '0', '-i', list, '-i', wav, '-vf', vf, '-af', af, '-map', '0:v', '-map', '1:a', ...enc, '-c:a', 'aac', '-b:a', '192k', '-shortest', clean]);
    } else {
      console.log('звука нет (игра не создала AudioContext)');
      ffmpeg(['-f', 'concat', '-safe', '0', '-i', list, '-vf', vf, ...enc, clean]);
    }
    console.log('→', path.relative(ROOT, clean));

    const rel = (t, d = 0) => +((t - start + d) / speed).toFixed(2); // время в готовом (ускоренном) ролике
    const cut = COMEBACK ? { hold: rel(marks.hold), cook: rel(marks.cook), win: rel(marks.win, 0.6) } : rel(death, 0.35);
    const hookAt = EARLY && marks.first ? rel(marks.first, 0.25) : 0;
    fs.writeFileSync(path.join(OUT, `${NAME}.json`), JSON.stringify({ cut, hookAt }));
    await captions(c, tmp, cut, hookAt);
    c.close();
  } finally {
    proc.kill();
    await vite.close();
    await sleep(500);
    fs.rmSync(tmp, { recursive: true, force: true, maxRetries: 3 });
  }
}

main().catch((e) => {
  console.error('ошибка:', e.message);
  process.exit(1);
});

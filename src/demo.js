// Демо-режим для записи роликов: адрес ?demo или ?demo=N (начать с уровня N).
// Интерфейс скрыт, уровень проходится сам в ровном темпе «волной» от стрелки к соседней,
// в конце собирается картинка с названием. Прогресс игрока не сохраняется (как в админке).
// &shape=cat — та же сложность уровня N, но с выбранной картинкой (плюс фигуры только для роликов: lovely, starry). &iq — ролик «IQ-шкала» (demo-iq.js), &iq&comeback — «наконец-то он выиграл».
// Управление: тап или пробел — старт / пауза / дальше; → или N — следующий уровень, ← — предыдущий, R — заново.
// В режиме &iq паузы нет, тап после конца — тот же уровень заново.
import { DEMO } from './config.js';
import { pieces, isFree, cellXY, shapeById } from './level.js';
import { initIq } from './demo-iq.js';

// Фигуры только для роликов — не в списках игры (там фигура выбирается по номеру, новая сдвинула бы уровни).
// lovely: классическое сердце — два круга сверху с глубокой ямкой и острый низ.
const LOVE = { cx: 0.48, cy: -0.42, r: 0.52, edgeY: -0.3, tipY: 0.98 };
// starry: ровная толстая пятиконечная звезда (внутренний радиус побольше — лучи не рассыпаются в мелкой сетке)
const STAR5 = { inner: 0.5, shift: 0.095 };
const STAR5_POLY = Array.from({ length: 10 }, (_, i) => {
  const r = i % 2 ? STAR5.inner : 1;
  const a = -Math.PI / 2 + (i * Math.PI) / 5;
  return [r * Math.cos(a), r * Math.sin(a) + STAR5.shift];
});
function inPoly(x, y, poly) {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, yi] = poly[i];
    const [xj, yj] = poly[j];
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}
const DEMO_SHAPES = {
  starry: { id: 'starry', name: 'Звезда', aspect: 1.05, fn: (u, v) => inPoly(u, v, STAR5_POLY) },
  lovely: { id: 'lovely', name: 'Сердце', aspect: 1.08, fn: (u, v) => {
    const L = LOVE;
    if ((Math.abs(u) - L.cx) ** 2 + (v - L.cy) ** 2 <= L.r * L.r) return true;
    // треугольник от касательных кругов к острому низу
    const half = (L.cx + L.r) * (L.tipY - v) / (L.tipY - L.edgeY);
    return v >= L.edgeY && v <= L.tipY && Math.abs(u) <= half;
  } },
};

export function initDemo({ st, startLevel, tap }) {
  const q = new URLSearchParams(location.search);
  const shape = DEMO_SHAPES[q.get('shape')] || shapeById(q.get('shape')) || null;
  const iq = q.has('iq') ? initIq(st, tap, q.has('comeback'), q.has('early')) : null;
  document.body.classList.add('demo');
  const catcher = document.createElement('div');
  catcher.className = 'demo-catch';
  document.body.appendChild(catcher);

  let mode = 'ready'; // ready → play ⇄ pause → done
  let step = 0;
  let acc = 0;
  let last = 0;
  let prev = null; // клетка последней выпущенной стрелки
  let job = { cancel: false }; // сценарий IQ, который идёт сейчас

  const go = (n) => {
    job.cancel = true;
    // картинка на выбор: уровень как событие недели — генератор берёт фигуру, прогресс не трогается
    startLevel(Math.max(1, n), false, shape ? { shape } : null);
    mode = 'ready';
    prev = null;
    iq?.reset();
  };

  // следующая стрелка: одна из ближайших свободных к прошлой — поле очищается волной, а не вразброс
  function pick() {
    const free = pieces(st.grid).filter((p) => isFree(st.grid, st.w, st.h, p));
    if (!free.length) return null;
    if (!prev) return free[Math.floor(Math.random() * free.length)];
    const [px, py] = prev;
    const near = free
      .map((p) => {
        const [x, y] = cellXY(p.head, st.w);
        return { p, d: (x - px) ** 2 + (y - py) ** 2 };
      })
      .sort((a, b) => a.d - b.d)
      .slice(0, DEMO.near);
    return near[Math.floor(Math.random() * near.length)].p;
  }

  function frame(now) {
    if (mode !== 'play') return;
    acc += now - last;
    last = now;
    while (acc >= step && !st.over) {
      acc -= step;
      const p = pick();
      if (!p) break;
      prev = cellXY(p.head, st.w);
      tap(p);
    }
    if (st.over) {
      mode = 'done';
      return;
    }
    requestAnimationFrame(frame);
  }

  function play() {
    if (mode === 'ready') {
      step = Math.min(DEMO.maxStepMs, Math.max(DEMO.minStepMs, DEMO.durationMs / Math.max(1, st.list.length)));
      acc = step; // первая стрелка — сразу
    }
    last = performance.now();
    mode = 'play';
    requestAnimationFrame(frame);
  }

  function main() {
    if (iq) {
      if (mode === 'ready') {
        mode = 'play';
        const my = (job = { cancel: false });
        iq.run(my).then(() => {
          if (!my.cancel) mode = 'done';
        });
      } else if (mode === 'done') go(st.level);
      return;
    }
    if (mode === 'ready' || mode === 'pause') play();
    else if (mode === 'play') mode = 'pause';
    else go(st.level + 1);
  }

  catcher.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    main();
  });
  window.addEventListener('keydown', (e) => {
    const k = e.key.toLowerCase();
    if (k === ' ' || k === 'enter') main();
    else if (k === 'arrowright' || k === 'n' || k === 'т') go(st.level + 1);
    else if (k === 'arrowleft') go(st.level - 1);
    else if (k === 'r' || k === 'к') go(st.level);
    else return;
    e.preventDefault();
  });

  const n = Number(q.get('demo'));
  go(Number.isFinite(n) && n > 0 ? n : iq ? DEMO.iq.level : DEMO.start);
}

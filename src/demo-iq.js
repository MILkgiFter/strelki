// Ролик «IQ-шкала» (?demo=N&iq): «игрок» решает уровень, палец ходит по стрелкам.
// Верная стрелка — IQ растёт; ближе к концу игрок тупит: палец зависает над запертой стрелкой,
// тап — красная вспышка, IQ падает. На третьей ошибке жизни кончаются — экран краснеет, IQ рушится, 💀.
// &comeback — «наконец-то он выиграл»: две ошибки в начале, пауза «стоп…» (класс iq-hold на body), дальше без ошибок
// и всё быстрее до картинки, IQ переполняет шкалу (iq-win). Все числа и цвета — DEMO.iq в config.js.
import { DEMO } from './config.js';
import { pieces, isFree, cellXY } from './level.js';
import { view } from './render.js';

const C = DEMO.iq;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const rnd = ([a, b]) => a + Math.random() * (b - a);

export function initIq(st, tap, comeback = false, early = false) {
  const CB = comeback ? C.comeback : null;
  const plan = CB ? CB.mistakesAt : early ? C.early.mistakesAt : C.mistakesAt;
  const add = (cls, html = '') => {
    const el = document.createElement('div');
    el.className = 'demo-ui ' + cls;
    el.innerHTML = html;
    document.body.appendChild(el);
    return el;
  };
  const flash = add('iq-flash');
  const meter = add('iq-meter', '<div class="iq-num">IQ <b>100</b><span class="iq-skull">💀</span><span class="iq-crown">👑</span></div><div class="iq-bar"><i></i></div>');
  const hand = add('demo-hand', '<div class="demo-ring"></div><div class="demo-finger">👆</div>');
  const num = meter.querySelector('b');
  const fill = meter.querySelector('i');
  const label = meter.querySelector('.iq-num');
  const root = document.documentElement.style;
  root.setProperty('--iq-flash', C.flashColor);
  root.setProperty('--iq-dead', C.deadColor);
  // поле опускается: верхний отступ безопасной зоны + место под надпись монтажа (main.js читает --safe-t при resize)
  root.setProperty('--safe-t', `calc(env(safe-area-inset-top, 0px) + ${CB ? CB.boardTop : C.boardTop}px)`);
  if (CB) {
    document.body.classList.add('iq-comeback');
    root.setProperty('--iq-band', `${CB.bandTop}px`);
  }
  window.dispatchEvent(new Event('resize'));

  let iq = C.start; // цель
  let shown = C.start; // плавно догоняет цель
  let speed = C.tween;
  const color = (v) => (v >= C.goodFrom ? C.good : v >= C.okFrom ? C.ok : C.bad);
  (function frame() {
    shown += (iq - shown) * speed;
    if (Math.abs(iq - shown) < 0.5) shown = iq;
    const v = Math.round(shown);
    num.textContent = v;
    fill.style.width = `${Math.max(0, Math.min(1, v / C.max)) * 100}%`;
    fill.style.background = color(v);
    label.style.color = color(v);
    requestAnimationFrame(frame);
  })();

  const pop = (el, cls) => {
    el.classList.remove(cls);
    void el.offsetWidth;
    el.classList.add(cls);
  };

  // экранная точка середины змейки (как палец обучения)
  function point(p) {
    const L = view(window.innerWidth, window.innerHeight, st);
    const mid = p.cells[Math.min(p.cells.length - 1, Math.max(1, Math.floor(p.cells.length / 2)))];
    const [x, y] = cellXY(mid, st.w);
    return [L.x + (x + 0.5) * L.cell, L.y + (y + 0.5) * L.cell];
  }
  let at = null; // клетка, где сейчас палец
  const candidates = (blocked, withBumps = false) =>
    pieces(st.grid).filter((p) => (withBumps || !st.bumps.has(p.id)) && isFree(st.grid, st.w, st.h, p) !== blocked);
  function pick(blocked) {
    const list = candidates(blocked);
    if (!list.length) return null;
    if (!at) return list[Math.floor(Math.random() * list.length)];
    const near = list
      .map((p) => {
        const [x, y] = cellXY(p.head, st.w);
        return { p, d: (x - at[0]) ** 2 + (y - at[1]) ** 2 };
      })
      .sort((a, b) => a.d - b.d)
      .slice(0, DEMO.near);
    return near[Math.floor(Math.random() * near.length)].p;
  }
  async function moveTo(p, ms) {
    const [x, y] = point(p);
    hand.style.transitionDuration = `${Math.min(ms * 0.6, C.moveMaxMs)}ms`;
    hand.style.transform = `translate(${x}px, ${y}px)`;
    hand.classList.add('on');
    at = cellXY(p.head, st.w);
    await sleep(ms);
  }

  function reset() {
    iq = shown = C.start;
    speed = C.tween;
    at = null;
    document.body.classList.remove('iq-dead', 'iq-hold', 'iq-win');
    hand.classList.remove('on');
    hand.style.transitionDuration = '0ms';
    hand.style.transform = `translate(${window.innerWidth / 2}px, ${window.innerHeight + 80}px)`;
  }

  async function run(job) {
    const total = st.list.length;
    let gain = (CB ? CB.preGain : C.peak - C.start) / Math.max(1, total * plan[plan.length - 1]);
    const pace = Math.min(1, C.refSnakes / total);
    let removed = 0;
    let k = 0; // номер следующей ошибки
    let cooking = false; // после паузы «стоп…» — без ошибок и всё быстрее
    while (!job.cancel && !st.over) {
      // ошибка по плану — или раньше, если запертых стрелок осталось впритык: один ход может освободить сразу несколько,
      // и маленький уровень успевает решиться без ошибок
      const left = plan.length - k;
      const due = left > 0 && (removed >= plan[k] * total || candidates(true, true).length <= left + C.spareBlocked);
      let p = due ? pick(true) : null;
      if (due && !p && candidates(true, true).length) {
        await sleep(100); // запертая стрелка ещё качается после удара — подождать, а не решать дальше
        continue;
      }
      const mistake = !!p;
      if (!p) p = pick(false);
      if (!p) {
        await sleep(100); // всё улетает — ждём победу
        continue;
      }
      // перед ошибкой палец медленно ползёт и зависает — «тупит»
      const fast = cooking ? CB.fastFrom + (CB.fastTo - CB.fastFrom) * Math.min(1, removed / total) : 1;
      // &early: первая ошибка — сразу, без долгого зависания
      const hesitate = early && k === 0 ? C.early.hesitateMs : C.hesitateMs;
      await moveTo(p, mistake ? hesitate : rnd(C.stepMs) * pace * fast);
      if (job.cancel) return;
      const lives = st.lives;
      tap(p);
      pop(hand, 'tap');
      if (st.lives < lives) {
        k++;
        iq = Math.max(C.deathIq, iq - C.drop);
        pop(flash, 'go');
        pop(meter, 'shake');
        if (st.lives <= 0) {
          await sleep(C.deathDelayMs);
          speed = C.deathTween;
          iq = C.deathIq;
          document.body.classList.add('iq-dead');
          hand.classList.remove('on');
          return;
        }
        await sleep(C.afterMistakeMs);
        if (CB && k === plan.length) {
          // «стоп… дай ему доделать»: палец замер, дальше — камбэк
          document.body.classList.add('iq-hold');
          await sleep(CB.holdMs);
          document.body.classList.remove('iq-hold');
          cooking = true;
          gain = (CB.winIq - iq) / Math.max(1, total - removed);
        }
      } else {
        removed++;
        iq += gain;
        pop(meter, 'up');
      }
    }
    if (CB && st.over && st.lives > 0) {
      iq = CB.winIq;
      document.body.classList.add('iq-win');
      hand.classList.remove('on');
    }
  }

  reset();
  return { reset, run };
}

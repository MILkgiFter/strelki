// Состояние игры, уровень, победа/поражение, экраны, цикл. Ввод — input.js, камера — camera.js, бустеры — boosters-ui.js.
import { GAME, ANIM, STARS, SOUND, CONFETTI, COLORS, SPLASH, ADMIN, BOOSTERS, DAILY, EVENTS, DEMO } from './config.js';
import { initBoosters, grantForStars, grantSet, spend, BOOSTER_KINDS } from './boosters.js';
import { t, shapeName, applyStatic, getLang, setLang, LANGS, langName, langFor } from './i18n.js';
import { sfx, unlock, setEnabled, isEnabled, music, setSfxVolume } from './sound.js';
import { generate, findFree, probePiece, removePiece, pieces, isPiece, isLocked, analyze, dayIndex, dailyLevel, shapeById } from './level.js';
import { render, safe, isWide } from './render.js';
import { IS_ADMIN, IS_DEMO, $, load, save } from './store.js';
import { initCamera, clampCam, zoomButtons } from './camera.js';
import { initInput } from './input.js';
import { initBoostersUI, setMode, erase } from './boosters-ui.js';
import { initScreens, showMenu, showLevels, hideScreens, isNewbie, refreshTheme } from './screens.js';
import { initStreakUI } from './streak-ui.js';
import { initTasksUI, tasksOnEvent } from './tasks-ui.js';
import { weekOf, eventOf, eventLevel, eventWin } from './events.js';
import { initEventsUI, updateEventCard, currentEvent } from './events-ui.js';
import { initAds, adsReady, showRewarded, betweenLevels } from './ads.js';
import { PORTAL, portalLang, portalReady, portalGameplay, portalHappy } from './portal.js';
import { initShopUI } from './shop-ui.js';
import { initTutorial, startTutorial, tutorialFrame, tutorialFlew, tutorialBlocked } from './tutorial.js';
import { maybeOfferAfterAd, maybeNeonOffer, previewOffer, previewNeonOffer } from './offer-ui.js';
import { initGrowth, maybeAskReview, maybeAskNotify } from './growth.js';
import { initAnalytics, track } from './analytics.js';

let jsErrors = 0;
window.addEventListener('error', () => jsErrors++);
const canvas = $('board');
const ctx = canvas.getContext('2d');

const st = {
  level: 1,
  w: 0,
  h: 0,
  press: null, // змейка под пальцем: { id, pointerId }
  grid: null,
  lives: 0,
  flyers: [],
  bumps: new Map(),
  pops: new Map(),
  shakeT0: -1e9,
  hint: null,
  over: false,
  loseAt: 0,
  combo: 0, // выпусков подряд без ошибки (для тона звука)
  comboT: 0,
};
let overlayToken = 0; // отменяет отложенную анимацию звёзд, если оверлей сменился

function loadLevel() {
  const n = parseInt(load(GAME.storageKey, 1), 10);
  return Number.isFinite(n) && n > 0 ? Math.min(n, GAME.maxLevel) : 1;
}
// progress — первый ещё не пройденный уровень; переигровка старых его не уменьшает
let progress = IS_ADMIN ? ADMIN.levels : loadLevel();

let bestStars = load(GAME.starsKey, {});
if (!bestStars || typeof bestStars !== 'object') bestStars = {};
const totalStars = () => Object.values(bestStars).reduce((s, v) => s + (Number(v) || 0), 0);

// ---------- экраны и тема (src/screens.js) ----------
initScreens({
  st,
  startLevel,
  startDaily: () => startDaily(),
  closeOverlay,
  closeCoach,
  dailyDoneToday: () => dailyDoneToday(),
  totalStars,
  progress: () => progress,
  bestStars: () => bestStars,
  boost: () => boost,
  saveBoost: () => saveBoost(),
  updateHud,
});

// микшер: громкость музыки и звуков 0..1 (старые выключатели переносятся: выкл = 0)
const vol = (() => {
  const v = load(GAME.volKey, null);
  const ok = (x) => Number.isFinite(Number(x)) ? Math.min(1, Math.max(0, Number(x))) : null;
  return {
    music: ok(v?.music) ?? (load(GAME.musicKey, true) === false ? 0 : 1),
    sfx: ok(v?.sfx) ?? (load(GAME.soundKey, true) === false ? 0 : 1),
  };
})();
function applyVolume() {
  setEnabled(vol.sfx > 0);
  setSfxVolume(vol.sfx);
  music.setEnabled(vol.music > 0);
  music.setVolume(vol.music);
}
applyVolume();
// музыка стартует с первым касанием (раньше браузер не даёт звук)
let musicStarted = false;
function startMusic() {
  if (musicStarted || !music.isEnabled()) return;
  musicStarted = true;
  unlock();
  music.start();
}
document.addEventListener('pointerdown', startMusic, true);
document.addEventListener('keydown', startMusic, true);
// запас бустеров (в админке — бесконечный и не сохраняется)
const boost = initBoosters(IS_ADMIN ? { hint: 50, eraser: 50, life: 50 } : load(GAME.boostKey, null));
const saveBoost = () => {
  if (!IS_ADMIN) save(GAME.boostKey, boost);
};
st.showBg = load(GAME.bgKey, false) === true; // клетки под фигурой — по умолчанию выключены

// ежедневный уровень: дата последнего прохождения (награда — раз в день)
const todayKey = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};
let dailyDate = load(DAILY.key, null)?.date || '';
const dailyDoneToday = () => dailyDate === todayKey();
const startDaily = () => startLevel(dailyLevel(dayIndex(new Date())), true);
// недельное событие (п. 12.10): уровень i темы этой недели — как ежедневный, но со своей фигурой и наградой
function startEvent(i) {
  const week = weekOf(dayIndex(new Date()));
  const shape = shapeById(eventOf(week).shapes[i]);
  startLevel(eventLevel(week, i), true, { week, i, shape });
}

// подсказка о бустерах: один раз, когда игрок дошёл до BOOSTERS.coachFrom (в админке не мешает прогону)
let coachSeen = IS_ADMIN || load(BOOSTERS.coachKey, false) === true;
function showCoach(on) {
  $('coach').hidden = !on;
  document.body.classList.toggle('coaching', on);
}
function closeCoach() {
  if ($('coach').hidden) return;
  showCoach(false);
  coachSeen = true;
  save(BOOSTERS.coachKey, true);
}

// ---------- уровень ----------
// daily — ежедневный уровень: прогресс и звёзды не меняет, своя награда
// ev — уровень недельного события { week, i, shape } (тогда и daily = true: прогресс тоже не трогаем)
// подсказка обучения: на ПК с мышью — «нажми», колесо мыши (tutorialMouse), на телефоне — «тапни», щипок
const MOUSE = typeof matchMedia === 'function' && matchMedia('(hover: hover) and (pointer: fine)').matches;
const tutorialText = (n) => (MOUSE && t('tutorialMouse')[n]) || t('tutorial')[n] || '';

function startLevel(n, daily = false, ev = null) {
  const { w, h, grid, mask, shape, tag, stones } = generate(n, ev ? ev.shape : null);
  Object.assign(st, {
    level: n,
    w,
    h,
    mask,
    stones,
    shape,
    tag,
    list: pieces(grid), // змейки на поле (чтобы не собирать их из сетки каждый кадр)
    winAt: 0, // когда показать окно победы (после финала с фигурой)
    finaleT0: 0, // начало финала — заливка силуэта (render.js)
    daily,
    ev,
    press: null,
    cam: { z: 1, ox: 0, oy: 0 },
    grid,
    lives: GAME.lives,
    mode: null, // 'erase' — следующий тап убирает стрелку ластиком
    erased: [],
    flyers: [],
    hint: null,
    over: false,
    loseAt: 0,
    shakeT0: -1e9,
    tutorial: tutorialText(n),
    bornT: performance.now(), // старт анимации появления
    touched: false, // был ли хоть один тап
    usedBoost: false, // для задания «без бустеров»
    usedLife: false, // +1 жизнь — уровень уже не «без ошибок»
  });
  st.full = st.list; // вся картинка — для финала
  st.bumps.clear();
  st.pops.clear();
  refreshTheme(); // тема «Авто»: неоновые уровни (THEME.auto)
  $('finale').hidden = true;
  closeOverlay();
  hideScreens();
  // портал: «игра идёт» сразу, как уровень на экране (CrazyGames меряет загрузку до gameplayStart; в меню — stop)
  portalGameplay(true);
  zoomButtons();
  $('toast').hidden = true;
  $('tutorial').textContent = st.tutorial;
  $('tutorial').hidden = !st.tutorial;
  showCoach(!coachSeen && n >= BOOSTERS.coachFrom);
  startTutorial(n, daily || IS_ADMIN);
  track('level_start', { level_name: ev ? 'event' : daily ? 'daily' : String(n), level: daily ? 0 : n });
  updateHud();
}

function updateHud() {
  $('level').textContent = st.ev ? t('eventLevel', st.ev.i + 1, EVENTS.levels) : st.daily ? t('daily') : t('level', st.level);
  $('hearts').innerHTML = Array.from(
    { length: GAME.lives },
    (_, i) => `<span class="heart${i < st.lives ? '' : ' empty'}">♥</span>`,
  ).join('');
  for (const k of BOOSTER_KINDS) {
    $('c-' + k).textContent = boost[k];
    $('b-' + k).classList.toggle('empty', boost[k] <= 0);
  }
  $('b-eraser').classList.toggle('active', st.mode === 'erase');
  $('stars-total').textContent = `★ ${totalStars()}`;
  // фигура и такт ритма: «Звезда · сложный»
  const info = [shapeName(st.shape), t('tags')[st.tag]].filter(Boolean).join(' · ');
  $('level-info').textContent = info;
  $('level-info').className = `level-info ${st.tag || ''}`;
  $('sound').textContent = vol.sfx > 0 || vol.music > 0 ? '🔊' : '🔇';
}

function showOverlay(title, sub, btn, action, stars = 0) {
  const token = ++overlayToken;
  $('ov-continue').hidden = true;
  $('ov-ad').hidden = true;
  $('ov-reward').hidden = true;
  $('ov-title').textContent = title;
  $('ov-sub').textContent = sub;
  $('ov-btn').textContent = btn;
  let used = false; // одно нажатие на окно: двойной тап (и тап во время рекламы) не запускает действие дважды
  $('ov-btn').onclick = () => {
    if (used) return;
    used = true;
    sfx.click();
    action();
  };
  const row = $('ov-stars');
  row.hidden = !stars;
  row.querySelectorAll('.star').forEach((el, i) => {
    el.classList.remove('on');
    if (i < stars) {
      setTimeout(() => {
        if (token !== overlayToken) return;
        el.classList.add('on');
        sfx.star(i);
      }, STARS.delayMs * (i + 1.5));
    }
  });
  $('overlay').hidden = false;
}

// скрыть оверлей и отменить его отложенные звёзды
function closeOverlay() {
  overlayToken++;
  $('confetti').innerHTML = '';
  $('overlay').hidden = true;
}

// ---------- действия ----------
// piece — змейка, по которой тапнули (любая её клетка)
function tap(piece) {
  unlock();
  if (st.over || !piece || st.bumps.has(piece.id)) return;
  st.touched = true;
  const now = performance.now();
  const locked = isLocked(st.grid, piece);
  const p = locked ? { blocked: true, free: 0 } : probePiece(st.grid, st.w, st.h, piece);
  st.pops.set(piece.id, now);
  // замок закрыт: стрелка дёргается на месте, ключ того же цвета подсвечивается
  if (locked) st.hint = { id: piece.lock.id, t0: now, key: true };

  if (!p.blocked) {
    removePiece(st.grid, piece);
    st.list = st.list.filter((q) => q !== piece);
    st.pops.delete(piece.id);
    // змейка целиком покидает поле, когда хвост проползёт free + len клеток
    const toEdge = p.free + piece.len;
    const speed = Math.max(ANIM.flySpeed, (toEdge * 1000) / ANIM.flyMaxMs);
    st.flyers.push({ piece, t0: now, toEdge, speed });
    if (st.hint && st.hint.id === piece.id) st.hint = null;
    tutorialFlew(piece);
    st.combo = now - st.comboT < SOUND.comboWindowMs ? st.combo + 1 : 0;
    st.comboT = now;
    sfx.fly(st.combo, piece.len);
    tasksOnEvent({ type: 'arrow', n: 1 });
    return;
  }

  sfx.bump();
  st.combo = 0;
  if (!locked) tutorialBlocked(st.level, st.daily);
  try {
    // до первого настоящего касания браузер блокирует вибрацию и пишет ошибку в консоль
    if (navigator.userActivation?.hasBeenActive !== false) navigator.vibrate?.(GAME.vibrateMs);
  } catch {
    /* вибрация недоступна */
  }

  // путь занят: стрелка доезжает до препятствия и возвращается
  const amount = p.free + ANIM.bumpTouch;
  const bump = { t0: now, amount, dur: ANIM.bumpMs + Math.min((p.free * 2 * 1000) / ANIM.bumpSpeed, ANIM.bumpMaxMs) };
  st.bumps.set(piece.id, bump);
  st.shakeT0 = now;
  // первые уровни (не ежедневный и не событие) учат без наказания — сердце не тратится
  if (st.daily || st.ev || st.level > GAME.freeMistakesUpTo) st.lives--;
  updateHud();
  if (st.lives <= 0) {
    st.over = true;
    portalGameplay(false);
    st.loseAt = now + bump.dur + 150;
    updateHud();
  }
}


function win() {
  st.over = true;
  portalGameplay(false);
  portalHappy();
  showCoach(false); // не мешает финалу; не видели до конца — покажется на следующем уровне
  setMode(null);
  const stars = Math.max(1, Math.min(3, st.lives));
  let prev = 0;
  st.evFinal = false;
  if (st.ev) {
    // событие: награда только за следующий по порядку уровень, за последний — большая
    // неделя сменилась посреди уровня — прогресс новой недели не трогаем, награды события нет
    if (st.ev.week === weekOf(dayIndex(new Date()))) {
      const r = eventWin(load(EVENTS.key, null), st.ev.week, st.ev.i);
      save(EVENTS.key, r.state);
      st.winGot = grantSet(boost, r.reward);
      st.evFinal = r.finished && st.ev.i === EVENTS.levels - 1;
    } else st.winGot = [];
    updateEventCard();
  } else if (st.daily) {
    // ежедневный: прогресс и звёзды не трогаем, награда — только за первое прохождение за день
    const first = !dailyDoneToday();
    st.winGot = first ? grantSet(boost, DAILY.reward) : [];
    if (first) {
      dailyDate = todayKey();
      save(DAILY.key, { date: dailyDate });
    }
  } else {
    if (st.level + 1 > progress && st.level < GAME.maxLevel) {
      progress = st.level + 1;
      save(GAME.storageKey, progress);
    }
    prev = Number(bestStars[st.level]) || 0;
    if (stars > prev) {
      bestStars[st.level] = stars;
      save(GAME.starsKey, bestStars);
    }
    // награда: бустеры за каждую новую звезду (сразу — даже если окно победы не дождутся)
    st.winGot = grantForStars(boost, Math.max(0, stars - prev));
  }
  saveBoost();
  updateHud();
  tasksOnEvent({ type: 'win', perfect: st.lives >= GAME.lives && !st.usedLife, daily: st.daily && !st.ev, usedBoost: !!st.usedBoost, tag: st.tag, stars: st.daily ? 0 : stars });
  sfx.win();
  // финал: картинка собирается заново целиком, над ней — название; окно победы — следом
  const name = shapeName(st.shape);
  if (name) {
    const now = performance.now();
    Object.assign(st, { list: st.full, bornT: now, finaleT0: now, cam: { z: 1, ox: 0, oy: 0 }, hint: null, press: null, tutorial: name });
    st.bumps.clear();
    st.pops.clear();
    zoomButtons();
    $('tutorial').hidden = true;
    $('finale').textContent = t('finale', name);
    $('finale').hidden = false;
    st.winAt = now + ANIM.finaleMs;
    st.winStars = { stars, prev };
  } else showWin(stars, prev);
}

function showWin(stars, prev) {
  $('finale').hidden = true;
  const sub = st.ev ? t(st.evFinal ? 'eventFinal' : 'eventWin') : st.daily ? t('dailyWin') : prev > stars ? t('record', '★'.repeat(prev)) : stars < 3 ? t('try3') : t('perfect');
  // после ежедневного «Дальше» ведёт к основному пути
  const doneLevel = st.level;
  track('level_end', { level_name: st.ev ? 'event' : st.daily ? 'daily' : String(doneLevel), level: st.daily ? 0 : doneLevel, success: 1, stars, used_boost: st.usedBoost ? 1 : 0 });
  // момент радости: иногда «Оцените игру» (с 15-го уровня, 3 ★), иначе — со 2-го дня один раз разрешение на уведомление
  if (!st.daily) maybeAskReview(doneLevel, stars).then((asked) => !asked && maybeAskNotify());
  showOverlay(t('starTitles')[stars], sub, t('next'), () => {
    // иногда реклама между уровнями (правила ADS в config, SPEC §8), потом следующий уровень
    // после уровня события — следующий уровень события, если он есть; после ежедневного — основной путь
    const wasEvWeek = st.ev ? st.ev.week : -1;
    const wasDaily = st.daily;
    const ev = currentEvent().s;
    const next = () => (wasEvWeek === ev.week && !ev.finished ? startEvent(ev.done) : startLevel(wasDaily ? progress : doneLevel + 1));
    // после показанной рекламы иногда (редко) — спецпредложение «навсегда без рекламы»; уровень — после закрытия окна
    const proceed = () =>
      betweenLevels(st.daily ? 0 : doneLevel)
        .catch(() => false)
        .then((shown) => {
          let offered = false;
          try {
            offered = shown && maybeOfferAfterAd(next);
          } catch {
            /* окно не открылось — просто дальше */
          }
          if (!offered) next(); // ровно один переход: либо сразу, либо после закрытия окна
        });
    // после неонового уровня «Авто» иногда — «неон на 24 часа» за рекламу / все оформления (вместо рекламы между уровнями)
    let neon = false;
    try {
      neon = maybeNeonOffer(next);
    } catch {
      /* окно не открылось — обычный путь */
    }
    if (!neon) proceed();
  }, stars);
  const icons = { hint: '🔍', eraser: '🧽', life: '♥' };
  const got = st.winGot || [];
  $('ov-reward').hidden = !got.length;
  $('ov-reward').textContent = got.length ? t('reward', got.map((k) => '+1 ' + icons[k]).join('  ')) : '';
  // удвоить награду за ролик (только в приложении, по желанию)
  if (got.length && adsReady()) {
    $('ov-ad').hidden = false;
    $('ov-ad').textContent = t('adDouble');
    $('ov-ad').onclick = async () => {
      $('ov-ad').hidden = true;
      if (!(await showRewarded())) return;
      const set = {};
      for (const k of got) set[k] = (set[k] || 0) + 1;
      const more = grantSet(boost, set);
      saveBoost();
      updateHud();
      sfx.hint();
      $('ov-reward').textContent = t('reward', [...got, ...more].map((k) => '+1 ' + icons[k]).join('  '));
    };
  }
  confetti(stars);
}

// конфетти поверх всего; кусочки — DOM-элементы с CSS-анимацией, удаляются сами
function confetti(stars) {
  const box = $('confetti');
  box.innerHTML = '';
  const colors = [...Object.values(COLORS.dir), COLORS.hint];
  const n = CONFETTI.perStar * stars;
  for (let i = 0; i < n; i++) {
    const el = document.createElement('i');
    const dur = CONFETTI.minMs + Math.random() * (CONFETTI.maxMs - CONFETTI.minMs);
    el.style.cssText =
      `left:${Math.random() * 100}vw;background:${colors[i % colors.length]};` +
      `--dx:${(Math.random() * 2 - 1) * CONFETTI.spreadVw}vw;--rot:${(Math.random() * 4 - 2) * 360}deg;` +
      `animation-duration:${dur}ms;animation-delay:${Math.random() * 300}ms`;
    el.addEventListener('animationend', () => el.remove());
    box.appendChild(el);
  }
}

function lose() {
  track('level_end', { level_name: st.ev ? 'event' : st.daily ? 'daily' : String(st.level), level: st.daily ? 0 : st.level, success: 0, stars: 0 });
  sfx.lose();
  setMode(null);
  showOverlay(t('loseTitle'), t('loseSub'), t('restart'), () => startLevel(st.level, st.daily, st.ev));
  // «Продолжить» за бустер-жизнь: игра идёт дальше с того же места
  if (boost.life > 0) {
    $('ov-continue').hidden = false;
    $('ov-continue').textContent = t('continueLife', boost.life - 1);
    $('ov-continue').onclick = () => {
      if (!spend(boost, 'life')) return;
      st.usedBoost = true;
      st.usedLife = true;
      saveBoost();
      sfx.hint();
      st.lives = 1;
      st.over = false;
      st.loseAt = 0;
      closeOverlay();
      updateHud();
    };
  }
  // «Продолжить» за ролик (только в приложении): +1 жизнь, как бустер, но бесплатно
  if (adsReady()) {
    $('ov-ad').hidden = false;
    $('ov-ad').textContent = t('adContinue');
    $('ov-ad').onclick = async () => {
      $('ov-ad').hidden = true; // пока идёт ролик — второй не запустить
      if (!(await showRewarded())) {
        $('ov-ad').hidden = false;
        return;
      }
      st.usedLife = true;
      sfx.hint();
      st.lives = 1;
      st.over = false;
      st.loseAt = 0;
      closeOverlay();
      updateHud();
    };
  }
}





// ---------- ввод, камера, бустеры (src/input.js, camera.js, boosters-ui.js) ----------
initCamera(st, canvas);
// порталам: «идёт игра» — с первого касания поля и до конца уровня (меню, победа, реклама — не игра)
canvas.addEventListener('pointerdown', () => !st.over && portalGameplay(true));
initInput(st, canvas, (p) => (st.mode === 'erase' ? erase(p) : tap(p)));
initBoostersUI({ st, boost, saveBoost, updateHud });
initTutorial(st);
if (IS_ADMIN) window.__offer = previewOffer; // админка: посмотреть окно спецпредложения на сайте
if (IS_ADMIN) window.__neonOffer = previewNeonOffer; // и окно «неон на 24 часа»
initStreakUI({ boost: () => boost, saveBoost, updateHud });
initTasksUI({ boost: () => boost, saveBoost, updateHud });
initEventsUI({ startEvent });
initAds().then(() => {
  if (!PORTAL) return;
  // язык игры = язык портала (Яндекс проверяет это на модерации); сменить вручную можно в игре
  const pl = langFor(portalLang()) || (portalLang() ? 'en' : '');
  if (pl && pl !== getLang()) {
    setLang(pl);
    applyLang();
  }
  portalReady();
});
initGrowth();
initAnalytics(getLang());
initShopUI({ grant: (set) => { grantSet(boost, set); saveBoost(); updateHud(); } });

$('restart').addEventListener('click', () => {
  unlock();
  sfx.click();
  startLevel(st.level, st.daily, st.ev);
});
// серая подложка под фигурой — можно убрать, останутся только линии
function updateBgButton() {
  $('bg-toggle').classList.toggle('off', !st.showBg);
  $('bg-toggle').setAttribute('aria-label', st.showBg ? t('bgHide') : t('bgShow'));
  $('bg-toggle').title = t('bgTitle');
}
updateBgButton();
$('bg-toggle').addEventListener('click', () => {
  unlock();
  sfx.click();
  st.showBg = !st.showBg;
  save(GAME.bgKey, st.showBg);
  updateBgButton();
});
// ---------- микшер ----------
function showMixer(on) {
  $('mixer').hidden = !on;
  if (on) {
    $('vol-music').value = Math.round(vol.music * 100);
    $('vol-sfx').value = Math.round(vol.sfx * 100);
  }
}
$('sound').addEventListener('click', () => {
  unlock();
  sfx.click();
  showMixer($('mixer').hidden);
});
$('vol-music').addEventListener('input', (e) => {
  vol.music = e.target.value / 100;
  applyVolume();
  if (vol.music > 0) startMusic();
  updateHud();
});
$('vol-sfx').addEventListener('input', (e) => {
  vol.sfx = e.target.value / 100;
  applyVolume();
  updateHud();
});
// отпустил ползунок звуков — короткий пример, чтобы услышать громкость
$('vol-sfx').addEventListener('change', () => sfx.fly(0, 3));
for (const id of ['vol-music', 'vol-sfx']) $(id).addEventListener('change', () => save(GAME.volKey, vol));
// тап мимо карточки закрывает микшер
document.addEventListener('pointerdown', (e) => {
  if (!$('mixer').hidden && !e.target.closest('#mixer, #sound')) showMixer(false);
}, true);

// ---------- цикл ----------
// отступы безопасной зоны: env() читается только из CSS, поэтому — через невидимый элемент
const safeProbe = document.createElement('div');
safeProbe.style.cssText = 'position:fixed;visibility:hidden;pointer-events:none;padding:var(--safe-t) 0 var(--safe-b)';
document.body.appendChild(safeProbe);
function readSafe() {
  const cs = getComputedStyle(safeProbe);
  safe.top = parseFloat(cs.paddingTop) || 0;
  safe.bottom = parseFloat(cs.paddingBottom) || 0;
  safe.wide = isWide(window.innerWidth, window.innerHeight);
  document.body.classList.toggle('wide', safe.wide);
}

function resize() {
  readSafe();
  if (st.cam) clampCam();
  const dpr = Math.min(window.devicePixelRatio || 1, IS_DEMO ? DEMO.maxDpr : 2);
  canvas.width = Math.round(window.innerWidth * dpr);
  canvas.height = Math.round(window.innerHeight * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  if (st.grid) zoomButtons();
}
window.addEventListener('resize', resize);
// iOS Safari не слушает user-scalable=no: щипок и двойной тап зумят страницу — гасим,
// щипок по полю обрабатывает сама игра (pointer-события)
for (const ev of ['gesturestart', 'gesturechange', 'gestureend']) document.addEventListener(ev, (e) => e.preventDefault(), { passive: false });
document.addEventListener('dblclick', (e) => e.preventDefault(), { passive: false });

// офлайн и «установить на главный экран»: service worker только в сборке (в dev мешал бы HMR)
if (import.meta.env.PROD && !__PORTAL__ && 'serviceWorker' in navigator) { // на порталах игра в чужом iframe — без офлайн-кэша
  window.addEventListener('load', () => navigator.serviceWorker.register(import.meta.env.BASE_URL + 'sw.js').catch(() => {}));
}
// перенос окна на монитор с другой плотностью пикселей не всегда даёт resize
function watchDpr() {
  try {
    const mq = matchMedia(`(resolution: ${window.devicePixelRatio || 1}dppx)`);
    mq.addEventListener('change', () => {
      resize();
      watchDpr();
    }, { once: true });
  } catch {
    /* старый браузер — хватит resize */
  }
}
watchDpr();

function tick(now) {
  // следующий кадр заказываем сразу: ошибка в одном кадре не должна останавливать игру
  requestAnimationFrame(tick);
  // убрать завершённые анимации
  st.flyers = st.flyers.filter(
    (f) => ((now - f.t0) / 1000) * f.speed < f.toEdge + ANIM.flyFadeCells || now - f.t0 < ANIM.puffMs,
  );
  for (const [i, b] of st.bumps) if (now - b.t0 > b.dur) st.bumps.delete(i);
  for (const [i, t] of st.pops) if (now - t > ANIM.popMs) st.pops.delete(i);
  if (st.hint && !st.hint.hold && now - st.hint.t0 > ANIM.hintShowMs) st.hint = null;
  tutorialFrame(now);
  st.erased = st.erased.filter((e) => now - e.t0 < BOOSTERS.eraseMs);

  if (!st.over && st.grid && st.flyers.length === 0 && st.grid.every((v) => !isPiece(v))) win();
  if (st.winAt && now >= st.winAt) {
    st.winAt = 0;
    showWin(st.winStars.stars, st.winStars.prev);
  }
  if (st.loseAt && now >= st.loseAt) {
    st.loseAt = 0;
    lose();
  }

  render(ctx, window.innerWidth, window.innerHeight, st, now);
}

// ---------- язык ----------
// буквы по графемам: у деванагари огласовки и нукта не отрываются от согласной
function graphemes(s) {
  if (typeof Intl !== 'undefined' && Intl.Segmenter) {
    return [...new Intl.Segmenter(undefined, { granularity: 'grapheme' }).segment(s)].map((g) => g.segment);
  }
  return [...s];
}
// «пузырчатое» слово логотипа: буквы разных цветов, выпрыгивают по очереди
function renderWords() {
  const colors = [...Object.values(COLORS.dir), COLORS.hint];
  const word = graphemes(t('title'));
  document.querySelectorAll('[data-word]').forEach((el) => {
    el.style.setProperty('--wk', Math.min(1, 10 / word.length)); // «Arrows Escape» (13) не вылезает за край узкого телефона
    el.innerHTML = word
      .map((ch, i) => `<span style="color:${colors[i % colors.length]};animation-delay:${i * 0.07}s, ${i * 0.15}s">${ch}</span>`)
      .join('');
  });
}
// плитки логотипа: жирная белая стрелка (символы ↑→↓← в системных шрифтах слишком тонкие)
const ARROW_SVG = (rot) =>
  `<svg viewBox="0 0 24 24" width="62%" height="62%" style="transform:rotate(${rot}deg)"><path d="M12 3 L21 12 L15.5 12 L15.5 21 L8.5 21 L8.5 12 L3 12 Z" fill="#fff" stroke="#fff" stroke-width="2" stroke-linejoin="round"/></svg>`;
document.querySelectorAll('.tile').forEach((el) => {
  const rot = { t1: 0, t2: 90, t3: 180, t4: 270 }[[...el.classList].find((c) => /^t\d$/.test(c))];
  el.innerHTML = ARROW_SVG(rot);
});

function applyLang() {
  applyStatic();
  renderWords();
  $('lang').textContent = getLang().toUpperCase();
  st.tutorial = tutorialText(st.level);
  $('tutorial').textContent = st.tutorial;
  $('tutorial').hidden = !st.tutorial;
  updateHud();
  updateBgButton();
  if (!$('menu').hidden) showMenu();
  if (!$('levels').hidden) showLevels();
}
// выбор языка (п. 12.9): список всех языков, свой — отмечен
$('lang').addEventListener('click', () => {
  unlock();
  sfx.click();
  const box = $('langs-list');
  box.innerHTML = LANGS.map((l) => `<button class="look${l === getLang() ? ' on' : ''}" data-lang="${l}"><span class="look-name">${langName(l)}</span></button>`).join('');
  $('langs').hidden = false;
});
$('langs-list').addEventListener('click', (e) => {
  const b = e.target.closest('[data-lang]');
  if (!b) return;
  sfx.click();
  setLang(b.dataset.lang);
  $('langs').hidden = true;
  applyLang();
});
$('langs-close').addEventListener('click', () => {
  sfx.click();
  $('langs').hidden = true;
});

// ---------- заставка ----------
// на фоне — настоящие уровни-фигуры (мелко и полупрозрачно), полоса загрузки, тап — пропустить
function splashArt() {
  const box = $('splash-art');
  const spots = SPLASH.art;
  spots.forEach(([n, left, top, width, rot], i) => {
    const g = generate(n);
    const cv = document.createElement('canvas');
    cv.width = 390;
    cv.height = 812;
    cv.style.cssText = `left:${left}%;top:${top}%;width:${width}%;rotate:${rot}deg;animation-delay:${-i * 1.7}s`;
    const s = { grid: g.grid, w: g.w, h: g.h, mask: g.mask, stones: g.stones, list: pieces(g.grid), level: 'splash' + n, bumps: new Map(), pops: new Map(),
      flyers: [], hint: null, press: null, shakeT0: -1e9, bornT: -1e9, tutorial: '', showBg: false, transparent: true, cam: null };
    render(cv.getContext('2d'), 390, 812, s, performance.now());
    box.appendChild(cv);
  });
}
function runSplash() {
  const el = $('splash');
  setTimeout(splashArt, 0); // после первого кадра — заставка видна сразу
  const t0 = performance.now();
  let done = false;
  const finish = () => {
    if (done) return;
    done = true;
    el.classList.add('hide');
    setTimeout(() => (el.hidden = true), SPLASH.fadeMs);
  };
  const step = () => {
    if (done) return;
    const k = Math.min(1, (performance.now() - t0) / SPLASH.ms);
    $('loader-fill').style.width = `${Math.round(k * 100)}%`;
    if (k < 1) requestAnimationFrame(step);
    else setTimeout(finish, 150);
  };
  requestAnimationFrame(step);
  el.addEventListener('click', () => {
    unlock();
    finish();
  });
}

resize();
if (IS_DEMO) {
  startLevel(1); // пустое состояние ломает кадр, пока грузится demo.js
  applyLang();
  $('splash').hidden = true;
  import('./demo.js').then((m) => m.initDemo({ st, startLevel, tap }));
} else if (IS_ADMIN) {
  startLevel(1);
  applyLang();
  $('splash').hidden = true;
  import('./admin.js').then((m) => m.initAdmin({ st, startLevel, tap, findFree, analyze, errorCount: () => jsErrors }));
} else {
  startLevel(progress);
  if (!isNewbie()) showMenu(); // новичок — сразу в уровень (MENU.newbieLevels)
  applyLang();
  runSplash();
}
requestAnimationFrame(tick);

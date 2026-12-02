// Экраны и настройки вида: меню, выбор уровня, альбом, тема (светлая / неон за ★), режим для дальтоников.
import { MENU, COLORS, THEMES, THEME, COLORBLIND, SKINS, COLLECTIONS, SHOP } from './config.js';
import { collectionsStatus, claimCollection } from './collections.js';
import { grantSet } from './boosters.js';
import { t, shapeName } from './i18n.js';
import { sfx, unlock } from './sound.js';
import { shapeFor } from './level.js';
import { drawSilhouette } from './render.js';
import { IS_ADMIN, $, load, save } from './store.js';
import { toast, setMode } from './boosters-ui.js';
import { maybeShowStreak } from './streak-ui.js';
import { updateTasksButton } from './tasks-ui.js';
import { updateEventCard } from './events-ui.js';
import { portalGameplay } from './portal.js';

// всё, что принадлежит main.js: состояние, прогресс, запуск уровней (progress и звёзды — через функции, они меняются)
let st, startLevel, startDaily, closeOverlay, closeCoach, dailyDoneToday, totalStars, boost, saveBoost, updateHud;
let progress = () => 1;
let bestStars = () => ({});

// ---------- оформление: тема, скин стрелок, режим для дальтоников (п. 12.3) ----------
// theme — выбор игрока ('auto' по умолчанию: светлая, а уровни из THEME.auto — неоновые); applied — тема на экране
let theme = 'auto';
let applied = THEME.auto.base;
let skin = 'normal';
let colorblind = false;
// неон на 24 часа за рекламу (спецпредложение после неонового уровня)
const trialOn = () => Number(load(THEME.trialKey, 0)) > Date.now();
const isOpen = (item) =>
  IS_ADMIN || item.id === 'auto' || (item.id === THEME.auto.on && trialOn()) || load(SHOP.allLooksKey, false) === true || totalStars() >= item.stars;
const themeItem = (id) => THEME.list.find((x) => x.id === id);
const skinItem = (id) => SKINS.list.find((x) => x.id === id);
export const autoNeonLevel = (n, tag) => THEME.auto.levels.includes(n) || THEME.auto.tags.includes(tag);
function effectiveTheme() {
  if (theme !== 'auto') return theme;
  if (trialOn()) return THEME.auto.on;
  return st && autoNeonLevel(st.level, st.tag) ? THEME.auto.on : THEME.auto.base;
}
// main.js — при старте уровня: в «Авто» тема зависит от уровня
export const refreshTheme = () => applyTheme(effectiveTheme());
// сейчас неоновый уровень «Авто», а неон у игрока не открыт — можно предложить
export const neonOfferable = () => theme === 'auto' && applied === THEME.auto.on && !isOpen(themeItem(THEME.auto.on));
export function startNeonTrial() {
  save(THEME.trialKey, Date.now() + THEME.trialHours * 3600e3);
  updateThemeButton();
}
function loadTheme() {
  const th = themeItem(load(THEME.key, 'auto'));
  theme = th && isOpen(th) ? th.id : 'auto';
  const sk = skinItem(load(SKINS.key, 'normal'));
  skin = sk && isOpen(sk) ? sk.id : 'normal';
  colorblind = load(COLORBLIND.key, false) === true;
}
export function applyTheme(name) {
  applied = name;
  const th = THEMES[name];
  Object.assign(COLORS, th, { snake: [...th.snake] });
  COLORS.patterns = colorblind;
  if (colorblind && !th.dark) COLORS.snake = [...COLORBLIND.palette];
  const sk = skinItem(skin) || SKINS.list[0];
  COLORS.lineScale = sk.width;
  COLORS.hollow = sk.hollow;
  document.documentElement.classList.toggle('cb', colorblind);
  // тёмные темы делят тёмное оформление интерфейса (CSS html[data-theme="neon"])
  document.documentElement.dataset.theme = th.dark ? 'neon' : 'light';
  document.documentElement.dataset.look = name;
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', COLORS.bg);
}
// export — магазин обновляет счётчик «N/8» сразу после покупки «Всё оформление»
export function updateThemeButton() {
  const all = [...THEME.list, ...SKINS.list];
  $('theme-note').textContent = `${all.filter(isOpen).length}/${all.length}`;
}
// превью темы: фон и три линии её цветов; скина — линия выбранной толщины
function looksCard(kind, item) {
  const open = isOpen(item);
  const sel = kind === 'theme' ? theme === item.id : skin === item.id;
  const auto = kind === 'theme' && item.id === 'auto';
  const b = document.createElement('button');
  b.className = 'look' + (sel ? ' on' : '') + (open ? '' : ' locked');
  b.dataset.kind = kind;
  b.dataset.id = item.id;
  // «Авто» — превью пополам: светлая и неоновая
  const th = auto ? THEMES[THEME.auto.base] : kind === 'theme' ? THEMES[item.id] : THEMES[applied];
  const on = THEMES[THEME.auto.on];
  const cols = auto ? [th.snake[0], on.snake[1], th.snake[2]] : th.snake.slice(0, 3);
  const sk = kind === 'skin' ? item : skinItem(skin);
  const w = 6 * sk.width;
  const lines = cols
    .map((c, i) => `<line x1="10" y1="${12 + i * 12}" x2="70" y2="${12 + i * 12}" stroke="${c}" stroke-width="${w}" stroke-linecap="round"/>` +
      (sk.hollow ? `<line x1="10" y1="${12 + i * 12}" x2="70" y2="${12 + i * 12}" stroke="${th.bg}" stroke-width="${w * sk.hollow}" stroke-linecap="round"/>` : ''))
    .join('');
  const bg = auto ? `linear-gradient(90deg, ${th.bg} 50%, ${on.bg} 50%)` : th.bg;
  b.innerHTML = `<svg viewBox="0 0 80 48" class="look-prev" style="background:${bg}">${lines}</svg>
    <span class="look-name">${t((kind === 'theme' ? 'theme_' : 'skin_') + item.id)}</span>
    <span class="look-note">${sel ? '✓' : open ? '' : '🔒 ' + item.stars + ' ★'}</span>`;
  return b;
}
function renderLooks() {
  $('looks-stars').textContent = `★ ${totalStars()}`;
  const th = $('looks-themes');
  th.innerHTML = '';
  THEME.list.forEach((x) => th.appendChild(looksCard('theme', x)));
  const sk = $('looks-skins');
  sk.innerHTML = '';
  SKINS.list.forEach((x) => sk.appendChild(looksCard('skin', x)));
  $('looks-cb').classList.toggle('on', colorblind);
}

// ---------- экраны ----------
export function hideScreens() {
  $('menu').hidden = true;
  $('levels').hidden = true;
  $('album').hidden = true;
}

export const isNewbie = () => !IS_ADMIN && progress() <= MENU.newbieLevels;

export function showMenu() {
  portalGameplay(false); // в меню игра не идёт (портал)
  st.loseAt = 0; // поражение не должно всплыть поверх меню
  st.winAt = 0; // и окно победы после финала
  $('finale').hidden = true;
  setMode(null);
  $('menu-stars').textContent = totalStars() ? `★ ${totalStars()}` : '';
  closeOverlay(); // после победы/поражения «Играть» всё равно начинает уровень заново
  $('play-level').textContent = t('playLevel', st.over || st.daily ? progress() : st.level);
  $('daily-note').textContent = dailyDoneToday() ? '✓' : t('dailyNew');
  $('open-daily').classList.toggle('ready', !dailyDoneToday());
  updateThemeButton();
  const newbie = isNewbie();
  $('menu').classList.toggle('newbie', newbie);
  maybeShowStreak(!newbie);
  updateTasksButton();
  updateEventCard();
  updateAlbumTile();
  $('levels').hidden = true;
  $('album').hidden = true;
  $('menu').hidden = false;
}

// Альбом: узнаваемые фигуры и достопримечательности по порядку уровней (без абстрактных и прямоугольников).
// Список фигур не меняется — считается один раз; открыта фигура, если её уровень пройден.
let albumList = null;
function albumEntries() {
  if (albumList) return albumList;
  const seen = new Set();
  albumList = [];
  for (let n = 1; n <= MENU.albumLevels; n++) {
    const shape = shapeFor(n);
    if (!shape.name || shape.id.startsWith('abs') || seen.has(shape.id)) continue;
    seen.add(shape.id);
    albumList.push({ n, shape });
  }
  return albumList;
}
const REWARD_ICONS = { hint: '🔍', eraser: '🧽', life: '♥' };
const rewardText = (r) => Object.entries(r).map(([k, n]) => `${REWARD_ICONS[k]}${n > 1 ? '×' + n : ''}`).join(' ');
const albumOpen = (e) => e.n < progress() || Number(bestStars()[e.n]) > 0 || (IS_ADMIN && e.n <= progress());
const openShapes = () => new Set(albumEntries().filter(albumOpen).map((e) => e.shape.id));
// точка на плитке «Альбом»: есть собранный, но не забранный набор
export function updateAlbumTile() {
  const ready = collectionsStatus(openShapes(), load(COLLECTIONS.key, null)).some((c) => c.done && !c.claimed);
  $('open-album').classList.toggle('ready', ready);
  $('open-album').querySelector('.mt-n').textContent = ready ? t('tasksNoteReady') : '';
}
// Альбом по коллекциям (п. 12.4): заголовок набора с прогрессом и наградой, под ним его фигуры
function showAlbum() {
  const colors = Object.values(COLORS.snake);
  const entries = albumEntries().map((e) => ({ ...e, open: albumOpen(e) }));
  const status = collectionsStatus(new Set(entries.filter((e) => e.open).map((e) => e.shape.id)), load(COLLECTIONS.key, null));
  const inSets = new Set(COLLECTIONS.list.flatMap((c) => c.shapes));
  const sections = status.map((c) => ({ c, items: entries.filter((e) => c.shapes.includes(e.shape.id)) }));
  const rest = entries.filter((e) => !inSets.has(e.shape.id));
  if (rest.length) sections.push({ c: null, items: rest });
  const grid = $('album-grid');
  grid.innerHTML = '';
  let k = 0;
  for (const { c, items } of sections) {
    const head = document.createElement('div');
    head.className = 'alb-head' + (c && c.done && !c.claimed ? ' ready' : '');
    if (c) {
      const right = c.claimed
        ? '<span class="alb-ok">✓</span>'
        : c.done
          ? `<button class="btn alb-claim" data-coll="${c.id}">${t('streakClaim')} ${rewardText(c.reward)}</button>`
          : `<span class="alb-rw">${rewardText(c.reward)}</span>`;
      head.innerHTML = `<span class="alb-hi">${c.icon}</span><span class="alb-ht"><b>${t('coll_' + c.id)}</b><small>${c.have} / ${c.total}</small></span>${right}`;
    } else head.innerHTML = `<span class="alb-ht"><b>${t('collRest')}</b></span>`;
    grid.appendChild(head);
    for (const e of items) {
      const btn = document.createElement('button');
      btn.className = e.open ? 'alb' : 'alb locked';
      if (e.open) btn.dataset.n = e.n;
      else btn.disabled = true;
      const cv = document.createElement('canvas');
      drawSilhouette(cv, e.shape, e.open ? colors[k % colors.length] : COLORS.albumLocked, MENU.albumThumb, MENU.albumCells);
      k++;
      const name = document.createElement('span');
      name.className = 'alb-name';
      name.textContent = e.open ? shapeName(e.shape) : t('albumLevel', e.n);
      btn.setAttribute('aria-label', e.open ? shapeName(e.shape) : t('levelLocked', e.n));
      btn.append(cv, name);
      grid.appendChild(btn);
    }
  }
  $('album-count').textContent = `${entries.filter((e) => e.open).length} / ${entries.length}`;
  $('menu').hidden = true;
  $('album').hidden = false;
  $('album').scrollTop = 0;
}

export function showLevels() {
  const count = Math.max(MENU.levelsMin, Math.ceil(progress() / MENU.levelsStep) * MENU.levelsStep);
  const cells = [];
  for (let n = 1; n <= count; n++) {
    if (n > progress()) {
      cells.push(`<button class="lvl locked" disabled aria-label="${t('levelLocked', n)}"><span class="lvl-n">${n}</span><span class="lvl-s">🔒</span></button>`);
      continue;
    }
    const s = Math.min(3, Number(bestStars()[n]) || 0);
    const starsHtml = `<b>${'★'.repeat(s)}</b>${'★'.repeat(3 - s)}`;
    const cur = n === progress() && !s; // ещё не пройден — вместо пустых звёзд «играть»
    const cls = cur ? 'lvl current' : 'lvl';
    const under = cur ? '▶' : starsHtml;
    cells.push(`<button class="${cls}" data-n="${n}" aria-label="${t('level', n)}"><span class="lvl-n">${n}</span><span class="lvl-s">${under}</span></button>`);
  }
  $('levels-grid').innerHTML = cells.join('');
  $('levels-stars').textContent = `★ ${totalStars()}`;
  $('menu').hidden = true;
  $('levels').hidden = false;
  $('levels').querySelector('.lvl.current')?.scrollIntoView({ block: 'center' });
}

export function initScreens(api) {
  ({ st, startLevel, startDaily, closeOverlay, closeCoach, dailyDoneToday, totalStars, progress, bestStars, boost, saveBoost, updateHud } = api);
  loadTheme();
  refreshTheme();

  $('theme-btn').addEventListener('click', () => {
    unlock();
    sfx.click();
    renderLooks();
    $('looks').hidden = false;
  });
  $('looks-close').addEventListener('click', () => {
    sfx.click();
    $('looks').hidden = true;
  });
  $('looks').addEventListener('click', (e) => {
    const b = e.target.closest('.look');
    if (!b) return;
    unlock();
    const list = b.dataset.kind === 'theme' ? THEME.list : SKINS.list;
    const item = list.find((x) => x.id === b.dataset.id);
    if (!isOpen(item)) return toast(t('looksLocked', item.stars));
    sfx.click();
    if (b.dataset.kind === 'theme') {
      theme = item.id;
      save(THEME.key, theme);
    } else {
      skin = item.id;
      save(SKINS.key, skin);
    }
    refreshTheme();
    renderLooks();
    updateThemeButton();
  });
  $('looks-cb').addEventListener('click', () => $('cb').click());

  $('cb').addEventListener('click', () => {
    unlock();
    sfx.click();
    colorblind = !colorblind;
    save(COLORBLIND.key, colorblind);
    applyTheme(applied);
    if (!$('looks').hidden) renderLooks();
    toast(t(colorblind ? 'cbOn' : 'cbOff'));
  });


  $('play').addEventListener('click', () => {
    unlock();
    sfx.click();
    // начатый и не завершённый уровень (в т.ч. переигровка старого) продолжается; ежедневный — нет
    if (!st.over && !st.daily) {
      hideScreens();
      if (!st.touched) st.bornT = performance.now(); // поле ещё не трогали — пусть появится красиво
    }
    else startLevel(progress());
  });
  $('open-levels').addEventListener('click', () => {
    unlock();
    sfx.click();
    showLevels();
  });
  $('coach-ok').addEventListener('click', () => {
    sfx.click();
    closeCoach();
  });
  document.querySelector('.hud-bottom').addEventListener('click', (e) => {
    if (e.target.closest('.boost:not(.boost-ghost)')) closeCoach(); // «Заново» не считается
  }, true);
  $('open-daily').addEventListener('click', () => {
    unlock();
    sfx.click();
    startDaily();
  });
  $('open-album').addEventListener('click', () => {
    unlock();
    sfx.click();
    showAlbum();
  });
  $('album-back').addEventListener('click', () => {
    sfx.click();
    showMenu();
  });
  $('album-grid').addEventListener('click', (e) => {
    const cb = e.target.closest('[data-coll]');
    if (cb) {
      unlock();
      const { state, reward } = claimCollection(openShapes(), load(COLLECTIONS.key, null), cb.dataset.coll);
      save(COLLECTIONS.key, state);
      grantSet(boost(), reward);
      saveBoost();
      updateHud();
      sfx.hint();
      toast(t('reward', rewardText(reward)));
      const y = $('album').scrollTop;
      showAlbum();
      $('album').scrollTop = y;
      return;
    }
    const btn = e.target.closest('.alb[data-n]');
    if (!btn) return;
    unlock();
    sfx.click();
    startLevel(Number(btn.dataset.n));
  });
  $('levels-back').addEventListener('click', () => {
    sfx.click();
    showMenu();
  });
  $('levels-grid').addEventListener('click', (e) => {
    const btn = e.target.closest('.lvl[data-n]');
    if (!btn) return;
    unlock();
    sfx.click();
    startLevel(Number(btn.dataset.n));
  });
  $('ov-menu').addEventListener('click', () => {
    sfx.click();
    showMenu();
  });
  $('to-menu').addEventListener('click', () => {
    unlock();
    sfx.click();
    portalGameplay(false);
    showMenu();
  });
}

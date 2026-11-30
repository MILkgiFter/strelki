// Веб-порталы (Яндекс Игры, CrazyGames): их SDK, реклама и обязательные вызовы. Сборка выбирает портал
// через __PORTAL__ (vite.config.js: `npm run build:yandex` / `build:crazy`); в обычной сборке и в приложении — ''.
// Ошибки SDK никогда не ломают игру: SDK не загрузился — просто нет рекламы.
import { PORTAL as P } from './config.js';
import { pauseForAd } from './sound.js';

export const PORTAL = typeof __PORTAL__ === 'string' ? __PORTAL__ : '';
let sdk = null; // ysdk (Яндекс) или window.CrazyGames.SDK
let playing = false;

function loadScript(src) {
  return new Promise((ok, fail) => {
    const s = document.createElement('script');
    s.src = src;
    s.async = true;
    s.onload = ok;
    s.onerror = fail;
    document.head.appendChild(s);
  });
}

// true — SDK готов, реклама доступна. Один раз: повторный вызов возвращает тот же результат (boot.js и ads.js)
let started = null;
export function initPortal() {
  if (!started) started = start();
  return started;
}
async function start() {
  if (!PORTAL) return false;
  // порталы требуют: никакого меню браузера по долгому нажатию / правой кнопке поверх игры
  document.addEventListener('contextmenu', (e) => e.preventDefault());
  try {
    if (PORTAL === 'yandex') {
      await loadScript(P.yandexSdk);
      sdk = await window.YaGames.init();
      // портал ставит игру на паузу (свернули, открыли меню) — звук молчит
      sdk.on?.('game_api_pause', () => pauseForAd(true));
      sdk.on?.('game_api_resume', () => pauseForAd(false));
    } else if (PORTAL === 'crazy') {
      await loadScript(P.crazySdk);
      sdk = window.CrazyGames.SDK;
      await sdk.init();
    }
    return !!sdk;
  } catch {
    sdk = null;
    return false;
  }
}

// CrazyGames: прогресс — через их модуль Data (SDK.data, тот же интерфейс, что у localStorage), иначе он
// не переносится между устройствами и может стираться. Все модули игры пишут в localStorage напрямую, поэтому
// перенаправляем только ключи игры (strelki.*) — до загрузки игры (src/boot.js). Свои ключи SDK хранит
// в том же localStorage — их не трогаем, иначе запись SDK уходила бы сама в себя. SDK нет — обычный localStorage.
const OUR = (k) => typeof k === 'string' && k.startsWith('strelki.');
export function useCrazyData() {
  const data = PORTAL === 'crazy' ? sdk?.data : null;
  if (!data || typeof localStorage === 'undefined') return false;
  const P = Storage.prototype;
  const orig = { get: P.getItem, set: P.setItem, del: P.removeItem };
  const ours = (s, k) => s === localStorage && OUR(k);
  P.getItem = function (k) {
    return ours(this, k) ? data.getItem(k) : orig.get.call(this, k);
  };
  P.setItem = function (k, v) {
    return ours(this, k) ? data.setItem(k, String(v)) : orig.set.call(this, k, v);
  };
  P.removeItem = function (k) {
    return ours(this, k) ? data.removeItem(k) : orig.del.call(this, k);
  };
  return true;
}

// язык портала (код ISO 639-1) или '' — если портал его не сообщает
export function portalLang() {
  try {
    if (PORTAL === 'yandex') return sdk?.environment?.i18n?.lang || '';
  } catch {
    /* нет — язык по браузеру */
  }
  return '';
}

// игра загрузилась и готова к игре (Яндекс: LoadingAPI.ready; CrazyGames: loadingStop)
export function portalReady() {
  try {
    if (PORTAL === 'yandex') sdk?.features?.LoadingAPI?.ready();
    else if (PORTAL === 'crazy') sdk?.game?.loadingStop?.();
  } catch {
    /* не страшно */
  }
}

// начало и конец активной игры (уровень идёт / меню, экран победы, реклама)
export function portalGameplay(on) {
  if (!sdk || on === playing) return;
  playing = on;
  try {
    if (PORTAL === 'yandex') on ? sdk.features?.GameplayAPI?.start() : sdk.features?.GameplayAPI?.stop();
    else if (PORTAL === 'crazy') on ? sdk.game.gameplayStart() : sdk.game.gameplayStop();
  } catch {
    /* не страшно */
  }
}

// уровень пройден — «момент радости» (CrazyGames happytime; у Яндекса аналога нет)
export function portalHappy() {
  try {
    if (PORTAL === 'crazy') sdk?.game?.happytime?.();
  } catch {
    /* не страшно */
  }
}

// полноэкранная реклама между уровнями; true — была показана
export function portalInterstitial() {
  if (!sdk) return Promise.resolve(false);
  const was = playing;
  portalGameplay(false);
  return new Promise((done) => {
    let shown = false;
    const finish = () => {
      pauseForAd(false);
      if (was) portalGameplay(true);
      done(shown);
    };
    try {
      if (PORTAL === 'yandex') {
        sdk.adv.showFullscreenAdv({
          callbacks: {
            onOpen: () => {
              shown = true;
              pauseForAd(true);
            },
            onClose: (wasShown) => {
              shown = shown || !!wasShown;
              finish();
            },
            onError: () => finish(),
          },
        });
      } else {
        sdk.ad.requestAd('midgame', {
          adStarted: () => {
            shown = true;
            pauseForAd(true);
          },
          adFinished: finish,
          adError: finish,
        });
      }
    } catch {
      finish();
    }
  });
}

// реклама за награду; true — досмотрена, награду выдать
export function portalRewarded() {
  if (!sdk) return Promise.resolve(false);
  const was = playing;
  portalGameplay(false);
  return new Promise((done) => {
    let earned = false;
    let ended = false;
    const finish = () => {
      if (ended) return;
      ended = true;
      pauseForAd(false);
      if (was) portalGameplay(true);
      done(earned);
    };
    try {
      if (PORTAL === 'yandex') {
        sdk.adv.showRewardedVideo({
          callbacks: {
            onOpen: () => pauseForAd(true),
            onRewarded: () => (earned = true),
            onClose: finish,
            onError: finish,
          },
        });
      } else {
        sdk.ad.requestAd('rewarded', {
          adStarted: () => pauseForAd(true),
          adFinished: () => {
            earned = true; // у CrazyGames «досмотрел» = adFinished
            finish();
          },
          adError: finish,
        });
      }
    } catch {
      finish();
    }
  });
}

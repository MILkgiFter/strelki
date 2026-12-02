// Окно спецпредложения (этап 13): после рекламы между уровнями, редко (правила — offer.js и OFFER в config).
// Без давления: никаких таймеров «осталось 5 минут», крупная кнопка покупки и заметная «Не сейчас».
import { OFFER, THEME } from './config.js';
import { t } from './i18n.js';
import { sfx, unlock } from './sound.js';
import { $, load, save } from './store.js';
import { shouldOffer, offerShown, offerDeclined } from './offer.js';
import { adStats, noAdsBought, adsReady, showRewarded } from './ads.js';
import { neonOfferable, startNeonTrial } from './screens.js';
import { toast } from './boosters-ui.js';
import { shopReady, shopItems, buy } from './shop.js';
import { track } from './analytics.js';

// цена товара из стора; '' — стор недоступен или товар уже куплен
function priceOf(id) {
  if (!shopReady()) return '';
  const x = shopItems().find((p) => p.id === id);
  return x && !x.owned && x.available ? x.price : '';
}

function open(price, onClose) {
  $('offer-price').textContent = price;
  $('offer').hidden = false;
  sfx.hint();
  track('offer_shown', { product: OFFER.product });
  let closed = false;
  const close = () => {
    if (closed) return false;
    closed = true;
    $('offer').hidden = true;
    return true;
  };
  $('offer-buy').onclick = () => {
    if (!close()) return;
    unlock();
    sfx.click();
    // согласие купить — отказы обнуляются; следующий уровень — после окна оплаты Google Play
    save(OFFER.key, { ...(load(OFFER.key, null) || {}), declines: 0 });
    track('offer_click', { product: OFFER.product });
    Promise.resolve(buy(OFFER.product))
      .catch(() => {})
      .finally(() => onClose?.());
  };
  $('offer-no').onclick = () => {
    if (!close()) return;
    sfx.click();
    save(OFFER.key, offerDeclined(load(OFFER.key, null)));
    track('offer_decline', { product: OFFER.product });
    onClose?.();
  };
}

// после показанной рекламы между уровнями: может быть, предложить «Стартовый набор» (навсегда без рекламы)
export function maybeOfferAfterAd(onClose) {
  const state = load(OFFER.key, null);
  const price = priceOf(OFFER.product);
  if (!price || !shouldOffer(state, Date.now(), adStats().total, noAdsBought())) return false;
  open(price, onClose);
  save(OFFER.key, offerShown(state, Date.now())); // засчитываем только реально открытое окно
  return true;
}

// для админки и проверки вида окна на сайте (без стора — цена-заглушка)
export function previewOffer() {
  open(priceOf(OFFER.product) || '$1.99');
}

// окно «закончился бустер»: кроме ролика за +1 — пак бустеров, если стор доступен (контекстно, без отдельного окна)
export function boosterPackButton() {
  const price = priceOf('boosters_small');
  const b = $('adoffer-buy');
  b.hidden = !price;
  if (!price) return;
  b.textContent = t('offerPack', price);
  b.onclick = () => {
    unlock();
    sfx.click();
    $('adoffer').hidden = true;
    buy('boosters_small');
  };
}

// После победы на неоновом уровне «Авто» (неон ещё не открыт): «▶ Неон на 24 часа» за рекламу и, в приложении,
// «Все оформления навсегда» (all_looks). Окно «закончился бустер» (#adoffer) используется заново.
// Каждая THEME.offerEveryNth такая победа, не чаще раза в день. true — окно открыто, onClose вызовется один раз.
export function maybeNeonOffer(onClose) {
  if (!neonOfferable()) return false;
  const watch = adsReady();
  const price = priceOf('all_looks');
  if (!watch && !price) return false;
  const day = Math.floor(Date.now() / 864e5);
  const s = load(THEME.offerKey, null) || { wins: 0, day: -1 };
  s.wins = (s.wins || 0) + 1;
  const due = s.wins % THEME.offerEveryNth === 0 && s.day !== day;
  if (due) s.day = day;
  save(THEME.offerKey, s);
  if (!due) return false;
  openNeonOffer(watch, price, onClose);
  return true;
}

// для админки: посмотреть окно без условий (на сайте нет рекламы и цен — обе кнопки видны для вида)
export function previewNeonOffer() {
  openNeonOffer(true, priceOf('all_looks') || '$1.99', null);
}

function openNeonOffer(watch, price, onClose) {
  track('neon_offer', { action: 'shown' });
  $('adoffer-title').textContent = t('neonOfferTitle');
  const w = $('adoffer-watch');
  w.hidden = !watch;
  w.textContent = t('neonOfferWatch');
  const b = $('adoffer-buy');
  b.hidden = !price;
  b.textContent = price ? t('neonOfferBuy', price) : '';
  $('adoffer').hidden = false;
  sfx.hint();
  let closed = false;
  const close = (action) => {
    if (closed) return false;
    closed = true;
    $('adoffer').hidden = true;
    w.textContent = t('adWatch'); // окно снова «бустер за ролик»
    track('neon_offer', { action });
    return true;
  };
  w.onclick = async () => {
    if (!close('watch')) return;
    unlock();
    if (await showRewarded()) {
      startNeonTrial();
      toast(t('neonTrialOn'));
    }
    onClose?.();
  };
  b.onclick = () => {
    if (!close('buy')) return;
    unlock();
    sfx.click();
    Promise.resolve(buy('all_looks'))
      .catch(() => {})
      .finally(() => onClose?.());
  };
  $('adoffer-no').onclick = () => {
    if (!close('no')) return;
    sfx.click();
    onClose?.();
  };
}

# Веб-порталы: Яндекс Игры и CrazyGames

Сборка и архивы: `python -I tools/pack-portals.py` → `store/portals/strelki-yandex.zip`, `strelki-crazygames.zip`.
Материалы: `python -I tools/make-portal-art.py` (нужен `npx vite preview --mode crazy --port 4174`) → `store/portals/ru|en/…`, видео `store/portals/video-16x9.mp4`, `video-2x3.mp4`.
Код: `src/portal.js` (SDK, реклама, gameplay start/stop, язык), `vite.config.js` (`--mode yandex|crazy`, нативные плагины → `src/native-stub.js`).

Что сделано под требования: реклама только через SDK портала (AdMob, Firebase и их ID в архив не попадают); звук молчит во время рекламы и паузы портала; язык игры = язык портала (Яндекс); «игра загрузилась» и «идёт игра / не идёт»; нет внешних ссылок и упоминаний Google Play в веб-версии; правая кнопка / долгое нажатие не открывают меню; прогресс в localStorage; покупок в веб-версии нет.

---

## Яндекс Игры — консоль https://yandex.ru/dev/games/ → «Консоль разработчика»
1. 👤 Войти Яндекс ID → «Добавить приложение».
2. Архив: `strelki-yandex.zip`. Платформы: Десктоп + Мобильные, ориентация на мобильных — **портретная**.
3. Категории: Головоломки, Логические. Возраст: 0+.
4. Иконка `ru/icon-512.png`, обложка `ru/cover-800x470.png`, скриншоты мобильные `ru/shot-mobile-*.png` (9:16), десктоп `ru/shot-desktop-*.png` (16:9), видео `video-16x9.mp4` (19,6 с).
5. 👤 **Монетизация**: в разделе «Монетизация» подключить рекламу (РСЯ) — без этого реклама показываться не будет, а доход не придёт.
6. Отправить на модерацию (обычно 3–5 рабочих дней).

**RU**
- Название: `Стрелки: головоломка-лабиринт`
- Короткое описание (≤70): `Выпускай стрелки из лабиринта по одной и собирай картинку`
- SEO-описание (50–160): `Спокойная логическая головоломка со стрелками: выводи стрелки из лабиринта в правильном порядке и собирай картинки. 200 уровней.`
- Об игре:
```
Стрелки — спокойная логическая головоломка. Каждая стрелка на поле — маленькая змейка: она уезжает только туда, куда смотрит её нос, и только если путь свободен. Найди правильный порядок, освободи поле — и стрелки окажутся картинкой: сердце, кот, Эйфелева башня и ещё много других.

200 уровней — от маленьких разминок до огромных полей больше чем на 200 стрелок, которые можно приближать. Ошибся — теряешь сердечко, поэтому думать здесь важнее скорости. Есть ежедневный уровень, календарь наград за серию дней, задания и альбом собранных картинок. Подсказки помогут, если застрял.
```
- Как играть:
```
Нажми на стрелку — она уедет в сторону, куда смотрит её наконечник, если на пути ничего нет. Если путь занят, стрелка ударится и ты потеряешь сердечко. Убирай стрелки по одной, пока поле не опустеет, — тогда соберётся картинка. На больших полях приближай поле колесом мыши или двумя пальцами. Лупа подсвечивает стрелку, которую можно убрать, ластик убирает любую стрелку.
```

**EN**
- Title: `Arrows Escape: Maze Puzzle`
- Short: `Tap arrows out of the maze one by one and reveal the picture`
- SEO: `A calm arrow puzzle: free the arrows from the maze in the right order and reveal pictures. 200 levels of relaxing logic.`
- About:
```
Arrows Escape is a calm logic puzzle. Every arrow on the board is a little snake that can only slide out the way its head is pointing, and only if nothing blocks the path. Find the right order, clear the board — and the arrows turn out to be a picture: a heart, a cat, the Eiffel Tower and many more.

200 levels, from tiny warm-ups to giant boards with more than 200 arrows that you can zoom into. A wrong tap costs a heart, so thinking matters more than speed. There is a daily level, a streak calendar with rewards, tasks and an album of collected pictures. Hints help when you are stuck.
```
- How to play:
```
Tap an arrow and it slides out in the direction its head points, if nothing is in the way. If the path is blocked, the arrow bumps and you lose a heart. Remove the arrows one by one until the board is empty — then the picture appears. On big boards, zoom with the mouse wheel or two fingers. The magnifier highlights an arrow you can remove, the eraser removes any arrow.
```

---

## CrazyGames — https://developer.crazygames.com/ → Submit game
1. 👤 Регистрация (Google/почта) → «Upload a game» → HTML5.
2. Файлы: архивы не принимают — «Select folder» → `store/portals/crazygames-upload` (её делает `pack-portals.py`).
3. Обложки: `en/cover-1920x1080.png` (landscape), `en/cover-800x1200.png` (portrait), `en/cover-800x800.png` (square).
4. Видео-превью (без звука, 15–20 с): `video-16x9.mp4` (landscape), `video-2x3.mp4` (portrait).
5. Mobile: да, ориентация портретная (на ПК игра тоже работает). Управление: мышь / касание.
6. Категория: Puzzle; теги: Logic, Relaxing, Casual, Brain.
7. Описание и «How to play» — EN-тексты выше. Controls: `Left click / tap — move an arrow. Mouse wheel / pinch — zoom.`
8. Сначала будет **Basic Launch** (реклама выключена, проверяют метрики), потом — Full с рекламой.

Проверка локально: `npx vite preview --mode crazy --port 4174` → SDK в режиме local (вместо рекламы — заглушка).

### Повторная заявка (после отказа 01.12 «overall quality»)
Отклонённую игру обновить нельзя — только новая заявка «Submit a game». Что изменилось с 30.11: сразу в игру без меню, ПК-раскладка, сердце на ур. 2, без проигрыша на ур. 1–3, тема «Авто» с неоновыми уровнями, финал с заливкой силуэта, след стрелок.
Материалы перегенерированы в неоне (`make-portal-art.py`: обложки с котом из `comeback-neon-clean.mp4`, скриншоты живой игры 1–3 — уровень 60, сердце, финал; видео из `comeback-neon-clean.mp4`). Нужны оба сервера: `npx vite preview --mode crazy --port 4174` и `npm run dev`.
Описание (EN):
```
Arrows Escape is a calm logic puzzle where every board hides a picture. Each arrow is a little snake that slides out only the way its head points, and only if the path is clear. Find the right order, clear the board — and the arrows light up into a picture: a heart, a cat, a turtle, Big Ben and many more.

• The picture comes alive: at the end of every level the finished image glows in color
• Neon levels: giant pictures light up in neon
• 200 levels, from 4 arrows to boards with 200+ arrows (zoom with the mouse wheel)
• Learn without losing: the first levels forgive mistakes
• Daily level, weekly events and an album of collected pictures
```

Рекламные видео Яндекса (9:16 или 16:9, до 20 шт.): без упоминаний Google Play — `store/portals/promo-iq-heart-ru|en.mp4` (ролик «IQ-сердце», концовка с QR заменена кадрами из `iq-heart-clean.mp4`).

---

## itch.io — https://itch.io/game/new
Архив: `store/portals/strelki-itch.zip` (обычная веб-сборка, как на GitHub Pages, без sw.js; делает `pack-portals.py`). Обложка `itch/cover-630x500.png`, скриншоты `en/shot-mobile-*.png`, `en/shot-desktop-*.png`.
- Title: `Arrows Escape: Maze Puzzle` · URL: `arrows-escape` · Short description: `Tap arrows out of the maze one by one and reveal the picture`
- Kind of project: **HTML** · Release status: Released · Pricing: No payments (или Donations)
- Upload → zip → ✅ «This file will be played in the browser». Embed: 450×800, ✅ Mobile friendly (Portrait), ✅ Fullscreen button, ✅ Automatically start on page load — нет (кнопка Run).
- Description: EN «About» + «How to play» выше и в конце: `Also on Android: https://play.google.com/store/apps/details?id=io.github.milkgifter.strelki`
- Genre: Puzzle · Tags: puzzle, logic, relaxing, casual, brain-teaser, minimalist, singleplayer, mobile, arrows, 2d
- 👤 Вопрос про ИИ-контент и видимость (Public) — отвечает и сохраняет сам пользователь.

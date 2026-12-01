# Публикация ролика «IQ-шкала»: тексты и обложки

Файлы в `store/videos/` (собираются `node tools/record-demo.mjs`):
- ролики: `iq-heart-ru.mp4` / `iq-heart-en.mp4`;
- обложки: `iq-heart-cover-ru.jpg` / `iq-heart-cover-en.jpg` (1080×1920; заголовок и наклейка в средней зоне 3:4, сетка профиля их не обрезает).

Ссылка на игру: `https://play.google.com/store/apps/details?id=io.github.milkgifter.strelki`

**Русский** ролик выкладывай на русскоязычный аккаунт (VK, Россия/СНГ), **английский** — на основной. Английская аудитория важнее: в России не работают ни реклама AdMob, ни покупки в Play (см. `MARKETING.md`).

Хештеги: 3–5 точных лучше 20 случайных. Платформы определяют тему ролика по самому видео и первым словам подписи, а не по количеству тегов.

---

## TikTok
Обложка: при публикации «Выбрать обложку» → «Загрузить» → `iq-heart-cover-*.jpg`.
Звук: трендовый трек из библиотеки на 10–20 % громкости, оригинальный звук игры — 100 %.
Ссылка: кликабельной ссылки в подписи нет — ставь её в профиль (био) и пиши «ссылка в профиле».

**EN**
```
My IQ while solving this heart 🧠❤️ Can you beat it? Drop your IQ 👇
#braintest #iqtest #puzzle #satisfying #mobilegames
```
**RU**
```
Мой IQ, пока собираю это сердце 🧠❤️ А ты сможешь? Пиши свой IQ 👇
#тестнаiq #головоломка #брейнтест #игры #залипательно
```
Закреплённый комментарий: «Game: Arrows Escape — search it on Google Play 🏹» / «Игра: Стрелки: головоломка — найди в Google Play 🏹».

## YouTube Shorts
Обложка: своё превью для Shorts грузится не всегда. В приложении YouTube при загрузке выбери кадр (0:00, целое сердце). Если появится кнопка «Загрузить превью» — бери `iq-heart-cover-*.jpg`.
Ссылки в описании Shorts обычно не кликаются. Ставь ссылку в профиль канала (раздел «Ссылки»). Если есть обычное видео с игрой, привяжи его как «Связанное видео».

**EN**: название (до 100 символов) и описание
```
My IQ while solving this heart puzzle 🧠❤️ #shorts
```
```
IQ goes up with every right move… and crashes with every mistake 💀
Can you finish it? Comment your IQ!

🎮 Arrows: Maze Puzzle — free on Google Play:
https://play.google.com/store/apps/details?id=io.github.milkgifter.strelki

#braintest #iqtest #puzzle #logicpuzzle #shorts
```
**RU**: название и описание
```
Мой IQ, пока собираю это сердце 🧠❤️ #shorts
```
```
С каждым верным ходом IQ растёт… а с каждой ошибкой рушится 💀
Дойдёшь до конца? Пиши свой IQ в комменты!

🎮 Стрелки: головоломка-лабиринт — бесплатно в Google Play:
https://play.google.com/store/apps/details?id=io.github.milkgifter.strelki

#тестнаiq #головоломка #логика #брейнтест #shorts
```

## Instagram Reels
Обложка: «Изменить обложку» → «Добавить из галереи» → `iq-heart-cover-*.jpg`. В сетке профиля Instagram обрезает её до 3:4, и заголовок с наклейкой в эту зону помещаются.
Ссылка: в подписи не кликается, только в профиле («Ссылки» в био).
Совет: включи «Пробные ролики» (Trial reels), если есть, — ролик сначала покажут не подписчикам, это честный тест крючка.

**EN**
```
POV: your IQ while solving a heart-shaped puzzle 🧠❤️
Right move = IQ up. Wrong move = 💀
Can you finish it? Drop your IQ below 👇
Game: Arrows Escape (search on Google Play)
#braintest #iqtest #puzzlegame #satisfying #mobilegames
```
**RU**
```
POV: твой IQ, пока собираешь сердце из стрелок 🧠❤️
Верный ход — IQ растёт. Ошибка — 💀
Дойдёшь до конца? Пиши свой IQ 👇
Игра: «Стрелки: головоломка» (найди в Google Play)
#тестнаiq #головоломка #брейнтест #залипательно #игры
```

## VK Клипы (только RU)
Обложка: при загрузке «Обложка» → «Загрузить» → `iq-heart-cover-ru.jpg`.
В VK ссылка в описании кликабельна — ставь прямо в текст.
```
Мой IQ, пока собираю это сердце 🧠❤️ Верный ход — IQ растёт, ошибка — 💀
А ты дойдёшь до конца? Пиши свой IQ в комменты 👇

🎮 Стрелки — бесплатно в Google Play: https://play.google.com/store/apps/details?id=io.github.milkgifter.strelki
#головоломка #тестнаiq #игры #андроид
```

---

## Когда и как выкладывать
- Один ролик во все платформы в один день, без водяных знаков чужих платформ: TikTok-логотип в Reels и Shorts режет охват. Загружай чистый файл из `store/videos/`.
- Время: вечер аудитории, 18:00–21:00 по её часовому поясу. Для EN — США/Европа, для RU — Москва.
- Первый час — отвечай на каждый комментарий: «пиши IQ» должно превращаться в переписку, это главный сигнал для рекомендаций.
- Через 2–3 дня посмотри удержание (досмотры до конца). Если зрители уходят в первые 2 секунды, меняй крючок (надпись и первый кадр), а не музыку.

---

# Серия: 3 варианта (тест крючков)
Собрать заново: `node tools/record-demo.mjs --series`. Одну: `node tools/record-demo.mjs iq-moon`. Крючки — `SERIES` в начале скрипта.
Файлы: `iq-moon-*`, `iq-star-*`, `iq-bolt-*` (`-ru.mp4`, `-en.mp4`, `-cover-ru.jpg`, `-cover-en.jpg`).
Пересняты 01.12 после статистики YouTube (сердце: пролистали 71 %, «Finally he wins» 86 %): `&early` — палец и красная вспышка в первую секунду, крючок-надпись появляется после неё, ролик ≤ 14,5 с, в конце вместо QR карточка «Найди в Google Play: Стрелки» / «Search on Google Play: Arrows Escape» с иконкой.

| Дата | Ролик | Крючок (EN / RU) | Что проверяем |
|---|---|---|---|
| 02.12 | 🌙 луна, 12,5 с | ONLY 1% FINISH THIS / ТОЛЬКО 1% ДОЙДЁТ | вызов «ты особенный» |
| 04.12 | ⭐ звезда, 14,5 с | IS YOUR IQ HIGHER? / ТВОЙ IQ ВЫШЕ? | сравнение себя с игроком |
| 06.12 | ⚡ молния, 14,3 с | BET YOU’D FAIL TOO / СПОРИМ, ОШИБЁШЬСЯ? | провокация-спор |

Через неделю сравни по каждому ролику: досмотр (%), комментарии на 1000 просмотров. Победивший крючок — в следующие ролики.
Обложки, ссылки и звук — как у первого ролика выше. Хештеги те же.

## 🌙 Луна
**TikTok / Reels EN**
```
Only 1% finish this tiny level 🌙🧠 Watch my IQ crash… could you do better? 👇
#braintest #iqtest #puzzle #satisfying #mobilegames
```
**TikTok / Reels / VK RU**
```
Только 1% дойдёт до конца этого уровня 🌙🧠 Смотри, как падает мой IQ… а ты бы смог? 👇
#тестнаiq #головоломка #брейнтест #игры #залипательно
```
**Shorts**: название EN `Only 1% can finish this tiny puzzle 🌙 #shorts`, RU `Только 1% пройдёт этот уровень 🌙 #shorts`. Описание как у первого ролика.

## ⭐ Звезда
**TikTok / Reels EN**
```
Is your IQ higher than this player’s? ⭐🧠 He got to 130… then this happened 💀 Drop your IQ 👇
#braintest #iqtest #puzzle #logicpuzzle #mobilegames
```
**TikTok / Reels / VK RU**
```
Твой IQ выше, чем у этого игрока? ⭐🧠 Дошёл до 130… а потом 💀 Пиши свой IQ 👇
#тестнаiq #головоломка #логика #брейнтест #игры
```
**Shorts**: EN `Is your IQ higher than this player’s? ⭐ #shorts`, RU `Твой IQ выше, чем у него? ⭐ #shorts`.

## ⚡ Молния
**TikTok / Reels EN**
```
Bet you’d fail this too ⚡🧠 Watch till the end 💀 Tell me how far you’d get 👇
#braintest #iqtest #puzzle #satisfying #mobilegames
```
**TikTok / Reels / VK RU**
```
Спорим, ты тоже ошибёшься? ⚡🧠 Смотри до конца 💀 Пиши, где бы застрял 👇
#тестнаiq #головоломка #брейнтест #игры #залипательно
```
**Shorts**: EN `Bet you’d fail this puzzle too ⚡ #shorts`, RU `Спорим, ты тоже ошибёшься? ⚡ #shorts`.

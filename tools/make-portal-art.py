"""Материалы для веб-порталов (Яндекс Игры, CrazyGames) на ru и en: обложки, скриншоты, видео.

Запуск: python -I tools/make-portal-art.py   (нужны Edge/Chrome и ffmpeg; для скриншотов 16:9 —
запущенный предпросмотр портальной сборки: npx vite preview --mode crazy --port 4174)
Выход: store/portals/<lang>/...
  cover-800x470.png (Яндекс, каталог), cover-1920x1080 / 800x1200 / 800x800 (CrazyGames), icon-512.png
  shot-mobile-*.png 1080×1920 (из store/screenshots/<lang>), shot-desktop-*.png 1920×1080 (живая игра в браузере)
  video-16x9.mp4 (Яндекс: обязательно, ≤28 с; CrazyGames: без звука), video-2x3.mp4 (CrazyGames)
"""
import os
import shutil
import subprocess
import sys
import tempfile

from PIL import Image

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, 'store', 'portals')
BG = '#F4F1EA'
BROWSERS = [r'C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe',
            r'C:\Program Files\Google\Chrome\Application\chrome.exe']
TEXT = {
    'ru': ('Стрелки', 'Тапай стрелки, освобождай поле', 'и собирай картинку.'),
    'en': ('Arrows Escape', 'Tap arrows. Clear the board.', 'Reveal the picture.'),
}
COVERS = [(800, 470), (1920, 1080), (800, 1200), (800, 800)]
PREVIEW = 'http://localhost:4174/'
DESKTOP = [('1', '?demo=32'), ('2', '?demo=14&shape=cat'), ('3', '?demo=21')]
VIDEO = os.path.join(ROOT, 'store', 'videos', 'comeback-cat-clean.mp4')


def cover_html(w, h, title, l1, l2):
    land = w / h > 1.3
    if land:
        k = h / 500
        return f'''<!doctype html><meta charset="utf-8"><style>
html,body{{margin:0;width:{w}px;height:{h}px;overflow:hidden;background:{BG};font-family:"Segoe UI",sans-serif}}
.pic{{position:absolute;top:{h * .03}px;right:{w * .07}px;height:{h * .94}px}}
.txt{{position:absolute;top:0;bottom:0;left:{w * .06}px;width:{w * .52}px;display:flex;flex-direction:column;justify-content:center}}
h1{{margin:0 0 {18 * k}px;font-size:{96 * k}px;line-height:1.05;font-weight:700;color:#2E2A24;white-space:nowrap}}
p{{margin:0;font-size:{34 * k}px;line-height:1.3;color:#8A8275;white-space:nowrap}}
.bars{{display:flex;gap:{10 * k}px;margin-top:{30 * k}px}} .bars i{{display:block;height:{8 * k}px}}
</style><img class="pic" src="pic.png"><div class="txt"><h1 class="fit">{title}</h1><p class="fit">{l1}<br>{l2}</p>
<div class="bars"><i style="width:{200 * k}px;background:#5B7FFF"></i><i style="width:{60 * k}px;background:#FF7A59"></i><i style="width:{40 * k}px;background:#2BB673"></i></div></div>
<script>for(const el of document.querySelectorAll('.fit')){{let s=parseFloat(getComputedStyle(el).fontSize);while(el.scrollWidth>{w * .52}&&s>12)el.style.fontSize=(s-=1)+'px'}}</script>'''
    k = w / 800
    return f'''<!doctype html><meta charset="utf-8"><style>
html,body{{margin:0;width:{w}px;height:{h}px;overflow:hidden;background:{BG};font-family:"Segoe UI",sans-serif;text-align:center}}
.pic{{position:absolute;left:50%;transform:translateX(-50%);top:{h * .05}px;height:{h * .62}px}}
.txt{{position:absolute;left:0;right:0;top:{h * .70}px}}
h1{{display:inline-block;margin:0;font-size:{96 * k}px;line-height:1.05;font-weight:700;color:#2E2A24;white-space:nowrap}}
p{{display:inline-block;margin:{10 * k}px 0 0;font-size:{32 * k}px;line-height:1.3;color:#8A8275;white-space:nowrap}}
</style><img class="pic" src="pic.png"><div class="txt"><h1 class="fit">{title}</h1><br><p class="fit">{l1}<br>{l2}</p></div>
<script>for(const el of document.querySelectorAll('.fit')){{let s=parseFloat(getComputedStyle(el).fontSize);while(el.scrollWidth>{w * .9}&&s>12)el.style.fontSize=(s-=1)+'px'}}</script>'''


def shoot(browser, url, w, h, png):
    subprocess.run([browser, '--headless=new', '--disable-gpu', '--hide-scrollbars', '--force-device-scale-factor=1',
                    f'--window-size={w},{h}', '--virtual-time-budget=5000', '--screenshot=' + png, url],
                   check=True, capture_output=True, timeout=90)
    im = Image.open(png).convert('RGB')
    if im.size != (w, h):
        im = im.crop((0, 0, w, h))
    return im


def live(jobs):
    """живые скриншоты игры через tools/shoot.mjs (CDP, с настоящим ожиданием анимации)"""
    import json
    f = os.path.join(tempfile.gettempdir(), 'strelki-shots.json')
    json.dump(jobs, open(f, 'w', encoding='utf-8'))
    subprocess.run(['node', os.path.join(ROOT, 'tools', 'shoot.mjs'), f], check=True)


def ffmpeg(*args):
    subprocess.run(['ffmpeg', '-hide_banner', '-loglevel', 'error', '-y', *args], check=True)


def main():
    browser = next(b for b in BROWSERS if os.path.exists(b))
    tmp = tempfile.mkdtemp(prefix='portal-art')
    src = Image.open(os.path.join(ROOT, 'store', 'screenshots', '3-finale.png')).convert('RGB')
    pic = src.crop((110, 370, 910, 1600))
    pic.save(os.path.join(tmp, 'pic.png'))
    for lang, (title, l1, l2) in TEXT.items():
        out = os.path.join(OUT, lang)
        os.makedirs(out, exist_ok=True)
        shutil.copy(os.path.join(ROOT, 'store', 'icon-512.png'), os.path.join(out, 'icon-512.png'))
        for w, h in COVERS:
            html = os.path.join(tmp, f'{lang}-{w}x{h}.html')
            open(html, 'w', encoding='utf-8').write(cover_html(w, h, title, l1, l2))
            im = shoot(browser, 'file:///' + html.replace('\\', '/'), w, h, os.path.join(tmp, 'c.png'))
            im.save(os.path.join(out, f'cover-{w}x{h}.png'), optimize=True)
        # мобильные 9:16: ru — скриншоты Play (store/screenshots, 1080×2160 → 1080×1920 без обрезки, поля цвета фона);
        # en — живая игра в демо-режиме (без текста), чтобы не показывать русский интерфейс
        if lang == 'ru':
            sdir = os.path.join(ROOT, 'store', 'screenshots')
            for f in sorted(x for x in os.listdir(sdir) if x.endswith('.png'))[:5]:
                s = Image.open(os.path.join(sdir, f)).convert('RGB').resize((960, 1920), Image.LANCZOS)
                canvas = Image.new('RGB', (1080, 1920), s.getpixel((4, 960)))
                canvas.paste(s, (60, 0))
                canvas.save(os.path.join(out, 'shot-mobile-' + f), optimize=True)
        else:  # телефон 390×693 css × 2,77 = 1080×1920
            live([{'url': PREVIEW + q, 'w': 390, 'h': 693, 'scale': 1080 / 390, 'out': os.path.join(out, f'shot-mobile-{n}.png')} for n, q in DESKTOP])
            for n, _ in DESKTOP:  # 693 × 2,77 = 1919 — дотянуть до ровных 1080×1920 (Яндекс требует 9:16)
                f = os.path.join(out, f'shot-mobile-{n}.png')
                Image.open(f).convert('RGB').resize((1080, 1920), Image.LANCZOS).save(f, optimize=True)
        # десктоп 16:9: живая игра в браузере (демо-режим — поле без кнопок)
        live([{'url': PREVIEW + q, 'w': 1920, 'h': 1080, 'out': os.path.join(out, f'shot-desktop-{n}.png')} for n, q in DESKTOP])
        print(lang, 'ok')
    # видео (одно на оба языка — в ролике нет текста): 16:9 с размытым фоном и 2:3 с полями, без звука
    ffmpeg('-i', VIDEO, '-filter_complex',
           '[0]scale=1920:-2,crop=1920:1080,boxblur=24:2,eq=brightness=0.04[bg];[0]scale=-2:1080[fg];[bg][fg]overlay=(W-w)/2:0,fps=30,format=yuv420p',
           '-an', '-c:v', 'libx264', '-crf', '20', '-preset', 'slow', '-movflags', '+faststart', os.path.join(OUT, 'video-16x9.mp4'))
    ffmpeg('-i', VIDEO, '-vf', f'scale=-2:1620,pad=1080:1620:(ow-iw)/2:0:color={BG.lstrip("#")},fps=30,format=yuv420p',
           '-an', '-c:v', 'libx264', '-crf', '20', '-preset', 'slow', '-movflags', '+faststart', os.path.join(OUT, 'video-2x3.mp4'))
    shutil.rmtree(tmp, ignore_errors=True)
    print('→', OUT)


if __name__ == '__main__':
    main()

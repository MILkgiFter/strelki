"""Архивы для веб-порталов: сборка под каждый портал → zip с index.html в корне.

Запуск: python -I tools/pack-portals.py
Выход: store/portals/strelki-yandex.zip (Яндекс Игры), store/portals/strelki-crazygames.zip (CrazyGames),
store/portals/strelki-itch.zip (itch.io — обычная веб-сборка, как на GitHub Pages).
sw.js (офлайн-кэш сайта) в архив не кладём — на порталах игра в чужом iframe и он не регистрируется.
"""
import os
import shutil
import subprocess
import zipfile

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, 'store', 'portals')
PORTALS = {'yandex': 'strelki-yandex.zip', 'crazy': 'strelki-crazygames.zip', 'production': 'strelki-itch.zip'}
SKIP = {'sw.js'}


def main():
    os.makedirs(OUT, exist_ok=True)
    for mode, name in PORTALS.items():
        subprocess.run('npx vite build --mode ' + mode, shell=True, cwd=ROOT, check=True, capture_output=True)
        dist = os.path.join(ROOT, 'dist' if mode == 'production' else 'dist-' + mode)
        zpath = os.path.join(OUT, name)
        n = 0
        with zipfile.ZipFile(zpath, 'w', zipfile.ZIP_DEFLATED) as z:
            for d, _, files in os.walk(dist):
                for f in files:
                    rel = os.path.relpath(os.path.join(d, f), dist).replace('\\', '/')
                    if rel in SKIP:
                        continue
                    if not rel.isascii() or ' ' in rel:
                        raise SystemExit('имя файла не ASCII или с пробелом: ' + rel)
                    z.write(os.path.join(d, f), rel)
                    n += 1
        print(f'{name}: {n} файлов, {os.path.getsize(zpath) // 1024} КБ')
        # CrazyGames не принимает архивы — та же сборка папкой (в форме: «Select folder» → эта папка)
        if mode == 'crazy':
            folder = os.path.join(OUT, 'crazygames-upload')
            shutil.rmtree(folder, ignore_errors=True)
            zipfile.ZipFile(zpath).extractall(folder)
            print('папка для загрузки:', folder)


if __name__ == '__main__':
    main()

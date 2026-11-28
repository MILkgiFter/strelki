# v11 (A/B-тест): узнаваемое сердце из толстых стрелок-змеек на светлом фоне, одна стрелка вылетает из выемки.
# Идея: показать главное в игре — из стрелок складывается картинка. Функции из начала make2.py, как в make4.py.
import os
src = open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'make2.py'), encoding='utf-8').read().split('# ---------- V4')[0]
exec(src)
U = 50
W = 38
def cell(c, r): return (256 + (c - 3) * U, 150 + r * U)

# слой-подложка в форме сердца: многоугольник по классической формуле сердца
import math as _m
_mask_of = mask_of
def mask_of(layer):
    if not layer.get('poly'):
        return _mask_of(layer)
    m = Image.new('L', (N * S, N * S), 0)
    ImageDraw.Draw(m).polygon([(x * S, y * S) for x, y in layer['poly']], fill=255)
    return m
def heart(cx, cy, k, n=240):
    pts = []
    for i in range(n):
        t = 2 * _m.pi * i / n
        pts.append((cx + k * 16 * _m.sin(t) ** 3,
                    cy - k * (13 * _m.cos(t) - 5 * _m.cos(2 * t) - 2 * _m.cos(3 * t) - _m.cos(4 * t))))
    return pts
def cp(cells, d=6): return trim([cell(*c) for c in cells], d)

# сердце 7×6 клеток (27 клеток), разбитое на 6 змеек; голова — на последней клетке
snk = [
    [(2, 0), (1, 0), (1, 1), (0, 1), (0, 2), (1, 2)],
    [(4, 0), (5, 0), (5, 1), (6, 1), (6, 2), (5, 2)],
    [(2, 1), (3, 1), (4, 1), (4, 2)],
    [(2, 2), (3, 2), (3, 3), (2, 3), (1, 3)],
    [(5, 3), (4, 3), (4, 4)],
    [(2, 4), (3, 4), (3, 5)],
]
reds = ['#FF4D6D', '#E8364F', '#FF6B81', '#D92D4A', '#FF5C7A', '#F23B5A']

# стрелка вылетает вверх из выемки между «горбами»
x3, y0 = cell(3, 0)
fly = [(x3, y0 + 22), (x3, y0 - 44)]

v11 = dict(bg=('lin', (0, 0), (0, 512), [(0, '#FBF9F4'), (1, '#F4F1EA')]), layers=[])
v11['layers'].append(dict(poly=heart(256, 244, 12.8), pts=[(0, 0), (1, 1)], w=1, fill='#FFD6DE'))
for cells, c in zip(snk, reds):
    v11['layers'].append(dict(pts=cp(cells), w=W, head=True, fill=c, hl=.5, hw=.7))
v11['layers'].append(dict(pts=fly, w=W, head=True, fill='#FFB020', hl=.5, hw=.7))

render_png(v11, os.path.join(OUT, 'v11.png'))


def circ(img, size):
    im = img.resize((size, size), Image.LANCZOS).convert('RGBA')
    m = Image.new('L', (size * 4, size * 4), 0)
    ImageDraw.Draw(m).ellipse([0, 0, size * 4 - 1, size * 4 - 1], fill=255)
    im.putalpha(m.resize((size, size), Image.LANCZOS))
    return im


def rounded(img, size, r=.2):
    im = img.resize((size, size), Image.LANCZOS).convert('RGBA')
    m = Image.new('L', (size * 4, size * 4), 0)
    ImageDraw.Draw(m).rounded_rectangle([0, 0, size * 4 - 1, size * 4 - 1], radius=int(size * 4 * r), fill=255)
    im.putalpha(m.resize((size, size), Image.LANCZOS))
    return im


# сравнение: текущая (v9) и два варианта теста, на белом и тёмном, крупно и в размере списка Play
names = [('текущая v9', 'v9.png'), ('A: v11 сердце', 'v11.png'), ('B: v10 неон', 'v10.png')]
CW = 540
sheet = Image.new('RGB', (3 * CW + 20, 2 * 540), '#FFFFFF')
sd = ImageDraw.Draw(sheet)
for row, bgc in enumerate(['#FFFFFF', '#14151F']):
    sd.rectangle([0, row * 540, sheet.width, row * 540 + 540], fill=bgc)
    for i, (name, f) in enumerate(names):
        im = Image.open(os.path.join(OUT, f)).convert('RGB')
        x0, y0 = 20 + i * CW, row * 540 + 14
        big = rounded(im, 380); sheet.paste(big, (x0, y0), big)
        s96 = rounded(im, 96); sheet.paste(s96, (x0 + 400, y0), s96)
        s64 = rounded(im, 64); sheet.paste(s64, (x0 + 400, y0 + 110), s64)
        s48 = rounded(im, 48); sheet.paste(s48, (x0 + 400, y0 + 190), s48)
        c48 = circ(im, 48); sheet.paste(c48, (x0 + 400, y0 + 250), c48)
        sd.text((x0, y0 + 390), name, fill='#888888')
sheet.save(os.path.join(OUT, 'preview5.png'))
print('ok')

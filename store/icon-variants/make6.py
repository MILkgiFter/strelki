# v12–v16: ещё 5 концепций иконки для A/B-теста. Рисовалка — из make2.py (как в make4/make5).
# v12 — сердце, нарисованное одной стрелкой, на красном; v13 — чёрные змейки и красная беглянка на белом
# (язык лидеров жанра); v14 — тёмное поле 3×3, одна стрелка вылетает; v15 — стрелка вырывается из лабиринта
# на жёлтом; v16 — одна большая змейка-стрелка как в игре на фиолетовом.
import os, math
src = open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'make2.py'), encoding='utf-8').read().split('# ---------- V4')[0]
exec(src)

_mask_of = mask_of
def mask_of(layer):
    if not layer.get('poly'):
        return _mask_of(layer)
    m = Image.new('L', (N * S, N * S), 0)
    ImageDraw.Draw(m).polygon([(x * S, y * S) for x, y in layer['poly']], fill=255)
    if layer.get('blur'):
        m = m.filter(ImageFilter.GaussianBlur(layer['blur'] * S))
    return m

def rrect(x0, y0, x1, y1, r, n=12):
    pts = []
    for cx, cy, a0 in [(x1 - r, y0 + r, -90), (x1 - r, y1 - r, 0), (x0 + r, y1 - r, 90), (x0 + r, y0 + r, 180)]:
        for i in range(n + 1):
            a = math.radians(a0 + 90 * i / n)
            pts.append((cx + r * math.cos(a), cy + r * math.sin(a)))
    return pts

def poly(p, fill, **kw):
    return dict(poly=p, pts=[(0, 0), (1, 1)], w=1, fill=fill, **kw)

def shadowed(pts, w, fill, hl=.5, hw=.72, sh=.28):
    return [dict(pts=pts, w=w, head=True, fill='#000000', opacity=sh, blur=8, dy=8, hl=hl, hw=hw),
            dict(pts=pts, w=w, head=True, fill=fill, hl=hl, hw=hw)]

V = {}

# ---------- v12: сердце одной стрелкой ----------
segs = [((256, 412), (226, 392), (92, 300), (92, 196)),
        ((92, 196), (92, 128), (142, 96), (190, 96)),
        ((190, 96), (226, 96), (250, 118), (256, 146)),
        ((256, 146), (262, 118), (286, 96), (322, 96)),
        ((322, 96), (370, 96), (420, 128), (420, 196)),
        ((420, 196), (420, 300), (286, 392), (256, 412))]
path = []
for i, s in enumerate(segs):
    p = bez(*s, n=40)
    if i == len(segs) - 1:
        p = p[:25]  # конец не доходит до начала: голова «догоняет» хвост
    path += p if not path else p[1:]
v12 = dict(bg=('rad', (256, 200), 380, [(0, '#FF6A7D'), (1, '#D91E46')]), layers=[])
v12['layers'] += shadowed(path, 46, '#FFFFFF', hl=.55, hw=.75)
V['v12'] = v12

# ---------- v13: чёрное и красное на белом ----------
U = 74
def c13(c, r): return (256 + (c - 1.5) * U, 268 + (r - 1.5) * U)
def p13(cells, d=8): return trim([c13(*c) for c in cells], d)
v13 = dict(bg=('lin', (0, 0), (0, 512), [(0, '#FFFFFF'), (1, '#F1F2F6')]), layers=[])
for cells in ([(1, 0), (0, 0), (0, 1), (0, 2), (0, 3), (1, 3)],
              [(3, 3), (3, 2), (3, 1)],
              [(2, 3), (2, 2)]):
    v13['layers'].append(dict(pts=p13(cells), w=36, head=True, fill='#1D1E2C', hl=.5, hw=.72))
red = p13([(1, 2), (1, 1), (2, 1), (2, 0), (2, -0.85)], d=2)
rx, ry = c13(2, 0)
for j in range(3):
    v13['layers'].append(dict(pts=[(rx - 52, ry - 30 + j * 16), (rx - 34, ry - 30 + j * 16)], w=8, fill='#F0394F', opacity=.55))
v13['layers'].append(dict(pts=red, w=36, head=True, fill='#F0394F', hl=.5, hw=.72))
V['v13'] = v13

# ---------- v14: тёмное поле 3×3, одна вылетает ----------
v14 = dict(bg=('lin', (0, 0), (0, 512), [(0, '#3B3F8F'), (1, '#262A66')]), layers=[])
v14['layers'].append(poly(rrect(96, 116, 416, 436, 44), '#000000', opacity=.3, blur=10))
v14['layers'].append(poly(rrect(96, 108, 416, 428, 44), '#F7F4EE'))
G = 100
cols = ['#5B7FFF', '#FFB020', '#2BB673', '#A76BFF', '#FF5C7A', '#5B7FFF', '#2BB673', '#FFB020']
dirs = [(0, 1), (1, 0), (0, -1), (-1, 0), (0, 1), (1, 0), (-1, 0), (0, 1)]
k = 0
for r in range(3):
    for c in range(3):
        if (c, r) == (2, 0):
            continue
        cx, cy = 156 + c * G, 168 + r * G
        dx, dy = dirs[k]
        v14['layers'].append(dict(pts=[(cx - dx * 26, cy - dy * 26), (cx + dx * 14, cy + dy * 14)], w=30, head=True,
                                  fill=cols[k], hl=.55, hw=.75))
        k += 1
# беглянка: из пустой клетки (2,0) вверх-вправо, за пределы поля
fx, fy = 356, 168
v14['layers'] += [dict(pts=[(fx - 16, fy - 56 + j * 16), (fx + 2, fy - 56 + j * 16)], w=7, fill='#FF7A59', opacity=.6) for j in range(3)]
v14['layers'] += shadowed([(fx + 18, fy - 62), (fx + 18, fy - 108)], 34, '#FF7A59', hl=.6, hw=.8)
V['v14'] = v14

# ---------- v15: вырваться из лабиринта ----------
v15 = dict(bg=('lin', (0, 0), (0, 512), [(0, '#FFD54A'), (1, '#FFB21F')]), layers=[])
maze = [[(120, 150), (120, 392), (392, 392), (392, 210)],
        [(392, 120), (180, 120)],
        [(180, 330), (180, 180), (330, 180), (330, 330), (240, 330)],
        [(240, 270), (270, 270)]]
for m in maze:
    v15['layers'].append(dict(pts=m, w=18, fill='#7A4A00', opacity=.55))
v15['layers'] += [dict(pts=[(256, 240), (256, 120 + 40 * i)], w=34 - 6 * i, fill='#FFFFFF', opacity=.35 / i) for i in (3, 2)]
v15['layers'] += shadowed([(256, 300), (256, 230), (420, 230), (420, 70)], 40, '#1F2340', hl=.55, hw=.75)
V['v15'] = v15

# ---------- v16: одна большая змейка ----------
v16 = dict(bg=('lin', (0, 0), (512, 512), [(0, '#7B3FE4'), (1, '#4B1FA8')]), layers=[])
snake = [(140, 420), (140, 310), (372, 310), (372, 202), (150, 202), (150, 92)]
grad = ('lin', (140, 420), (150, 92), [(0, '#FF7A3D'), (1, '#FFD34D')])
v16['layers'] += [dict(pts=snake, w=62, head=True, fill='#000000', opacity=.3, blur=10, dy=10, hl=.5, hw=.72),
                  dict(pts=snake, w=62, head=True, fill=grad, hl=.5, hw=.72),
                  dict(pts=snake[:-1], w=12, fill='#FFFFFF', opacity=.35, dx=-12, dy=-12)]
V['v16'] = v16

for name, v in V.items():
    render_png(v, os.path.join(OUT, name + '.png'))


def rounded(img, size, r=.2):
    im = img.resize((size, size), Image.LANCZOS).convert('RGBA')
    m = Image.new('L', (size * 4, size * 4), 0)
    ImageDraw.Draw(m).rounded_rectangle([0, 0, size * 4 - 1, size * 4 - 1], radius=int(size * 4 * r), fill=255)
    im.putalpha(m.resize((size, size), Image.LANCZOS))
    return im


# лист: 8 иконок (текущая v9, v10, v11, v12–v16), каждая крупно + 96 и 48 px
names = ['v9', 'v10', 'v11', 'v12', 'v13', 'v14', 'v15', 'v16']
CW, CH = 420, 330
sheet = Image.new('RGB', (4 * CW, 2 * CH), '#FFFFFF')
sd = ImageDraw.Draw(sheet)
for i, n in enumerate(names):
    im = Image.open(os.path.join(OUT, n + '.png')).convert('RGB')
    x0, y0 = (i % 4) * CW + 16, (i // 4) * CH + 16
    big = rounded(im, 260); sheet.paste(big, (x0, y0), big)
    s96 = rounded(im, 96); sheet.paste(s96, (x0 + 276, y0), s96)
    s48 = rounded(im, 48); sheet.paste(s48, (x0 + 276, y0 + 110), s48)
    sd.text((x0, y0 + 270), n + (' (сейчас)' if n == 'v9' else ''), fill='#666666')
sheet.save(os.path.join(OUT, 'preview6.png'))
print('ok')

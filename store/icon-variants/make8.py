# v19: сердце как уровень в игре — контур из двух цветных змеек с уступами, внутри длинные разноцветные стрелки.
import os
src = open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'make2.py'), encoding='utf-8').read().split('# ---------- V4')[0]
exec(src)
U = 56
def P(u, v): return (256 + u * U, 92 + v * U)
W = 24
# контур: левая половина (от выемки влево и вниз, голова вниз у острия) и правая (голова влево у острия)
left = [(-0.15, 1), (-0.5, 1), (-0.5, 0), (-2.5, 0), (-2.5, 1), (-3.5, 1), (-3.5, 3), (-2.5, 3), (-2.5, 4), (-1.5, 4),
        (-1.5, 5), (-0.5, 5), (-0.5, 5.75)]
right = [(0.15, 1), (0.5, 1), (0.5, 0), (2.5, 0), (2.5, 1), (3.5, 1), (3.5, 3), (2.5, 3), (2.5, 4), (1.5, 4),
         (1.5, 5), (0.5, 5), (0.5, 6), (0.05, 6)]
# внутренние стрелки: (v, u начала, u конца, цвет)
rows = [(1.68, -3.0, -1.0, '#FFB020'), (1.68, 2.95, 1.0, '#2BB673'),
        (2.32, -2.95, 2.55, '#5B7FFF'),
        (2.96, 2.95, -1.0, '#A76BFF'), (2.96, -3.0, -2.25, '#2BB673'),
        (3.6, -1.95, 1.55, '#FF7A59'),
        (4.3, 0.95, -0.55, '#FFB020')]
v19 = dict(bg=('lin', (0, 0), (0, 512), [(0, '#FBF9F4'), (1, '#F1EEE6')]), layers=[])
for pts, col in [(left, '#FF7A59'), (right, '#FFB020')]:
    v19['layers'].append(dict(pts=[P(*c) for c in pts], w=W, head=True, fill=col, hl=.55, hw=.75))
for v, u0, u1, col in rows:
    v19['layers'].append(dict(pts=[P(u0, v), P(u1, v)], w=W, head=True, fill=col, hl=.55, hw=.75))
render_png(v19, os.path.join(OUT, 'v19.png'))

def rounded(img, size, r=.2):
    im = img.resize((size, size), Image.LANCZOS).convert('RGBA')
    m = Image.new('L', (size * 4, size * 4), 0)
    ImageDraw.Draw(m).rounded_rectangle([0, 0, size * 4 - 1, size * 4 - 1], radius=int(size * 4 * r), fill=255)
    im.putalpha(m.resize((size, size), Image.LANCZOS))
    return im
names = ['v13', 'v17', 'v18', 'v19']
CW, CH = 420, 330
sheet = Image.new('RGB', (4 * CW, CH), '#FFFFFF')
sd = ImageDraw.Draw(sheet)
for i, n in enumerate(names):
    im = Image.open(os.path.join(OUT, n + '.png')).convert('RGB')
    x0, y0 = i * CW + 16, 16
    big = rounded(im, 260); sheet.paste(big, (x0, y0), big)
    s96 = rounded(im, 96); sheet.paste(s96, (x0 + 276, y0), s96)
    s48 = rounded(im, 48); sheet.paste(s48, (x0 + 276, y0 + 110), s48)
    sd.text((x0, y0 + 270), n, fill='#666666')
sheet.save(os.path.join(OUT, 'preview8.png'))
print('ok')

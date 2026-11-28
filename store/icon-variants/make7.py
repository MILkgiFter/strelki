# v17–v18: идея v12 («картинка одной стрелкой»), но в стиле игры — змейка с прямыми углами обводит пиксельное сердце.
# v17 — сине-фиолетовая змейка на светлом; v18 — чёрная змейка с красной головой на белом (в паре с v13).
import os
src = open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'make2.py'), encoding='utf-8').read().split('# ---------- V4')[0]
exec(src)
U = 52
def P(u, v): return (256 + u * U, 86 + v * U)
# классическое пиксельное сердце 7×6: хвост у нижней клетки слева, голова выходит вниз справа от неё
corners = [(-0.5, 6), (-0.5, 5), (-1.5, 5), (-1.5, 4), (-2.5, 4), (-2.5, 3), (-3.5, 3), (-3.5, 1), (-2.5, 1),
           (-2.5, 0), (-0.5, 0), (-0.5, 1), (0.5, 1), (0.5, 0), (2.5, 0), (2.5, 1), (3.5, 1), (3.5, 3), (2.5, 3),
           (2.5, 4), (1.5, 4), (1.5, 5), (0.5, 5), (0.5, 6)]
path = [P(*c) for c in corners]
W = 40
def sh(pts, w): return dict(pts=pts, w=w, head=True, fill='#000000', opacity=.22, blur=8, dy=8, hl=.55, hw=.75)

v17 = dict(bg=('lin', (0, 0), (0, 512), [(0, '#FBF9F4'), (1, '#F1EEE6')]), layers=[sh(path, W)])
v17['layers'].append(dict(pts=path, w=W, head=True, fill=('lin', (60, 400), (450, 100), [(0, '#5B7FFF'), (1, '#A76BFF')]), hl=.55, hw=.75))
v18 = dict(bg=('lin', (0, 0), (0, 512), [(0, '#FFFFFF'), (1, '#F1F2F6')]), layers=[sh(path, W)])
cut = corners.index((1.5, 5))  # последние отрезки — красная «голова», остальное чёрное
v18['layers'].append(dict(pts=path[:cut + 1], w=W, fill='#1D1E2C'))
v18['layers'].append(dict(pts=path[cut:], w=W, head=True, fill='#F0394F', hl=.55, hw=.75))
# внутри — такие же змейки той же толщины, как на игровом поле: точки решётки на расстоянии U от контура
inner = [[(-2.5, 2), (-1.5, 2), (-1.5, 1)],
         [(2.5, 2), (1.5, 2), (1.5, 1)],
         [(-0.5, 2), (-0.5, 3), (-1.5, 3)],
         [(0.5, 2), (0.5, 3), (1.5, 3)],
         [(0.5, 4), (-0.5, 4)]]
def snake(cells): return trim([P(*c) for c in cells], 14)
cols17 = ['#FF7A59', '#2BB673', '#FFB020', '#5B7FFF', '#FF5C7A']
for cells, c in zip(inner, cols17):
    v17['layers'].append(dict(pts=snake(cells), w=W, head=True, fill=c, hl=.5, hw=.7))
for cells in inner:
    v18['layers'].append(dict(pts=snake(cells), w=W, head=True, fill='#1D1E2C', hl=.5, hw=.7))
for n, v in [('v17', v17), ('v18', v18)]:
    render_png(v, os.path.join(OUT, n + '.png'))

def rounded(img, size, r=.2):
    im = img.resize((size, size), Image.LANCZOS).convert('RGBA')
    m = Image.new('L', (size * 4, size * 4), 0)
    ImageDraw.Draw(m).rounded_rectangle([0, 0, size * 4 - 1, size * 4 - 1], radius=int(size * 4 * r), fill=255)
    im.putalpha(m.resize((size, size), Image.LANCZOS))
    return im
names = ['v9', 'v13', 'v17', 'v18']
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
sheet.save(os.path.join(OUT, 'preview7.png'))
print('ok')

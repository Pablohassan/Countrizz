# Indice du mode facile : épingle sur le lieu du monument, fil de pointillés crème qui grossissent en courbe, petit autocollant.
import json, math, sys
from PIL import Image
S = sys.argv[1]; V = f'{S}/v6'; J = f'{S}/jeu4'; O = f'{S}/v6'
import numpy as np
infos = {i['cca3']: i for i in json.load(open(f'{J}/infos.json'))}
# règle (21/11, v6) : le fil sort du pays par le chemin le plus court (gauche, haut, droite), longueur visée constante ;
# l'autocollant ne touche ni le pays, ni l'étiquette, ni l'interface ; à score égal, vers le haut
CIBLE, MARGE = 42, 6   # longueur VISIBLE du fil : de l'épingle au bord de l'autocollant
def masque(i):
    m = np.zeros((306, 138), bool)
    for k in i['pays']['cases']:
        x, y = map(int, k.split(','))
        if 0 <= y < 306 and 0 <= x < 138: m[y, x] = True
    # fermeture grossière (trous d'échantillonnage) puis marge de 2 cases
    for _ in range(2): m = m | np.roll(m, 1, 0) | np.roll(m, -1, 0) | np.roll(m, 1, 1) | np.roll(m, -1, 1)
    return m
def place(i, wm):
    m = masque(i); e = i['etiquette']; lx, ly = i['lieuQ']
    lab = (e['x'] - 8, e['y'] - 8, e['x'] + e['width'] + 12, e['y'] + e['height'] + 22)
    def libre(cx, cy):
        x0, y0, x1, y1 = cx - wm / 2 - MARGE, cy - HM / 2 - MARGE, cx + wm / 2 + MARGE, cy + HM / 2 + MARGE
        if x0 < 8 or x1 > 404 or y0 < 122 or y1 > 566: return False
        if x0 < lab[2] and x1 > lab[0] and y0 < lab[3] and y1 > lab[1]: return False
        return not m[int(y0 // 3):int(y1 // 3) + 1, int(x0 // 3):int(x1 // 3) + 1].any()
    meilleur = None
    for deg in range(-90, 270, 5):
        t = math.radians(deg); ux, uy = math.cos(t), -math.sin(t)
        demi = min(wm / 2 / max(abs(ux), 1e-6), HM / 2 / max(abs(uy), 1e-6))   # du centre au bord, dans cette direction
        for d in range(24, 240, 3):
            fx, fy = lx + ux * d, ly + uy * d; cx, cy = lx + ux * (d + demi), ly + uy * (d + demi)
            if not libre(cx, cy): continue
            dedans = sum(m[int((ly + uy * s) // 3), int((lx + ux * s) // 3)] for s in range(0, d, 3) if 0 <= ly + uy * s < 918 and 0 <= lx + ux * s < 414) * 3
            score = abs(d - CIBLE) + 1.6 * dedans + 0.12 * abs(deg - 90) + (25 if deg < 0 or deg > 180 else 0)
            if meilleur is None or score < meilleur[0]: meilleur = (score, cx, cy, deg, d, dedans, (fx, fy))
    _, cx, cy, deg, d, dedans, bout = meilleur
    print(i['cca3'], 'angle', deg, 'longueur', d, 'dans le pays', dedans)
    return (cx, cy), (1 if math.cos(math.radians(deg)) >= 0 else -1) * (1 if math.sin(math.radians(deg)) >= 0 else -1), bout
HM = 67
CSS = """
html,body{margin:0;width:412px;height:915px;overflow:hidden;background:#000}
.fond{position:absolute;inset:0;width:412px;height:915px}
svg{position:absolute;left:0;top:0;overflow:visible}
.auto{position:absolute;filter:drop-shadow(1.2px 0 0 #000) drop-shadow(-1.2px 0 0 #000) drop-shadow(0 1.2px 0 #000) drop-shadow(0 -1.2px 0 #000) drop-shadow(3px 3px 0 #000)}
.auto img{width:100%;height:100%;display:block}
.epingle{position:absolute;width:8px;height:8px;margin:-6.5px 0 0 -6.5px;border-radius:50%;background:#fff8e7;border:2.5px solid #000;box-shadow:2px 2px 0 #000}
.point{transform-box:fill-box;transform-origin:center}
@keyframes pop{0%{transform:scale(0)}60%{transform:scale(1.25)}100%{transform:scale(1)}}
@keyframes claque{0%{transform:scale(1.3) rotate(-12deg);opacity:0}55%{transform:scale(.95) rotate(-2deg);opacity:1}100%{transform:scale(1) rotate(-4deg);opacity:1}}
"""
def bezier(p0, p1, p2, p3, t):
    u = 1 - t
    return tuple(u ** 3 * a + 3 * u * u * t * b + 3 * u * t * t * c + t ** 3 * d for a, b, c, d in zip(p0, p1, p2, p3))

def fil(a, b, cote, anim, t0):
    """Pointillés de a (épingle) à b (pied de l'autocollant) : rayon 1 → 3 px, écart croissant, en arc."""
    dx, dy = b[0] - a[0], b[1] - a[1]; L = math.hypot(dx, dy); nx, ny = -dy / L * cote, dx / L * cote
    c1 = (a[0] + dx * 0.25 + nx * L * 0.32, a[1] + dy * 0.25 + ny * L * 0.32)
    c2 = (a[0] + dx * 0.7 + nx * L * 0.22, a[1] + dy * 0.7 + ny * L * 0.22)
    # échantillonnage fin de la courbe, puis points posés à abscisse curviligne croissante
    pts = [bezier(a, c1, c2, b, i / 400) for i in range(401)]
    cum = [0.0]
    for p, q in zip(pts, pts[1:]): cum.append(cum[-1] + math.dist(p, q))
    tot = cum[-1]; s = 9.0; out = []; k = 0
    while s < tot - 2:
        f = s / tot; r = 1.0 + 2.1 * f ** 1.2
        i = min(range(len(cum)), key=lambda j: abs(cum[j] - s)); x, y = pts[i]
        d = f'animation:pop .22s {t0 + k * 0.03:.2f}s cubic-bezier(.3,.7,.4,1) both' if anim else ''
        out.append(f'<g class=point style="{d}"><circle cx="{x + 1.2:.1f}" cy="{y + 1.2:.1f}" r="{r + 0.9:.2f}" fill="#000"/><circle cx="{x:.1f}" cy="{y:.1f}" r="{r + 0.9:.2f}" fill="#000"/><circle cx="{x:.1f}" cy="{y:.1f}" r="{r:.2f}" fill="#fff8e7"/></g>')
        s += 3.2 + 3.4 * r; k += 1
    x, y = pts[-1]; r = 3.1
    out.append(f'<g class=point><circle cx="{x + 1.2:.1f}" cy="{y + 1.2:.1f}" r="{r + 0.9:.2f}" fill="#000"/><circle cx="{x:.1f}" cy="{y:.1f}" r="{r + 0.9:.2f}" fill="#000"/><circle cx="{x:.1f}" cy="{y:.1f}" r="{r:.2f}" fill="#fff8e7"/></g>')
    return ''.join(out), k

def etiquette_devant(e, fond):
    """Copie de l'étiquette (rectangle tourné de −3°, ombre comprise) par-dessus : le fil passe derrière."""
    t = math.radians(3); W, H = e['width'], e['height']; det = math.cos(t) ** 2 - math.sin(t) ** 2
    w, h = (W * math.cos(t) - H * math.sin(t)) / det, (H * math.cos(t) - W * math.sin(t)) / det
    cx, cy = e['x'] + W / 2, e['y'] + H / 2; pts = []
    for dx, dy in ((-w / 2 - 2, -h / 2 - 2), (w / 2 + 7, -h / 2 - 2), (w / 2 + 7, h / 2 + 7), (-w / 2 - 2, h / 2 + 7)):
        pts.append(f'{cx + dx * math.cos(t) + dy * math.sin(t):.1f}px {cy - dx * math.sin(t) + dy * math.cos(t):.1f}px')
    queue = f', {cx - 12:.1f}px {cy + h / 2 + 4:.1f}px, {cx:.1f}px {cy + h / 2 + 19:.1f}px, {cx + 12:.1f}px {cy + h / 2 + 4:.1f}px'
    return f'<img class=fond src="file://{fond}" style="clip-path:polygon({", ".join(pts)})">'

def page(c, ecran, anim, sans=False):
    i = infos[c]; lieu = i['lieuQ'] if ecran == 'q' else i['lieuR']
    f = Image.open(f'{V}/{c}-auto.png'); wm = HM * f.width / f.height; (bx, by), cote, bout = place(i, wm)
    al = f.getchannel('A'); ang = math.radians(4)
    def plein(px_, py_):
        dx, dy = px_ - bx, py_ - by; u = dx * math.cos(ang) - dy * math.sin(ang); v = dx * math.sin(ang) + dy * math.cos(ang)
        X, Y = (u + wm / 2) / wm * f.width, (v + HM / 2) / HM * f.height
        return 0 <= X < f.width and 0 <= Y < f.height and al.getpixel((int(X), int(Y))) > 128
    L0 = math.dist(lieu, (bx, by)); ux, uy = (bx - lieu[0]) / L0, (by - lieu[1]) / L0; s0 = 0
    while s0 < L0 and not plein(lieu[0] + ux * s0, lieu[1] + uy * s0): s0 += 0.5
    pied = (lieu[0] + ux * (s0 + 2), lieu[1] + uy * (s0 + 2))
    points, n = fil(tuple(lieu), pied, cote, anim, 0.12)
    tc = 0.12 + n * 0.03
    a_ep = 'animation:pop .2s cubic-bezier(.3,.7,.4,1) both' if anim else ''
    a_au = f'animation:claque .38s {tc:.2f}s cubic-bezier(.3,.7,.4,1) both' if anim else 'transform:rotate(-4deg)'
    fond = f'{J}/{c}-{ecran}.png'
    h = f'<!doctype html><meta charset=utf-8><style>{CSS}</style><img class=fond src="file://{fond}">'
    h += f'<svg width=412 height=915>{points}</svg><div class=epingle style="left:{lieu[0]}px;top:{lieu[1]}px;{a_ep}"></div>'
    if ecran == 'r': h += etiquette_devant(i['etiquette'], fond)
    if not sans: h += f'<div class=auto style="left:{bx - wm / 2}px;top:{by - HM / 2}px;width:{wm}px;height:{HM}px;{a_au}"><img src="file://{V}/{c}-auto.png"></div>'
    return h, (bx, by, wm)

pos = {}
for c in ('FRA', 'PRT', 'IRQ', 'MYS', 'IDN'):
    for e in ('q', 'r'):
        h, pos[c] = page(c, e, False) if e == 'q' or True else None; open(f'{O}/{c}-{e}.html', 'w').write(h)
        open(f'{O}/{c}-{e}-sans.html', 'w').write(page(c, e, False, True)[0])
json.dump(pos, open(f'{O}/positions.json', 'w'))
print(pos)

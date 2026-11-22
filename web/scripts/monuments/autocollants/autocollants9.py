# v9 : image finale calculée à 2× la densité du téléphone (352 px pour 67 px CSS), réduction Lanczos depuis un rendu
# 1600 px, sans filtre médian ; liseré crème de 1 px CSS dessiné à cette résolution ; netteté rendue après réduction.
import sys, os, math
import numpy as np
from PIL import Image, ImageFilter, ImageEnhance
S = sys.argv[1]; sys.path.insert(0, S)
from couleurs import hexa, _hsv_s, eclaircir
from scipy import ndimage
def nettoyer(g):  # retire les miettes détachées : composantes < 2 % de la plus grande
    al = np.asarray(g.getchannel('A')) > 100; lab, n = ndimage.label(al)
    if n < 2: return g
    t = ndimage.sum(al, lab, range(1, n + 1)); garde = np.isin(lab, 1 + np.nonzero(t >= 0.02 * t.max())[0])
    x = np.asarray(g).copy(); x[..., 3] = np.where(garde, x[..., 3], 0); return Image.fromarray(x)
from regles import R
HM, WM, K = 67, 84, 2 * 2.625          # cadre en px CSS ; K px d'image par px CSS
def couleurs(im, pal, tout=False, melange=0.3):
    a = im.getchannel('A'); x = np.asarray(im.convert('RGB'), float); m = np.asarray(a) > 100
    vif = eclaircir(np.asarray(ImageEnhance.Color(im.convert('RGB')).enhance(1.35), float), m)
    if pal:
        L = x @ np.array([0.3, 0.59, 0.11]); lo, hi = np.percentile(L[m], 3), np.percentile(L[m], 97)
        t = np.clip((L - lo) / max(1, hi - lo), 0, 1)
        P = np.stack([hexa(h) for h in pal]); k = np.clip(t * 3, 0, 2.999); i = k.astype(int); f = (k - i)[..., None]
        grad = (P[i] * (1 - f) + P[i + 1] * f) * (1 - melange) + vif * melange
        w = np.clip((_hsv_s(x / 255) - 0.15) / 0.2, 0, 1)[..., None]
        out = grad if tout else grad * (1 - w) + vif * w
    else: out = vif
    o = Image.fromarray(np.clip(out, 0, 255).astype(np.uint8)).convert('RGBA'); o.putalpha(a); return o
def autocollant(f, brut, sortie):
    r = R[f]; g = Image.open(brut).convert('RGBA')
    if r.get('sans_vert'):   # pelouse : pixels franchement verts rendus transparents
        x = np.asarray(g).astype(int); v = (x[..., 1] > x[..., 0] + 25) & (x[..., 1] > x[..., 2] + 25)
        x[..., 3] = np.where(v, 0, x[..., 3]); g = Image.fromarray(x.astype(np.uint8))
    g = nettoyer(g); g = g.crop(g.getbbox())
    s = min(HM / g.height, WM / g.width) * K                     # rendu → image finale
    W, H = max(1, round(g.width * s)), max(1, round(g.height * s))
    pm = np.asarray(g, float); pm[..., :3] *= pm[..., 3:] / 255        # réduction en alpha prémultiplié (pas de frange)
    red = np.stack([np.asarray(Image.fromarray(pm[..., c].astype(np.float32), 'F').resize((W, H), Image.LANCZOS)) for c in range(4)], -1)
    al = np.clip(red[..., 3], 0, 255); rgb = np.where(al[..., None] > 0, red[..., :3] * 255 / np.maximum(al[..., None], 1), 0)
    fig = Image.fromarray(np.clip(np.dstack([rgb, al]), 0, 255).astype(np.uint8), 'RGBA')
    fig = couleurs(fig, r.get('pal'), r.get('tout', False))
    rgb = fig.convert('RGB').filter(ImageFilter.UnsharpMask(1.2, 60, 2)); fig = Image.merge('RGBA', (*rgb.split(), fig.getchannel('A')))
    rr = round(K * 1.0); m = rr + 12; Wp, Hp = W + 2 * m, H + 2 * m
    p = Image.new('RGBA', (Wp, Hp)); p.paste(fig, (m, m), fig)
    a = Image.new('L', (Wp, Hp)); a.paste(fig.getchannel('A'), (m, m))
    plein = a.point(lambda v: 255 if v > 90 else 0).filter(ImageFilter.MaxFilter(2 * rr + 1)).filter(ImageFilter.GaussianBlur(0.8))
    st = Image.new('RGBA', (Wp, Hp)); st.paste(Image.new('RGBA', (Wp, Hp), (255, 248, 231, 255)), (0, 0), plein); st.alpha_composite(p)
    st = st.crop(st.getbbox()); st.save(sortie); return st.width / K, st.height / K
def planches():
    import json
    from regles import EXCLUS
    noms = json.load(open(f'{S}/noms.json'))
    css = open(f'{S}/planche.css').read()
    out = [(f, noms.get(f, f), *autocollant(f, f'{S}/v9/brut/{f}.png', f'{S}/v9/auto/{f}.png')) for f in R if f not in EXCLUS]
    for p in range(0, len(out), 20):
        h = f'<style>{css}</style><div class=g>'
        for f, nom, w, hh in out[p:p + 20]:
            h += f'<div class=c><div class=auto style="width:{w:.1f}px;height:{hh:.1f}px"><img src="auto/{f}.png"></div><div class=n>{nom[:34]}</div></div>'
        open(f'{S}/v9/planche{p // 20 + 1}.html', 'w').write(h + '</div>')
    # planche d'examen : chaque autocollant à sa pleine résolution (2× le téléphone)
    T = 360; cols = 6; ims = [Image.open(f'{S}/v9/auto/{f}.png') for f, *_ in out]
    for q in range(0, len(out), 18):
        part = out[q:q + 18]; pl = Image.new('RGB', (cols * T, ((len(part) + cols - 1) // cols) * (T + 30)), (24, 34, 72))
        from PIL import ImageDraw; dr = ImageDraw.Draw(pl)
        for i, (f, nom, *_) in enumerate(part):
            im = ims[q + i]; x, y = (i % cols) * T, (i // cols) * (T + 30)
            pl.paste(im, (x + (T - im.width) // 2, y + (T - im.height) // 2), im); dr.text((x + 6, y + T + 6), f, fill=(255, 230, 160))
        pl.save(f'{S}/v9/examen{q // 18 + 1}.jpg', quality=88)
    return len(out)
if __name__ == '__main__' and sys.argv[2:] == ['planches']:
    os.makedirs(f'{S}/v9/auto', exist_ok=True); print(planches())

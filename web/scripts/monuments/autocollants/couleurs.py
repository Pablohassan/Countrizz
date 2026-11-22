# Mise en couleur cartoon d'une figurine : texture lissée, palette de quatre tons propre au monument (dégradé sur la
# luminance, légèrement étagé), mêlée à la couleur d'origine pour garder fenêtres et détails ; saturation poussée.
import numpy as np
from PIL import Image, ImageFilter, ImageEnhance
PALETTES = {  # ombre, moyen, clair, lumière
    'FRA': ('#4a3520', '#8f6c3e', '#c9a05e', '#f0d9a0'),   # jaune-brun de 1907, repris en 2024 (paris.fr)
    'PRT': ('#4b4258', '#a8977f', '#e8d6b2', '#fff6e0'),   # calcaire, ombres violettes
    'IRQ': ('#5a3420', '#b0703a', '#e8b064', '#fbe2a6'),   # brique crue dorée
    'MYS': ('#1f2d52', '#5f7fb0', '#b9d0ef', '#f4f9ff'),   # acier et ciel
    'IDN': ('#3a2a33', '#7e5a4f', '#c09272', '#f0d3a8'),   # pierre volcanique chaude
}
def hexa(h): return np.array([int(h[i:i + 2], 16) for i in (1, 3, 5)], float)
def cartoon(fig, c, melange=0.3):
    a = fig.getchannel('A').point(lambda v: 255 if v > 100 else 0)
    rgb = fig.convert('RGB').filter(ImageFilter.MedianFilter(5)).filter(ImageFilter.MedianFilter(5))
    x = np.asarray(rgb, float); m = np.asarray(a) > 0
    L = x @ np.array([0.3, 0.59, 0.11])
    lo, hi = np.percentile(L[m], 3), np.percentile(L[m], 97)
    t = np.clip((L - lo) / max(1, hi - lo), 0, 1)
    t = 0.6 * t + 0.4 * (np.round(t * 3) / 3)                 # léger étagement (cel), sans aplats durs
    P = np.stack([hexa(h) for h in PALETTES[c]]); k = np.clip(t * 3, 0, 2.999); i = k.astype(int); f = (k - i)[..., None]
    grad = P[i] * (1 - f) + P[i + 1] * f
    sat = np.asarray(ImageEnhance.Color(rgb).enhance(1.4), float)
    out = np.clip(grad * (1 - melange) + sat * melange, 0, 255).astype(np.uint8)
    im = Image.fromarray(out).filter(ImageFilter.SMOOTH_MORE)
    im = ImageEnhance.Contrast(ImageEnhance.Color(im).enhance(1.2)).enhance(1.05).convert('RGBA'); im.putalpha(a)
    return im

def _hsv_s(x):
    mx, mn = x.max(-1), x.min(-1); return np.where(mx > 0, (mx - mn) / np.maximum(mx, 1e-6), 0)
def eclaircir(x, m, cible=0.42):
    """Relève la luminance moyenne (0–1) jusqu'à `cible` par une courbe gamma ; ne fonce jamais."""
    L = (x @ np.array([0.3, 0.59, 0.11]))[m].mean() / 255
    if L >= cible: return x
    g = math.log(cible) / math.log(max(L, 0.02)); return 255 * (x / 255) ** g
import math
def cartoon2(fig, pal=None, melange=0.3, tout=False):
    """Direction artistique du 21/11 : palette de quatre tons sur les parties grises, teintes d'origine poussées sur les
    parties colorées, luminance moyenne relevée à 0,42 au moins, texture lissée."""
    a = fig.getchannel('A').point(lambda v: 255 if v > 100 else 0)
    rgb = fig.convert('RGB').filter(ImageFilter.MedianFilter(5)).filter(ImageFilter.MedianFilter(5))
    x = np.asarray(rgb, float); m = np.asarray(a) > 0
    vif = eclaircir(np.asarray(ImageEnhance.Color(rgb).enhance(1.5), float), m)
    if pal:
        L = x @ np.array([0.3, 0.59, 0.11]); lo, hi = np.percentile(L[m], 3), np.percentile(L[m], 97)
        t = np.clip((L - lo) / max(1, hi - lo), 0, 1); t = 0.6 * t + 0.4 * (np.round(t * 3) / 3)
        P = np.stack([hexa(h) for h in pal]); k = np.clip(t * 3, 0, 2.999); i = k.astype(int); f = (k - i)[..., None]
        grad = (P[i] * (1 - f) + P[i + 1] * f) * (1 - melange) + vif * melange
        w = np.clip((_hsv_s(x / 255) - 0.15) / 0.2, 0, 1)[..., None]     # 0 gris → palette, 1 coloré → teinte d'origine
        out = grad if tout else grad * (1 - w) + vif * w
    else:
        out = vif
    im = Image.fromarray(np.clip(out, 0, 255).astype(np.uint8)).filter(ImageFilter.SMOOTH_MORE)
    im = ImageEnhance.Contrast(ImageEnhance.Color(im).enhance(1.15)).enhance(1.05).convert('RGBA'); im.putalpha(a)
    return im

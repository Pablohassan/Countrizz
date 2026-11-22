# Autocollant en rotation : chaque image du tour (Blender) reçoit liseré crème, contour noir et ombre dure, à échelle fixe,
# puis est posée sur l'écran de question (fil et épingle déjà dessinés) ; deux mouvements : tour lent, balancement.
import json, math, sys
from PIL import Image, ImageEnhance, ImageFilter
S, c = sys.argv[1], sys.argv[2]; D = 2.625; HM = 67
sys.path.insert(0, S); from couleurs import cartoon
brut = [Image.open(f'{S}/tour/{c}-brut/{k:03d}.png').convert('RGBA') for k in range(144)]
bb = [b.getbbox() for b in brut]; U = (min(b[0] for b in bb), min(b[1] for b in bb), max(b[2] for b in bb), max(b[3] for b in bb))
k = HM * D / (bb[0][3] - bb[0][1])                   # échelle de la vue de face : la taille ne pulse pas
def coller(im):
    im = im.crop(U); im = im.resize((round(im.width * k), round(im.height * k)), Image.LANCZOS)
    a = im.getchannel('A').point(lambda v: 255 if v > 100 else 0)
    rgb = cartoon(im, c).convert('RGB')
    m = 24; W, H = im.width + 2 * m, im.height + 2 * m
    al = Image.new('L', (W, H)); al.paste(a, (m, m))
    r = round(1.0 * D)
    plein = al.filter(ImageFilter.MaxFilter(2 * (r + 4) + 1)).filter(ImageFilter.GaussianBlur(2)).point(lambda v: 255 if v > 128 else 0).filter(ImageFilter.MinFilter(9))
    trait = plein.filter(ImageFilter.MaxFilter(2 * round(1.2 * D) + 1)); o = round(3 * D)
    out = Image.new('RGBA', (W + o, H + o))
    noir = Image.new('RGBA', (W, H), (0, 0, 0, 255))
    out.paste(noir, (o, o), trait); out.paste(noir, (0, 0), trait)
    out.paste(Image.new('RGBA', (W, H), (255, 248, 231, 255)), (0, 0), plein)
    fig = rgb.convert('RGBA'); fig.putalpha(a); out.alpha_composite(fig, (m, m))
    return out.rotate(4, resample=Image.BICUBIC, expand=True)
pos = json.load(open(f'{S}/v6/positions.json'))[c]; bx, by = pos[0] * D, pos[1] * D
fond = Image.open(f'{S}/v6/{c}-q-sans.png').convert('RGBA')
cache = {}
def image(idx):
    if idx not in cache:
        s = coller(brut[idx]); f = fond.copy()
        bas = s.getbbox()[3]; f.alpha_composite(s, (round(bx - s.width / 2), round(by + HM * D / 2 - bas + 6)))
        x0, y0 = round(bx - 300), round(by - 230); cache[idx] = f.convert('RGB').crop((x0, y0, x0 + 660, y0 + 760)).resize((264, 304), Image.LANCZOS)
    return cache[idx]
fps = 15
tour = []                          # 144 images à 15 i/s : un tour en 9,6 s
bal = [image(round(10 * math.sin(2 * math.pi * t / (4 * fps))) % 144) for t in range(4 * fps * 2)]   # ±25°, 4 s
import os, subprocess
for nom, fr in (('balancement', bal),):
    d = f'{S}/tour/{c}-{nom}'; os.makedirs(d, exist_ok=True)
    for i, im in enumerate(fr): im.save(f'{d}/{i:03d}.png')
    subprocess.run(['ffmpeg', '-loglevel', 'error', '-y', '-framerate', str(fps), '-i', f'{d}/%03d.png', '-vf', 'split[a][b];[a]palettegen=stats_mode=diff[p];[b][p]paletteuse=dither=bayer:bayer_scale=4:diff_mode=rectangle', f'{S}/maq/v6-{c}-{nom}.gif'], check=True)
print('ok', len(tour), len(bal))

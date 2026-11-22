import sys
from PIL import Image, ImageFilter
sys.path.insert(0, sys.argv[1]); from couleurs import cartoon
S = sys.argv[1]; HM = 67
AZ = {'FRA': -120, 'PRT': -60, 'IRQ': -120, 'MYS': -120, 'IDN': -60}
for c, az in AZ.items():
    f = Image.open(f'{S}/fig/{c}{az}.png').convert('RGBA'); f = f.crop(f.getbbox()); fig = cartoon(f, c)
    m = 40; W, H = fig.width + 2 * m, fig.height + 2 * m
    p = Image.new('RGBA', (W, H)); p.paste(fig, (m, m), fig); p.crop(p.getbbox()).save(f'{S}/v6/{c}-fig.png')
    r = max(2, round(1.0 * fig.height / HM)); a = fig.getchannel('A')
    al = Image.new('L', (W, H)); al.paste(a, (m, m))
    plein = al.filter(ImageFilter.MaxFilter(2 * (r + 8) + 1)).filter(ImageFilter.GaussianBlur(4)).point(lambda v: 255 if v > 128 else 0).filter(ImageFilter.MinFilter(17))
    plein = plein.filter(ImageFilter.GaussianBlur(1.5)).point(lambda v: 255 if v > 128 else 0)
    st = Image.new('RGBA', (W, H)); st.paste(Image.new('RGBA', (W, H), (255, 248, 231, 255)), (0, 0), plein); st.alpha_composite(p)
    st.crop(st.getbbox()).save(f'{S}/v6/{c}-auto.png'); print(c, fig.size)

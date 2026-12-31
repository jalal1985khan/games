# Cuts the pictures the game uses out of the two character sheets: python3 art/cut.py
from PIL import Image, ImageDraw, ImageFilter, ImageChops
import os
D = os.path.dirname(os.path.abspath(__file__)); OUT = os.path.join(D, '../src/art')
S = {n: Image.open(os.path.join(D, n + '.jpg')).convert('RGB') for n in ('appu', 'appi')}
def save(im, name, q=86): im.save(os.path.join(OUT, name + '.webp'), quality=q, method=6)
def cut(sheet, box, name, height, tol=26, keep=1, hair=None):  # removes the pale paper around a figure
    im = S[sheet].crop(box); w, h = im.size; big = Image.new('RGB', (w + 4, h + 4), im.getpixel((2, 2))); big.paste(im, (2, 2)); key = (255, 0, 255); f = big.copy()
    ImageDraw.floodfill(f, (0, 0), key, thresh=tol)
    m = Image.new('L', f.size, 255); m.putdata([0 if p == key else 255 for p in f.getdata()])
    m = m.filter(ImageFilter.MinFilter(3)).filter(ImageFilter.GaussianBlur(0.8)); big.putalpha(m); big = big.crop(m.getbbox()); big = big.crop((0, 0, big.width, round(big.height * keep)))
    if hair:  # the top of the figure's head reaches into the logo: leave it out below this line
        A = big.getchannel('A'); W, H = big.size; ImageDraw.Draw(A).polygon([(x * W, y * H) for x, y in hair], fill=0); big.putalpha(A); big = big.crop(A.getbbox())
    big = big.resize((round(big.width * height / big.height), height), Image.LANCZOS); save(big, name)
FACES = ['happy', 'excited', 'surprised', 'sad', 'angry', 'wink']
for n, xs, y, r in (('appu', [103, 280, 455, 622, 795, 953], 698, 86), ('appi', [108, 292, 462, 628, 782, 935], 578, 82)):
    strip = Image.new('RGB', (192 * 6, 192))
    for i, x in enumerate(xs): strip.paste(S[n].crop((x - r, y, x + r, y + 2 * r)).resize((192, 192), Image.LANCZOS), (192 * i, 0))
    save(strip, n + '-faces')
cut('appu', (950, 112, 1222, 592), 'appu-wave', 460, keep=0.8); cut('appi', (950, 72, 1200, 494), 'appi-wave', 460, keep=0.8)
cut('appu', (10, 12, 264, 146), 'appu-logo', 190, hair=[(0.4, 1), (0.4, 0.89), (1, 0.89), (1, 1)]); cut('appi', (12, 8, 280, 134), 'appi-logo', 190, hair=[(0.55, 1), (0.6, 0.9), (0.68, 0.8), (0.78, 0.735), (1, 0.7), (1, 1)])

"""Compose faithful, reusable study assets from the supplied PDF, without redrawing slides.
Usage: python3 scripts/ramadan-2027/build-assets.py /path/to/source.pdf
Requires PyMuPDF, Pillow and numpy. Only selected previews are exported publicly.
"""
import io
import json
import shutil
import sys
from pathlib import Path

import fitz
import numpy as np
from PIL import Image, ImageDraw, ImageFilter, ImageOps

ROOT = Path(__file__).resolve().parents[2]
OUT = ROOT / 'public/assets/richmedia-ramadan-2027'
OUT.mkdir(parents=True, exist_ok=True)
source = Path(sys.argv[1])
pdf = fitz.open(source)
assert len(pdf) >= 25, 'Expected the reviewed 25-slide edition or a newer edition.'

def slide(number, scale=2):
    page = pdf[number - 1]
    pix = page.get_pixmap(matrix=fitz.Matrix(scale, scale), alpha=False)
    return Image.frombytes('RGB', [pix.width, pix.height], pix.samples)

def save_variants(image, name, widths=(800, 1600), quality=91):
    for width in widths:
        sized = image.resize((width, round(image.height * width / image.width)), Image.Resampling.LANCZOS)
        sized.save(OUT / f'{name}-{width}.webp', quality=quality, method=6)

def perspective_layer(image, canvas_size, corners):
    # Inverse projective transform: destination quadrilateral -> intact source slide.
    source_corners = [(0, 0), (image.width, 0), (image.width, image.height), (0, image.height)]
    rows, values = [], []
    for (x, y), (u, v) in zip(corners, source_corners):
        rows += [[x,y,1,0,0,0,-u*x,-u*y],[0,0,0,x,y,1,-v*x,-v*y]]
        values += [u,v]
    coeffs = np.linalg.solve(np.array(rows), np.array(values))
    warped = image.convert('RGBA').transform(canvas_size, Image.Transform.PERSPECTIVE, coeffs, Image.Resampling.BICUBIC)
    shadow_mask = Image.new('L', canvas_size)
    ImageDraw.Draw(shadow_mask).polygon([(x+5,y+30) for x,y in corners],fill=170)
    shadow = Image.new('RGBA',canvas_size,(0,0,0,0))
    shadow.putalpha(shadow_mask.filter(ImageFilter.GaussianBlur(24)))
    shadow.alpha_composite(warped)
    ImageDraw.Draw(shadow).line(corners+[corners[0]], fill=(159,149,186,160), width=2)
    return shadow

pages = {n:slide(n) for n in [1,4,6,7,9,11,14,16,21,25]}
for n in [6,7,9,11,16,21]:
    save_variants(pages[n],f'slide-{n:02}',(800,1600,1920),94)

# 01: Landscape digital publication, not an A4 book. Real cover plus two real slides.
hero = Image.new('RGBA',(3600,2360),(0,0,0,0))
for number,corners in [(9,[(315,60),(1685,195),(1605,925),(245,790)]),(16,[(105,175),(1480,105),(1540,880),(160,950)]),(1,[(135,385),(1590,295),(1660,1065),(195,1150)])]:
    hero.alpha_composite(perspective_layer(slide(number,4),hero.size,[(x*2,y*2) for x,y in corners]))
hero = hero.crop((160,60,3520,2360))
save_variants(hero,'hero',(800,1400,1800,3200),96)

# 02: All charts retain the complete original slides, in a clear editorial triptych.
media = Image.new('RGB',(1920,1536),'#090a10')
media.paste(pages[7].resize((1600,900),Image.Resampling.LANCZOS),(160,28))
for n,x in [(9,24),(11,972)]:
    media.paste(pages[n].resize((924,520),Image.Resampling.LANCZOS),(x,984))
save_variants(media,'media',(800,1600,1920),94)

# 03: Original smartphone simulations and original performance slide.
influence = Image.new('RGB',(1920,1380),'#090a10')
photo = pages[14].crop((1045,0,1920,760))
influence.paste(ImageOps.fit(photo,(650,530)),(1225,30))
influence.paste(pages[16].resize((1700,956),Image.Resampling.LANCZOS),(40,370))
save_variants(influence,'influence',(800,1600),93)

# 04: Faithful storyboard from slide 21. No replacement typography or imagery.
storyboard = pages[21].crop((68,286,1858,890))
save_variants(storyboard,'storyboard',(800,1600,1920),94)

# 05: The six sector photographs are extracted from the existing methodology collage.
sector_crops = [
    ('fmcg',(914,654,1329,1034)),
    ('retail',(915,420,1300,740)),
    ('immobilier',(1515,25,1920,420)),
    ('automobile',(1340,720,1910,1035)),
    ('education',(1040,0,1510,460)),
    ('telephonie',(1450,425,1905,748)),
]
mosaic = Image.new('RGB',(1920,1040),'#030407')
for i,(label,box) in enumerate(sector_crops):
    tile=ImageOps.fit(pages[4].crop(box),(624,504),method=Image.Resampling.LANCZOS)
    mosaic.paste(tile,((i%3)*648,(i//3)*536))
    save_variants(tile,'sector-'+label,(480,720),91)
save_variants(mosaic,'methodology',(800,1600,1920),92)

# 06: Exact official cover, centered in a 1200 x 630 sharing-safe canvas.
og = Image.new('RGB',(1200,630),'#030407')
og.paste(pages[1].resize((1024,576),Image.Resampling.LANCZOS),(88,27))
og.save(OUT/'og-cover.jpg',quality=96,subsampling=0,optimize=True)
og.save(OUT/'og-cover.webp',quality=95,method=6)

# Official blue-suit portrait from slide 25, without facial/wardrobe modification.
portrait=pages[25].crop((1370,166,1905,975))
save_variants(portrait,'founder',(480,800),95)

destination=ROOT/'private/ramadan-2027/guide.pdf'
destination.parent.mkdir(parents=True,exist_ok=True)
shutil.copyfile(source,destination)
inventory={p.name:{'bytes':p.stat().st_size,'dimensions':list(Image.open(p).size)} for p in sorted(OUT.glob('*')) if p.suffix in ['.webp','.jpg']}
(ROOT/'docs/ramadan-2027/asset-inventory.json').write_text(json.dumps(inventory,ensure_ascii=False,indent=2)+'\n')
print(f'{len(inventory)} image assets. Original PDF copied unchanged ({len(pdf)} slides).')

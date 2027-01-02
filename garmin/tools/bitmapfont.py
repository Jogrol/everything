"""Zet Geist om naar bitmap-lettertypes voor Connect IQ. Gebruikt door de tools van de horloge-apps."""
from PIL import Image, ImageDraw, ImageFont


def bewaar(uit, naam, hoogte, basis, tekens):
    """tekens: (code, beeld, xoffset, yoffset, xadvance). Wit op zwart, zoals Connect IQ het leest."""
    breed, x, y, rij, plek = 256, 1, 1, 0, []
    for c, im, *_ in tekens:
        if x + im.width + 1 > breed:
            x, y, rij = 1, y + rij + 1, 0
        plek.append((x, y)); x += im.width + 1; rij = max(rij, im.height)
    hoog = y + rij + 1
    vel = Image.new('L', (breed, hoog), 0)
    regels = [f'info face="{naam}" size={hoogte} bold=0 italic=0 charset="" unicode=1 stretchH=100 smooth=1 aa=1 padding=0,0,0,0 spacing=1,1 outline=0',
              f'common lineHeight={hoogte} base={basis} scaleW={breed} scaleH={hoog} pages=1 packed=0 alphaChnl=1 redChnl=0 greenChnl=0 blueChnl=0',
              f'page id=0 file="{naam}.png"', f'chars count={len(tekens)}']
    for (c, im, xo, yo, adv), (x, y) in zip(tekens, plek):
        vel.paste(im, (x, y))
        regels.append(f'char id={c} x={x} y={y} width={im.width} height={im.height} xoffset={xo} yoffset={yo} xadvance={adv} page=0 chnl=15')
    vel.save(uit / 'fonts' / f'{naam}.png')
    (uit / 'fonts' / f'{naam}.fnt').write_text('\n'.join(regels) + '\n')


def letters(uit, ttf, naam, maat, spatiering, tekens, even_breed=False):
    """even_breed: alle cijfers even breed, zodat een lopende klok niet heen en weer springt."""
    font = ImageFont.truetype(ttf, maat)
    basis, onder = font.getmetrics()
    lijst, extra = [], {'features': ['tnum']} if even_breed else {}
    for c in sorted(set(tekens)):
        l, t, r, b = font.getbbox(c, **extra)
        im = Image.new('L', (max(1, r - l), max(1, b - t)), 0)
        ImageDraw.Draw(im).text((-l, -t), c, font=font, fill=255, **extra)
        # Het horloge kapt het laatste teken af op zijn eigen breedte: nooit smaller dan de inkt.
        inkt = im.point(lambda v: 255 if v > 60 else 0).getbbox()
        lijst.append((ord(c), im, l, t, max(round(font.getlength(c, **extra) + spatiering * maat), l + inkt[2] if inkt else 0)))
    bewaar(uit, naam, basis + onder, basis, lijst)

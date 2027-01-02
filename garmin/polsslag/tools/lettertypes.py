"""Maakt de bitmap-lettertypes en het app-icoon van Polsslag. Gebruik: python3 lettertypes.py <map met Geist 500.ttf>"""
import json, pathlib, subprocess, sys
from PIL import Image

UIT = pathlib.Path(__file__).resolve().parent.parent / 'resources'
TTF = str(pathlib.Path(sys.argv[1]) / '500.ttf')
sys.path.insert(0, str(pathlib.Path(__file__).resolve().parents[2] / 'tools'))
from bitmapfont import bewaar, letters

CIJFERS = '0123456789:-'
LETTERS = ''.join(map(chr, range(97, 123)))
letters(UIT, TTF, 'groot', 80, 0, CIJFERS, True)
letters(UIT, TTF, 'band', 56, 0, CIJFERS, True)
letters(UIT, TTF, 'kop', 32, -.03, LETTERS + 'FHKRSTW0123456789:-,? ')
letters(UIT, TTF, 'midden', 25, -.03, LETTERS + 'BFHKMPRSTVWZ0123456789:-, ')
letters(UIT, TTF, 'klein', 20, -.02, LETTERS + 'ABCDEFGHIKLMNOPRSTUVWZ0123456789:-,?+/ ')

SPORT = [
    '<circle cx="15" cy="4.800" r="1.800"/><path d="M6 11l3.500-3 4 .5-2.500 5 3.500 2.500-1 5M11 13.500 9 17.500H5M13.500 8.500l2 3h3"/>',
    '<circle cx="12.500" cy="4.500" r="1.800"/><path d="M12 8.500l-1 6 3.500 2.500 1 4M11 14.500 9 21M8 12.500l1-3 3-1 2 3 2.500 1"/>',
    '<circle cx="6" cy="16" r="3.800"/><circle cx="18" cy="16" r="3.800"/><path d="M6 16l3.500-7h6L18 16M9.500 9l3 7h-6M15.500 9l-3 7M14.500 6h2M8.500 7h2.500"/>',
    '<path d="M7 7v10M17 7v10M4 9.500v5M20 9.500v5M7 12h10"/>',
]
svg = lambda p: f'<svg width="42" height="42" viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" style="display:block">{p}</svg>'
blad = '<body style="margin:0;background:#000">' + ''.join(map(svg, SPORT))
ster = ('<body style="margin:0;background:#000"><svg width="40" height="40" viewBox="0 0 40 40" style="display:block"><circle cx="20" cy="20" r="20" fill="#005555"/>'
        '<path d="M8 20h5l3.500-8 6 16 3.500-8h6" fill="none" stroke="#fff" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/></svg>')
js = '''const{chromium}=require('playwright');(async()=>{const[a,b,u]=JSON.parse(process.argv[1]);const br=await chromium.launch();
for(const[h,w,hh,f]of[[a,42,%d,'/_iconen.png'],[b,40,40,'/drawables/launcher.png']]){const p=await br.newPage({viewport:{width:w,height:hh}});await p.setContent(h);await p.screenshot({path:u+f})}
await br.close()})()''' % (42 * len(SPORT))
subprocess.run(['node', '-e', js, json.dumps([blad, ster, str(UIT)])], check=True)
vel = Image.open(UIT / '_iconen.png').convert('L')
bewaar(UIT, 'icoon', 42, 42, [(97 + i, vel.crop((0, 42 * i, 42, 42 * i + 42)), 0, 0, 42) for i in range(len(SPORT))])
(UIT / '_iconen.png').unlink()

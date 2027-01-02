"""Maakt de bitmap-lettertypes en het app-icoon. Gebruik: python3 lettertypes.py <map met Geist 500.ttf>"""
import json, pathlib, subprocess, sys
from PIL import Image

UIT = pathlib.Path(__file__).resolve().parent.parent / 'resources'
TTF = str(pathlib.Path(sys.argv[1]) / '500.ttf')
sys.path.insert(0, str(pathlib.Path(__file__).resolve().parents[2] / 'tools'))
from bitmapfont import bewaar, letters


KLEIN = ''.join(map(chr, range(97, 123)))
letters(UIT, TTF, 'tijd', 88, 0, '0123456789:')  # Plaat.tijd schuift de cijfers zelf tegen elkaar
letters(UIT, TTF, 'waarde', 23, -.03, '0123456789.-° dm')
letters(UIT, TTF, 'tekst', 21, -.02, KLEIN + 'AGKLUWZ0123456789:+-° ')

ICONEN = [  # volgorde: Keuzes, dan hart vol, vink, bericht, wekker, maan, telefoon weg
    '<path d="M12 20S3.500 14.800 3.500 9A4.500 4.500 0 0 1 12 7a4.500 4.500 0 0 1 8.500 2C20.500 14.800 12 20 12 20z"/>',
    '<path d="M4 19V14h5V9.500h5V5h6"/>',
    '<path d="M3.500 7.500h14.500v9H3.500zM21 10.500v3M7.500 12h3.500"/>',
    '<path d="M7 18.500a4 4 0 0 1 0-8 5.500 5.500 0 0 1 10.500 1 3.500 3.500 0 0 1 0 7z"/>',
    '<path d="M13 3 5.500 13.500H11L10 21l8-11h-5.500z"/>',
    '<path d="M12 21a6 6 0 0 1-6-6c0-4.500 5-6 5-12 4 2.500 7 7 7 12a6 6 0 0 1-6 6z"/>',
    '<path d="M3 18.500 9.500 7l4 7 2-3 5.500 7.500z"/>',
    '<path fill="#fff" d="M12 20S3.500 14.800 3.500 9A4.500 4.500 0 0 1 12 7a4.500 4.500 0 0 1 8.500 2C20.500 14.800 12 20 12 20z"/>',
    '<path d="m5 12.500 4.500 4.500L19 7.500"/>',
    '<path d="M4 5.500h16v11h-9l-4 3.500v-3.500H4z"/>',
    '<circle cx="12" cy="13" r="7"/><path d="M12 9.500V13l2.500 1.500M4 6l3-2.500M20 6l-3-2.500"/>',
    '<path d="M19.500 14.500A8.200 8.200 0 1 1 9.500 4.500a6.700 6.700 0 0 0 10 10z"/>',
    '<path d="M8 2.500h8a2 2 0 0 1 2 2v15a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2v-15a2 2 0 0 1 2-2zM3 3l18 18"/>',
]
svg = lambda n, p: f'<svg width="{n}" height="{n}" viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" style="display:block">{p}</svg>'
blad = '<body style="margin:0;background:#000">' + ''.join(svg(20, p) for p in ICONEN)
ster = ('<body style="margin:0;background:#000"><svg width="40" height="40" viewBox="0 0 40 40" style="display:block"><circle cx="20" cy="20" r="20" fill="#fff"/>'
        '<path d="M20 20 12 14M20 20l10-7" stroke="#000" stroke-width="3.5" stroke-linecap="round"/><circle cx="20" cy="31" r="2.6" fill="#FFAA00"/></svg>')
js = '''const{chromium}=require('playwright');(async()=>{const[a,b,u]=JSON.parse(process.argv[1]);const br=await chromium.launch();
for(const[h,w,hh,f]of[[a,20,%d,'/_iconen.png'],[b,40,40,'/drawables/launcher.png']]){const p=await br.newPage({viewport:{width:w,height:hh}});await p.setContent(h);await p.screenshot({path:u+f})}
await br.close()})()''' % (20 * len(ICONEN))
subprocess.run(['node', '-e', js, json.dumps([blad, ster, str(UIT)])], check=True)
vel = Image.open(UIT / '_iconen.png').convert('L')
bewaar(UIT, 'icoon', 20, 20, [(97 + i, vel.crop((0, 20 * i, 20, 20 * i + 20)), 0, 0, 20) for i in range(len(ICONEN))])
(UIT / '_iconen.png').unlink()

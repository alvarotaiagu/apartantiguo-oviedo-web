# Letras AUTOALOJADAS (SIL Open Font License 1.1), bajadas una vez de Google Fonts a fuentes/ y css/fuentes.css.
#   python -I -X utf8 scripts/fuentes.py
# - Instrument Sans (Rodrigo Fuenzalida y Jordan Egstad), variable en peso (400-700) y en anchura (75-100 %): una sola
#   familia para toda la web. Estrecha y firme en los rótulos de la maqueta y las cifras (como los rótulos de un plano de
#   arquitecto), a su anchura normal en el texto. Nada de serif.
#   Respaldo mientras carga: «Instrument reserva» (Arial con métricas ajustadas, abajo).
# - Comprueba €, ñ, tildes, ¡ ¿ « » y cifras tabulares con fontTools. No sale en ninguna web de la cartera (2026-12-01).
import re, time, urllib.request
from pathlib import Path

RAIZ = Path(__file__).resolve().parent.parent
DEST = RAIZ / 'fuentes'; DEST.mkdir(exist_ok=True)
UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0 Safari/537.36'
FAMILIAS = [('Instrument Sans', 'instrument-sans', 'family=Instrument+Sans:wdth,wght@75..100,400..700')]


def pedir(url):
    req = urllib.request.Request(url, headers={'User-Agent': UA})
    with urllib.request.urlopen(req, timeout=60) as r:
        return r.read()


css = ['/* Letras autoalojadas (scripts/fuentes.py). Instrument Sans, SIL Open Font License 1.1. Subconjuntos latin y latin-ext. */']
for fam, corto, consulta in FAMILIAS:
    hoja = pedir('https://fonts.googleapis.com/css2?' + consulta + '&display=swap').decode('utf-8')
    for sub, bloque in re.findall(r'/\* ([a-z-]+) \*/\s*(@font-face \{.*?\})', hoja, re.S):
        if sub not in ('latin', 'latin-ext'):
            continue
        url = re.search(r'url\((https://[^)]+\.woff2)\)', bloque).group(1)
        peso = re.search(r'font-weight: ([\d ]+)', bloque).group(1).strip()
        ancho = re.search(r'font-stretch: ([\d% ]+)', bloque).group(1).strip()
        rango = re.search(r'unicode-range: ([^;]+);', bloque).group(1)
        f = f'{corto}-{sub}.woff2'
        if not (DEST / f).exists():
            (DEST / f).write_bytes(pedir(url)); time.sleep(0.4)
        css.append(f'@font-face {{ font-family: "{fam}"; font-style: normal; font-weight: {peso}; font-stretch: {ancho}; font-display: swap; src: url(../fuentes/{f}) format("woff2"); unicode-range: {rango}; }}')
        print(fam, sub, f)
css.append('@font-face { font-family: "Instrument reserva"; src: local("Arial"); size-adjust: 97%; ascent-override: 100%; descent-override: 25.8%; line-gap-override: 0%; }')
(RAIZ / 'css/fuentes.css').write_text('\n'.join(css) + '\n', encoding='utf-8')

from fontTools.ttLib import TTFont
NECESARIOS = '€ñÑáéíóúüÁÉÍÓÚ¡¿«»º·’°×'
for f in sorted(DEST.glob('*-latin.woff2')):
    t = TTFont(f)
    cmap = t.getBestCmap()
    faltan = [c for c in NECESARIOS if ord(c) not in cmap]
    feats = sorted({fr.FeatureTag for fr in t['GSUB'].table.FeatureList.FeatureRecord}) if 'GSUB' in t else []
    hh = t['hhea']; upm = t['head'].unitsPerEm
    print(' ', f.name, f.stat().st_size // 1024, 'KB', 'faltan: ' + ' '.join(faltan) if faltan else 'glifos bien', 'tnum' if 'tnum' in feats else 'SIN tnum', 'asc', hh.ascent / upm, 'desc', hh.descent / upm)
print('→ css/fuentes.css, fuentes/*.woff2')

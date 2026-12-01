# La marca: SU logo, tal cual (las dos A unidas, verde botella), sin redibujar.
#   python -I -X utf8 scripts/marca.py
# - ref/origen/logo-apartantiguo.jpg (425 × 241, verde sobre blanco): el verde se MIDE (el más frecuente de los píxeles
#   oscuros) y el blanco se vuelve transparente con un alfa sacado de la distancia al blanco (bordes suaves, el mismo
#   dibujo). Sale marca/logo-original.png y .webp a su tamaño (nunca más grande).
# - Favicons (32, 180, 512) y favicon.svg: el mismo logo sobre la escayola, centrado.
# - img/og.jpg (1.200 × 630): la fachada de Altamirano (2048 px, se reduce) con el logo en una pastilla clara.
# - Escribe marca/logo.json con el verde medido y las medidas.
# PENDIENTE: pedir el logo en vector (está en PENDIENTES.md).
import base64, io, json
from collections import Counter
from pathlib import Path
import numpy as np
from PIL import Image

RAIZ = Path(__file__).resolve().parent.parent
M = RAIZ / 'marca'; M.mkdir(exist_ok=True)
src = Image.open(RAIZ / 'ref/origen/logo-apartantiguo.jpg').convert('RGB')
a = np.asarray(src).astype(np.float32)
oscuros = [tuple(p) for p in a.reshape(-1, 3).astype(int) if p.sum() < 400]
verde = Counter(oscuros).most_common(1)[0][0]
hexv = '#%02X%02X%02X' % verde
# alfa: 0 en el blanco, 1 en el verde (proyección sobre la recta blanco → verde)
blanco = np.array([255, 255, 255], np.float32); v = np.array(verde, np.float32)
t = ((blanco - a) @ (blanco - v)) / float((blanco - v) @ (blanco - v))
alfa = np.clip(t, 0, 1)
alfa[alfa < 0.04] = 0
rgba = np.zeros((*alfa.shape, 4), np.uint8)
rgba[..., :3] = verde
rgba[..., 3] = (alfa * 255 + 0.5).astype(np.uint8)
logo = Image.fromarray(rgba, 'RGBA')
caja = logo.getbbox()
logo = logo.crop((max(0, caja[0] - 4), max(0, caja[1] - 4), min(logo.width, caja[2] + 4), min(logo.height, caja[3] + 4)))
logo.save(M / 'logo-original.png', optimize=True)
logo.save(M / 'logo-original.webp', quality=92, method=6)
# versión clara (para el pie sobre el verde): el mismo dibujo en escayola
clara = logo.copy(); px = np.asarray(clara).copy(); px[..., :3] = (242, 242, 238); Image.fromarray(px, 'RGBA').save(M / 'logo-claro.webp', quality=92, method=6)

ESCAYOLA = (242, 242, 238)


def icono(n, margen=0.14):
    lienzo = Image.new('RGBA', (n, n), ESCAYOLA + (255,))
    w = int(n * (1 - 2 * margen)); h = round(logo.height * w / logo.width)
    l = logo.resize((w, h), Image.LANCZOS)
    lienzo.alpha_composite(l, ((n - w) // 2, (n - h) // 2))
    return lienzo.convert('RGB')


icono(32, 0.06).save(M / 'favicon-32.png', optimize=True)
icono(180).save(M / 'apple-touch-icon.png', optimize=True)
icono(512).save(M / 'icono-512.png', optimize=True)
b = io.BytesIO(); icono(128, 0.08).save(b, 'PNG', optimize=True)
(M / 'favicon.svg').write_text(f'<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" viewBox="0 0 128 128"><image width="128" height="128" href="data:image/png;base64,{base64.b64encode(b.getvalue()).decode()}"/></svg>\n', encoding='utf-8')

# og: la fachada de Altamirano, reducida (2048 → 1200), y el logo en una pastilla clara
f = Image.open(RAIZ / 'ref/origen/Apartamentos-Altamirano.jpg').convert('RGB')
W, H = f.size; hh = round(W * 630 / 1200); y0 = max(0, int((H - hh) * 0.45))
og = f.crop((0, y0, W, y0 + hh)).resize((1200, 630), Image.LANCZOS).convert('RGBA')
pw, ph = 250, 150
pastilla = Image.new('RGBA', (pw, ph), ESCAYOLA + (240,))
lw = 190; l = logo.resize((lw, round(logo.height * lw / logo.width)), Image.LANCZOS)
pastilla.alpha_composite(l, ((pw - lw) // 2, (ph - l.height) // 2))
og.alpha_composite(pastilla, (48, 630 - ph - 48))
(RAIZ / 'img').mkdir(exist_ok=True)
og.convert('RGB').save(RAIZ / 'img/og.jpg', quality=84, optimize=True, progressive=True)

(M / 'logo.json').write_text(json.dumps({'verde': hexv, 'origen': 'ref/origen/logo-apartantiguo.jpg', 'logo_original': {'ancho': logo.width, 'alto': logo.height}}, indent=1), encoding='utf-8')
print('verde medido', hexv, 'logo', logo.size, '→ marca/, img/og.jpg')

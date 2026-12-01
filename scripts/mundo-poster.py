# El póster de la portada: el plano de la maqueta en la MISMA axonometría y el mismo encuadre que el plan B y el
# primer fotograma del 3D en s = 0 (la ciudad aún plana: luego se levanta). Sin Three.js, sin letras: se pinta antes que
# nada (LCP). Fondo transparente fuera del bloque (se ve el fondo del hueco); el canto del bloque en sus dos caras.
# Salida: img/mundo/poster-1280x720.webp, -1920x1080, -720x1280, -1080x1920
# Constantes (las mismas que js/mundo.js): vista0 de data/mundo-escena.json, medio campo de 15°, ancla de la vista
# (60 % / 46 % en horizontal; 50 % / 40 % en vertical), canto de 14 m.
# Uso: python -I -X utf8 scripts/mundo-poster.py
import json, math, pathlib
import numpy as np
from scipy import ndimage
from PIL import Image

R = pathlib.Path(__file__).resolve().parent.parent
E = json.loads((R / 'data' / 'mundo-escena.json').read_text(encoding='utf-8'))
V, cj = E['vista0'], E['caja']
SUELO = np.asarray(Image.open(R / 'img' / 'mundo' / 'suelo-2048.webp').convert('RGB'), np.float32)
IH, IW = SUELO.shape[:2]
a, e = math.radians(V['az']), math.radians(V['el'])
hx, hz = -math.sin(a), math.cos(a); rx, rz = -hz, hx; se, ce = math.sin(e), math.cos(e)
BASE = 14
CANTO_L, CANTO_R = np.array([0xD3, 0xCE, 0xC3], np.float32), np.array([0xDD, 0xD8, 0xCE], np.float32)
TAN = math.tan(math.radians(15))
tx, tz = V['t']
ut, vt = tx * rx + tz * rz, (tx * hx + tz * hz) * se


def poster(w, h):
    SS = 2; W2, H2 = w * SS, h * SS
    P = min(W2, H2) / (2 * V['d'] * TAN)                 # píxeles por metro
    ax, ay = (W2 * 0.6, H2 * 0.46) if w >= h else (W2 * 0.5, H2 * 0.4)
    sx, sy = np.meshgrid(np.arange(W2) + 0.5, np.arange(H2) + 0.5)
    u = (sx - ax) / P + ut; v = -(sy - ay) / P + vt
    # suelo (y = 0): u = x·rx + z·rz ; v/se = x·hx + z·hz
    det = rx * hz - rz * hx
    w_ = v / se
    x = (u * hz - rz * w_) / det; z = (rx * w_ - u * hx) / det
    dentro = (x >= cj['x0']) & (x <= cj['x1']) & (z >= cj['z0']) & (z <= cj['z1'])
    fi = (z - cj['z0']) / (cj['z1'] - cj['z0']) * IH - 0.5; co = (x - cj['x0']) / (cj['x1'] - cj['x0']) * IW - 0.5
    rgb = np.stack([ndimage.map_coordinates(SUELO[..., k], [fi, co], order=1, mode='nearest') for k in range(3)], -1) * 0.95
    alfa = dentro.astype(np.float32)
    # el canto: caras con la normal hacia el que mira
    for (p0, p1, n) in (((cj['x0'], cj['z1']), (cj['x1'], cj['z1']), (0, 1)), ((cj['x0'], cj['z0']), (cj['x0'], cj['z1']), (-1, 0)),
                        ((cj['x1'], cj['z0']), (cj['x1'], cj['z1']), (1, 0)), ((cj['x0'], cj['z0']), (cj['x1'], cj['z0']), (0, -1))):
        if n[0] * hx + n[1] * hz >= 0: continue
        col = CANTO_L if n[0] * rx + n[1] * rz < 0 else CANTO_R
        if n[1] != 0:   # cara z = cte: x de u
            zc = p0[1]; xc = (u - zc * rz) / rx if abs(rx) > 1e-9 else np.full_like(u, np.nan)
            y = (v - (xc * hx + zc * hz) * se) / ce; m = (xc >= cj['x0']) & (xc <= cj['x1'])
        else:
            xc = p0[0]; zc2 = (u - xc * rx) / rz if abs(rz) > 1e-9 else np.full_like(u, np.nan)
            y = (v - (xc * hx + zc2 * hz) * se) / ce; m = (zc2 >= cj['z0']) & (zc2 <= cj['z1'])
        m &= (y <= 0) & (y >= -BASE) & ~dentro
        rgb[m] = col; alfa[m] = 1
    im = np.dstack([np.clip(rgb, 0, 255), alfa * 255]).astype(np.uint8)
    return Image.fromarray(im, 'RGBA').resize((w, h), Image.LANCZOS)


for w, h in ((1280, 720), (1920, 1080), (720, 1280), (1080, 1920)):
    f = R / 'img' / 'mundo' / f'poster-{w}x{h}.webp'
    poster(w, h).save(f, quality=82, method=6)
    print(f.name, f.stat().st_size // 1024, 'KB')

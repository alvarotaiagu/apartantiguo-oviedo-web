# La maqueta de Apartantiguo: el Oviedo Antiguo y su alrededor con los edificios reales del Catastro.
# Salida: data/mundo-escena.json   relieve, edificios (huella, base, alto, cliente, retraso de la obra), torre de la
#                                  Catedral, árboles, jardín de San Isidoro, edificios que se resaltan por sitio
#         img/mundo/suelo-2048.webp y suelo-1024.webp   el plano de la maqueta: manzanas (parcelas del Catastro) claras,
#                                  calles y plazas un punto más oscuras, parques un poco más cálidos, lindes finas
#
# Fuentes: Catastro INSPIRE (wfsBU BuildingPart y wfsCP CadastralParcel), MDT05 del IGN (CC BY 4.0), OpenStreetMap
# (árboles, parques, plazas peatonales, Catedral y su torre; ODbL). Ver MUNDO.md, «La maqueta».
#
# Coordenadas: metros desde el portal de Altamirano 13 (x al este, z al sur, y arriba desde su cota).
# Uso: python -I -X utf8 scripts/mundo-datos.py
import json, math, runpy, pathlib, hashlib
from concurrent.futures import ThreadPoolExecutor
import numpy as np
from scipy import ndimage
from PIL import Image, ImageDraw

C = runpy.run_path(str(pathlib.Path(__file__).with_name('mundo-comun.py')))
R, DATA, CACHE, HOY = C['R'], C['DATA'], C['CACHE'], C['HOY']
IMG = R / 'img' / 'mundo'; IMG.mkdir(parents=True, exist_ok=True)

CASAS = json.loads((DATA / 'mundo-casas.json').read_text(encoding='utf-8'))
SIT = json.loads((DATA / 'mundo-sitios.json').read_text(encoding='utf-8'))
LAT0, LON0, COTA0 = CASAS['altamirano']['lat'], CASAS['altamirano']['lon'], CASAS['altamirano']['cota']
KX, KZ = 111320 * math.cos(math.radians(LAT0)), 110950.0


def loc(lat, lon): return ((np.asarray(lon, np.float64) - LON0) * KX, (LAT0 - np.asarray(lat, np.float64)) * KZ)
def geo(x, z): return (LAT0 - np.asarray(z, np.float64) / KZ, LON0 + np.asarray(x, np.float64) / KX)


# El corte de la maqueta (dentro de la caja de descarga CAJA): de la estación de tren (oeste) a San Pelayo (este),
# de la estación de autobuses (norte) al Campillín (sur). En metros, redondeado a 10 m.
CORTE = dict(O=-5.8578, E=-5.8388, S=43.3572, N=43.3700)
X0 = math.floor(float(loc(LAT0, CORTE['O'])[0]) / 10) * 10; X1 = math.ceil(float(loc(LAT0, CORTE['E'])[0]) / 10) * 10
Z0 = math.floor(float(loc(CORTE['N'], LON0)[1]) / 10) * 10; Z1 = math.ceil(float(loc(CORTE['S'], LON0)[1]) / 10) * 10
PA = np.array(loc(CASAS['altamirano']['lat'], CASAS['altamirano']['lon'])); PS = np.array(loc(CASAS['san-isidoro']['lat'], CASAS['san-isidoro']['lon']))
MITAD = (PA + PS) / 2
print(f'corte: x {X0} … {X1} ({X1 - X0} m), z {Z0} … {Z1} ({Z1 - Z0} m)')

# ------------------------------------------------------------------ relieve (MDT05 a 10 m, suavizado un poco)
PASO = 10
gx = np.arange(X0, X1 + 0.1, PASO); gz = np.arange(Z0, Z1 + 0.1, PASO)
GX, GZ = np.meshgrid(gx, gz)
la, lo = geo(GX.ravel(), GZ.ravel())
H = C['altura_geo'](la, lo).reshape(GX.shape) - COTA0
H = ndimage.gaussian_filter(H, 0.8, mode='nearest')
print(f'relieve: {H.shape[1]} × {H.shape[0]} puntos, de {H.min():+.1f} a {H.max():+.1f} m (cota del portal {COTA0} m)')


def suelo(x, z):
    """Altura del relieve (ya suavizado) en (x, z), bilineal."""
    fx = (np.atleast_1d(np.asarray(x, np.float64)) - X0) / PASO; fz = (np.atleast_1d(np.asarray(z, np.float64)) - Z0) / PASO
    return ndimage.map_coordinates(H, [fz, fx], order=1, mode='nearest')


# ------------------------------------------------------------------ geometría plana
def area(P):
    P = np.asarray(P); return 0.5 * float(np.sum(P[:, 0] * np.roll(P[:, 1], -1) - np.roll(P[:, 0], -1) * P[:, 1]))


def dp(P, eps):
    P = np.asarray(P, np.float64)
    if len(P) < 4: return P
    keep = np.zeros(len(P), bool); keep[0] = keep[-1] = True; pila = [(0, len(P) - 1)]
    while pila:
        a_, b_ = pila.pop()
        if b_ <= a_ + 1: continue
        ab = P[b_] - P[a_]; L = np.hypot(*ab)
        dd = np.abs(ab[0] * (P[a_ + 1:b_, 1] - P[a_, 1]) - ab[1] * (P[a_ + 1:b_, 0] - P[a_, 0])) / L if L > 0 else np.hypot(*(P[a_ + 1:b_] - P[a_]).T)
        i = int(dd.argmax())
        if dd[i] > eps: keep[a_ + 1 + i] = True; pila += [(a_, a_ + 1 + i), (a_ + 1 + i, b_)]
    return P[keep]


def dp_anillo(P, eps):
    P = np.asarray(P, np.float64); k = int(np.hypot(*(P - P[0]).T).argmax())
    a_ = dp(P[:k + 1], eps); b_ = dp(np.vstack([P[k:], P[:1]]), eps)
    return np.vstack([a_[:-1], b_[:-1]])


def recorta(P, x0, x1, z0, z1):
    """Sutherland-Hodgman contra el rectángulo del corte."""
    def corta(pts, dentro, cruce):
        out = []
        for i in range(len(pts)):
            a, b = pts[i - 1], pts[i]
            if dentro(b):
                if not dentro(a): out.append(cruce(a, b))
                out.append(b)
            elif dentro(a): out.append(cruce(a, b))
        return out
    pts = [tuple(p) for p in P]
    for eje, lim, mayor in ((0, x0, True), (0, x1, False), (1, z0, True), (1, z1, False)):
        if not pts: break
        den = (lambda p, e=eje, l=lim, m=mayor: p[e] >= l if m else p[e] <= l)
        def cru(a, b, e=eje, l=lim):
            t = (l - a[e]) / (b[e] - a[e]); q = [a[0] + t * (b[0] - a[0]), a[1] + t * (b[1] - a[1])]; q[e] = l; return tuple(q)
        pts = corta(pts, den, cru)
    return np.array(pts)


def limpia(P, tol=0.15):
    """Quita vértices repetidos (a menos de tol m del anterior)."""
    out = []
    for p in P:
        if not out or math.hypot(p[0] - out[-1][0], p[1] - out[-1][1]) > tol: out.append(p)
    if len(out) > 2 and math.hypot(out[0][0] - out[-1][0], out[0][1] - out[-1][1]) <= tol: out.pop()
    return np.array(out)


def alto(pisos):
    """Altura de la maqueta para n plantas sobre rasante: baja de 4,2 m, las demás de 3,1 m y 0,6 m de remate."""
    return 4.2 + (pisos - 1) * 3.1 + 0.6


# ------------------------------------------------------------------ OSM: Catedral y torre, iglesias, árboles, parques, plazas
c = C['CAJA']; bb = f"{c['S']},{c['O']},{c['N']},{c['E']}"
q = f'''[out:json][timeout:180];
(
 node["natural"="tree"]({bb});
 way["natural"="tree_row"]({bb});
 nwr["leisure"~"^(park|garden|playground)$"]({bb});
 nwr["landuse"~"^(grass|recreation_ground|village_green)$"]({bb});
 nwr["building"~"^(cathedral|church|chapel)$"]({bb});
 way(683122084);
 nwr["highway"="pedestrian"]["area"="yes"]({bb});
 relation["highway"="pedestrian"]({bb});
 way["highway"]({bb});
);
out tags geom;'''
OSM = C['overpass'](q, 'mundo-osm-maqueta.json')['elements']


def anillos_osm(e):
    """Contornos exteriores [(x, z) …] de una vía cerrada o de una relación (multipolígono: une los trozos 'outer')."""
    if e['type'] == 'way':
        g = e.get('geometry') or []
        return [np.array(loc([p['lat'] for p in g], [p['lon'] for p in g])).T] if len(g) >= 4 and g[0] == g[-1] else []
    trozos = [[(p['lat'], p['lon']) for p in m['geometry']] for m in e.get('members', []) if m.get('role') == 'outer' and m.get('geometry')]
    out = []
    while trozos:
        r = trozos.pop(0)
        cambio = True
        while r[0] != r[-1] and cambio:
            cambio = False
            for i, t in enumerate(trozos):
                if t[0] == r[-1]: r += t[1:]; trozos.pop(i); cambio = True; break
                if t[-1] == r[-1]: r += t[::-1][1:]; trozos.pop(i); cambio = True; break
        if len(r) >= 4 and r[0] == r[-1]:
            out.append(np.array(loc([p[0] for p in r], [p[1] for p in r])).T)
    return out


TORRE = next(anillos_osm(e)[0] for e in OSM if e['type'] == 'way' and e['id'] == 683122084)
CATEDRAL = [r for e in OSM if e.get('tags', {}).get('building') == 'cathedral' for r in anillos_osm(e)]
IGLESIAS = [r for e in OSM if e.get('tags', {}).get('building') in ('church', 'chapel') for r in anillos_osm(e)]
H_TORRE = float(next(e['tags'].get('height', 80) for e in OSM if e.get('tags', {}).get('building') == 'cathedral'))
print(f'Catedral: {len(CATEDRAL)} contornos, torre {len(TORRE)} vértices, {H_TORRE:.0f} m (OSM) · iglesias: {len(IGLESIAS)}')

# ------------------------------------------------------------------ Catastro: partes de edificio
NX_, NY_ = 6, 6
def bp_tesela(ij):
    i, j = ij
    O_ = c['O'] + (c['E'] - c['O']) * i / NX_; E_ = c['O'] + (c['E'] - c['O']) * (i + 1) / NX_
    S_ = c['S'] + (c['N'] - c['S']) * j / NY_; N_ = c['S'] + (c['N'] - c['S']) * (j + 1) / NY_
    return C['poligonos'](C['wfs']('wfsBU', 'BU:BuildingPart', round(S_, 6), round(O_, 6), round(N_, 6), round(E_, 6), f'mundo-bp-{i}-{j}.xml'))


def cp_tesela(ij):
    i, j = ij
    O_ = c['O'] + (c['E'] - c['O']) * i / NX_; E_ = c['O'] + (c['E'] - c['O']) * (i + 1) / NX_
    S_ = c['S'] + (c['N'] - c['S']) * j / NY_; N_ = c['S'] + (c['N'] - c['S']) * (j + 1) / NY_
    return C['poligonos'](C['wfs']('wfsCP', 'CP:CadastralParcel', round(S_, 6), round(O_, 6), round(N_, 6), round(E_, 6), f'mundo-cp-{i}-{j}.xml'))


with ThreadPoolExecutor(3) as ex:
    trozos = list(ex.map(bp_tesela, [(i, j) for i in range(NX_) for j in range(NY_)]))
    trozos_cp = list(ex.map(cp_tesela, [(i, j) for i in range(NX_) for j in range(NY_)]))
partes = {p['id']: p for tr in trozos for p in tr if p['anillos']}
parcelas = {p['id']: p for tr in trozos_cp for p in tr if p['anillos']}
print('Catastro en la caja:', len(partes), 'partes de edificio ·', len(parcelas), 'parcelas')

RC_ALT, RC_SI = CASAS['altamirano']['catastro'], CASAS['san-isidoro']['catastro']
PLANTAS = {**CASAS['altamirano']['plantas_maqueta'], **CASAS['san-isidoro']['plantas_maqueta']}
dentro = C['dentro_poligono']

edif = []          # (anillos [outer, holes…], y0, y1, flag, retraso, id)
quitadas = {'bajo_rasante': 0, 'pequenas': 0, 'fuera': 0, 'torre': 0}
for pid, p in partes.items():
    pis = p['pisos'] or 0
    rc = pid[:14]
    if pis == 0 and not rc in (RC_ALT, RC_SI): quitadas['bajo_rasante'] += 1; continue
    an = [np.array(loc([q_[0] for q_ in r], [q_[1] for q_ in r])).T for r in p['anillos']]
    ext = an[0]
    cx, cz = ext[:-1].mean(0)
    if not (X0 - 30 < cx < X1 + 30 and Z0 - 30 < cz < Z1 + 30): quitadas['fuera'] += 1; continue
    if dentro([[cx, cz]], TORRE)[0]: quitadas['torre'] += 1; continue
    lejos = math.hypot(cx - MITAD[0], cz - MITAD[1])
    eps, minimo = (0.3, 4.0) if lejos < 450 else (0.6, 8.0) if lejos < 800 else (1.0, 14.0)
    if rc in (RC_ALT, RC_SI): eps, minimo = 0.1, 1.0
    anillos = []
    for k, r in enumerate(an):
        r = r[:-1] if np.allclose(r[0], r[-1]) else r
        r = recorta(r, X0, X1, Z0, Z1)
        if len(r) < 3: continue
        r = limpia(r)
        if len(r) < 3: continue
        if len(r) > 4: r = dp_anillo(r, eps)
        if len(r) < 3: continue
        a = area(r)
        if k == 0 and abs(a) < minimo: break
        if k > 0 and abs(a) < 2: continue
        if (k == 0) != (a > 0): r = r[::-1]          # exterior con área positiva (x, z), patios negativa
        anillos.append(r)
    if not anillos or (abs(area(an[0][:-1])) < minimo and rc not in (RC_ALT, RC_SI)):
        quitadas['pequenas'] += 1; continue
    ext = anillos[0]
    s = suelo(ext[:, 0], ext[:, 1])
    flag = 1 if rc == RC_ALT else 2 if rc == RC_SI else 0
    if flag: pis = PLANTAS.get(pid, pis)
    h = alto(max(pis, 1))
    if any(dentro([[cx, cz]], cr)[0] for cr in CATEDRAL): h = max(h, 21.0); flag = 4
    elif any(dentro([[cx, cz]], ig)[0] for ig in IGLESIAS): h = max(h, 14.0); flag = 8
    y0 = float(s.min()) - 0.4; y1 = float(np.median(s)) + h
    edif.append((anillos, y0, y1, flag, rc, pid))

# la torre de la Catedral (OSM): prisma hasta 3/4 de su altura y aguja hasta lo más alto
tr = limpia(TORRE[:-1] if np.allclose(TORRE[0], TORRE[-1]) else TORRE)
if area(tr) < 0: tr = tr[::-1]
st = suelo(tr[:, 0], tr[:, 1])
torre = {'anillo': [[round(float(x), 2), round(float(z), 2)] for x, z in tr], 'y0': round(float(st.min()) - 0.4, 1),
         'y1': round(float(np.median(st)) + H_TORRE * 0.74, 1), 'punta': round(float(np.median(st)) + H_TORRE, 1),
         'centro': [round(float(tr[:, 0].mean()), 1), round(float(tr[:, 1].mean()), 1)], 'altura_m': H_TORRE,
         'fuente': 'contorno de OpenStreetMap (way 683122084) y altura del edificio de la Catedral en OSM (height=80)'}
print('edificios:', len(edif), '· quitadas', quitadas, '· clientes', sum(1 for e in edif if e[3] in (1, 2)))

# ------------------------------------------------------------------ la obra: retraso por parcela, de sus dos casas hacia fuera
def cen(r): return r.mean(0)
por_rc = {}
for e in edif: por_rc.setdefault(e[4], []).append(cen(e[0][0]))
retraso = {}
DMAX = math.hypot(max(abs(X0), abs(X1)), max(abs(Z0), abs(Z1)))
for rc, cs in por_rc.items():
    m = np.mean(cs, 0)
    d = min(np.hypot(*(m - PA)), np.hypot(*(m - PS)))
    j = int(hashlib.md5(rc.encode()).hexdigest()[:4], 16) / 65535 - 0.5
    retraso[rc] = int(round(min(99, max(0, (d / DMAX) ** 0.8 * 92 + j * 7))))
retraso[RC_ALT] = retraso[RC_SI] = 0

# ------------------------------------------------------------------ resaltar por sitio (los que tienen edificio en OSM)
SOSM = json.loads((CACHE / 'mundo-osm-sitios.json').read_text(encoding='utf-8'))['elements']
def anillo_sitio(ref):
    t, i = ref.split('/')
    for e in SOSM:
        if e['type'] == t and str(e['id']) == i: return anillos_osm(e)
    return []
resaltar = {}
for s in SIT['sitios']:
    ref = s.get('edificio_osm') or (s['osm'] if s['osm'].startswith('way/') and s['tipo'] in ('cultura', 'mercado') else None)
    if not ref: continue
    rs = anillo_sitio(ref)
    idx = [k for k, e in enumerate(edif) if any(dentro([cen(e[0][0])], r)[0] for r in rs)]
    if idx: resaltar[s['id']] = idx
print('resaltar:', {k: len(v) for k, v in resaltar.items()})

# ------------------------------------------------------------------ árboles (bolitas de maqueta)
rng = np.random.default_rng(13)
arb = []
for e in OSM:
    t = e.get('tags', {})
    if e['type'] == 'node' and t.get('natural') == 'tree':
        x, z = loc(e['lat'], e['lon']); arb.append((float(x), float(z)))
    elif e['type'] == 'way' and t.get('natural') == 'tree_row' and e.get('geometry'):
        P = np.array(loc([p['lat'] for p in e['geometry']], [p['lon'] for p in e['geometry']])).T
        for a, b in zip(P[:-1], P[1:]):
            L = np.hypot(*(b - a)); n = max(1, int(L // 7))
            for k in range(n): arb.append(tuple(a + (b - a) * (k + 0.5) / n))
osm_arb = len(arb)
# parques y jardines con pocos árboles mapeados: se rellenan (disco de Poisson a 9 m), fuera de edificios y caminos
verdes = [(r, e.get('tags', {})) for e in OSM if e.get('tags', {}).get('leisure') in ('park', 'garden') or e.get('tags', {}).get('landuse') in ('grass', 'village_green')
          for r in anillos_osm(e)]
caminos = [np.array(loc([p['lat'] for p in e['geometry']], [p['lon'] for p in e['geometry']])).T for e in OSM
           if e['type'] == 'way' and e.get('tags', {}).get('highway') in ('footway', 'path', 'pedestrian', 'steps', 'cycleway', 'service') and e.get('geometry')]
def cerca_camino(p, d=3.2):
    for Cm in caminos:
        if len(Cm) < 2: continue
        a, b = Cm[:-1], Cm[1:]; ab = b - a; L2 = (ab ** 2).sum(1); L2[L2 == 0] = 1e-9
        t = np.clip(((p - a) * ab).sum(1) / L2, 0, 1); q_ = a + ab * t[:, None]
        if (np.hypot(*(q_ - p).T) < d).any(): return True
    return False
huellas = [e[0][0] for e in edif]
cajas = np.array([[h[:, 0].min(), h[:, 0].max(), h[:, 1].min(), h[:, 1].max()] for h in huellas])
def en_edificio(p):
    m = (cajas[:, 0] <= p[0]) & (p[0] <= cajas[:, 1]) & (cajas[:, 2] <= p[1]) & (p[1] <= cajas[:, 3])
    return any(dentro([p], huellas[k])[0] for k in np.flatnonzero(m))
rellenos = 0
A = np.array(arb) if arb else np.zeros((0, 2))
for r, t in verdes:
    if abs(area(r[:-1])) < 300: continue
    xa, xb, za, zb = r[:, 0].min(), r[:, 0].max(), r[:, 1].min(), r[:, 1].max()
    ya = A[(A[:, 0] > xa) & (A[:, 0] < xb) & (A[:, 1] > za) & (A[:, 1] < zb)] if len(A) else A
    ya = ya[dentro(ya, r)] if len(ya) else ya
    if len(ya) >= abs(area(r[:-1])) / 220: continue
    pts = list(ya)
    for _ in range(int(abs(area(r[:-1])) / 30)):
        p = np.array([rng.uniform(xa, xb), rng.uniform(za, zb)])
        if not dentro([p], r)[0] or not (X0 < p[0] < X1 and Z0 < p[1] < Z1): continue
        if pts and np.min(np.hypot(*(np.array(pts) - p).T)) < 9: continue
        if cerca_camino(p) or en_edificio(p): continue
        pts.append(p); arb.append(tuple(p)); rellenos += 1
arboles = []
for x, z in arb:
    if not (X0 + 2 < x < X1 - 2 and Z0 + 2 < z < Z1 - 2): continue
    rad = rng.uniform(2.1, 3.3); y = float(suelo(x, z)[0]) + rad + rng.uniform(2.6, 4.2)
    arboles += [int(round(x * 10)), int(round(z * 10)), int(round(y * 10)), int(round(rad * 10))]
print(f'árboles: {len(arboles) // 4} ({osm_arb} de OSM, {rellenos} rellenando parques)')

# ------------------------------------------------------------------ el jardín de San Isidoro: su parcela (los edificios la tapan)
jp = np.array(loc([q_[0] for q_ in CASAS['san-isidoro']['parcela']['anillo']], [q_[1] for q_ in CASAS['san-isidoro']['parcela']['anillo']])).T
jp = limpia(jp[:-1] if np.allclose(jp[0], jp[-1]) else jp)
if area(jp) < 0: jp = jp[::-1]
jardin = {'anillo': [[round(float(x), 2), round(float(z), 2)] for x, z in jp], 'y': round(float(suelo(jp[:, 0], jp[:, 1]).mean()), 2),
          'centro': [round(float(v), 1) for v in loc(*CASAS['san-isidoro']['sin_edificar']['centro'])], 'm2': CASAS['san-isidoro']['sin_edificar']['m2']}

# ------------------------------------------------------------------ el plano (textura del suelo)
SUP = 4096
W_ = SUP; H_ = int(round(SUP * (Z1 - Z0) / (X1 - X0)))
COL = {'calle': (205, 199, 188), 'plaza': (214, 208, 197), 'manzana': (236, 232, 224), 'linde': (222, 216, 206),
       'parque': (222, 219, 203), 'edificio': (233, 229, 221)}
im = Image.new('RGB', (W_, H_), COL['calle']); dr = ImageDraw.Draw(im)
def px(P): return [((x - X0) / (X1 - X0) * W_, (z - Z0) / (Z1 - Z0) * H_) for x, z in P]
for e in OSM:
    t = e.get('tags', {})
    if t.get('highway') == 'pedestrian' and (t.get('area') == 'yes' or e['type'] == 'relation'):
        for r in anillos_osm(e): dr.polygon(px(r), fill=COL['plaza'])
for pid, p in parcelas.items():
    r = np.array(loc([q_[0] for q_ in p['anillos'][0]], [q_[1] for q_ in p['anillos'][0]])).T
    dr.polygon(px(r), fill=COL['manzana'], outline=COL['linde'])
for r, t in verdes:
    dr.polygon(px(r), fill=COL['parque'])
for e in edif:
    dr.polygon(px(e[0][0]), fill=COL['edificio'])
for lado in (2048, 1024):
    im.resize((lado, int(round(lado * H_ / W_))), Image.LANCZOS).save(IMG / f'suelo-{lado}.webp', quality=88, method=6)
print('suelo:', ', '.join(f'{f.name} {f.stat().st_size // 1024} KB' for f in sorted(IMG.glob('suelo-*.webp'))))

# ------------------------------------------------------------------ JSON compacto (decímetros; contornos en diferencias)
def dm(v): return int(round(float(v) * 10))
P_, XZ, Y0, Y1, F, RT = [], [], [], [], [], []
for anillos, y0, y1, flag, rc, pid in edif:
    for k, r in enumerate(anillos):
        P_.append(len(r) if k == 0 else -len(r))
        px_, pz_ = dm(r[0][0]), dm(r[0][1]); XZ += [px_, pz_]
        for x, z in r[1:]:
            nx_, nz_ = dm(x), dm(z); XZ += [nx_ - px_, nz_ - pz_]; px_, pz_ = nx_, nz_
    Y0.append(dm(y0)); Y1.append(dm(y1)); F.append(flag); RT.append(retraso[rc])
rel = (np.round(H * 10)).astype(int)
rel_d = np.concatenate([rel[:, :1], np.diff(rel, axis=1)], axis=1)
n_tri = sum(len(r) * 2 for e in edif for r in e[0]) + sum(len(e[0][0]) - 2 + sum(len(h) for h in e[0][1:]) * 2 for e in edif)
clientes = {'altamirano': [k for k, e in enumerate(edif) if e[3] == 1], 'san-isidoro': [k for k, e in enumerate(edif) if e[3] == 2]}
escena = {
    'version': 1, 'fecha': HOY,
    'origen': {'lat': LAT0, 'lon': LON0, 'cota': COTA0, 'kx': round(KX, 4), 'kz': KZ,
               'que_es': 'el portal de Altamirano 13; x al este, z al sur, y arriba, en metros'},
    'caja': {'x0': X0, 'x1': X1, 'z0': Z0, 'z1': Z1},
    'relieve': {'paso': PASO, 'nx': int(rel.shape[1]), 'nz': int(rel.shape[0]), 'dm': rel_d.ravel().tolist(),
                'min': round(float(H.min()), 1), 'max': round(float(H.max()), 1),
                'nota': 'decímetros sobre la cota del origen; cada fila en diferencias (el primero absoluto)'},
    'edificios': {'n': len(edif), 'p': P_, 'xz': XZ, 'y0': Y0, 'y1': Y1, 'f': F, 'r': RT,
                  'nota': 'p: vértices por anillo (negativo = patio del anterior); xz: decímetros, cada anillo con su primer '
                          'punto absoluto y luego diferencias; y0/y1: base y alto (dm); f: 1 Altamirano, 2 San Isidoro, '
                          '4 Catedral, 8 iglesia; r: retraso de la obra (0–99)'},
    'clientes': clientes,
    # la vista de la portada (s = 0) y de la axonometría del plan B y del póster: desde el sur-suroeste, alta,
    # con sus dos edificios y la torre de la Catedral en medio. az = rumbo desde el que se mira (grados desde el norte).
    'vista0': {'t': [round(float((PA[0] + PS[0] + torre['centro'][0]) / 3), 1), round(float((PA[1] + PS[1] + torre['centro'][1]) / 3), 1)],
               'd': 1150, 'az': 200, 'el': 40, 'fov': 30},
    # el núcleo que el plan B dibuja en volumen (lo de fuera queda como plano)
    'nucleo': {'x0': -560, 'x1': 460, 'z0': -470, 'z1': 330},
    'torre': torre,
    'jardin': jardin,
    'arboles': arboles,
    'resaltar': resaltar,
    'suelo': {'img': ['img/mundo/suelo-2048.webp', 'img/mundo/suelo-1024.webp'], 'colores': {k: '#%02x%02x%02x' % v for k, v in COL.items()}},
    'fuentes': ('Edificios y parcelas: Catastro INSPIRE (' + HOY + '). Relieve: MDT05 del IGN (CC BY 4.0). Árboles, parques, '
                'plazas, Catedral y su torre: OpenStreetMap (ODbL). Alturas: plantas del Catastro × (4,2 m la baja, 3,1 m las demás) '
                '+ 0,6 m; la Catedral ≥ 21 m y su torre, 80 m (OSM).'),
    'licencias': 'Catastro: © Dirección General del Catastro. IGN: CC BY 4.0. OpenStreetMap: © colaboradores de OSM, ODbL 1.0.',
}
f = DATA / 'mundo-escena.json'
f.write_text(json.dumps(escena, ensure_ascii=False, separators=(',', ':')), encoding='utf-8')
print(f'escrito {f.name}: {f.stat().st_size // 1024} KB · {len(edif)} edificios, {sum(abs(v) for v in P_)} vértices, '
      f'~{n_tri // 1000}k triángulos de edificios · relieve {rel.shape[1]}×{rel.shape[0]}')

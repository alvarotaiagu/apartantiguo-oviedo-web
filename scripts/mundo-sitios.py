# Los sitios de la maqueta de Apartantiguo: las plazas y calles que dan nombre a los apartamentos de Altamirano, los
# sitios de «A un paso» y los aparcamientos públicos, con minutos y metros a pie desde cada portal (OSRM peatonal).
# Salida: data/mundo-sitios.json (contrato del ENCARGO: apartamentos, sitios, entre_edificios, fuentes, licencias)
#
# Cómo (detalle en MUNDO.md, «Los sitios»):
#   - Los portales salen de data/mundo-casas.json (scripts/mundo-casas.py, Catastro).
#   - Cada sitio es un elemento de OpenStreetMap con su id (Overpass, 2026-12-01). El punto que se mide:
#       plaza → el centro de su área peatonal; calle → el punto de la calle más cercano al portal de Altamirano;
#       edificio → su puerta si OSM la tiene (Catedral, estaciones, mercado), si no su centro; parque → su esquina
#       más cercana; aparcamiento → su entrada (la peatonal si OSM la marca).
#   - Minutos y metros: OSRM perfil a pie (routing.openstreetmap.de/routed-foot). min = duración redondeada, mínimo 1.
#
# Uso: python -I -X utf8 scripts/mundo-sitios.py
import json, math, runpy, pathlib
import numpy as np

C = runpy.run_path(str(pathlib.Path(__file__).with_name('mundo-comun.py')))
R, DATA, haversine, ruta_pie, HOY = C['R'], C['DATA'], C['haversine'], C['ruta_pie'], C['HOY']

CASAS = json.loads((DATA / 'mundo-casas.json').read_text(encoding='utf-8'))
PORTAL = {k: (CASAS[k]['lat'], CASAS[k]['lon']) for k in ('altamirano', 'san-isidoro')}

q = '''[out:json][timeout:120];
(
 way(4975120); way(40626917); way(844568147); relation(7145230); way(10700529); way(88682561);
 way(10739820); relation(7145229); way(1165478833); way(40624605); way(10739823); way(69260454);
 way(33705786); node(14099308609); way(683122084); way(11128109); way(40625280); way(130998649);
 way(744763002); way(69260460); node(9178768424); node(9178768426); node(9178768427);
 way["name"~"^Calle Ur[ií]a"](43.360,-5.856,43.367,-5.846);
 node(4586092220); node(4787188226); node(13818487438); node(4749880867);
 relation(2089025); relation(4053980); relation(1314273);
 nwr["amenity"~"^parking(_entrance)?$"]["parking"~"underground|multi-storey"](around:1000,43.3613,-5.8443);
);
out tags geom;'''
J = C['overpass'](q, 'mundo-osm-sitios.json')
EL = {f"{e['type']}/{e['id']}": e for e in J['elements']}


def kxz(lat):
    return 111320 * math.cos(math.radians(lat)), 110950


def anillo(e):
    """[(lat, lon)] de una vía cerrada o del contorno exterior de una relación (sus miembros 'outer' en orden)."""
    if e['type'] == 'way':
        return [(p['lat'], p['lon']) for p in e['geometry']]
    trozos = [[(p['lat'], p['lon']) for p in m['geometry']] for m in e.get('members', []) if m.get('role') in ('outer', '') and m.get('geometry')]
    if not trozos: return []
    out = trozos.pop(0)
    while trozos:
        for i, t in enumerate(trozos):
            if np.allclose(t[0], out[-1], atol=1e-7): out += t[1:]; trozos.pop(i); break
            if np.allclose(t[-1], out[-1], atol=1e-7): out += t[::-1][1:]; trozos.pop(i); break
        else:
            out += trozos.pop(0)
    return out


def centro(e):
    an = anillo(e)
    if len(an) >= 4 and np.allclose(an[0], an[-1], atol=1e-7):
        la, lo, _ = C['centro_geo'](an); return la, lo
    if e['type'] == 'node': return e['lat'], e['lon']
    b = e.get('bounds') or e.get('center')
    if an: a = np.array(an); return float(a[:, 0].mean()), float(a[:, 1].mean())
    return (b['minlat'] + b['maxlat']) / 2, (b['minlon'] + b['maxlon']) / 2


def mas_cercano(ids, a):
    """Punto de las vías ids más cercano a a=(lat, lon) (sobre los segmentos)."""
    kx, kz = kxz(a[0]); mejor = None
    for i in ids:
        pts = anillo(EL[i])
        P = np.array([((lo - a[1]) * kx, (a[0] - la) * kz) for la, lo in pts])
        for p0, p1 in zip(P[:-1], P[1:]):
            d = p1 - p0; L2 = d @ d
            t = 0 if L2 == 0 else np.clip(-(p0 @ d) / L2, 0, 1); q_ = p0 + t * d; dd = float(np.hypot(*q_))
            if mejor is None or dd < mejor[0]: mejor = (dd, q_, i)
    _, q_, i = mejor
    return (a[0] - q_[1] / kz, a[1] + q_[0] / kx), i


def nodo(i):
    e = EL[i]; return e['lat'], e['lon']


def simplifica(pts, eps=1.5):
    """Ruta [(lat, lon)] simplificada (Douglas-Peucker a eps m) → [[lat, lon] …] con 6 decimales."""
    la0, lo0 = pts[0]; kx, kz = kxz(la0)
    P = np.array([((lo - lo0) * kx, (la0 - la) * kz) for la, lo in pts])
    keep = np.zeros(len(P), bool); keep[0] = keep[-1] = True; pila = [(0, len(P) - 1)]
    while pila:
        a, b = pila.pop()
        if b <= a + 1: continue
        ab = P[b] - P[a]; L = np.hypot(*ab)
        dd = np.abs(ab[0] * (P[a + 1:b, 1] - P[a, 1]) - ab[1] * (P[a + 1:b, 0] - P[a, 0])) / L if L > 0 else np.hypot(*(P[a + 1:b] - P[a]).T)
        i = int(dd.argmax())
        if dd[i] > eps: keep[a + 1 + i] = True; pila += [(a, a + 1 + i), (a + 1 + i, b)]
    return [[round(pts[i][0], 6), round(pts[i][1], 6)] for i in np.flatnonzero(keep)]


def medir(sid, punto, desde=('altamirano', 'san-isidoro')):
    out = {}
    for k in desde:
        r = ruta_pie(PORTAL[k], punto, f'{k}-{sid}')
        out[k] = {'min': r['min'], 'm': round(r['m'] / 10) * 10 if r['m'] >= 100 else round(r['m']),
                  'ruta': simplifica([PORTAL[k]] + [tuple(q_) for q_ in r['geom']]),
                  'm_exactos': round(r['m']), 'linea_recta_m': round(float(haversine(*PORTAL[k], *punto))),
                  'ajuste_osrm_m': round(r['hasta_osrm'], 1)}
    return out


# ------------------------------------------------------------------ los nombres de los apartamentos de Altamirano
APTS = [
    ('porlier-cimadevilla', ['Porlier', 'Cimadevilla'], [
        ('Plaza Porlier', 'plaza', 'way/4975120', None),
        ('Calle Cimadevilla', 'calle', 'way/40626917', ['way/40626917', 'way/844568147'])]),
    ('paraguas-sol', ['El Paraguas', 'El Sol'], [
        ('Plaza del Paraguas', 'plaza', 'relation/7145230', None),
        ('Plaza del Sol', 'plaza', 'way/10700529', None)]),
    ('riego-trascorrales', ['El Riego', 'Trascorrales'], [
        ('Plaza de Riego (del General Riego)', 'plaza', 'way/10739820', None),
        ('Plaza Trascorrales', 'plaza', 'relation/7145229', None)]),
    ('feijoo', ['Feijoo'], [('Plaza Feijoo', 'plaza', 'way/10739823', None)]),
    ('fontan', ['El Fontán'], [('Plaza del Fontán', 'plaza', 'way/69260454', None)]),
]
apartamentos = []
for aid, nombres, sitios in APTS:
    lista = []
    for nombre, tipo, osm, vias in sitios:
        if vias: (la, lo), _ = mas_cercano(vias, PORTAL['altamirano'])
        else: la, lo = centro(EL[osm])
        r = medir(aid + '-' + nombre.split()[-1].lower().strip('()'), (la, lo), ('altamirano',))['altamirano']
        lista.append({'nombre': nombre, 'tipo': tipo, 'lat': round(la, 6), 'lon': round(lo, 6), 'osm': osm,
                      'nombre_osm': EL[osm]['tags'].get('name'), 'min': r['min'], 'm': r['m'], 'm_exactos': r['m_exactos'],
                      'linea_recta_m': r['linea_recta_m'], 'ruta': r['ruta'],
                      'que_se_mide': 'hasta el punto de la calle más cercano al portal' if tipo == 'calle' else 'hasta el centro de la plaza'})
    mas = min(lista, key=lambda s: s['m_exactos'])
    apartamentos.append({'id': aid, 'nombres': nombres, 'sitios': lista, 'desde': 'altamirano',
                         'min': mas['min'], 'm': mas['m'], 'nota_min': 'min y m de arriba = el sitio más cercano de los suyos'})
    print(aid, [(s['nombre'], s['min'], s['m']) for s in lista])

# ------------------------------------------------------------------ «A un paso»
mitad = ((PORTAL['altamirano'][0] + PORTAL['san-isidoro'][0]) / 2, (PORTAL['altamirano'][1] + PORTAL['san-isidoro'][1]) / 2)
uria_ids = [k for k, e in EL.items() if e['type'] == 'way' and e.get('tags', {}).get('name', '').startswith('Calle Ur') and e['tags'].get('highway')]
uria_p, uria_id = mas_cercano(uria_ids, mitad)
gascona_p, gascona_id = mas_cercano(['way/40625280', 'way/130998649'], mitad)
parque = anillo(EL['way/744763002'])
kx, kz = kxz(mitad[0])
parque_p = min(parque, key=lambda p: math.hypot((p[1] - mitad[1]) * kx, (p[0] - mitad[0]) * kz))
SITIOS = [
    ('catedral', 'Catedral de San Salvador', 'monumento', nodo('node/14099308609'), 'node/14099308609',
     'su puerta principal (plaza de Alfonso II el Casto)', 'way/33705786'),
    ('teatro-campoamor', 'Teatro Campoamor', 'cultura', centro(EL['way/11128109']), 'way/11128109', 'el centro del edificio', None),
    ('bulevar-sidra', 'Bulevar de la Sidra (calle Gascona)', 'sidrerias', gascona_p, gascona_id,
     'el comienzo de la calle Gascona más cercano', None),
    ('parque-san-francisco', 'Parque de San Francisco', 'parque', parque_p, 'way/744763002',
     'la esquina del parque más cercana (la de la Escandalera)', None),
    ('mercado-fontan', 'Mercado del Fontán', 'mercado', nodo('node/9178768426'), 'way/69260460', 'una de sus puertas', None),
    ('calle-uria', 'Calle Uría', 'compras', uria_p, uria_id,
     'el punto de la calle más cercano (junto a la Escandalera)', None),
    ('estacion-tren', 'Estación de tren (Oviedo)', 'tren', nodo('node/4787188226'), 'node/4586092220', 'su puerta principal', None),
    ('estacion-autobus', 'Estación de autobuses', 'autobus', nodo('node/4749880867'), 'node/13818487438', 'su puerta principal', None),
]
sitios = []
for sid, nombre, tipo, (la, lo), osm, que, edif in SITIOS:
    d = medir(sid, (la, lo))
    s = {'id': sid, 'nombre': nombre, 'tipo': tipo, 'lat': round(la, 6), 'lon': round(lo, 6), 'osm': osm,
         'nombre_osm': EL[osm]['tags'].get('name') if osm in EL else None, 'que_se_mide': que,
         'desde': {k: {'min': v['min'], 'm': v['m']} for k, v in d.items()},
         'rutas': {k: v.pop('ruta') for k, v in d.items()},
         'detalle': d}
    if edif: s['edificio_osm'] = edif
    sitios.append(s)
    print(sid, {k: (v['min'], v['m']) for k, v in d.items()})

# aparcamientos públicos: de pago, acceso libre, con nombre; agrupados por nombre (la entrada peatonal si la hay)
cands = {}
for k, e in EL.items():
    t = e.get('tags', {})
    if t.get('amenity') not in ('parking', 'parking_entrance') or t.get('access') in ('private', 'customers', 'no'): continue
    if not t.get('name') or not (t.get('access') == 'yes' or (t.get('foot') == 'yes' and t.get('fee') == 'yes')): continue
    p = (e['lat'], e['lon']) if e['type'] == 'node' else centro(e)
    dd = float(haversine(*PORTAL['altamirano'], *p))
    prev = cands.get(t['name'])
    peat = t.get('foot') == 'yes'
    if prev is None or (peat and not prev[3]) or (peat == prev[3] and dd < prev[0]):
        cands[t['name']] = (dd, p, k, peat)
park = sorted(cands.items(), key=lambda kv: kv[1][0])[:6]
for nombre, (dd, p, k, peat) in park:
    sid = 'aparcamiento-' + nombre.lower().replace(' ', '-').replace('á', 'a').replace('é', 'e').replace('í', 'i').replace('ó', 'o').replace('ú', 'u')
    sid = sid.replace('aparcamiento-parking-', 'aparcamiento-')
    d = medir(sid, p)
    t = EL[k]['tags']
    sitios.append({'id': sid, 'nombre': ('Aparcamiento ' + nombre) if not nombre.lower().startswith(('parking', 'apk')) else nombre,
                   'tipo': 'aparcamiento', 'lat': round(p[0], 6), 'lon': round(p[1], 6), 'osm': k, 'nombre_osm': nombre,
                   'que_se_mide': 'su entrada peatonal' if peat else 'su entrada (la de coches; OSM no marca la peatonal)',
                   'subterraneo': t.get('parking') == 'underground', 'de_pago': t.get('fee') == 'yes',
                   'altura_max_m': t.get('maxheight'), 'calle_osm': t.get('addr:street'),
                   'desde': {kk: {'min': v['min'], 'm': v['m']} for kk, v in d.items()},
                   'rutas': {kk: v.pop('ruta') for kk, v in d.items()}, 'detalle': d})
    print(sid, {kk: (v['min'], v['m']) for kk, v in d.items()}, t.get('addr:street'))

# ------------------------------------------------------------------ entre los dos edificios
r = ruta_pie(PORTAL['altamirano'], PORTAL['san-isidoro'], 'entre-edificios')
r2 = ruta_pie(PORTAL['san-isidoro'], PORTAL['altamirano'], 'entre-edificios-vuelta')
geom = [PORTAL['altamirano']] + [tuple(p) for p in r['geom']] + [PORTAL['san-isidoro']]
entre = {'min': r['min'], 'm': round(r['m'] / 10) * 10, 'm_exactos': round(r['m']), 'vuelta_m_exactos': round(r2['m']),
         'linea_recta_m': CASAS['entre_portales_linea_recta_m'],
         'ruta': simplifica(geom, 1.0),
         'calles': 'la ruta de OSRM (ver «ruta»: de portal a portal)'}
print('entre edificios:', entre['min'], 'min', entre['m_exactos'], 'm (vuelta', entre['vuelta_m_exactos'], 'm)')

# referencias para la maqueta (no son sitios de «A un paso»)
refs = {
    'torre-catedral': {'nombre': 'Torre de la Catedral', 'osm': 'way/683122084', 'lat': round(centro(EL['way/683122084'])[0], 6),
                       'lon': round(centro(EL['way/683122084'])[1], 6), 'altura_m_osm': EL['way/33705786']['tags'].get('height')},
    'antigua-universidad': {'nombre': 'Edificio Histórico de la Universidad', 'osm': 'relation/2089025',
                            'lat': round(centro(EL['relation/2089025'])[0], 6), 'lon': round(centro(EL['relation/2089025'])[1], 6)},
    'palacio-toreno': {'nombre': 'Palacio del Conde de Toreno', 'osm': 'relation/4053980',
                       'lat': round(centro(EL['relation/4053980'])[0], 6), 'lon': round(centro(EL['relation/4053980'])[1], 6)},
    'plaza-alfonso-ii': {'nombre': 'Plaza de Alfonso II el Casto', 'osm': 'relation/1314273',
                         'lat': round(centro(EL['relation/1314273'])[0], 6), 'lon': round(centro(EL['relation/1314273'])[1], 6)},
}

salida = {
    'apartamentos': apartamentos,
    'sitios': sitios,
    'entre_edificios': entre,
    'referencias': refs,
    'portales': {k: {'lat': v[0], 'lon': v[1]} for k, v in PORTAL.items()},
    'fecha': HOY,
    'fuentes': ('Portales: Catastro (data/mundo-casas.json). Sitios: OpenStreetMap (Overpass, ' + HOY + '; cada uno con su '
                'id «osm»). Minutos y metros: ' + C['FUENTE_OSRM'] + '. Metros redondeados a la decena desde 100 m; '
                'minutos = duración de OSRM redondeada, mínimo 1.'),
    'licencias': ('Datos de OpenStreetMap © colaboradores de OpenStreetMap, ODbL 1.0 (openstreetmap.org/copyright). '
                  'Catastro: © Dirección General del Catastro. Rutas: OSRM sobre OSM (ODbL).'),
}
(DATA / 'mundo-sitios.json').write_text(json.dumps(salida, ensure_ascii=False, indent=1), encoding='utf-8')
print('escrito data/mundo-sitios.json:', len(apartamentos), 'apartamentos ·', len(sitios), 'sitios')

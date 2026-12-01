# Los dos portales de Apartantiguo (Altamirano 13 y San Isidoro 10, Oviedo), comprobados con el Catastro y la ortofoto.
# Salida: data/mundo-casas.json  { altamirano: { lat, lon, cota, catastro, fuente, … }, "san-isidoro": { … } }
#         ref/raw/mundo-casas-orto-<id>.jpg  (ortofoto PNOA z20 con parcela, edificio, portal y coordenadas de partida:
#         la prueba a ojo)
#
# Método (detalle y resultado en MUNDO.md, «Los dos portales»):
#   1. Catastro por dirección (Consulta_DNPLOC «CL ALTAMIRANO 13» y «CL SAN ISIDORO 10», Oviedo): una parcela cada uno.
#   2. Direcciones INSPIRE (wfsAD): el punto «Entrance» de cada número es el portal (en el lindero de la calle).
#   3. Parcela (wfsCP), partes del edificio con sus plantas (wfsBU BuildingPart) y Consulta_DNPRC de cada parcela.
#   4. Las coordenadas de partida de DATOS (Turismo Asturias para Altamirano; la calle en OSM para San Isidoro) se
#      comprueban con Consulta_RCCOOR y se miden contra el portal.
#   5. Ortofoto PNOA z20 (~0,15 m/px) con todo dibujado encima, para mirarla.
#   6. San Isidoro: el jardín = lo que queda de la parcela sin edificar (cuadra con la ortofoto: césped y árboles).
#
# Uso: python -I -X utf8 scripts/mundo-casas.py
import json, math, re, runpy, pathlib
import numpy as np
from PIL import Image, ImageDraw

C = runpy.run_path(str(pathlib.Path(__file__).with_name('mundo-comun.py')))
R, CACHE, DATA, bajar, haversine, HOY = C['R'], C['CACHE'], C['DATA'], C['bajar'], C['haversine'], C['HOY']

CASAS = {
    'altamirano': dict(nombre='Altamirano 13', sigla='CL', calle='ALTAMIRANO', num=13, via='328',
                       partida=(43.361565, -5.845581), partida_de='Turismo Asturias',
                       direccion='Calle Altamirano, 13 · 33003 Oviedo'),
    'san-isidoro': dict(nombre='San Isidoro 10', sigla='CL', calle='SAN ISIDORO', num=10, via='538',
                        partida=(43.36122, -5.84290), partida_de='la calle en OpenStreetMap (número sin situar)',
                        direccion='Calle San Isidoro, 10 · Oviedo'),
}
RUMBOS = ['norte', 'nornordeste', 'nordeste', 'estenordeste', 'este', 'estesureste', 'sureste', 'sursureste', 'sur',
          'sursuroeste', 'suroeste', 'oestesuroeste', 'oeste', 'oestenoroeste', 'noroeste', 'nornoroeste']
hacia = lambda r: RUMBOS[round(r / 22.5) % 16]
g = lambda x, t: (re.search('<' + t + r'>([^<]*)', x) or [None, ''])[1].strip()

salida, notas = {}, []
for cid, K in CASAS.items():
    x = C['dnploc'](K['sigla'], K['calle'], K['num'])
    rcs = sorted(set(a + b for a, b in re.findall(r'<pc1>(\w+)</pc1>\s*<pc2>(\w+)</pc2>', x)))
    assert len(rcs) == 1, (cid, rcs)
    RC = rcs[0]
    assert g(x, 'cv') == K['via'], (cid, g(x, 'cv'))
    plantas = [{'uso': u.title(), 'planta': p, 'm2': int(s)} for u, p, s in re.findall(r'<lcd>([^<]+)</lcd>.*?<pt>([^<]+)</pt>.*?<stl>([^<]+)', x, re.S)]
    ficha = {'rc': RC, 'direccionCatastro': g(x, 'ldt'), 'uso': g(x, 'luso'), 'm2Construidos': int(g(x, 'sfc')),
             'ano': int(g(x, 'ant')), 'codigoPostalCatastro': g(x, 'dp'), 'plantas': plantas}

    # parcela
    xcp = C['wfs_cp_parcela'](RC)
    pl = list(map(float, re.search(r'<gml:posList[^>]*>([^<]+)', xcp).group(1).split()))
    PARC = [(pl[i], pl[i + 1]) for i in range(0, len(pl), 2)]
    area_parc = int(float(re.search(r'areaValue[^>]*>([\d.]+)', xcp).group(1)))
    pla, plo, _ = C['centro_geo'](PARC)

    # el portal: dirección INSPIRE
    S0, N0, O0, E0 = pla - 0.0008, pla + 0.0008, plo - 0.0011, plo + 0.0011
    xad = bajar(f'https://ovc.catastro.meh.es/INSPIRE/wfsAD.aspx?service=wfs&version=2.0.0&request=GetFeature&typenames=AD:Address'
                f'&srsname=EPSG::4258&bbox={S0:.6f},{O0:.6f},{N0:.6f},{E0:.6f}', CACHE / f'mundo-ad-{cid}.xml', minimo=600).decode('latin-1')
    dirs = []
    for f in re.findall(r'<ad:Address (.*?)</ad:Address>', xad, re.S):
        lid = re.search(r'localId>([^<]+)', f).group(1).split('.')   # 33.900.<vía>.<número>.<parcela>
        la, lo = map(float, re.search(r'<gml:pos>([^<]+)', f).group(1).split())
        dirs.append({'via': lid[2], 'num': lid[3], 'parcela': lid[4], 'lat': la, 'lon': lo,
                     'tipo': re.search(r'specification>([^<]+)', f).group(1)})
    mio = [d for d in dirs if d['via'] == K['via'] and d['num'] == str(K['num'])]
    assert len(mio) == 1 and mio[0]['parcela'] == RC, (cid, mio)
    P = mio[0]
    LAT, LON = P['lat'], P['lon']
    print(f'{cid}: parcela {RC}, portal ({P["tipo"]}) {LAT:.6f} {LON:.6f}')

    kx = 111320 * math.cos(math.radians(LAT)); kz = 110950
    loc = lambda la, lo: np.array([(lo - LON) * kx, (LAT - la) * kz])          # x al este, z al sur (m desde el portal)
    acimut = lambda v: (math.degrees(math.atan2(v[0], -v[1])) + 360) % 360

    # la fachada del portal: el lado de la parcela más cercano al portal, con la normal hacia fuera
    Q = np.array([loc(*q) for q in PARC])
    mejor = None
    for i in range(len(Q) - 1):
        a, b = Q[i], Q[i + 1]; ab = b - a; L = np.linalg.norm(ab)
        if L < 0.5: continue
        t = np.clip(-a @ ab / L ** 2, 0, 1); d = np.linalg.norm(a + t * ab)
        if mejor is None or d < mejor[0]: mejor = (d, a, b)
    d_lindero, A, B = mejor
    u = (B - A) / np.linalg.norm(B - A); n = np.array([-u[1], u[0]])
    if (Q[:-1].mean(0) - A) @ n > 0: n = -n
    RUMBO = acimut(n)

    # el edificio (partes con plantas)
    xbp = C['wfs']('wfsBU', 'BU:BuildingPart', round(S0, 6), round(O0, 6), round(N0, 6), round(E0, 6), f'mundo-bp-{cid}.xml')
    todas = C['poligonos'](xbp)
    partes = [p for p in todas if p['id'].startswith(RC)]
    assert partes, cid
    huella = sum(C['centro_geo'](p['anillos'][0])[2] for p in partes if (p['pisos'] or 0) > 0)
    pisos = max(p['pisos'] or 0 for p in partes)

    # comprobar la coordenada de partida
    rc_partida = C['rccoor'](K['partida'][0], K['partida'][1], cid)
    d_partida = float(haversine(LAT, LON, *K['partida']))

    # el jardín (lo que queda de la parcela sin edificar), en una rejilla de 0,25 m
    xs, zs = Q[:, 0], Q[:, 1]
    gx = np.arange(xs.min(), xs.max(), 0.25); gz = np.arange(zs.min(), zs.max(), 0.25)
    GX, GZ = np.meshgrid(gx, gz); Pg = np.c_[GX.ravel(), GZ.ravel()]
    en_parc = C['dentro_poligono'](Pg, Q)
    edif = np.zeros(len(Pg), bool)
    for p in partes:
        if (p['pisos'] or 0) == 0: continue
        for an in p['anillos'][:1]:
            edif |= C['dentro_poligono'](Pg, np.array([loc(*q) for q in an]))
    libre = en_parc & ~edif
    m2_libre = float(libre.sum() * 0.0625)
    if libre.any():
        cx_l, cz_l = Pg[libre].mean(0)
        la_l, lo_l = LAT - cz_l / kz, LON + cx_l / kx
    else:
        la_l = lo_l = None

    cota = float(C['altura_geo']([LAT], [LON])[0])

    # ortofoto con todo encima
    m = 0.00035
    W = 900; Hh = int(W * (2 * m * kz) / (2 * m * 1.4 * kx))
    So, No, Oo, Eo = LAT - m, LAT + m, LON - m * 1.4, LON + m * 1.4
    im = C['orto_geo'](So, No, Oo, Eo, 20, W, Hh)
    dr = ImageDraw.Draw(im)
    px = lambda la, lo: ((lo - Oo) / (Eo - Oo) * W, (No - la) / (No - So) * Hh)
    for p in todas:
        an = p['anillos'][0]; mio_ = p['id'].startswith(RC)
        dr.line([px(*q) for q in an], fill=(30, 200, 90) if mio_ else (255, 255, 255), width=3 if mio_ else 1)
        if mio_:
            cla, clo, _ = C['centro_geo'](an); dr.text(px(cla, clo), f"{p['pisos']}p", fill=(255, 255, 0))
    dr.line([px(*q) for q in PARC], fill=(255, 60, 200), width=2)
    for d in dirs:
        X, Y = px(d['lat'], d['lon']); dr.ellipse([X - 3, Y - 3, X + 3, Y + 3], outline=(255, 255, 255))
        dr.text((X + 4, Y - 6), d['num'], fill=(255, 255, 255))
    X, Y = px(LAT, LON); dr.ellipse([X - 7, Y - 7, X + 7, Y + 7], outline=(255, 0, 0), width=3)
    X, Y = px(*K['partida']); dr.line([X - 8, Y - 8, X + 8, Y + 8], fill=(0, 200, 255), width=3); dr.line([X - 8, Y + 8, X + 8, Y - 8], fill=(0, 200, 255), width=3)
    if la_l: X, Y = px(la_l, lo_l); dr.rectangle([X - 4, Y - 4, X + 4, Y + 4], outline=(0, 255, 0), width=2)
    im.save(R / 'ref' / 'raw' / f'mundo-casas-orto-{cid}.jpg', quality=88)

    vecinos = sorted({d['num'] for d in dirs if d['via'] == K['via']}, key=lambda s: (len(s), s))
    salida[cid] = {
        'lat': round(LAT, 6), 'lon': round(LON, 6), 'cota': round(cota, 1),
        'catastro': RC,
        'fuente': f'Dirección General del Catastro: dirección INSPIRE (wfsAD, punto «{P["tipo"]}» de {K["sigla"]} {K["calle"]} '
                  f'{K["num"]}), parcela (wfsCP), edificio (wfsBU) y Consulta_DNPLOC / Consulta_RCCOOR, {HOY}; ortofoto PNOA '
                  '(© IGN, CC BY 4.0); cota del MDT05 del IGN (CC BY 4.0). Comprobación en MUNDO.md, «Los dos portales».',
        'nombre': K['nombre'], 'direccion': K['direccion'],
        'que_es': 'el portal (punto de acceso de la dirección en el Catastro, en el lindero de la calle)',
        'rumbo_fachada': round(RUMBO), 'fachada_hacia': hacia(RUMBO),
        'portal_a_lindero_m': round(d_lindero, 1),
        'plantas_sobre_rasante': pisos, 'huella_m2': round(huella),
        'parcela': {'rc': RC, 'm2': area_parc, 'centro': [round(pla, 6), round(plo, 6)],
                    'anillo': [[round(q[0], 7), round(q[1], 7)] for q in PARC]},
        'partes': [{'id': p['id'], 'pisos': p['pisos'], 'bajo': p['bajo'],
                    'anillo': [[round(q[0], 7), round(q[1], 7)] for q in p['anillos'][0]]} for p in partes],
        'catastroFicha': ficha,
        'partida': {'lat': K['partida'][0], 'lon': K['partida'][1], 'de': K['partida_de'],
                    'parcela_catastro': rc_partida, 'a_metros_del_portal': round(d_partida, 1)},
        'vecinos_misma_calle': vecinos,
    }
    if libre.any() and m2_libre > 8:
        salida[cid]['sin_edificar'] = {'m2': round(m2_libre), 'centro': [round(la_l, 6), round(lo_l, 6)]}
    print(f'  {pisos} plantas, huella {huella:.0f} m², parcela {area_parc} m², sin edificar {m2_libre:.0f} m², '
          f'fachada al {RUMBO:.0f}° ({hacia(RUMBO)}), portal a {d_lindero:.1f} m del lindero, cota {cota:.1f} m')
    print(f'  partida ({K["partida_de"]}) a {d_partida:.1f} m del portal, parcela {rc_partida}')
    print('  partes:', [(p['id'], p['pisos'], p['bajo'], round(C['centro_geo'](p['anillos'][0])[2])) for p in partes])
    print('  ficha:', ficha)

NOTAS = {
    'altamirano': {
        'plantas_maqueta': {'_part2': 4, '_part1': 3},
        'nota': 'Esquina de la calle Altamirano con la plaza de Riego: el portal da a la calle Altamirano (fachada al '
                'nornoroeste, frente al jardín arbolado del Palacio de Malleza-Toreno); la plaza queda al suroeste. '
                'Catastro: la parte principal tiene planta baja y tres más (4 niveles) y la de la esquina, 3. Su callejero da '
                'sótano (almacén), planta baja (comercio, 105 m²), 1.ª a 3.ª (hotelero) y una «OR» de 44 m² sin explicar. '
                'Año del Catastro 2019 (la reforma; su web dice «inaugurados en julio de 2020»). La coordenada de Turismo '
                'Asturias cae en la calle, a 4,9 m del portal.'},
    'san-isidoro': {
        'plantas_maqueta': {'_part1': 4, '_part2': 3},
        'nota': 'El portal da a la calle San Isidoro (fachada al este). El Catastro da 3 plantas sobre rasante a la parte '
                'principal, pero su callejero tiene planta baja, 1.ª, 2.ª y 3.ª (la 3.ª de 98 m², la superficie de esa parte): '
                'son 4 niveles, el último bajo cubierta (sus 301 y 302, «última planta»). En la maqueta: 4 niveles la parte '
                'principal y 3 la franja de la calle (02 = 132 m² = las dos partes). Detrás (al oeste) queda la parte de la '
                'parcela sin edificar: el jardín (186 m², césped y árboles en la ortofoto). Código postal: el Catastro dice '
                '33003 y su web 33009 → por confirmar. La coordenada de OSM de DATOS (la calle) cae a 13,9 m del portal.'},
}
for k, v in NOTAS.items():
    salida[k]['plantas_maqueta'] = {salida[k]['catastro'] + kk: vv for kk, vv in v['plantas_maqueta'].items()}
    salida[k]['nota'] = v['nota']
d = float(haversine(salida['altamirano']['lat'], salida['altamirano']['lon'], salida['san-isidoro']['lat'], salida['san-isidoro']['lon']))
salida['entre_portales_linea_recta_m'] = round(d)
salida['licencias'] = ('Catastro: © Dirección General del Catastro (reutilización libre con cita de la fuente). '
                       'Ortofoto PNOA y MDT05: © Instituto Geográfico Nacional, CC BY 4.0.')
print('entre portales en línea recta:', round(d), 'm')
(DATA / 'mundo-casas.json').write_text(json.dumps(salida, ensure_ascii=False, indent=1), encoding='utf-8')
print('escrito data/mundo-casas.json')

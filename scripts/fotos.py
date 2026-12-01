# Fotos → img/fotos/ en WebP y JPG, NUNCA por encima de su tamaño (regla dura del encargo).
#   python -I -X utf8 scripts/fotos.py
# - Interiores profesionales de 2048 y 2560 px (gran angular). Nitidez medida aquí mismo: cociente de detalle a 1:1 frente
#   a 1:2 (media del |laplaciano| en el 60 % central, receta de ../apartamentos-turisticos-llanes-web). Con 0,5 o más, la
#   foto tiene su resolución de verdad; por debajo, el ancho «real» se toma como la mitad y no se sirve por encima.
# - Se sirven a 480, 800, 1280 y 1920 (o su tamaño, si es menor). En la página, cada <img> lleva su ancho servido en --nat y
#   el CSS no la deja pasar de ahí; el visor tampoco. Los portales (701 px) nunca grandes.
# - Gradación común y suave: un 15 % del tinte general hacia el neutro y extremos recortados al 0,2 %. Solo color: sin
#   recortes, sin fondos nuevos.
# - Asignación a cada apartamento y estancia: MIRADA foto a foto (hojas de contacto ref/raw/hoja-1..4.jpg). Las de detalle
#   (flores, tazas) y las antiguas de móvil (San-Isidoro-1..6) no se usan. Prohibidas: las de la lista de DATOS → Marca.
import json
from pathlib import Path
import numpy as np
import cv2
from PIL import Image, ImageOps

RAIZ = Path(__file__).resolve().parent.parent
O = RAIZ / 'ref/origen'
DEST = RAIZ / 'img/fotos'
DEST.mkdir(parents=True, exist_ok=True)

# nombre, fichero, grupo, estancia, alt
F = [
    # ---- Altamirano: el edificio ----
    ('altamirano-fachada', 'Apartamentos-Altamirano.jpg', 'altamirano', 'fachada', 'El edificio de Altamirano en la esquina de la plaza del General Riego: fachada de piedra y revoco crema, galerías blancas acristaladas en las plantas altas y la plaza peatonal con un árbol'),
    ('altamirano-esquina', 'Apartamentos-Altamirano-2.jpg', 'altamirano', 'fachada', 'La esquina del edificio de Altamirano vista de cerca: las galerías blancas de madera y cristal una encima de otra y los balcones de hierro'),
    ('portal-altamirano', 'Puerta-Altamirano.webp', 'altamirano', 'portal', 'El portal de Altamirano, 13: marco de piedra, puerta y marco verdes y la placa con el número 13'),
    # ---- Porlier y Cimadevilla ----
    ('porlier-salon', 'Ap_Porlier_Cimadevilla-4.jpg', 'porlier-cimadevilla', 'salon', 'Porlier y Cimadevilla: el salón con sofá cama gris, la cocina blanca al fondo y la puerta del baño en la pared verde oscura'),
    ('porlier-comedor', 'Ap_Porlier_Cimadevilla-6.jpg', 'porlier-cimadevilla', 'salon', 'Porlier y Cimadevilla: mesa redonda de cristal con dos sillas, la cocina con microondas y la televisión en la pared verde'),
    ('porlier-cama', 'Ap_Porlier_Cimadevilla-1.jpg', 'porlier-cimadevilla', 'dormitorio', 'Porlier y Cimadevilla: la cama de 150 con mesillas blancas y cabecero claro'),
    ('porlier-cama-balcon', 'Ap_Porlier_Cimadevilla-3.jpg', 'porlier-cimadevilla', 'dormitorio', 'Porlier y Cimadevilla: la cama junto a la pared verde y la puerta del balcón con contraventanas blancas'),
    ('porlier-armario', 'Ap_Porlier_Cimadevilla-2.jpg', 'porlier-cimadevilla', 'dormitorio', 'Porlier y Cimadevilla: el armario abierto junto a la cama y las ventanas del balcón'),
    ('porlier-bano', 'Ap_Porlier_Cimadevilla-5.jpg', 'porlier-cimadevilla', 'bano', 'Porlier y Cimadevilla: baño gris con ducha de obra, lavabo de pared, secador y radiador toallero'),
    # ---- El Paraguas y El Sol ----
    ('paraguas-salon', 'Ap_Paraguas_Sol-5.jpg', 'paraguas-sol', 'salon', 'El Paraguas y El Sol: sofá cama gris en primer plano, mesa redonda y la cocina blanca entre paredes azul cobalto'),
    ('paraguas-sofa', 'Ap_Paraguas_Sol-3.jpg', 'paraguas-sol', 'salon', 'El Paraguas y El Sol: el sofá cama de 140, la mesa con sillas azules y la pared azul cobalto del fondo'),
    ('paraguas-sofa-2', 'Ap_Paraguas_Sol-6.jpg', 'paraguas-sol', 'salon', 'El Paraguas y El Sol: el sofá cama gris de frente bajo tres cuadros, junto a la ventana con contraventana'),
    ('paraguas-cama', 'Ap_Paraguas_Sol-1.jpg', 'paraguas-sol', 'dormitorio', 'El Paraguas y El Sol: la cama de 150 con cojines azules y amarillos, la pared azul cobalto y la galería al fondo'),
    ('paraguas-cama-2', 'Ap_Paraguas_Sol-2.jpg', 'paraguas-sol', 'dormitorio', 'El Paraguas y El Sol: la cama vista desde el salón, con el sofá al fondo'),
    ('paraguas-bano', 'Ap_Paraguas_Sol-4.jpg', 'paraguas-sol', 'bano', 'El Paraguas y El Sol: baño gris con ducha de obra con mampara, lavabo sobre repisa y espejo'),
    # ---- Lofts El Riego y Trascorrales ----
    ('riego-pieza', 'Loft_Riego_Trascorrales-3-scaled.jpg', 'riego-trascorrales', 'pieza', 'Loft El Riego o Trascorrales: en una sola pieza, la cama de 150, la mesa de comedor y la cocina blanca'),
    ('riego-comedor', 'Loft_Riego_Trascorrales-2.jpg', 'riego-trascorrales', 'pieza', 'Loft: la mesa de comedor con cuatro sillas, la cocina con campana y la cama al fondo'),
    ('riego-luz', 'Loft_Riego_Trascorrales-5.jpg', 'riego-trascorrales', 'pieza', 'Loft: desde la cama, la mesa, el sofá cama y la pared verde oscura, con sol en el suelo de madera'),
    ('riego-entrada', 'Loft_Riego_Trascorrales-1.jpg', 'riego-trascorrales', 'entrada', 'Loft: la entrada, con armario empotrado, cómoda y la plancha, y la pieza al fondo'),
    ('riego-bano', 'Loft_Riego_Trascorrales-4.jpg', 'riego-trascorrales', 'bano', 'Loft: baño gris con ducha de obra, lavabo de pared y radiador toallero'),
    # ---- Feijoo ----
    ('feijoo-salon', 'Ap_Feijoo-2.jpg', 'feijoo', 'salon', 'Feijoo: el salón bajo la cubierta, con un lucernario, mesa de comedor, cuadros y la puerta del dormitorio'),
    ('feijoo-sol', 'Ap_Feijoo-6.jpg', 'feijoo', 'salon', 'Feijoo: el sol del lucernario en el suelo, el sofá cama gris y la mesa de comedor'),
    ('feijoo-cocina', 'Ap_Feijoo-3.jpg', 'feijoo', 'salon', 'Feijoo: la cocina gris y blanca con microondas, la mesa y el techo abuhardillado'),
    ('feijoo-comedor', 'Ap_Feijoo-5.jpg', 'feijoo', 'salon', 'Feijoo: la mesa de comedor con luz de la ventana abuhardillada y la cocina al fondo'),
    ('feijoo-cama', 'Ap_Feijoo-1.jpg', 'feijoo', 'dormitorio', 'Feijoo: la habitación independiente, con cama de 150, cabecero azul oscuro y armario'),
    ('feijoo-bano', 'Ap_Feijoo-4.jpg', 'feijoo', 'bano', 'Feijoo: baño gris con ducha de obra, lavabo de pared y espejo con lupa'),
    # ---- El Fontán ----
    ('fontan-salon', 'Ap_Fontan-1.jpg', 'fontan', 'salon', 'El Fontán: salón abuhardillado con el lucernario abierto, la mesa de comedor y el sofá cama gris'),
    ('fontan-cocina', 'Ap_Fontan-2.jpg', 'fontan', 'salon', 'El Fontán: la cocina blanca bajo la cubierta, la mesa y la televisión en la pared gris'),
    ('fontan-mesa', 'Ap_Fontan-3.jpg', 'fontan', 'salon', 'El Fontán: la mesa puesta bajo la ventana abuhardillada, el sofá y la puerta de la habitación'),
    ('fontan-camas', 'Ap_Fontan-5.jpg', 'fontan', 'dormitorio', 'El Fontán: la habitación independiente con dos camas de 90 juntas bajo un lucernario'),
    ('fontan-bano', 'Ap_Fontan-4.jpg', 'fontan', 'bano', 'El Fontán: baño gris con ducha de obra, lavabo de pared y radiador toallero'),
    # ---- San Isidoro: el edificio y el jardín ----
    ('portal-san-isidoro', 'Puerta-San-Isidoro.webp', 'san-isidoro', 'portal', 'El portal de San Isidoro, 10: arco de piedra con el número 10 tallado y puerta de madera con montante'),
    ('san-isidoro-calle', 'home-san-isidoro.webp', 'san-isidoro', 'calle', 'La calle San Isidoro: casas de piedra y revoco, balcones de hierro y la calle estrecha y peatonal'),
    ('jardin', 'foto-jardin-2-scaled.jpg', 'san-isidoro', 'jardin', 'El jardín de San Isidoro: césped, caminos de piedra, mesas y sillas, el muro de piedra antiguo y la fachada interior con franjas y balcones verdes'),
    ('jardin-mesas', 'FOTO-JARDIN-1-scaled.jpg', 'san-isidoro', 'jardin', 'El jardín visto desde la esquina: mesas de terraza y sillas sobre el césped, un camino de piedras y helechos junto al muro'),
    ('terraza-bajos', 'Foto-Terraza-B01-y-B02-scaled.jpg', 'bajos', 'terraza', 'Las terrazas de los bajos B01 y B02, sobre el jardín: mesas y sillas, el césped y el muro de piedra'),
    # ---- Bajos con terraza (B01 y B02) ----
    ('b01-salon', 'B01-salon-scaled.jpg', 'bajos', 'salon', 'B01: salón con sofá cama gris, mesa para cuatro y pared gris azulada con la televisión'),
    ('b01-salon-2', 'B01-salon-2-scaled.jpg', 'bajos', 'salon', 'B01: el sofá cama, la cocina y la puerta acristalada que sale a la terraza'),
    ('b01-cocina', 'B01-Cocina-scaled.jpg', 'bajos', 'salon', 'B01: cocina blanca con nevera alta, microondas, lavavajillas y una mesa junto a la ventana'),
    ('b02-salon', 'B02-salon-scaled.jpg', 'bajos', 'salon', 'B02: salón con sofá cama gris, mesa de comedor y el mueble rojo de la televisión'),
    ('b02-mesa', 'B02-salon-2-scaled.jpg', 'bajos', 'salon', 'B02: la mesa puesta delante de la pared gris azulada con cuadros y el mueble rojo'),
    ('b01-cama', 'B01-habitacion-principal-scaled.jpg', 'bajos', 'dormitorio', 'B01: el dormitorio principal con cama de 150, estantería blanca y ventana con visillos'),
    ('b01-camas', 'B01-2-camas-scaled.jpg', 'bajos', 'dormitorio', 'B01: el otro dormitorio, con dos camas de 90 y cojines rojos'),
    ('b02-cama', 'B02-cama-120-scaled.jpg', 'bajos', 'dormitorio', 'B02: el dormitorio con cama de 120 y un armario abierto'),
    ('b02-camas', 'B02-2-camas-scaled.jpg', 'bajos', 'dormitorio', 'B02: el dormitorio con dos camas de 90, mesilla con lámpara y radiador'),
    ('b01-bano', 'B01-bano-scaled.jpg', 'bajos', 'bano', 'B01: baño con ducha acristalada, lavabo con mueble de madera y paredes de piedra clara'),
    # ---- Exteriores con balcón (101, 102, 201 y 202) ----
    ('ext-salon', '101-Salon-1-y-2-scaled.jpg', 'exteriores', 'salon', '101 y 201: salón con mesa para cuatro, sofá cama gris y la pared azul cobalto con la televisión'),
    ('ext-salon-azul', '101-primera-y-segunda-Salon-parcial-scaled.jpg', 'exteriores', 'salon', '101 y 201: la pared azul cobalto con cuadros de Oviedo, la televisión y un jarrón alto'),
    ('ext-cocina', '101-primera-y-segunda-planta-cocina-scaled.jpg', 'exteriores', 'salon', '101 y 201: cocina blanca con nevera alta y microondas, y la mesa puesta'),
    ('ext-salon-102', '102-salon-parcial-2-scaled.jpg', 'exteriores', 'salon', '102: un cuadro del Oviedo de colores sobre la pared azul cobalto'),
    ('ext-cama-balcon', '101-Primera-y-segunda-planta-hab.-Principal-scaled.jpg', 'exteriores', 'dormitorio', '101 y 201: la cama de matrimonio y el balcón abierto a la calle San Isidoro, con su barandilla de hierro y flores'),
    ('ext-cama', '101-primera-y-segunda-planta-principal-scaled.jpg', 'exteriores', 'dormitorio', '101 y 201: la habitación principal con lámparas azules, estantería blanca y la puerta del balcón'),
    ('ext-camas', '101-Primera-y-Segunda-2-camas-scaled.jpg', 'exteriores', 'dormitorio', '101 y 201: la habitación de dos camas de 90 juntas, con dos ventanas'),
    ('ext-cama-102', '102-Cama-135-scaled.jpg', 'exteriores', 'dormitorio', '102: la cama de 135 con cojines amarillo y azul bajo la ventana'),
    ('ext-camas-202', '202-dos-camas-scaled.jpg', 'exteriores', 'dormitorio', '202: dos camas de hierro blanco con colchas azules y lámparas en las mesillas'),
    ('ext-vistas', '101-primera-y-segunda-vistas-scaled.jpg', 'exteriores', 'vistas', '101 y 201: desde la cama, el balcón abierto con flores y, enfrente, una galería de madera de la calle San Isidoro'),
    # ---- Última planta (301 y 302) ----
    ('ult-salon', '301-Salon-scaled.jpg', 'ultima', 'salon', '301: salón con sofá cama gris, la cocina blanca y la puerta del balcón, junto a la pared verde oscura'),
    ('ult-salon-302', '302-scaled.jpg', 'ultima', 'salon', '302: desde la habitación, el salón con la pared verde oscura, la mesa y el sofá cama'),
    ('ult-cocina', '302-cocina-scaled.jpg', 'ultima', 'salon', '302: la cocina blanca con campana, microondas, nevera alta y cafetera'),
    ('ult-cama-301', '301-habitacion-Principal-scaled.jpg', 'ultima', 'dormitorio', '301: la habitación principal con cama de hierro blanco y dos ventanas con visillos'),
    ('ult-camas-301', '301-dos-camas-scaled.jpg', 'ultima', 'dormitorio', '301: la habitación con dos camas de 90 de hierro blanco'),
    ('ult-cama-302', '302-habitacion-principal-scaled.jpg', 'ultima', 'dormitorio', '302: la cama de matrimonio con cojines amarillos y una mesilla verde'),
    ('ult-cama-pequena', '302-habitacion-1-cama-scaled.jpg', 'ultima', 'dormitorio', '302: la habitación pequeña con una cama de 90'),
    ('ult-bano', '302-Bano-scaled.jpg', 'ultima', 'bano', '302: baño con ducha a ras de suelo, lavabo y paredes de piedra clara'),
]
ANCHOS = [480, 800, 1280, 1920]


def detalle(g):
    return float(np.mean(np.abs(cv2.Laplacian(g, cv2.CV_32F, ksize=3))))


def nitidez(im):
    g = np.asarray(im.convert('L')).astype(np.float32)
    h, w = g.shape
    g = g[int(h * .2):int(h * .8), int(w * .2):int(w * .8)]
    mitad = cv2.resize(g, (g.shape[1] // 2, g.shape[0] // 2), interpolation=cv2.INTER_AREA)
    return detalle(g) / max(detalle(mitad), 1e-6)


def gradar(im):
    a = np.asarray(im).astype(np.float32) / 255.0
    medias = a.reshape(-1, 3).mean(0)
    a = np.clip(a * (1 + 0.15 * (medias.mean() / np.maximum(medias, 1e-3) - 1)), 0, 1)
    lo, hi = np.percentile(a, 0.2), np.percentile(a, 99.8)
    a = np.clip((a - lo) / max(hi - lo, 1e-3), 0, 1)
    return Image.fromarray((a * 255 + 0.5).astype(np.uint8))


def abrir(f):
    im = ImageOps.exif_transpose(Image.open(O / f))
    if im.mode in ('RGBA', 'LA', 'P'):
        im = im.convert('RGBA')
        fondo = Image.new('RGBA', im.size, (242, 242, 238, 255))
        fondo.alpha_composite(im)
        im = fondo
    return im.convert('RGB')


salida = []
for nombre, fichero, grupo, estancia, alt in F:
    im = abrir(fichero)
    q = nitidez(im)
    w0, h0 = im.size
    real = w0 if q >= 0.5 else w0 // 2
    if estancia not in ('portal', 'calle'):
        im = gradar(im)
    tope = min(real, 1920)
    anchos = sorted({a for a in ANCHOS if a < tope} | {tope})
    for a in anchos:
        r = im.resize((a, round(h0 * a / w0)), Image.LANCZOS) if a != w0 else im
        base = DEST / f'{nombre}-{a}'
        r.save(base.with_suffix('.jpg'), quality=80, optimize=True, progressive=True)
        r.save(base.with_suffix('.webp'), quality=78, method=6)
    alto = round(h0 * tope / w0)
    salida.append({'nombre': nombre, 'origen': fichero, 'grupo': grupo, 'estancia': estancia, 'alt': alt, 'ancho': tope, 'alto': alto, 'anchos': anchos, 'nitidez': round(q, 3), 'origen_ancho': w0})
    print(nombre.ljust(20), fichero[:40].ljust(42), w0, h0, anchos, round(q, 2))
(DEST / 'fotos.json').write_text(json.dumps(salida, ensure_ascii=False, indent=1), encoding='utf-8')
print('→ img/fotos/ (%d fotos), img/fotos/fotos.json' % len(salida))

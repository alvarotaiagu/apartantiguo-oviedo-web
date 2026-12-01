# Apartantiguo · «El Antiguo en maqueta» · notas del agente Mundo 3D

El casco antiguo de Oviedo como maqueta blanca de arquitecto: **8.249 edificios reales del Catastro** (huella y plantas)
sobre el relieve del MDT05, calles y plazas un punto más oscuras, **2.271 árboles** de OSM como bolitas, la base cortada
como un bloque (se ve el canto) y la torre de la Catedral (80 m) de referencia. Solo sus dos edificios van en su verde
(`--marca`). El sol y la luna son los de ahora (`Antiguo.ahora()`, con `?fecha=` y `?hora=`): echan las sombras; de
noche se encienden las ventanas de sus dos edificios. Al cargar, la ciudad se levanta de su plano (1,6 s, de sus dos
casas hacia fuera) y una cámara sobre raíl vuela por encima con el scroll.

## Avance

- [x] 2026-12-01 · Los dos portales comprobados con el Catastro y la ortofoto → `data/mundo-casas.json`.
- [x] 2026-12-01 · Sitios con minutos y metros a pie (OSRM) → `data/mundo-sitios.json`, con las rutas.
- [x] 2026-12-01 · Datos de la maqueta → `data/mundo-escena.json`, `img/mundo/suelo-*.webp`, pósteres `img/mundo/poster-*.webp`.
- [x] 2026-12-01 · `js/mundo.js` (cargador, sol y luna, raíl, rótulos, gesto, plan B SVG) y `js/mundo/escena.js` (Three.js).
- [x] 2026-12-01 · Prueba sin pintar WebGL: `node scripts/mundo-prueba.mjs` → **88 bien, 0 mal**.
- [ ] Que Álvaro lo vea pintado en su Chrome (nadie ha visto el 3D ni medido sus fps).

## Para Web

**Las cifras** (las mismas en toda la web; `data/mundo-sitios.json`, OSRM a pie desde cada portal, metros a la decena
desde 100 m). Entre los dos edificios: **4 min · 280 m** (277 m; 225 m en línea recta).

| Pareja (desde Altamirano) | Sitio (OSM) | A pie |
|---|---|---|
| Porlier · Cimadevilla | Plaza Porlier · Calle Cimadevilla | 2 min · 140 m · 1 min · 110 m |
| El Paraguas · El Sol | Plaza del Paraguas · Plaza del Sol | 5 min · 350 m · 4 min · 260 m |
| El Riego · Trascorrales | Plaza de Riego · Plaza Trascorrales | 1 min · 32 m · 3 min · 240 m |
| Feijoo | Plaza Feijoo | 6 min · 420 m |
| El Fontán | Plaza del Fontán | 3 min · 260 m |

| «A un paso» | Altamirano | San Isidoro |
|---|---|---|
| Catedral (puerta principal) | 3 min · 260 m | 3 min · 240 m |
| Teatro Campoamor | 4 min · 330 m | 8 min · 600 m |
| Bulevar de la Sidra (calle Gascona) | 5 min · 400 m | 5 min · 380 m |
| Parque de San Francisco (esquina de la Escandalera) | 4 min · 300 m | 8 min · 570 m |
| Mercado del Fontán | 3 min · 190 m | 4 min · 310 m |
| Calle Uría (junto a la Escandalera) | 3 min · 250 m | 7 min · 530 m |
| Estación de tren | 14 min · 1.030 m | 17 min · 1.300 m |
| Estación de autobuses | 17 min · 1.240 m | 19 min · 1.410 m |
| Aparcamiento La Escandalera (entrada peatonal) | 4 min · 260 m | 7 min · 540 m |
| Aparcamiento El Vasco | 6 min · 430 m | 7 min · 540 m |
| Parking Jovellanos | 6 min · 470 m | 5 min · 410 m |
| Parking Asturias (calle Foncalada) | 6 min · 470 m | 10 min · 720 m |
| APK2 Longoria Carbajal | 7 min · 500 m | 10 min · 780 m |
| Aparcamiento San Miguel | 8 min · 590 m | 10 min · 750 m |

Los aparcamientos se miden hasta su entrada de coches salvo La Escandalera (OSM marca la peatonal). Los `sitios[].id`
son los que entiende `antiguo:sitio`. En los apartamentos, `min`/`m` de arriba = el más cercano de sus sitios.

**El contrato, tal como queda:**
- `Antiguo.mundo.montar(el, { movimiento, densidad, webgl, ligera })` → `{ destruir(), listo, vista(), estado() }`. Pone
  `data-vista="3d" | "plano"` (y `data-motivo`) en el hueco. `listo` no se rechaza si el 3D falla: vuelve solo al plano.
- Escucha en `window`: `antiguo:recorrido` `{ s }`, `antiguo:sitio` `{ id | null }`, `antiguo:densidad`
  `{ densidad }`, `antiguo:resize`. Emite en `document` (con `bubbles`): `antiguo:edificio` `{ id }` al tocar uno de sus
  dos edificios (el puntero le llega por las paradas de paisaje, que lo dejan pasar).
- Con `html[data-zona="hoja"]` no pinta (la hoja tapa el mundo) y esconde su nota del cielo.
- Lee `--marca`, `--texto`, `--texto-suave`, `--cobalto`, `--superficie`, `--fondo`, `--canto`, `--cabecera`,
  `--margen`, `--curva`, `--letra-texto`, `--sobre-acento`, `--marca-hondo`.
- **«Ver en 3D» pulsado** después de un plano automático (sin tarjeta, poca memoria…) intenta el 3D igualmente; si no hay
  WebGL2, vuelve al plano.
- **LCP**: mundo.js mete el póster (`<picture class="mundo-poster">`, 21–40 KB, `fetchpriority="high"`) en cuanto se
  monta; el plan B y el 3D llegan después y no lo sustituyen como LCP (no son más grandes).
- Lo que dice Mundo en la esquina de arriba a la derecha: «Oviedo, 13:00 · sol a 25° por el sur» (`.mundo-nota`).

## Los dos portales (`data/mundo-casas.json`, `scripts/mundo-casas.py`)

| | Altamirano 13 | San Isidoro 10 |
|---|---|---|
| Portal (Catastro, punto «Entrance») | 43,361533 −5,845622 | 43,361095 −5,842910 |
| Parcela | 9650002TP6095S (151 m², todo edificado) | 9750309TP6095S (319 m²; 186 m² sin edificar = el jardín) |
| Fachada del portal | al nornoroeste (345°), calle Altamirano | al este (88°), calle San Isidoro |
| Plantas | baja + 3 (y 3 en la parte de la esquina) | baja + 3, la 3.ª bajo cubierta (y 3 en la franja de la calle) |
| Cota (MDT05) | 230 m | 229 m |
| Año (Catastro) | 2019 | 2020 |
| Coordenada de DATOS | Turismo Asturias: en la calle, a 4,9 m | OSM (la calle): a 13,9 m |

Consulta_DNPLOC por dirección (una sola parcela cada una), dirección INSPIRE `wfsAD` (el punto de acceso de cada número,
en el lindero: a 0,4 y 0,9 m), parcela `wfsCP`, partes del edificio `wfsBU` y la ortofoto PNOA z20 con todo dibujado
encima (`ref/raw/mundo-casas-orto-*.jpg`): Altamirano en la esquina, con la plaza de Riego (terrazas y árboles) al
suroeste, el jardín arbolado del palacio enfrente y la Antigua Universidad al oeste; San Isidoro con su franja a la
calle y el jardín detrás, al oeste. Para PENDIENTES (Web): el Catastro pone 33003 a San Isidoro 10 y su web 33009.

## Qué hace la maqueta

| s | Cámara | Rótulos y marcas |
|---|---|---|
| 0 | Alta (1.150 m) desde el sur-suroeste, mirando entre sus dos casas y la torre de la Catedral; la ciudad se levanta | «Catedral» |
| 0→1 | Baja; sus dos edificios se tiñen de verde | Sus dos casas |
| 1 | Encuadra los dos (430 m) | «4 min a pie · entre los dos portales · 280 m» y la ruta en tinta |
| 2 | La esquina de la plaza de Riego, baja (170 m, 33°) | — |
| 2.1–2.5 | Vuela (sube un 22 % en medio) a la plaza o calle de cada pareja; Sobria se las salta | Cada plaza se levanta con sus minutos y su ruta desde el portal |
| 3 | San Isidoro desde arriba (62°): el jardín en verde | «El jardín» |
| 4 | Se aleja; la hoja tapa el mundo, que no pinta | — |
| 5 | Sube hasta ver la maqueta entera (2.900 m), estaciones incluidas | Al elegir un sitio: anillo cobalto, su edificio resaltado (Catedral, Campoamor, mercado), rótulo con los minutos desde cada edificio y las dos rutas |
| 6–7 | Arriba con sus dos edificios señalados; de noche de verdad, ventanas encendidas y halo dibujado | Sus dos casas |

- **Gesto**: con el ratón o el dedo la maqueta se inclina un poco (muelle; ±5° de rumbo, ±3,5° de altura);
  `touch-action: pan-y`. Tocar un edificio suyo → `antiguo:edificio`. Sin giroscopio.
- **Rótulos** en HTML proyectado (nítidos), con palo hasta el suelo, nunca fuera de la pantalla. Son `aria-hidden`: la
  misma información está en el texto de la Web.
- **Encuadre**: «encaja la dimensión menor» (30° en vertical en horizontal; 30° a lo ancho en vertical) y lo mirado
  cae al 60 % / 46 % de la pantalla (50 % / 40 % en vertical), para que el titular no tape sus edificios.

### Plan B (mismo hueco) y póster

| Caso | Qué se ve |
|---|---|
| Escritorio y móvil que pasan la prueba (WebGL2, no por software, `deviceMemory` ≥ 4 si existe) | póster → 3D (móvil: ligero, DPR ≤ 1,5) |
| Movimiento reducido, `webgl: false` («Ver plano»), sin WebGL2, por software, poca memoria, ahorro de datos, `?sin-webgl` / `?sin-3d`, navegador automatizado | póster → plan B |
| Plan B con movimiento | paneo y zoom de la lámina SVG con el scroll (mismas paradas), inclinación con el gesto |
| Plan B con movimiento reducido | quieto, encuadrando todo el núcleo |
| Falla el 3D o se pierde el contexto | vuelve solo al plan B |

El plan B es **la misma maqueta en axonometría SVG**, generada en el navegador desde `mundo-escena.json`: el plano del
suelo con su afín, el canto, los **4.126 edificios del núcleo** en volumen (pintor por bandas de 3 m: 986 trazados),
sus dos edificios en verde, el jardín, la torre con su aguja; lo de fuera del núcleo queda como plano. **Sombras del
sol de ahora calculadas en 2D** (envolvente de cada huella y su huella desplazada por la sombra de su altura; un solo
trazado), tonos de muros y tejados según el sol, velo de noche y luz en sus dos edificios. El **póster**
(`scripts/mundo-poster.py`) es el plano en la misma axonometría y encuadre que el primer fotograma (la ciudad aún sin
levantar): 21–40 KB, se pinta sin esperar a nada.

## Rendimiento (medido en Node; el pintado no lo ha visto nadie)

- **Triángulos**: ciudad 152.947 (una malla) + relieve 44.330 + canto 1.192 + árboles 2.271 × 90 ≈ **~400.000 en
  escritorio**; en el móvil (árboles de 20 triángulos) **~267.000**. Sus dos edificios, 73; torre y aguja, 90.
- **Llamadas de dibujo**: ~13 (ciudad, torre, aguja, dos casas, suelo, canto, jardín, bolas, palos, ventanas, dos
  halos) + las del mapa de sombras; rutas y resalte solo cuando se ven.
- **Pintado bajo demanda**: solo cuando cambia algo (cámara, obra, gesto, sol cada minuto); quieta, cero fotogramas;
  pestaña oculta u hoja delante, nada.
- **DPR** ≤ 1,75 escritorio / 1,5 móvil (1,25 con `?ligera`). **Sombras**: un mapa (2048; 1024 móvil/ligera) ajustado a
  lo que se ve y rehecho solo si se mueve lo mirado más de un 6 % o cambia el sol; durante el movimiento, cada 3
  fotogramas. **Calidad automática**: media de 30 fotogramas en movimiento > 24 ms → DPR −0,25 → sombra 1024 → mitad de
  árboles → sin sombras → DPR 0,75.
- **Sin** transmission, RectAreaLight, bloom ni tone mapping; colores en sRGB (`'#hex'`); halos dibujados.
- **Pesos** (gzip): `mundo-escena.json` 643 KB (224), `mundo-sitios.json` 48 (5), `mundo.js` 53 (17), `escena.js` 27 (9),
  Three.js r160 654 (162), suelo 114 KB (52 móvil), póster 40 KB (22 móvil). En Node: decodificar + raíl al instante;
  SVG del plan B 63 ms; sombras 2D 45 ms; geometría de la ciudad 57 ms.
- Three.js y la escena se piden con `import()` después de `load` y en tiempo libre; nada del 3D en el plan B.

## Pruebas

`node scripts/mundo-prueba.mjs` (servidor propio en el **9062**; un solo Chromium **con WebGL desactivado**, 1280×800
y 390×844, escala 1; se niega si hay otra prueba de Playwright). Página: `scripts/mundo-prueba.html` (su propio
`Antiguo.ahora()` y variables de la Web). Última pasada (2026-12-01): **88 bien, 0 mal**.

1. **Node**: el sol (21-jun 70,1° al sur; 21-dic 23,2°; salida y puesta del 1-dic), la luna llena del 24-dic, la luz,
   la frase del cielo; decodificar (8.249 edificios, ninguno fuera del bloque, orientaciones), alturas de sus dos casas
   (14,2 y 14,1 m), la Catedral; el raíl (finito, siempre ≥ 92 m sobre el relieve, sin saltos, cada 2.x encuadra su
   pareja, Sobria sin vuelos, el jardín desde arriba, en 5 caben todos los sitios); SVG del plan B y sombras 2D.
2. **Datos**: los contratos de `mundo-casas.json` y `mundo-sitios.json`, velocidades a pie coherentes, `img/mundo`
   sin ficheros de más, pesos.
3. **Geometrías con Three.js de verdad en Node** (sin renderizador): ciudad, casas, torre y aguja, relieve, canto,
   jardín, cinta, ventanas (52, sin medianeras): sin NaN ni índices fuera; caras bien orientadas.
4. **Navegador sin WebGL**: plan B montado (escritorio y móvil) sin pedir Three.js; sombras de las 13:00 y nota del
   cielo; rótulos por parada (0, 1, 2.1, 2.4, 3, 5 + sitio, sitio quitado); tocar Altamirano → `antiguo:edificio`; de
   noche (23:30) luz en sus dos edificios; sin scroll horizontal; `destruir()` repone el respaldo; movimiento reducido
   quieto y Sobria sin plazas; `?mundo=3d` sin WebGL vuelve al plano; sin errores ni 404.

**No comprobado**: nada se ha pintado con WebGL. Los sombreadores parcheados (la obra en `begin_vertex`) no se han
compilado; ni la luz, ni las sombras, ni los colores, ni los fps, ni el móvil real. Un error de GLSL se vería en la
consola de Chrome (`THREE.WebGLProgram: Shader Error`) y la maqueta no saldría (vuelve el plano si falla al crear).

## Qué mirar (Álvaro, en su Chrome)

En la carpeta: `python -m http.server 9062` y abrir:
- `http://localhost:9062/index.html?fps` (la página entera) o `http://localhost:9062/scripts/mundo-prueba.html?fps`
  (solo la maqueta, con un deslizador de `s` y un selector de sitio).
- Luz: `?fecha=2026-12-21&hora=16:30` (sol bajo, sombras largas), `?hora=13:00`, `?hora=23:30` (noche: ventanas y
  halo), `?fecha=2026-06-21&hora=14:20` (sol alto). Versión ligera: `?ligera`. Plano: `?sin-webgl`. Sobria:
  `?densidad=sobria`.

1. Que se pinte y la consola sin `Shader Error`; con `?fps` (arriba a la izquierda): fps, calidad, DPR, triángulos,
   llamadas. Si la calidad baja sola a 2 o más, va justo.
2. La subida (al cargar): de plana a levantada en ~1,6 s, primero sus dos casas y luego hacia fuera, y el póster que
   se funde sin salto.
3. El blanco de escayola: que no queme al sol ni quede gris en sombra; el verde de sus casas al bajar (s 0,2–0,85).
4. La torre de la Catedral (prisma + aguja) y la Catedral a 21 m: son a ojo de OSM, no del Catastro.
5. Los vuelos 2.1–2.5 (que no mareen) y los rótulos de las plazas en su sitio.
6. «A un paso» (s 5): la maqueta entera como objeto, con su canto; elegir sitios.
7. Móvil real: si pasa la prueba sale el 3D ligero; si no, el plano con su paneo.

## Datos (cómo se rehacen)

`python -I -X utf8 scripts/mundo-casas.py` → `mundo-sitios.py` → `mundo-datos.py` → `mundo-poster.py`. Todo lo bajado
queda en `ref/raw/mundo-cache/` (54 MB, en `.gitignore`). `scripts/mundo-comun.py` es el utillaje (Catastro, MDT05,
Overpass con espejos, OSRM a pie, PNOA).

- Edificios: `wfsBU` BuildingPart en 6 × 6 teselas (12.461 partes); fuera las de solo bajo rasante (1.323), las
  diminutas (1.609; más tolerancia lejos del Antiguo) y las de fuera del corte. Recortadas contra el canto,
  simplificadas (0,3 m en el Antiguo, 1 m lejos). Altura = plantas × (4,2 m la baja, 3,1 m las demás) + 0,6 m, sobre la
  mediana del relieve bajo la huella. Catedral ≥ 21 m, iglesias ≥ 14 m (OSM), torre 80 m (OSM `height`).
- Relieve: MDT05 a 10 m, suavizado (σ 0,8 celdas), −45 a +37 m sobre el portal de Altamirano.
- Plano del suelo: parcelas del Catastro claras, calles más oscuras, plazas peatonales y parques de OSM.
- Árboles: 1.938 de OSM (nodos y alineaciones) y 595 rellenando parques con pocos (Poisson a 9 m, fuera de caminos).

## Trampas (de esta vez)

- **Python `urllib` se quedó colgado** la primera vez contra el Catastro (con `curl` respondía en 0,6 s); al repetir,
  fue bien. Si vuelve a pasar, relanzar.
- **La caché de OSRM iba por nombre de sitio**: al cambiar el punto (la entrada peatonal de La Escandalera) devolvía la
  ruta vieja. Ahora el punto va en el nombre del fichero.
- **El Catastro y las plantas**: en San Isidoro el WFS da 3 plantas a la parte principal pero su callejero tiene baja,
  1.ª, 2.ª y 3.ª (la 3.ª de 98 m², la superficie exacta de esa parte): son 4 niveles. Altamirano: 4 en el WFS.
- **Overpass**: `maps.mail.ru` dio 504 en la consulta grande y respondió al repetir; los demás espejos, 502 o tiempo.
- **El regex de la prueba** «no pide Three.js» casaba con `mundo-escena.json`: hay que buscar `vendor/three`.
- **La cartela que se sale**: su desvío va en `left`, no en el `transform` (que tiene transición y se quedaba atrás).

## Fuentes y licencias

- Edificios, parcelas, portales: © Dirección General del Catastro (Sede Electrónica del Catastro, servicios INSPIRE y
  callejero), reutilización con cita de la fuente.
- Ortofoto PNOA y MDT05: © Instituto Geográfico Nacional, **CC BY 4.0** (scne.es / ign.es).
- Plazas, calles, sitios, árboles, parques, Catedral y su torre, aparcamientos: © colaboradores de OpenStreetMap,
  **ODbL 1.0**.
- Minutos y metros a pie: OSRM (routing.openstreetmap.de/routed-foot) sobre datos de OSM (ODbL).
- Sol y luna: fórmulas de SunCalc (V. Agafonkin, BSD-2). Three.js 0.160.0 (MIT), copia en `vendor/`.

## Pendiente

- Que Álvaro lo vea pintado (nadie ha visto el 3D) y anotar aquí los fps de su portátil y de un móvil de gama media.
- Alturas a ojo: plantas del Catastro × altura tipo; la Catedral y la torre, de OSM.
- Que los apartamentos se llamen por esas plazas es una deducción (DATOS): la maqueta solo enseña que la plaza existe y
  a cuántos minutos está.

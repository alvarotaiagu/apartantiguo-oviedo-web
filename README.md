# Apartantiguo · «El Antiguo en maqueta»

Propuesta de web para **Apartantiguo**: dieciséis apartamentos turísticos en dos edificios del Oviedo Antiguo,
**Altamirano, 13** (ocho con nombre de plaza, en la esquina de la plaza del General Riego) y **San Isidoro, 10** (ocho
numerados, con jardín). No la han encargado: maqueta local, sin publicar. `noindex, nofollow` en todas las páginas. Solo
castellano.

- Encargo: [`ENCARGO.md`](ENCARGO.md) · datos: [`ref/DATOS-APARTANTIGUO.md`](ref/DATOS-APARTANTIGUO.md) · lo que falta:
  [`PENDIENTES.md`](PENDIENTES.md) · el 3D (agente Mundo): [`MUNDO.md`](MUNDO.md).
- Web estática (HTML + CSS + JS, sin framework, sin npm). Se edita `*.src.html` y `partes/`; `node construir.mjs` genera
  los `.html` y les pone `?v=<huella>` (`versionar.mjs`). Servidor local: puerto 9061 (Mundo, 9062).

## El concepto

El casco antiguo de Oviedo en 3D como **una maqueta de arquitecto**: volúmenes de escayola con los edificios reales del
Catastro, y solo sus dos edificios en el verde de su logo, con el sol de ahora. El scroll mueve la cámara sobre un raíl
(como `../casa-rural-mundo-web`). La Web pone encima el contenido como **cartelas**: las placas blancas de una maqueta
de exposición, de canto vivo y con el canto grueso debajo, como la base cortada de la maqueta. En las paradas de leer,
una hoja opaca tapa el mundo, que se queda quieto y no pinta.

Lectura de diseño (skill `design-taste-frontend`): web de alojamiento urbano para viajeros que eligen dónde dormir en
Oviedo, con lenguaje de maqueta de arquitectura (escayola, canto vivo, rótulos de plano), un solo acento (el verde
botella de su logo) y movimiento que lleva la maqueta, no la interfaz. Diales: variedad 7, movimiento 6 (lo pone el 3D;
la página solo posa cartelas), densidad 4. Tema claro único: la noche la pone la maqueta (luna y ventanas), no la página.

- **Letra**: Instrument Sans (SIL OFL), autoalojada, una sola familia; estrecha (`font-stretch` 78-92 %) en el nombre,
  los titulares y las cifras, como los rótulos de un plano. Sin serif. No sale en ninguna web de la cartera.
- **Color**: escayola fría `#EEEFEA` (sin crema), texto verde casi negro `#18211A`, el **verde del logo `#334D2A`**
  (medido) como único acento, la arenisca dorada de sus portales `#C2A46C` solo en filetes y el **azul cobalto** de sus
  paredes de acento `#24449A` una sola vez (el canto del panel de El Paraguas y El Sol, que tienen esas paredes).
  Contraste por script: `node scripts/paleta.mjs` (WCAG y APCA).
- **Esquinas**: una sola escala, canto vivo (radio 0) en todo.
- **Logo**: el original, tal cual (`marca/logo-original.webp`, del JPG de su web con el blanco hecho transparente), en
  cabecera, portada, pie (sobre una pastilla de escayola) y favicon. El arco del logo NO es sistema.

## Las paradas (s)

| s | Sección | Cámara (Mundo) | Contenido (Web) |
|---|---|---|---|
| 0 | `#inicio` Portada | Alta, la Catedral de referencia; la ciudad se levanta | «Apartantiguo» + logo, «Dieciséis apartamentos en el Oviedo Antiguo», Ver fechas, Llamar. Texto abajo a la izquierda |
| 0→1 | Descenso | Baja a la plaza del Riego | Dos rótulos de maqueta |
| 1 | `#casas` | Los dos edificios | 16 apartamentos, 2 edificios, 75 plazas, 4 min entre portales (Mundo), 9,4 en su motor |
| 2 | `#altamirano` | La esquina de la plaza del Riego | El edificio: galerías, Antigua Universidad, Malleza Toreno, julio de 2020, AT1301 |
| 2.1–2.5 | `.apto` | Vuela a la plaza que se llama como cada pareja | Cinco paneles, cada uno con su composición, su plaza con minutos (Mundo), cifras, galería por estancias, Ver fechas |
| 3 | `#san-isidoro` | San Isidoro y su jardín | El edificio, el jardín y tres tipos (bajos, exteriores, última) con su galería |
| 4–4 | `#equipamiento` (hoja) | Quieta, sin pintar | Ficha con iconos en cuatro grupos, condiciones «por confirmar», recorrido virtual a petición |
| 5 | `#cerca` | Sube; marca el sitio tocado | Sitios por minutos desde cada portal (Mundo); tocar uno lanza `antiguo:sitio` |
| 6 | `#reservar` | Arriba, sus dos edificios | Buscador + su motor FNS en iframe a petición; San Isidoro por teléfono y correo |
| 7 | `#llegar` + pie | Quieta, terminada | Casco peatonal: aparcamientos (Mundo), tren y bus, coche desde aeropuerto/Gijón/León (OSRM), mapa a petición |

`js/main.js` calcula `s` con los marcadores `[data-parada]` (como `casa-rural-mundo-web`) y emite
`antiguo:recorrido { s }` en cada fotograma de scroll. Cada marcador va **arriba de su cartela**: `s` vale `k` cuando
la cartela llega a media pantalla, y el vuelo de la cámara ocurre en el hueco de maqueta que la precede. Los paneles
de Altamirano llevan **dos** marcadores iguales (arriba y abajo de la cartela): mientras se lee un apartamento, `s` se
queda en su 2.x y la cámara, quieta en su plaza (como la hoja de «Lo que tienen» con sus dos 4). Las subparadas llevan
`data-sub` y en «Sobria» no cuentan.

## Contrato con Mundo (resumen; el completo en ENCARGO)

- Hueco `<div data-modulo="mundo" class="mundo">` fijo detrás, justo después de `<main>`; respaldo de la Web: un bloque
  verde con el nombre. `window.Antiguo.mundo.montar(el, { movimiento, densidad, webgl, ligera })`.
- Eventos (en `document` con `bubbles`: llegan también a `window`): `antiguo:recorrido`, `antiguo:resize`,
  `antiguo:densidad` (`{ densidad: 'antiguo' | 'sobria' }`), `antiguo:sitio` (`{ id }` o `{ id: null }` al quitarlo).
  La Web escucha `antiguo:edificio` (`{ id }`) en `window` y lleva a su cartela.
- **«Ver en 3D» / «Ver plano»**: botón fijo abajo a la derecha; destruye el mundo y lo vuelve a montar con `webgl` sí o
  no. Si Mundo pone `data-vista="3d" | "plano"` en el hueco, el botón dice lo que de verdad se ve.
- Fecha y hora de prueba: `?fecha=AAAA-MM-DD&hora=HH:MM` → `Antiguo.ahora()` (`js/ahora.js`, antes que los demás).
- Las cifras a pie son las de `data/mundo-sitios.json`, las mismas en toda la web (las pone `construir.mjs`).

## Reservas: su motor real

FNS Booking (alojamiento 7907), `bookingonline` en iframe, **creado solo al pedirlo** (lleva Google Analytics).
La búsqueda con fechas de su formulario (`busqueda.php?accion=D&entrada=dd/mm/aaaa…&datos=--7907--7907------------`)
sale cortada pedida desde fuera (curl y Chrome sin ventana); por eso el iframe abre su calendario y el buscador deja las
fechas escritas. `?motor-fechas` prueba la búsqueda con fechas en el iframe. El motor solo lleva Altamirano: San Isidoro
va por teléfono y correo con las fechas escritas. No hay simulador. «Abrir en pestaña nueva» siempre a la vista.

## PLIEGO (§3 bis y §5 bis)

- **No repetir (§3 bis)**: `node ../plantillas-negocios-web/scripts/repeticion.mjs` antes de diseñar: ninguna pieza
  domina en las diez últimas. Esta web no lleva ninguna de las seis (sin marquesina, sin letra a letra, sin cursor
  propio, sin cortina, sin serif, sin crema con acento chillón). Resultado con la ruta: en «Medido».
- **Quitados del kit común**: pila sticky, marquesina, botones magnéticos, cursor propio y cortina.
- **Pieza propia**: la maqueta del Antiguo con sus dos edificios en verde, recorrida por plazas que se llaman como sus
  apartamentos (Mundo), y las cartelas de canto con las que la Web habla encima.
- **Gesto táctil**: el de la maqueta (Mundo: se inclina con el dedo, `touch-action: pan-y`).
- **El objeto se completa al final**: en `#llegar` la maqueta se queda terminada y quieta, con sus dos edificios
  señalados (de noche, con las ventanas encendidas), y un rótulo final antes del pie.
- **Foco con la forma del motivo**: cuatro escuadras (como las que señalan una pieza en una maqueta), verdes sobre lo
  claro y escayola sobre el verde, con el contorno del CSS debajo.
- **Menú §5 bis**: dato real en vivo: el sol y la luna de ahora sobre la maqueta (Mundo).

## Mando de maqueta (solo con `?revision`, NUNCA viaja al cliente)

«Antiguo» (todo) y «Sobria»: la maqueta ya levantada y quieta, sin las cinco subparadas (las fichas de Altamirano
seguidas), sin el segundo rótulo del descenso, y **añade** «Los dieciséis, de un vistazo» (tabla de los dieciséis en la
hoja de «Lo que tienen»). Emite `antiguo:densidad` para Mundo.

### Receta de borrado

Quitar estos bloques (cada uno entre sus marcas) y volver a construir (`node construir.mjs`):

1. `partes/cabeza.html`: de `// MANDO DE MAQUETA` a `// fin del MANDO DE MAQUETA`.
2. `partes/pie.html`: de `<!-- MANDO DE MAQUETA` a `<!-- fin del MANDO DE MAQUETA -->`.
3. `index.src.html`: de `<!-- MANDO DE MAQUETA` a `<!-- fin del MANDO DE MAQUETA -->` (la tabla de «Sobria»).
4. `js/main.js`: de `/* ============ 15. MANDO DE MAQUETA` a `/* fin del MANDO DE MAQUETA */`.
5. `css/estilos.css`: de `/* Sobria: «Los dieciséis` a `/* fin del MANDO DE MAQUETA */` y de
   `/* ============ MANDO DE MAQUETA` a `/* fin del MANDO DE MAQUETA */`.
6. En `construir.mjs`, la función `vistazo` y su entrada en `BLOQUES` (ya sin uso).

`verificar.mjs` (bloque 1) lo comprueba sobre copias en memoria: tras quitar los bloques no queda rastro. El mando no
guarda nada en el navegador (la densidad va en la dirección, `?densidad=sobria`).

## Datos y scripts

| Fichero | Qué es |
|---|---|
| `data/apartantiguo.json` | Los datos del negocio (de DATOS). |
| `data/mundo-casas.json`, `data/mundo-sitios.json` | De Mundo: portales del Catastro y minutos a pie (OSRM). |
| `data/llegar.json` | `scripts/llegar-rutas.mjs`: coche desde el aeropuerto, Gijón y León al aparcamiento más cercano (OSRM). |
| `img/fotos/` | `scripts/fotos.py`: WebP + JPG a 480/800/1280/1920 o su tamaño, nunca más; nitidez medida; gradación suave. |
| `marca/`, `img/og.jpg` | `scripts/marca.py`: el logo tal cual (verde medido), favicons, imagen og. |
| `partes/iconos.html` | `scripts/iconos.mjs`: Phosphor Icons «light» (MIT). |
| `fuentes/`, `css/fuentes.css` | `scripts/fuentes.py`: Instrument Sans (OFL). |
| legales y 404 | `scripts/legales.mjs` → `*.src.html`. |
| `verificar.mjs` | Pruebas (Playwright, sin pintar WebGL; motor y terceros cortados). |

Fotos por estancias: asignadas mirando cada una (hojas de contacto `ref/raw/hoja-1..4.jpg`). No se usan las de detalle
(flores, tazas), las antiguas de móvil de San Isidoro ni las prohibidas de DATOS. La fachada de San Isidoro no existe:
en su lugar, el jardín y el portal (pequeño).

## Medido (2026-12-01)

- `node verificar.mjs`: **127 bien, 0 mal** (14 bloques; el 12, con el `js/mundo.js` de Mundo, se salta porque aún no
  estaba; con el mundo de prueba sí se comprueba todo el contrato: montaje, s, eventos, «Ver plano», edificio, sitio).
- `repeticion.mjs ../apartantiguo-oviedo-web`: **0 de las dominantes** (no domina ninguna; esta web no usa ninguna).
- **Rendimiento, móvil de gama media** (412 × 915, DPR 2,6, CPU × 4, 4G lenta), solo la Web: **LCP 1,77 s** (el
  subtítulo de la portada), CLS 0, 95 KB al cargar; una tarea larga de ~310 ms al arrancar (montar la página con la CPU
  × 4). Sin GSAP ni Lenis: el scroll es el nativo y la Web solo posa cartelas (transición CSS + IntersectionObserver).
  Lo que añada el 3D lo mide Mundo (MUNDO.md): tope de DPR 1,5, calidad automática por fps, pausa fuera de pantalla.

## Lo que hay que mirar a ojo

Los verdes de `verificar.mjs` miden comportamiento; el aspecto no lo ha visto nadie. Mirar en Chrome (con la tarjeta
gráfica): la portada con la maqueta detrás (¿el texto tapa sus edificios?), la legibilidad de las cartelas sobre la
escayola en movimiento, los cinco paneles de Altamirano (cada uno distinto), la hoja de «Lo que tienen», el botón «Ver
plano» y el móvil (390 px) entero.

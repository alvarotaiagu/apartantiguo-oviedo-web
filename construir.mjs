/* Apartantiguo · «El Antiguo en maqueta» · genera las páginas a partir de sus fuentes *.src.html (utillaje de
   ../apartamentos-turisticos-llanes-web).
   1. <!--parte:partes/archivo--> → el contenido de ese archivo.
   2. {{clave}} → los datos del negocio (data/apartantiguo.json, de ref/DATOS-APARTANTIGUO.md). Lo que no se sabe sale
      «por confirmar».
   3. Las cifras a pie: data/mundo-sitios.json y data/mundo-casas.json (agente Mundo, OSRM a pie desde los portales del
      Catastro): LAS MISMAS en toda la web. Mientras no existan, no se escribe ninguna cifra: sale «por medir».
      En coche: data/llegar.json (scripts/llegar-rutas.mjs).
   4. <img data-foto="nombre" data-sizes="…" …> → <picture> WebP + JPG en los anchos de img/fotos/fotos.json. Cada <img>
      lleva su ancho servido en --nat y el CSS no la deja pasar de ahí: NINGUNA foto se ve por encima de su tamaño.
   5. Los <link>/<script> propios que no existen se quitan con un aviso, SALVO los de Mundo (css/mundo.css, js/mundo.js):
      se dejan siempre.
   6. Ejecuta versionar.mjs (?v=<huella> en CSS y JS).
   Se edita SIEMPRE el *.src.html (o la parte); el .html generado se sobrescribe. */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { execFileSync } from 'node:child_process';

const RAIZ = path.dirname(fileURLToPath(import.meta.url));
const existe = (f) => fs.existsSync(path.join(RAIZ, f));
const leer = (f) => fs.readFileSync(path.join(RAIZ, f), 'utf8');
const leerJson = (f) => JSON.parse(leer(f));
const leerSi = (f) => { try { return existe(f) ? leerJson(f) : null; } catch (e) { console.warn('  ' + f + ' no se puede leer:', e.message); return null; } };
const D = leerJson('data/apartantiguo.json');
const LOGO = leerJson('marca/logo.json');
const FOTOS = leerJson('img/fotos/fotos.json');
const FOTO = new Map(FOTOS.map((f) => [f.nombre, f]));
const CASAS = leerSi('data/mundo-casas.json');
const SITIOS = leerSi('data/mundo-sitios.json');
const LLEGAR = leerSi('data/llegar.json');
if (!SITIOS) console.warn('  (aún no está data/mundo-sitios.json de Mundo: los minutos a pie salen «por medir»)');
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;');
const num = (n) => String(n).replace('.', ',');
const ico = (n, t = 24) => `<svg class="ico" width="${t}" height="${t}" aria-hidden="true"><use href="#i-${n}" width="${t}" height="${t}"/></svg>`;
const PC = '<span class="pc">por confirmar</span>';
const PM = '<span class="pc">por medir</span>';
const tiempoTxt = (m) => (m >= 60 ? `${Math.floor(m / 60)} h${m % 60 ? ' ' + String(m % 60).padStart(2, '0') : ''}` : `${m} min`);
const fechaTxt = (iso) => { const [a, m, d] = iso.split('-').map(Number); return `${d} de ${['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'][m - 1]} de ${a}`; };
const E = D.edificios;

/* ---------- las cifras de Mundo ---------- */
const casa = (id) => (CASAS && CASAS[id]) || E[id];
const ENTRE = SITIOS && SITIOS.entre_edificios ? SITIOS.entre_edificios : null;
const LISTA_SITIOS = SITIOS && Array.isArray(SITIOS.sitios) ? SITIOS.sitios : [];
const APTOS_M = new Map(SITIOS && Array.isArray(SITIOS.apartamentos) ? SITIOS.apartamentos.map((a) => [a.id, a]) : []);
// el orden de las subparadas 2.1…2.5: el de la tabla «apartamentos» de Mundo (si está), si no, el de DATOS
const ORDEN = (SITIOS && Array.isArray(SITIOS.apartamentos) ? SITIOS.apartamentos.map((a) => a.id) : []).filter((id) => D.apartamentos.some((a) => a.id === id));
const APTOS = [...ORDEN.map((id) => D.apartamentos.find((a) => a.id === id)), ...D.apartamentos.filter((a) => !ORDEN.includes(a.id))];

/* ---------- las fotos: <picture> WebP + JPG, nunca por encima de su tamaño ---------- */
function picture(nombre, { sizes = '100vw', cls = '', alt, lazy = true, prioridad = false, attrs = '' } = {}) {
  const f = FOTO.get(nombre);
  if (!f) throw new Error('foto que no existe: ' + nombre);
  const set = (ext) => f.anchos.map((w) => `img/fotos/${f.nombre}-${w}.${ext} ${w}w`).join(', ');
  const media = f.anchos.includes(1280) ? 1280 : f.anchos[f.anchos.length - 1];
  return `<picture><source type="image/webp" srcset="${set('webp')}" sizes="${sizes}"><img${cls ? ` class="${cls}"` : ''} src="img/fotos/${f.nombre}-${media}.jpg" srcset="${set('jpg')}" sizes="${sizes}" width="${f.ancho}" height="${f.alto}" style="--nat:${f.ancho}px" alt="${esc(alt === undefined ? f.alt : alt)}"${lazy ? ' loading="lazy"' : ''} decoding="async"${prioridad ? ' fetchpriority="high"' : ''} data-nombre="${f.nombre}"${attrs}></picture>`;
}
const datosFotos = () => `<script type="application/json" id="datos-fotos">${JSON.stringify(FOTOS.map((f) => ({ n: f.nombre, g: f.grupo, e: f.estancia, alt: f.alt, ancho: f.ancho, alto: f.alto, anchos: f.anchos })))}</script>`;

/* ---------- la galería por estancias (índice que marca la que se ve; fotos sin marco, alturas iguales) ---------- */
const ESTANCIAS = { salon: 'Salón y cocina', pieza: 'La pieza', entrada: 'Entrada', dormitorio: 'Dormitorios', bano: 'Baño', vistas: 'El balcón', terraza: 'Terraza' };
const ORDEN_EST = ['pieza', 'salon', 'dormitorio', 'entrada', 'bano', 'vistas', 'terraza'];
function galeria(grupo, nombreLargo) {
  const fotos = FOTOS.filter((f) => f.grupo === grupo);
  const grupos = ORDEN_EST.map((e) => [e, fotos.filter((f) => f.estancia === e)]).filter(([, l]) => l.length);
  const indice = grupos.map(([e], i) => `<a href="#g-${grupo}-${e}" data-estancia="${e}" aria-current="${i === 0}">${ESTANCIAS[e]}</a>`).join('');
  const tira = grupos.map(([e, l]) => `<li class="galeria__grupo" id="g-${grupo}-${e}" data-estancia="${e}"><h4 class="vh">${ESTANCIAS[e]}</h4><ul>${l.map((f) => `<li><button type="button" class="galeria__foto" data-visor="${f.nombre}" aria-label="Ampliar: ${esc(f.alt)}">${picture(f.nombre, { sizes: '(max-width: 759px) 72vw, 420px', alt: '' })}</button></li>`).join('')}</ul></li>`).join('');
  return `<div class="galeria" data-galeria="${grupo}">
          <nav class="galeria__indice" aria-label="Estancias de ${esc(nombreLargo)}">${indice}</nav>
          <ol class="galeria__tira" role="group" aria-label="Fotos de ${esc(nombreLargo)}, por estancias">${tira}</ol>
        </div>`;
}

/* ---------- 2.1…2.5 · los apartamentos de Altamirano: cada pareja con su carácter ---------- */
// dónde está la plaza o calle que se llama como el apartamento (Mundo, comprobado en OSM) y los minutos desde el portal
function sitioDe(a, nombre) {
  const m = APTOS_M.get(a.id);
  if (!m) return null;
  const s = (m.sitios || []).find((x) => x.nombre && (x.nombre === nombre || x.nombre.toLowerCase().includes(nombre.replace(/^El /, '').toLowerCase())));
  if (!s) return null;
  const min = s.min ?? s.desde?.min ?? m.min, metros = s.m ?? s.desde?.m ?? m.m;
  return { nombre: s.nombre, min, m: metros };
}
const PLANTA_COMP = { 'porlier-cimadevilla': 'a', 'paraguas-sol': 'b', 'riego-trascorrales': 'c', feijoo: 'd', fontan: 'e' };
const CAB_FOTO = { 'porlier-cimadevilla': 'porlier-cama-balcon', 'paraguas-sol': 'paraguas-cama', 'riego-trascorrales': 'riego-pieza', feijoo: 'feijoo-sol', fontan: 'fontan-salon' };
function aptos() {
  return APTOS.map((a, i) => {
    const k = (2 + (i + 1) / 10).toFixed(1);
    const lugares = a.nombres.map((n) => {
      const s = sitioDe(a, n);
      const texto = D.sitios_nombre[n] || n;
      if (!s) return `<li data-nombre="${esc(n)}"><b>${esc(n)}</b><span>${esc(texto)}${SITIOS ? ' <span class="pc">(sin vuelo: no se ha situado en el mapa)</span>' : ''}</span>${SITIOS ? '' : `<span class="apto__min">${PM}</span>`}</li>`;
      return `<li data-nombre="${esc(n)}"><b>${esc(n)}</b><span>${esc(s.nombre)}</span><span class="apto__min"><span class="cifra">${s.min}</span> min andando${s.m ? ` <small>(${s.m} m)</small>` : ''}</span></li>`;
    }).join('');
    const cifras = [
      ['Personas', `<span class="cifra">${a.max}</span>`, 'como máximo'],
      ['Camas', esc(a.camas), esc(a.ambientes)],
      ['Cuántos', a.cuantos === 2 ? 'dos' : 'uno', a.cuantos === 2 ? 'uno con cada nombre' : 'el único con este nombre'],
    ].map(([dt, v, s]) => `<div><dt>${dt}</dt><dd><span class="apto__v">${v}</span>${s ? `<small>${s}</small>` : ''}</dd></div>`).join('');
    const titulo = a.titulo;
    return `    <section class="apto apto--${PLANTA_COMP[a.id]}" id="apto-${a.id}" aria-labelledby="t-${a.id}" data-apto="${a.id}">
      <div class="apto__hoja cartela">
        <i class="punto" data-parada="${k}" data-sub aria-hidden="true"></i>
        <header class="apto__cab">
          <h3 class="apto__tit" id="t-${a.id}">${esc(titulo)}</h3>
          <p class="apto__rasgo">${esc(a.rasgo)}</p>
        </header>${a.m2 ? `
        <p class="apto__m2"><span class="cifra">${a.m2}</span> m²<small>cada loft, en una sola pieza</small></p>` : ''}
        <figure class="apto__foto">${picture(CAB_FOTO[a.id], { sizes: '(max-width: 759px) 100vw, 560px' })}</figure>
        <div class="apto__txt">
          <p class="apto__desc">${esc(a.texto)}</p>
          <div class="apto__lugar">
            <p class="apto__lugar-p">${a.nombres.length > 1 ? 'Se llaman como dos sitios del Antiguo:' : 'Se llama como un sitio del Antiguo:'}</p>
            <ul>${lugares}</ul>
          </div>
          <dl class="apto__cifras">${cifras}</dl>
          <p class="apto__acc"><a class="btn btn--marca" href="#reservar" data-reservar="altamirano" data-tipo="${a.id}">Ver fechas</a></p>
        </div>
        ${galeria(a.id, titulo)}
        <i class="punto punto--fin" data-parada="${k}" data-sub aria-hidden="true"></i>
      </div>
    </section>`;
  }).join('\n');
}

/* ---------- 3 · San Isidoro: tres tipos con su galería ---------- */
function tiposSanIsidoro() {
  return D.san_isidoro.map((t) => `      <article class="tipo tipo--${t.id}" id="tipo-${t.id}" aria-labelledby="t-tipo-${t.id}">
        <header class="tipo__cab">
          <p class="tipo__uds cifra" aria-label="Apartamentos ${t.unidades.join(', ')}">${t.unidades.map((u) => `<span>${u}</span>`).join('')}</p>
          <h3 class="tipo__tit" id="t-tipo-${t.id}">${esc(t.titulo)}</h3>
        </header>
        <p class="tipo__desc">${esc(t.texto)}</p>
        <p class="tipo__max">${ico('personas', 20)}<span>Hasta <b class="cifra">${esc(t.max)}</b> personas</span></p>
        <p class="tipo__acc"><a class="btn btn--linea" href="#reservar" data-reservar="san-isidoro" data-tipo="${t.id}">Ver fechas</a></p>
        ${galeria(t.id, t.titulo)}
      </article>`).join('\n');
}

/* ---------- Sobria: «Los dieciséis, de un vistazo» (MANDO DE MAQUETA: se borra con él) ---------- */
function vistazo() {
  const filas = APTOS.map((a) => `<tr><th scope="row">${esc(a.titulo)}</th><td>Altamirano</td><td class="cifra">${a.cuantos}</td><td class="cifra">${a.max}</td><td>${esc(a.camas)}</td><td>${esc(a.rasgo)}</td></tr>`).join('')
    + D.san_isidoro.map((t) => `<tr><th scope="row">${t.unidades.join(', ')}</th><td>San Isidoro</td><td class="cifra">${t.unidades.length}</td><td class="cifra">${esc(t.max)}</td><td>${esc(t.texto.match(/Sofá cama de 140[^.]*/)?.[0] || 'sofá cama de 140')}</td><td>${esc(t.titulo)}</td></tr>`).join('');
  return `<div class="vistazo env" role="region" aria-labelledby="t-vistazo" tabindex="0"><h2 class="vistazo__tit" id="t-vistazo">Los dieciséis, de un vistazo</h2><table><thead><tr><th scope="col">Apartamento</th><th scope="col">Edificio</th><th scope="col">Cuántos</th><th scope="col">Personas</th><th scope="col">Camas</th><th scope="col">Lo suyo</th></tr></thead><tbody>${filas}</tbody></table></div>`;
}

/* ---------- 1 · las cifras de las dos casas ---------- */
function cifrasCasas() {
  const entre = ENTRE ? `<span class="cifra">${ENTRE.min}</span><small>min andando entre los dos portales${ENTRE.m ? ` (${ENTRE.m} m)` : ''}</small>` : CASAS && CASAS.entre_portales_linea_recta_m ? `<span class="cifra">${CASAS.entre_portales_linea_recta_m}</span><small>metros en línea recta entre los dos portales (a pie, ${PM})</small>` : `<span>${PM}</span><small>entre los dos portales</small>`;
  return `<dl class="cifras">
          <div><dt>Apartamentos</dt><dd><span class="cifra">16</span><small>8 en cada edificio</small></dd></div>
          <div><dt>Edificios</dt><dd><span class="cifra">2</span><small>Altamirano y San Isidoro</small></dd></div>
          <div><dt>Plazas</dt><dd><span class="cifra">75</span><small>30 en Altamirano (Turismo de Asturias) y 45 en San Isidoro (máximos de su web)</small></dd></div>
          <div><dt>Entre ellos</dt><dd>${entre}</dd></div>
          <div><dt>En su motor</dt><dd><span class="cifra">${D.motor.nota}</span><small>sobre 10 en las opiniones de su motor de reservas (consultado el ${D.motor.desde_fecha})</small></dd></div>
        </dl>`;
}

/* ---------- 5 · A un paso: los sitios por minutos andando desde cada edificio ---------- */
const ICO_TIPO = [[/catedral|iglesia|monumento/, 'iglesia'], [/teatro/, 'teatro'], [/sidra|gascona|bulevar/, 'sidra'], [/parque/, 'parque'], [/mercado|fontan/, 'mercado'], [/comercio|uria|compras|calle/, 'compras'], [/tren|ferrocarril|renfe/, 'tren'], [/bus|autobus/, 'bus'], [/parking|aparcamiento/, 'parking'], [/universidad/, 'universidad']];
const icoDe = (s) => { const t = ((s.tipo || '') + ' ' + (s.id || '') + ' ' + (s.nombre || '')).toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, ''); const m = ICO_TIPO.find(([r]) => r.test(t)); return m ? m[1] : 'pin'; };
const SITIOS_PREVISTOS = ['Catedral', 'Teatro Campoamor', 'Bulevar de la Sidra (calle Gascona)', 'Parque de San Francisco', 'Mercado del Fontán', 'Calle Uría', 'Estación de tren', 'Estación de autobuses', 'Aparcamientos públicos'];
function cerca() {
  if (!LISTA_SITIOS.length) {
    return `<ul class="sitios sitios--previstos">${SITIOS_PREVISTOS.map((n) => `<li><span class="sitio__nom">${esc(n)}</span><span class="sitio__min">${PM}</span></li>`).join('')}</ul>
      <p class="cerca__fuente">Las distancias se miden andando desde cada portal (OSRM sobre OpenStreetMap). Su web dice: «${esc(D.entorno_texto)}»</p>`;
  }
  const lista = [...LISTA_SITIOS].sort((a, b) => (a.desde?.altamirano?.min ?? 99) - (b.desde?.altamirano?.min ?? 99));
  const celda = (s, id) => { const d = s.desde && s.desde[id]; return d ? `<span class="sitio__min" data-desde="${id}"><span class="cifra">${d.min}</span> min<small>${d.m ? ` · ${d.m} m` : ''}</small></span>` : `<span class="sitio__min" data-desde="${id}">${PM}</span>`; };
  const filas = lista.map((s) => `<li><button type="button" class="sitio" data-sitio="${esc(s.id)}" aria-pressed="false">${ico(icoDe(s), 22)}<span class="sitio__nom">${esc(s.nombre)}</span>${celda(s, 'altamirano')}${celda(s, 'san-isidoro')}</button></li>`).join('');
  const fecha = SITIOS.fecha ? ` el ${fechaTxt(SITIOS.fecha)}` : '';
  return `<div class="sitios" role="group" aria-label="Sitios por minutos andando">
        <p class="sitios__cab" aria-hidden="true"><span></span><span>Desde Altamirano</span><span>Desde San Isidoro</span></p>
        <ul>${filas}</ul>
      </div>
      <p class="cerca__fuente">Medido${fecha} andando desde cada portal (Catastro): rutas de OSRM sobre OpenStreetMap (ODbL), sin contar esperas. Su web lo resume así: «${esc(D.entorno_texto)}»</p>`;
}

/* ---------- 7 · llegar ---------- */
function llegar() {
  const coche = LLEGAR && LLEGAR.rutas.length
    ? `<ul class="llegar__tiempos">${LLEGAR.rutas.map((r) => `<li><span>Desde ${esc(r.nombre)}</span><span class="cifra">${tiempoTxt(r.minutos)}</span><small>${num(r.km)} km</small></li>`).join('')}</ul><p class="llegar__nota">En coche, sin tráfico, hasta ${LLEGAR.destino.de === 'mundo-sitios' ? esc(LLEGAR.destino.nombre) : 'la calle Altamirano'} (OSRM, ${fechaTxt(LLEGAR.fecha)}).</p>`
    : `<p>${PM}</p>`;
  const tipo = (re) => LISTA_SITIOS.filter((s) => re.test(((s.tipo || '') + ' ' + (s.id || '')).toLowerCase()));
  const fila = (s) => `<li>${ico(icoDe(s), 20)}<span class="llegar__nom">${esc(s.nombre)}</span><span class="llegar__a">${['altamirano', 'san-isidoro'].map((id) => { const d = s.desde && s.desde[id]; return d ? `<span>a <b class="cifra">${d.min}</b> min de ${E[id].nombre}</span>` : ''; }).join('')}</span></li>`;
  const minA = (s) => Math.min(s.desde?.altamirano?.min ?? 99, s.desde?.['san-isidoro']?.min ?? 99);
  const parkings = tipo(/parking|aparcamiento/).sort((x, y) => minA(x) - minA(y)).slice(0, 4);
  const transporte = tipo(/tren|bus|estacion/);
  return {
    coche,
    parking: parkings.length ? `<ul class="llegar__lista">${parkings.map(fila).join('')}</ul>` : `<p>Aparcamientos públicos más cercanos: ${PM}.</p>`,
    transporte: transporte.length ? `<ul class="llegar__lista">${transporte.map(fila).join('')}</ul>` : `<p>Las estaciones de tren y de autobuses, a pie: ${PM}.</p>`,
  };
}
const LL = llegar();

/* ---------- los datos sueltos ---------- */
const T = D.telefonos;
const TOK = {
  nombre: esc(D.nombre), lema: esc(D.lema), frase: esc(D.frase), inaugurado: D.inaugurado,
  tel: T.principal.tel, tel_texto: T.principal.texto, tel2: T.otro.tel, tel2_texto: T.otro.texto,
  correo: D.correo, facebook: D.facebook, instagram: D.instagram, motor: D.motor.url,
  titular: esc(D.titular.nombre), cif: D.titular.cif,
  reg_alt: E.altamirano.registro, reg_si: E['san-isidoro'].registro,
  calle_alt: E.altamirano.calle, cp_alt: E.altamirano.cp, calle_si: E['san-isidoro'].calle, cp_si: E['san-isidoro'].cp,
  plazas_alt: E.altamirano.plazas, desde: D.motor.desde, desde_fecha: D.motor.desde_fecha, nota: D.motor.nota, opiniones: D.motor.comentarios,
  logo_w: LOGO.logo_original.ancho, logo_h: LOGO.logo_original.alto,
  maps_alt: `https://www.google.com/maps/search/?api=1&query=${casa('altamirano').lat},${casa('altamirano').lon}`,
  maps_si: `https://www.google.com/maps/search/?api=1&query=${casa('san-isidoro').lat},${casa('san-isidoro').lon}`,
  ruta_entre: `https://www.google.com/maps/dir/?api=1&origin=${casa('altamirano').lat},${casa('altamirano').lon}&destination=${casa('san-isidoro').lat},${casa('san-isidoro').lon}&travelmode=walking`,
  anno: new Date().getFullYear(),
};
const BLOQUES = {
  aptos, 'tipos-si': tiposSanIsidoro, vistazo, 'cifras-casas': cifrasCasas, cerca, 'datos-fotos': datosFotos,
  'llegar-coche': () => LL.coche, 'llegar-parking': () => LL.parking, 'llegar-transporte': () => LL.transporte,
  'galeria-jardin': () => galeria('san-isidoro', 'San Isidoro y su jardín'),
};

function montar(html, origen) {
  html = html.replace(/<!--parte:([\w/.-]+)-->/g, (t, f) => (existe(f) ? leer(f).trimEnd() : (console.warn('  falta la parte', f), `<!-- falta ${f} -->`)));
  html = html.replace(/<!--([a-z0-9-]+)-->/g, (t, k) => (BLOQUES[k] ? BLOQUES[k]() : t));
  html = html.replace(/\$\{I:([a-z-]+)\}/g, (t, n) => ico(n, 22));
  html = html.replace(/\{\{([a-z_0-9]+)\}\}/g, (t, k) => { if (!(k in TOK)) { console.warn('  dato que no existe:', k, 'en', origen); return t; } return String(TOK[k]); });
  html = html.replace(/<img data-foto="([\w-]+)"([^>]*)>/g, (t, n, resto) => {
    const at = (k) => { const m = resto.match(new RegExp(`${k}="([^"]*)"`)); return m ? m[1] : undefined; };
    return picture(n, { sizes: at('data-sizes') || '100vw', cls: at('class') || '', alt: at('alt'), lazy: !/data-ya/.test(resto) });
  });
  html = html.replace(/<link[^>]+href="((?:css|js)\/[^"?]+)"[^>]*>\n?|<script[^>]+src="(js\/[^"?]+)"[^>]*><\/script>\n?/g, (t, a, b) => {
    const f = a || b;
    if (/^(css\/mundo\.css|js\/mundo\.js)$/.test(f) || existe(f)) return t;
    console.warn('  se quita (no existe):', f);
    return '';
  });
  return html;
}

const SALIDA = process.env.SALIDA || RAIZ;
for (const f of fs.readdirSync(RAIZ).filter((x) => x.endsWith('.src.html'))) {
  const out = f.replace('.src.html', '.html');
  fs.writeFileSync(path.join(SALIDA, out), montar(leer(f), f));
  console.log('  ' + out);
}
if (!existe('.nojekyll')) fs.writeFileSync(path.join(RAIZ, '.nojekyll'), '');
if (SALIDA === RAIZ) execFileSync(process.execPath, [path.join(RAIZ, 'versionar.mjs')], { stdio: 'inherit' });

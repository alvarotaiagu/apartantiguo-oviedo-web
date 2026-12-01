/* Verificación de la web de Apartantiguo (agente Web). Playwright, UN navegador, ventanas pequeñas, escala 1.
   Receta de ../apartamentos-turisticos-llanes-web/verificar.mjs.
   Uso: node verificar.mjs            (puerto 9061, o el de la variable PUERTO; todo)
        node verificar.mjs 3 7        (solo esos bloques, para depurar)
   Sin capturas: lo que hay que mirar a ojo va en el README. El 3D NO se pinta: el navegador arranca con
   --disable-3d-apis y la página se abre con ?sin-webgl. Del mundo se comprueba lo del contrato con un MUNDO DE PRUEBA
   (js/mundo.js se sirve sustituido por un módulo que apunta cómo lo monta la Web y qué eventos le llegan) y, si Mundo ya
   ha entregado su js/mundo.js, una pasada con el suyo y SIN WebGL: que su plan B sustituye al respaldo y no hay errores.
   El motor real NO se carga: route.abort() a *.ehotelesasturias.com y *.fnsbooking.com; se comprueba que el iframe se crea
   con la URL buena y que queda «Abrir en pestaña nueva». Google Maps se sirve falso; Matterport se corta.
   Todo va con movimiento reducido salvo el bloque 13, una vez y al final. Mide comportamiento, no aspecto.
   Fecha de prueba: ?fecha=2026-12-01 (el calendario). */
import { createRequire } from 'node:module';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { execFileSync } from 'node:child_process';
import zlib from 'node:zlib';

const require = createRequire('C:/Users/alvar/Desktop/WEBS NEGOCIOS/alvarotaiagu.github.io/');
const { chromium } = require('playwright');

const RAIZ = path.dirname(fileURLToPath(import.meta.url));
const PUERTO = +process.env.PUERTO || 9061;
const SOLO = process.argv.slice(2).map(Number).filter(Boolean);
const toca = (n) => !SOLO.length || SOLO.includes(n);
const TIPOS = { '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8', '.json': 'application/json',
  '.jpg': 'image/jpeg', '.png': 'image/png', '.svg': 'image/svg+xml', '.webp': 'image/webp', '.avif': 'image/avif', '.woff2': 'font/woff2', '.bin': 'application/octet-stream' };
const servidor = http.createServer((req, res) => {
  let p = decodeURIComponent(req.url.split('?')[0]);
  if (p === '/') p = '/index.html';
  const f = path.join(RAIZ, p);
  if (!f.startsWith(RAIZ) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { res.writeHead(404); res.end('no'); return; }
  const tipo = TIPOS[path.extname(f)] || 'application/octet-stream';
  if (/text|javascript|json|svg/.test(tipo) && /gzip/.test(req.headers['accept-encoding'] || '')) { res.writeHead(200, { 'Content-Type': tipo, 'Content-Encoding': 'gzip' }); res.end(zlib.gzipSync(fs.readFileSync(f))); return; }
  res.writeHead(200, { 'Content-Type': tipo });
  fs.createReadStream(f).pipe(res);
});
servidor.on('error', (e) => { console.error(`El puerto ${PUERTO} está ocupado (¿otra sesión?): ${e.message}`); process.exit(2); });
await new Promise((r) => servidor.listen(PUERTO, r));
const BASE = `http://localhost:${PUERTO}/`;
const PAG = BASE + 'index.html?sin-webgl&fecha=2026-12-01';

const fallos = [];
let nOk = 0;
const comprobar = (cond, m, detalle) => { if (cond) { nOk++; console.log('  ok     ' + m); } else { fallos.push(m); console.log('  FALLO  ' + m + (detalle !== undefined ? ' → ' + JSON.stringify(detalle).slice(0, 800) : '')); } };
const nota = (m) => console.log('  ·      ' + m);
const LLAVE = 'antiguo-cookies';
const sinCookies = `try { localStorage.setItem('${LLAVE}', 'si'); } catch (e) {}`;
const existe = (f) => fs.existsSync(path.join(RAIZ, f));
const leer = (f) => fs.readFileSync(path.join(RAIZ, f), 'utf8');
const json = (f) => JSON.parse(leer(f));
const textoDe = (h) => h.replace(/<script[\s\S]*?<\/script>/g, '').replace(/<style[\s\S]*?<\/style>/g, '').replace(/<!--[\s\S]*?-->/g, '').replace(/<svg[\s\S]*?<\/svg>/g, ' ').replace(/<[^>]+>/g, ' ').replace(/&amp;/g, '&').replace(/\s+/g, ' ');
const D = json('data/apartantiguo.json');
const FOT = json('img/fotos/fotos.json');
const SIT = existe('data/mundo-sitios.json') ? json('data/mundo-sitios.json') : null;
const CASAS = existe('data/mundo-casas.json') ? json('data/mundo-casas.json') : null;
const MUNDO_REAL = existe('js/mundo.js') && fs.statSync(path.join(RAIZ, 'js/mundo.js')).size > 200;

// el mundo de prueba: apunta cómo lo monta la Web y qué le llega (no pinta nada)
const MUNDO_PRUEBA = `(function () {
  var A = (window.Antiguo = window.Antiguo || {});
  var reg = (window.__mundo = { montajes: [], destruidos: 0, s: [], sitios: [], densidad: [], resize: 0 });
  addEventListener('antiguo:recorrido', function (e) { reg.s.push(e.detail.s); });
  addEventListener('antiguo:sitio', function (e) { reg.sitios.push(e.detail.id); });
  addEventListener('antiguo:densidad', function (e) { reg.densidad.push(e.detail.densidad); });
  addEventListener('antiguo:resize', function () { reg.resize++; });
  A.mundo = { montar: function (el, o) {
    reg.montajes.push(o);
    el.dataset.vista = o.webgl ? '3d' : 'plano';
    var p = document.createElement('div'); p.className = 'planb-prueba'; p.textContent = 'plan B de prueba'; el.appendChild(p);
    return { destruir: function () { reg.destruidos++; if (p.parentNode) p.parentNode.removeChild(p); } };
  } };
})();`;

/* ================= 1. archivos (sin navegador) ================= */
if (toca(1)) {
  console.log('\n1. Archivos, textos, fotos, datos y contrato');
  const htmls = fs.readdirSync(RAIZ).filter((f) => f.endsWith('.html') && !f.endsWith('.src.html'));
  comprobar(['index.html', '404.html', 'aviso-legal.html', 'privacidad.html', 'cookies.html', 'accesibilidad.html'].every((f) => htmls.includes(f)), 'están la página, el 404 y las cuatro legales');
  for (const f of htmls) {
    const s = leer(f);
    comprobar(/^<!DOCTYPE html>\s*<html lang="es">\s*<head>\s*<meta charset="utf-8">\s*<meta name="robots" content="noindex, nofollow">/.test(s), `${f}: charset lo primero, noindex, nofollow justo detrás y lang="es"`);
    const ids = [...s.matchAll(/\sid="([^"]+)"/g)].map((m) => m[1]);
    const rep = ids.filter((x, i) => ids.indexOf(x) !== i);
    comprobar(rep.length === 0 && !/<!--parte:/.test(s) && !/<!--[a-z0-9-]+-->/.test(s) && !/\{\{[a-z_0-9]+\}\}|\$\{I:/.test(s), `${f}: sin ids repetidos y con todas las partes y datos puestos`, [...new Set(rep)]);
    comprobar(!/[—–]/.test(textoDe(s)), `${f}: ni una raya (— ni –) en el texto visible`, (textoDe(s).match(/.{30}[—–].{30}/g) || []).slice(0, 3));
  }
  comprobar(['.nojekyll', 'manifest.json', 'img/og.jpg', 'marca/favicon.svg', 'marca/favicon-32.png', 'marca/apple-touch-icon.png', 'marca/icono-512.png', 'css/fuentes.css', 'marca/logo-original.webp'].every(existe), 'están .nojekyll, manifest, og, favicons, el logo y las letras');
  const png = (f) => { const b = fs.readFileSync(path.join(RAIZ, f)); return [b.readUInt32BE(16), b.readUInt32BE(20)].join('×'); };
  const jpg = (f) => { const b = fs.readFileSync(path.join(RAIZ, f)); for (let i = 2; i < b.length;) { const m = b[i + 1], l = b.readUInt16BE(i + 2); if (m >= 0xC0 && m <= 0xC2) return [b.readUInt16BE(i + 7), b.readUInt16BE(i + 5)].join('×'); i += 2 + l; } return '?'; };
  const tams = { fav: png('marca/favicon-32.png'), apple: png('marca/apple-touch-icon.png'), i512: png('marca/icono-512.png'), og: jpg('img/og.jpg') };
  comprobar(tams.fav === '32×32' && tams.apple === '180×180' && tams.i512 === '512×512' && tams.og === '1200×630' && json('manifest.json').icons.every((i) => existe(i.src)), 'favicon 32, apple-touch 180, icono 512, og 1.200 × 630 y el manifest con sus iconos', tams);
  const html = leer('index.html');
  const rutas = new Set();
  for (const m of html.matchAll(/(src|srcset|href|imagesrcset)="([^"]+)"/g)) for (const parte of (/srcset/.test(m[1]) ? m[2].split(',') : [m[2]])) {
    const r = parte.trim().split(/\s+/)[0].split('?')[0];
    if (r && r !== './' && !/^(https?:|mailto:|tel:|#|data:)/.test(r)) rutas.add(r);
  }
  const faltan = [...rutas].filter((r) => !existe(r) && !/^(js\/mundo\.js|css\/mundo\.css)$/.test(r));
  comprobar(faltan.length === 0, `index.html: existen los ${rutas.size} archivos que enlaza`, faltan);
  const fuentesCss = leer('css/fuentes.css');
  comprobar([...fuentesCss.matchAll(/url\(\.\.\/(fuentes\/[^)]+)\)/g)].every((m) => existe(m[1])) && !/fonts\.(googleapis|gstatic)\.com/.test(html + fuentesCss), 'la letra va autoalojada (Instrument Sans): ninguna llamada a Google Fonts');
  comprobar(json('marca/logo.json').verde === '#334D2A' && /--marca: #334D2A;/.test(leer('css/base.css')) && /<img src="marca\/logo-original\.webp"/.test(html), 'la marca: su logo original tal cual (verde medido #334D2A) en cabecera, portada y pie');
  // fotos: nunca por encima de su tamaño, nítidas, las prohibidas fuera
  const prohib = /oviedo-apartantiguo|cabecera-web|logo-arcos-home|Plaza_APARTAMENTOS|San-Isidoro-[1-5]\.png/i;
  comprobar(FOT.every((f) => Math.max(...f.anchos) <= f.ancho && f.ancho <= f.origen_ancho && f.nitidez >= 0.5 && !prohib.test(f.origen)) && !prohib.test(html), `fotos: las ${FOT.length}, ninguna exportada por encima de su tamaño, todas nítidas (cociente ≥ 0,5) y ninguna de las prohibidas`);
  comprobar(FOT.filter((f) => f.estancia === 'portal').every((f) => f.ancho <= 701) && /data-sizes="160px"|sizes="160px"/.test(html), 'los portales (701 px) van pequeños (160 px)');
  const grupos = ['porlier-cimadevilla', 'paraguas-sol', 'riego-trascorrales', 'feijoo', 'fontan', 'bajos', 'exteriores', 'ultima'];
  comprobar(grupos.every((g) => FOT.filter((f) => f.grupo === g).length >= 4 && new Set(FOT.filter((f) => f.grupo === g).map((f) => f.estancia)).size >= 2), 'galerías: cada apartamento o tipo con cuatro fotos o más y dos estancias o más');
  // datos: los suyos, tal cual
  const t = textoDe(html);
  const datos = ['619 060 491', '984 293 494', 'reservas@apartantiguo.com', 'AT1301', 'AT1370AS', 'Consulting Complet, S.L.', 'B74386558', 'Dieciséis apartamentos en el Oviedo Antiguo', '9,4', '81 €', '1 de diciembre de 2026', 'julio de 2020', 'Malleza Toreno', 'Antigua Universidad', '30 m²'];
  comprobar(datos.every((d) => t.includes(d)), 'los datos de DATOS: teléfonos, correo, registros, titular, titular de portada, 9,4, desde 81 € con su fecha, julio de 2020, los 30 m² de los lofts', datos.filter((d) => !t.includes(d)));
  comprobar(/https:\/\/booking\.ehotelesasturias\.com\/es\/alojamiento\/Apartantiguo\/bookingonline/.test(html) && /href="tel:\+34619060491"/.test(html) && /href="tel:\+34984293494"/.test(html) && /facebook\.com\/ApartAntiguo/.test(html) && /instagram\.com\/apartantiguo_oviedo/.test(html), 'su motor real (FNS Booking), los dos teléfonos y sus redes, enlazados');
  comprobar(!/casas? rurales?|turismo rural|escapada rural|alojamiento rural/i.test(t), 'nada de «rural»: son apartamentos en la ciudad');
  comprobar(!/TODO/.test(t) && !/lorem|ipsum|\[PENDIENTE\]/i.test(t), 'sin TODO, lorem ni [PENDIENTE]');
  comprobar(!/\b(1|una|6|seis)( sola| única)? (reseñas?|opinion(es)?)\b|con \d+ opiniones/i.test(t), 'la nota sin recuento de opiniones (son pocas)');
  comprobar(!/\bwhatsapp\b/i.test(t) && !/wa\.me/.test(html), 'sin WhatsApp: no se ha encontrado que lo tengan');
  // las cifras de Mundo: las mismas en toda la web
  if (SIT) {
    const E = SIT.entre_edificios;
    comprobar(t.includes(`${E.min} min andando entre los dos portales (${E.m} m)`), `entre los dos portales, la cifra de Mundo (${E.min} min, ${E.m} m)`);
    const mal = [];
    for (const a of SIT.apartamentos) for (const s of a.sitios) { const bloque = html.slice(html.indexOf(`id="apto-${a.id}"`), html.indexOf('</section>', html.indexOf(`id="apto-${a.id}"`))); if (!textoDe(bloque).includes(`${s.nombre} ${s.min} min andando`)) mal.push([a.id, s.nombre, s.min]); }
    comprobar(mal.length === 0, 'cada apartamento con su plaza o calle y sus minutos desde el portal, los de Mundo', mal);
    const orden = [...html.matchAll(/id="apto-([\w-]+)"/g)].map((m) => m[1]);
    comprobar(orden.join() === SIT.apartamentos.map((a) => a.id).join() && [...new Set([...html.matchAll(/data-parada="(2\.\d)"/g)].map((m) => m[1]))].join() === '2.1,2.2,2.3,2.4,2.5', 'las subparadas 2.1 … 2.5 en el orden de la tabla «apartamentos» de Mundo', orden);
    const malS = SIT.sitios.filter((s) => { const i = html.indexOf(`data-sitio="${s.id}"`); const b = textoDe(html.slice(i, html.indexOf('</li>', i))); return i < 0 || !b.includes(`${s.desde.altamirano.min} min`) || !b.includes(`${s.desde['san-isidoro'].min} min`); });
    comprobar(malS.length === 0, `«A un paso»: los ${SIT.sitios.length} sitios con sus minutos desde cada portal (Mundo)`, malS.map((s) => s.id));
  } else nota('aún no está data/mundo-sitios.json: las cifras a pie salen «por medir»');
  // contrato con Mundo
  comprobar(/<main id="contenido">\s*(<!--[\s\S]*?-->\s*)?<div data-modulo="mundo" class="mundo" id="mundo">/.test(html), 'contrato: el hueco <div data-modulo="mundo" class="mundo"> justo después de abrir <main>');
  comprobar(/<link rel="stylesheet" href="css\/mundo\.css[^"]*">/.test(html) && /<script src="js\/mundo\.js[^"]*" defer><\/script>/.test(html) && !/three(\.module)?(\.min)?\.js/.test(html), 'contrato: css/mundo.css y js/mundo.js (defer) cargados; la Web no carga Three.js');
  comprobar(html.indexOf('js/ahora.js') < html.indexOf('js/mundo.js') && !/js\/ahora\.js[^>]*defer/.test(html), 'contrato: js/ahora.js va antes que los demás (y sin defer)');
  const base = leer('css/base.css');
  const vars = ['--fondo', '--superficie', '--texto', '--texto-suave', '--marca', '--piedra', '--galeria', '--cobalto', '--acento', '--linea', '--letra-titular', '--letra-texto', '--letra-cifras'];
  comprobar(vars.every((v) => base.includes(v + ':')) && /\.verde \{[^}]*--texto:/.test(base), 'contrato: las variables comunes en css/base.css, y redefinidas en las capas oscuras (.verde)', vars.filter((v) => !base.includes(v + ':')));
  const webToca = ['js/mundo.js', 'css/mundo.css', 'MUNDO.md'].filter((f) => existe(f) && /Apartantiguo · «El Antiguo en maqueta» · (la página|lo común)/.test(leer(f)));
  comprobar(webToca.length === 0, 'reparto: la Web no ha escrito en los ficheros de Mundo', webToca);
  // legales
  for (const f of ['aviso-legal.html', 'privacidad.html']) comprobar(/Consulting Complet/.test(leer(f)) && /B74386558/.test(leer(f)) && /por confirmar con el titular/i.test(leer(f)), `${f}: con el titular de su aviso legal, marcado «por confirmar con el titular»`);
  comprobar(/FNS Booking/.test(leer('cookies.html')) && /Google Analytics/.test(leer('cookies.html')) && /Google Maps/.test(leer('cookies.html')) && /Matterport/.test(leer('cookies.html')) && new RegExp(LLAVE).test(leer('cookies.html')), 'cookies: el motor (con Google Analytics), Matterport y Google Maps solo si se piden, y lo único que se guarda');
  // receta de borrado del mando (sobre copias en memoria)
  const quitar = (s, a, b) => { const i = s.indexOf(a), j = s.indexOf(b, i); return i < 0 || j < 0 ? null : s.slice(0, i) + s.slice(j + b.length); };
  const cab = quitar(leer('partes/cabeza.html'), '// MANDO DE MAQUETA', '// fin del MANDO DE MAQUETA');
  const pie = quitar(leer('partes/pie.html'), '<!-- MANDO DE MAQUETA', '<!-- fin del MANDO DE MAQUETA -->');
  const idx = quitar(leer('index.src.html'), '<!-- MANDO DE MAQUETA', '<!-- fin del MANDO DE MAQUETA -->');
  const mj = quitar(leer('js/main.js'), '/* ============ 15. MANDO DE MAQUETA', '/* fin del MANDO DE MAQUETA */');
  let css = quitar(leer('css/estilos.css'), '/* Sobria: «Los dieciséis', '/* fin del MANDO DE MAQUETA */');
  css = css && quitar(css, '/* ============ MANDO DE MAQUETA', '/* fin del MANDO DE MAQUETA */');
  const restos = [cab, pie, idx, mj && mj.replace("const sobria = () => raiz.classList.contains('densidad-sobria');", ''), css].map((s, i) => (s === null ? 'falta un bloque en ' + i : /revision|#mando|\.mando|data-densidad|densidad-sobria|q\.get\('densidad'\)|vistazo/.test(s) ? 'queda rastro en ' + i : '')).filter(Boolean);
  comprobar(restos.length === 0 && existe('README.md') && /Receta de borrado/.test(leer('README.md')), 'receta de borrado del mando (README): tras quitar los bloques no queda rastro', restos);
  let pal = 0; try { execFileSync(process.execPath, [path.join(RAIZ, 'scripts/paleta.mjs')], { stdio: 'pipe' }); } catch (e) { pal = e.status; }
  comprobar(pal === 0, 'scripts/paleta.mjs: todas las parejas de color llegan (WCAG) y el texto de los botones es el de mayor |Lc| (APCA)');
}

/* ================= navegador ================= */
const necesitaNav = !SOLO.length || SOLO.some((n) => n > 1);
let browser = null;
const externas = [], motor = [];
async function nueva(op = {}) {
  const ctxN = await browser.newContext({ viewport: op.viewport || { width: 1280, height: 800 }, deviceScaleFactor: op.dpr || 1, reducedMotion: op.movimiento ? 'no-preference' : 'reduce', hasTouch: !!op.touch, isMobile: !!op.movil, locale: 'es-ES', timezoneId: 'Europe/Madrid', javaScriptEnabled: op.sinJs ? false : true });
  if (!op.cookies) await ctxN.addInitScript(sinCookies);
  await ctxN.route('**/*', (route) => {
    const u = new URL(route.request().url());
    if (u.hostname === 'localhost') {
      if (!op.mundoReal && /\/js\/mundo\.js$/.test(u.pathname)) return route.fulfill({ status: 200, contentType: 'text/javascript', body: MUNDO_PRUEBA });
      if (!op.mundoReal && /\/css\/mundo\.css$/.test(u.pathname)) return route.fulfill({ status: 200, contentType: 'text/css', body: '' });
      return route.continue();
    }
    if (/(^|\.)(ehotelesasturias|fnsbooking)\.com$/.test(u.hostname)) { motor.push(u.href); return route.abort(); }
    if (u.hostname === 'www.google.com') return route.fulfill({ status: 200, contentType: 'text/html', body: '<!doctype html><title>google falso</title><p>google falso</p>' });
    externas.push(u.href);
    return route.abort();
  });
  const page = await ctxN.newPage();
  const errores = [];
  page.on('pageerror', (e) => errores.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error' && !/ERR_FAILED|ERR_BLOCKED|Failed to load resource/.test(m.text())) errores.push(m.text()); });
  page.on('response', (r) => { if (r.status() >= 400 && new URL(r.url()).hostname === 'localhost') errores.push(r.status() + ' ' + r.url()); });
  page.errores = errores;
  return { ctx: ctxN, page };
}
const ir = async (page, url) => { await page.goto(url, { waitUntil: 'load' }); await page.waitForFunction(() => window.Antiguo && window.Antiguo.web); await page.evaluate(() => document.fonts.ready); await page.waitForTimeout(60); };
const montar = async (page, sec, mod) => { await page.evaluate((s) => document.querySelector(s).scrollIntoView({ block: 'start' }), sec); await page.waitForFunction((m) => document.querySelector(`[data-modulo="${m}"][data-montado]`), mod, { timeout: 8000 }); await page.waitForTimeout(150); };
const sinDesborde = (page) => page.evaluate(() => { const w = document.documentElement.clientWidth; const anchos = [...document.querySelectorAll('main *, footer *, header *')].filter((e) => { const r = e.getBoundingClientRect(); return r.width > 0 && (r.right > w + 1 || r.left < -1) && !e.closest('svg, .menu-movil, .galeria__tira, .vistazo, [data-modulo="mundo"]') && getComputedStyle(e).position !== 'fixed' && !e.classList.contains('vh'); }).slice(0, 4).map((e) => e.tagName + '.' + e.className); return { sw: document.documentElement.scrollWidth, w, anchos }; });
const fotosGrandes = (page) => page.evaluate(() => [...document.querySelectorAll('img')].filter((i) => /img\/fotos\//.test(i.currentSrc || i.src) && i.getBoundingClientRect().width > 0).map((i) => ({ n: (i.currentSrc || i.src).split('/').pop(), w: Math.round(i.getBoundingClientRect().width), nat: +getComputedStyle(i).getPropertyValue('--nat').replace('px', '') || i.naturalWidth || i.width })).filter((x) => x.w > x.nat + 1));
const irY = (page, y) => page.evaluate(async (yy) => { scrollTo(0, yy); await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))); }, y);

if (necesitaNav) {
  browser = await chromium.launch({ args: ['--disable-3d-apis', '--disable-gpu', '--disable-webgl'] });
  try {

/* ================= 2. portada quieta (movimiento reducido) ================= */
if (toca(2)) {
  console.log('\n2. Portada con movimiento reducido, a cinco tamaños');
  for (const [w, h] of [[1280, 800], [1440, 900], [1000, 1000], [390, 844], [360, 640]]) {
    const { ctx, page } = await nueva({ viewport: { width: w, height: h }, movil: w < 500, touch: w < 500 });
    await ir(page, PAG);
    const r = await page.evaluate(() => {
      const R = (s) => { const b = document.querySelector(s).getBoundingClientRect(); return { l: Math.round(b.left), t: Math.round(b.top), r: Math.round(b.right), b: Math.round(b.bottom), w: Math.round(b.width), h: Math.round(b.height) }; };
      const m = document.querySelector('.mundo'); const cs = getComputedStyle(m);
      return { h1: document.querySelector('h1').textContent.replace(/\s+/g, ' ').trim(), in: R('.portada__in'), cta: R('.portada__acc .btn--marca'), tel: R('.portada__acc .btn--linea'), vw: innerWidth, vh: innerHeight, fijo: cs.position, z: cs.zIndex, mundo: R('.mundo'), vista: !document.querySelector('#vista').hidden && R('#vista'), cab: R('#cab'), logo: R('.portada__logo') };
    });
    comprobar(/^Apartantiguo Dieciséis apartamentos en el Oviedo Antiguo$/.test(r.h1) && r.cta.b <= r.vh && r.tel.b <= r.vh && r.in.r <= r.vw && r.in.t >= r.cab.b, `${w}×${h}: el nombre manda, el titular y «Ver fechas» y «Llamar» en la primera pantalla, bajo la cabecera`, r);
    comprobar(r.fijo === 'fixed' && r.mundo.w === r.vw && r.mundo.h >= r.vh - 1 && r.vista && r.vista.b <= r.vh, `${w}×${h}: el mundo fijo detrás a toda la pantalla, y el botón de la vista a la vista`, { fijo: r.fijo, mundo: r.mundo, vista: r.vista });
    comprobar(w < 760 ? r.in.t > r.vh * 0.35 : r.in.r < r.vw * 0.62, `${w}×${h}: el texto de la portada ${w < 760 ? 'abajo' : 'a la izquierda'}: deja sitio a sus dos edificios`, r.in);
    if (w === 390) {
      // pisa el botón de la vista los botones de la portada?
      const pisa = !(r.vista.r <= r.tel.l || r.tel.r <= r.vista.l || r.vista.b <= r.tel.t || r.tel.b <= r.vista.t) || !(r.vista.r <= r.cta.l || r.cta.r <= r.vista.l || r.vista.b <= r.cta.t || r.cta.b <= r.vista.t);
      comprobar(!pisa, `${w}×${h}: el botón de la vista no pisa «Ver fechas» ni «Llamar»`, [r.vista, r.cta, r.tel]);
    }
    const des = await sinDesborde(page);
    comprobar(des.sw <= des.w && des.anchos.length === 0, `${w}×${h}: sin desborde horizontal`, des);
    comprobar(page.errores.length === 0, `${w}×${h}: sin errores en la consola ni 404`, page.errores);
    await ctx.close();
  }
}

/* ================= 3. el recorrido: s y el contrato con el mundo (mundo de prueba) ================= */
if (toca(3)) {
  console.log('\n3. El recorrido: s, los marcadores y los eventos (mundo de prueba)');
  const { ctx, page } = await nueva();
  await ir(page, PAG);
  const m0 = await page.evaluate(() => ({ montajes: window.__mundo.montajes, vista: document.querySelector('#mundo').dataset.vista, planb: !!document.querySelector('#mundo .planb-prueba') }));
  comprobar(m0.montajes.length === 1 && m0.montajes[0].webgl === false && m0.montajes[0].movimiento === false && m0.montajes[0].densidad === 'antiguo' && m0.montajes[0].ligera === false && m0.planb, 'el mundo se monta una vez al cargar con { movimiento, densidad, webgl, ligera } (?sin-webgl → webgl: false)', m0);
  const puntos = await page.evaluate(() => window.Antiguo.recorrido.puntos());
  comprobar(puntos.map((p) => p.k).join() === '0,1,2,2.1,2.1,2.2,2.2,2.3,2.3,2.4,2.4,2.5,2.5,3,4,4,5,6,7' && puntos.every((p, i) => i === 0 || p.y >= puntos[i - 1].y), 'los marcadores en orden: 0, 1, 2, dos de cada 2.1 … 2.5 (arriba y abajo de su cartela), 3, 4, 4, 5, 6, 7', puntos);
  const malos = [];
  for (let i = 1; i < puntos.length; i++) { const p = (await page.evaluate(() => window.Antiguo.recorrido.puntos()))[i]; await irY(page, p.y); const s = await page.evaluate(() => window.Antiguo.recorrido.s()); if (Math.abs(s - p.k) > 0.002) malos.push([p.k, s, p.y]); }
  comprobar(malos.length === 0, 's vale exactamente lo de cada marcador al llegar a él', malos);
  const h4 = puntos.filter((p) => p.k === 4);
  const enHoja = [];
  for (let f = 0.1; f < 1; f += 0.2) { await irY(page, h4[0].y + (h4[1].y - h4[0].y) * f); enHoja.push(await page.evaluate(() => [window.Antiguo.recorrido.s(), document.documentElement.dataset.zona])); }
  comprobar(enHoja.every(([s]) => s === 4) && enHoja.slice(1, -1).every(([, z]) => z === 'hoja') && h4[1].y - h4[0].y > 400, 'mientras se lee la hoja de «Lo que tienen», s se queda en 4 y la zona es «hoja»', enHoja);
  // eventos: llegan a window, s continuo y creciente al bajar
  await irY(page, 0);
  const ev = await page.evaluate(async () => { window.__mundo.s.length = 0; const alto = document.documentElement.scrollHeight - innerHeight; for (let y = 0; y <= alto + 156; y += 157) { scrollTo(0, Math.min(y, alto)); await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))); } return window.__mundo.s.slice(); });
  const crece = ev.every((s, i) => i === 0 || s >= ev[i - 1] - 1e-9);
  comprobar(ev.length > 40 && crece && ev[ev.length - 1] === 7 && ev.some((s) => s > 2.1 && s < 2.2), `antiguo:recorrido llega a window en cada fotograma de scroll (${ev.length} al bajar), continuo y creciente hasta 7`, ev.slice(0, 12));
  // antiguo:edificio → su sección
  await irY(page, 0);
  await page.evaluate(() => window.dispatchEvent(new CustomEvent('antiguo:edificio', { detail: { id: 'san-isidoro' } })));
  await page.waitForTimeout(400);
  const enSI = await page.evaluate(() => { const r = document.querySelector('#san-isidoro .cartela').getBoundingClientRect(); return { top: Math.round(r.top), vh: innerHeight }; });
  comprobar(enSI.top >= 0 && enSI.top < enSI.vh * 0.3, 'antiguo:edificio { id: "san-isidoro" } (lo lanza Mundo al tocarlo) lleva a su cartela', enSI);
  // resize: la barra del móvil no rehace nada; un resize de verdad sí, y avisa
  const r0 = await page.evaluate(() => window.__mundo.resize);
  await page.setViewportSize({ width: 1280, height: 860 }); await page.waitForTimeout(400);
  await page.setViewportSize({ width: 1280, height: 800 }); await page.waitForTimeout(400);
  const r1 = await page.evaluate(() => window.__mundo.resize);
  await page.setViewportSize({ width: 1100, height: 800 }); await page.waitForTimeout(500);
  const r2 = await page.evaluate(() => window.__mundo.resize);
  comprobar(r1 === r0 && r2 === r1 + 1, 'antiguo:resize: nada con un cambio solo de alto (la barra del móvil), uno con un resize de verdad', { r0, r1, r2 });
  comprobar(page.errores.length === 0, 'sin errores en la consola', page.errores);
  await ctx.close();
}

/* ================= 4. «Ver en 3D» / «Ver plano» ================= */
if (toca(4)) {
  console.log('\n4. «Ver en 3D» / «Ver plano»: vuelve a montar el mundo');
  const { ctx, page } = await nueva();
  await ir(page, BASE + 'index.html?fecha=2026-12-01');
  const a = await page.evaluate(() => ({ t: document.querySelector('#vista').textContent.trim(), o: window.__mundo.montajes.map((m) => m.webgl) }));
  await page.click('#vista'); await page.waitForTimeout(150);
  const b = await page.evaluate(() => ({ t: document.querySelector('#vista').textContent.trim(), o: window.__mundo.montajes.map((m) => m.webgl), d: window.__mundo.destruidos, n: document.querySelectorAll('#mundo .planb-prueba').length, resp: !!document.querySelector('#mundo .mundo__respaldo') }));
  await page.click('#vista'); await page.waitForTimeout(150);
  const c = await page.evaluate(() => ({ t: document.querySelector('#vista').textContent.trim(), o: window.__mundo.montajes.map((m) => m.webgl), d: window.__mundo.destruidos }));
  comprobar(a.t === 'Ver plano' && a.o.join() === 'true' && b.t === 'Ver en 3D' && b.o.join() === 'true,false' && b.d === 1 && b.n === 1 && b.resp && c.t === 'Ver plano' && c.o.join() === 'true,false,true' && c.d === 2, '«Ver plano» destruye el mundo y lo vuelve a montar con webgl: false (y «Ver en 3D», con true); el respaldo vuelve entre medias', { a, b, c });
  await ctx.close();
}

/* ================= 5. los apartamentos de Altamirano, galerías y visor ================= */
if (toca(5)) {
  console.log('\n5. Altamirano: cinco paneles con su carácter, la galería por estancias y el visor');
  const { ctx, page } = await nueva();
  await ir(page, PAG);
  const ap = await page.evaluate(() => [...document.querySelectorAll('.apto')].map((t) => { const h = t.querySelector('.apto__hoja'); const r = h.getBoundingClientRect(); return { id: t.dataset.apto, area: getComputedStyle(h).gridTemplateAreas, lado: r.left < innerWidth / 2 - r.width / 2 - 20 ? 'izq' : r.right > innerWidth / 2 + r.width / 2 + 20 ? 'der' : 'centro', gal: t.querySelectorAll('.galeria__foto').length, idx: t.querySelectorAll('.galeria__indice a').length, alturas: [...new Set([...t.querySelectorAll('.galeria__foto')].map((b) => Math.round(b.getBoundingClientRect().height)))], ver: !!t.querySelector('[data-reservar="altamirano"]'), lugar: t.querySelectorAll('.apto__lugar li').length }; }));
  comprobar(ap.length === 5 && new Set(ap.map((x) => x.area)).size >= 4 && new Set(ap.map((x) => x.lado)).size >= 2, 'cinco paneles, cada uno con su composición (cuatro o más distintas) y a un lado u otro de la maqueta', ap.map((x) => [x.id, x.area, x.lado]));
  comprobar(ap.every((x) => x.gal >= 4 && x.idx >= 2 && x.alturas.length === 1 && x.ver && x.lugar >= 1), 'cada panel: galería por estancias con índice, fotos de la fila a la misma altura, su plaza o calle y «Ver fechas»', ap);
  const g = await page.evaluate(async () => {
    const t = document.querySelector('[data-galeria="porlier-cimadevilla"]'), tira = t.querySelector('.galeria__tira');
    tira.scrollIntoView({ block: 'center' });
    const antes = t.querySelector('.galeria__indice a[aria-current="true"]').dataset.estancia;
    t.querySelector('.galeria__indice a[data-estancia="bano"]').click();
    await new Promise((r) => setTimeout(r, 400));
    const tras = t.querySelector('.galeria__indice a[aria-current="true"]').dataset.estancia;
    tira.scrollLeft = 0; tira.dispatchEvent(new Event('scroll'));
    await new Promise((r) => setTimeout(r, 200));
    return { antes, tras, vuelta: t.querySelector('.galeria__indice a[aria-current="true"]').dataset.estancia, tab: tira.getAttribute('tabindex'), desborda: tira.scrollWidth > tira.clientWidth };
  });
  comprobar(g.antes === 'salon' && g.tras === 'bano' && g.vuelta === 'salon' && (g.desborda ? g.tab === '0' : g.tab === null), 'galería: el índice marca la estancia que se ve y salta a la pedida; la tira es focusable solo si desborda', g);
  const botones = await page.$$('.galeria__foto');
  const malVisor = [];
  for (const b of botones) {
    const n = await b.getAttribute('data-visor');
    await b.scrollIntoViewIfNeeded(); await b.click();
    await page.waitForFunction(() => document.querySelector('#visor').open);
    const v = await page.evaluate(() => { const i = document.querySelector('#visor-img'); return { ...window.Antiguo.visor.estado(), w: i.getBoundingClientRect().width, nat: +getComputedStyle(i).getPropertyValue('--nat').replace('px', '') }; });
    if (v.nombre !== n || v.w > v.nat + 1) malVisor.push([n, v.nombre, v.w, v.nat]);
    await page.keyboard.press('Escape');
    await page.waitForFunction(() => !document.querySelector('#visor').open);
  }
  comprobar(malVisor.length === 0 && botones.length >= 40, `visor: las ${botones.length} fotos de las galerías abren cada una la suya, por nombre, y nunca más grande que la foto [11]`, malVisor);
  await page.click('#apto-feijoo [data-reservar]');
  await page.waitForFunction(() => document.querySelector('[data-modulo="reserva"][data-montado]'), null, { timeout: 8000 });
  await page.waitForTimeout(300);
  const sel = await page.evaluate(() => ({ e: document.querySelector('input[name="edificio"]:checked').value, t: document.querySelector('#busca-tipo').value, pista: document.querySelector('[data-pista]').textContent }));
  comprobar(sel.e === 'altamirano' && sel.t === 'feijoo' && /Feijoo/.test(sel.pista), '«Ver fechas» de Feijoo lleva al buscador con Altamirano y Feijoo elegidos', sel);
  await page.click('#tipo-bajos [data-reservar]'); await page.waitForTimeout(300);
  const sel2 = await page.evaluate(() => ({ e: document.querySelector('input[name="edificio"]:checked').value, t: document.querySelector('#busca-tipo').value }));
  comprobar(sel2.e === 'san-isidoro' && sel2.t === 'bajos', '«Ver fechas» de los bajos de San Isidoro lleva al buscador con San Isidoro elegido', sel2);
  const grandes = await fotosGrandes(page);
  comprobar(grandes.length === 0, 'ninguna foto a la vista por encima de su tamaño (escritorio)', grandes);
  comprobar(page.errores.length === 0, 'sin errores en la consola', page.errores);
  await ctx.close();
}

/* ================= 6. San Isidoro, Lo que tienen y A un paso ================= */
if (toca(6)) {
  console.log('\n6. San Isidoro, la ficha de «Lo que tienen» y «A un paso»');
  const { ctx, page } = await nueva();
  await ir(page, PAG);
  const si = await page.evaluate(() => ({ tipos: [...document.querySelectorAll('.tipo')].map((t) => [t.id, t.querySelectorAll('.tipo__uds span').length, t.querySelectorAll('.galeria__foto').length]), jardin: !!document.querySelector('#san-isidoro img[data-nombre="jardin"]') }));
  comprobar(si.tipos.length === 3 && si.tipos.map((t) => t[1]).join() === '2,4,2' && si.tipos.every((t) => t[2] >= 5) && si.jardin, 'San Isidoro: el jardín y tres tipos (B01-B02, 101-202, 301-302) con su galería', si);
  const f = await page.evaluate(() => ({ grupos: document.querySelectorAll('.ficha__g').length, items: document.querySelectorAll('.ficha__g li').length, iconos: document.querySelectorAll('.ficha__g li svg use').length, viñetas: [...document.querySelectorAll('.ficha__g ul')].map((u) => getComputedStyle(u).listStyleType), cond: document.querySelectorAll('.condiciones__l > div').length, pc: document.querySelectorAll('.condiciones__l .pc').length }));
  comprobar(f.grupos === 4 && f.items >= 18 && f.iconos === f.items && f.viñetas.every((b) => b === 'none') && f.cond === 5 && f.pc === 5, `«Lo que tienen»: ficha con iconos y detalle en cuatro grupos (${f.items} cosas), sin viñetas; las condiciones aparte, todas «por confirmar»`, f);
  const ce = await page.evaluate(() => ({ n: document.querySelectorAll('.sitio[data-sitio]').length }));
  comprobar(SIT ? ce.n === SIT.sitios.length : ce.n === 0, `«A un paso»: ${ce.n} sitios con minutos desde cada portal`);
  if (SIT) {
    const ids = [];
    for (const s of SIT.sitios.slice(0, 4)) { await page.click(`.sitio[data-sitio="${s.id}"]`); ids.push(await page.evaluate(() => [window.__mundo.sitios[window.__mundo.sitios.length - 1], document.querySelectorAll('.sitio[aria-pressed="true"]').length, document.querySelector('.sitio[aria-pressed="true"]')?.dataset.sitio])); }
    const ultimo = SIT.sitios[3].id;
    await page.click(`.sitio[data-sitio="${ultimo}"]`);
    const fuera = await page.evaluate(() => [window.__mundo.sitios[window.__mundo.sitios.length - 1], document.querySelectorAll('.sitio[aria-pressed="true"]').length]);
    comprobar(ids.every(([id, n, p], i) => id === SIT.sitios[i].id && n === 1 && p === id) && fuera[0] === null && fuera[1] === 0, 'tocar un sitio lanza antiguo:sitio { id } (Mundo lo marca) y lo deja pulsado; tocarlo otra vez lo quita ({ id: null })', { ids, fuera });
  }
  comprobar(page.errores.length === 0, 'sin errores en la consola', page.errores);
  await ctx.close();
}

/* ================= 7. reservar: el motor real en iframe, solo al pedirlo ================= */
if (toca(7)) {
  console.log('\n7. Reservar: el buscador crea el iframe de FNS Booking solo al pedirlo (el motor, cortado)');
  const { ctx, page } = await nueva();
  const antes = motor.length;
  await ir(page, PAG);
  await montar(page, '#reservar', 'reserva');
  const r0 = await page.evaluate(() => ({ iframe: !!document.querySelector('#reservar iframe'), fuera: getComputedStyle(document.querySelector('.motor__fuera')).display, href: document.querySelector('#motor-fuera').href, aviso: document.querySelector('.busca__aviso').textContent }));
  comprobar(!r0.iframe && motor.length === antes && r0.fuera !== 'none' && /bookingonline$/.test(r0.href) && /reservas que se hagan aquí son de verdad/.test(r0.aviso) && /Google Analytics/.test(r0.aviso), 'antes de pedirlo no hay iframe ni ninguna petición al motor; «Abrir en pestaña nueva» a la vista y el aviso de que es real', r0);
  const pasados = await page.evaluate(() => document.querySelectorAll('#cal button[data-d][disabled]').length);
  await page.click('#cal button[data-k="2026-12-14"]');
  await page.click('#cal button[data-k="2026-12-16"]');
  await page.click('.paso[data-paso="adultos"] [data-acc="mas"]');
  await page.selectOption('#busca-tipo', 'porlier-cimadevilla');
  const pista = await page.evaluate(() => document.querySelector('[data-pista]').textContent);
  await page.click('.busca__acc button[type="submit"]');
  await page.waitForTimeout(400);
  const r1 = await page.evaluate(() => { const f = document.querySelector('#motor-iframe'); return { src: f && f.getAttribute('src'), fuera: document.querySelector('#motor-fuera').href, vis: getComputedStyle(document.querySelector('.motor__fuera')).display, mail: document.querySelector('[data-contacto="correo"]').href, alto: f && f.getBoundingClientRect().height }; });
  comprobar(pasados === 0, 'el 1 de diciembre de 2026 (fecha de prueba) no hay días pasados en el calendario', pasados);
  comprobar(r1.src === 'https://booking.ehotelesasturias.com/es/alojamiento/Apartantiguo/bookingonline' && r1.fuera === r1.src && r1.vis !== 'none' && r1.alto > 500 && motor.length > antes, 'al buscar: el iframe abre su motor real (bookingonline) y «Abrir en pestaña nueva» sigue a la vista', r1);
  comprobar(/14 de diciembre/.test(decodeURIComponent(r1.mail)) && /16 de diciembre/.test(decodeURIComponent(r1.mail)) && /3 adultos/.test(decodeURIComponent(r1.mail)) && /Porlier o Cimadevilla/.test(decodeURIComponent(r1.mail)), 'el correo de la alternativa lleva las fechas, las personas y el apartamento escritos', decodeURIComponent(r1.mail));
  comprobar(/Apartamento 3 Personas/.test(pista), 'la pista dice cómo sale el apartamento en su motor (su tarifa)', pista);
  // San Isidoro: no está en su motor
  await page.check('input[name="edificio"][value="san-isidoro"]');
  await page.click('.busca__acc button[type="submit"]'); await page.waitForTimeout(300);
  const r2 = await page.evaluate(() => ({ iframe: !!document.querySelector('#motor-iframe'), si: !document.querySelector('#motor-si').hidden, mail: decodeURIComponent(document.querySelector('#si-correo').href), tel: document.querySelector('#si-tel').href, fuera: getComputedStyle(document.querySelector('.motor__fuera')).display }));
  comprobar(!r2.iframe && r2.si && /San Isidoro, 10/.test(r2.mail) && /14 de diciembre/.test(r2.mail) && r2.tel === 'tel:+34619060491' && r2.fuera !== 'none', 'San Isidoro: sin iframe; teléfono y correo con las fechas escritas, y el motor en otra pestaña', r2);
  // ?motor-fechas: la búsqueda con fechas, como su formulario
  const { ctx: c2, page: p2 } = await nueva();
  await ir(p2, PAG + '&motor-fechas');
  await montar(p2, '#reservar', 'reserva');
  await p2.click('#cal button[data-k="2026-12-14"]'); await p2.click('#cal button[data-k="2026-12-16"]');
  await p2.click('.busca__acc button[type="submit"]'); await p2.waitForTimeout(300);
  const src = await p2.evaluate(() => document.querySelector('#motor-iframe').getAttribute('src'));
  const u = new URL(src);
  comprobar(/\/Apartantiguo\/busqueda\.php$/.test(u.pathname) && u.searchParams.get('entrada') === '14/12/2026' && u.searchParams.get('salida') === '16/12/2026' && u.searchParams.get('accion') === 'D' && u.searchParams.get('datos') === '--7907--7907------------' && u.searchParams.get('alojamiento_id') === '7907' && /^\d+$/.test(u.searchParams.get('release')), 'con ?motor-fechas, el iframe pide la búsqueda como su formulario (busqueda.php, accion=D, fechas dd/mm/aaaa, datos con el 7907)', src);
  await c2.close();
  comprobar(page.errores.length === 0, 'sin errores en la consola', page.errores);
  await ctx.close();
}

/* ================= 8. cookies, menú, mapa, recorrido virtual, foco ================= */
if (toca(8)) {
  console.log('\n8. Cookies, menú móvil, mapa, recorrido virtual y el foco');
  const { ctx, page } = await nueva({ cookies: true });
  await ir(page, PAG);
  const c0 = await page.evaluate(() => ({ visible: !document.querySelector('#cookies').hidden, display: getComputedStyle(document.querySelector('#cookies')).display }));
  await page.click('#ck-si');
  const c1 = await page.evaluate(() => ({ hidden: document.querySelector('#cookies').hidden, ls: localStorage.getItem('antiguo-cookies') }));
  comprobar(c0.visible && c0.display === 'flex' && c1.hidden && c1.ls === 'si', 'el aviso de cookies sale la primera vez y «Entendido» lo cierra de verdad [4]', { c0, c1 });
  await page.reload({ waitUntil: 'load' });
  comprobar(await page.evaluate(() => document.querySelector('#cookies').hidden), 'al volver, el aviso ya no sale');
  // mapa y recorrido virtual: no existen hasta pedirlos
  const pre = await page.evaluate(() => ({ mapa: !!document.querySelector('#mapa iframe'), rec: !!document.querySelector('#recorrido iframe') }));
  await page.click('#mapa-btn'); await page.click('#recorrido-btn');
  const post = await page.evaluate(() => ({ mapa: document.querySelector('#mapa iframe')?.src, rec: document.querySelector('#recorrido iframe')?.src }));
  comprobar(!pre.mapa && !pre.rec && /google\.com\/maps\?q=.*output=embed/.test(post.mapa) && /matterport\.com\/show\/\?m=icZy6EvcxGw/.test(post.rec), 'el mapa de Google y el recorrido virtual solo existen al pedirlos', { pre, post });
  // foco con escuadras
  await page.evaluate(() => { scrollTo(0, 0); document.querySelector('.portada__acc .btn--marca').focus(); });
  await page.keyboard.press('Tab');
  await page.waitForTimeout(100);
  const fo = await page.evaluate(() => { const f = document.querySelector('#foco'); const a = document.activeElement.getBoundingClientRect(), r = f.getBoundingClientRect(); return { vis: f.classList.contains('es-visible'), escuadras: f.querySelectorAll('i').length, rodea: r.left <= a.left && r.right >= a.right && r.top <= a.top && r.bottom >= a.bottom, color: getComputedStyle(f.querySelector('i')).borderTopColor }; });
  comprobar(fo.vis && fo.escuadras === 4 && fo.rodea && fo.color === 'rgb(51, 77, 42)', 'el foco del teclado: cuatro escuadras verdes alrededor de lo enfocado', fo);
  await ctx.close();
  // menú móvil
  const { ctx: cm, page: pm } = await nueva({ viewport: { width: 390, height: 844 }, movil: true, touch: true });
  await ir(pm, PAG);
  await pm.tap('#menu-btn');
  const ab = await pm.evaluate(() => ({ exp: document.querySelector('#menu-btn').getAttribute('aria-expanded'), vis: getComputedStyle(document.querySelector('#menu-movil')).visibility }));
  await pm.tap('#menu-movil a[href="#reservar"]');
  await pm.waitForTimeout(1500);
  const ce = await pm.evaluate(() => ({ exp: document.querySelector('#menu-btn').getAttribute('aria-expanded'), top: Math.round(document.querySelector('#reservar .cartela').getBoundingClientRect().top) }));
  comprobar(ab.exp === 'true' && ab.vis === 'visible' && ce.exp === 'false' && ce.top >= 0 && ce.top < 200, 'menú móvil: abre, y un enlace lo cierra y lleva a su cartela', { ab, ce });
  await pm.tap('#menu-btn'); await pm.tap('#menu-btn');
  comprobar(await pm.evaluate(() => document.querySelector('#menu-btn').getAttribute('aria-expanded') === 'false'), 'el botón del menú también lo cierra (no queda debajo de nada)');
  await cm.close();
}

/* ================= 9. móvil: cartelas, fotos y desborde ================= */
if (toca(9)) {
  console.log('\n9. Móvil (390 × 844 y 360 × 640): toda la página');
  for (const [w, h] of [[390, 844], [360, 640]]) {
    const { ctx, page } = await nueva({ viewport: { width: w, height: h }, movil: true, touch: true });
    await ir(page, PAG);
    const alto = await page.evaluate(() => document.documentElement.scrollHeight);
    const malos = [], grandes = [];
    for (let y = 0; y < alto; y += h * 0.8) {
      await irY(page, y);
      const d = await sinDesborde(page); if (d.sw > d.w || d.anchos.length) malos.push([y, d]);
      grandes.push(...(await fotosGrandes(page)));
    }
    comprobar(malos.length === 0, `${w}×${h}: sin desborde horizontal en toda la página`, malos.slice(0, 2));
    comprobar(grandes.length === 0, `${w}×${h}: ninguna foto por encima de su tamaño`, grandes.slice(0, 4));
    const car = await page.evaluate(() => [...document.querySelectorAll('.cartela')].map((c) => { const r = c.getBoundingClientRect(); return [Math.round(r.left), Math.round(r.right)]; }));
    comprobar(car.every(([l, r]) => l >= 8 && r <= w - 8), `${w}×${h}: todas las cartelas dentro de la pantalla, con su margen`, car);
    comprobar(page.errores.length === 0, `${w}×${h}: sin errores`, page.errores);
    await ctx.close();
  }
}

/* ================= 10. sin JS ================= */
if (toca(10)) {
  console.log('\n10. Sin JavaScript: se lee entera');
  const { ctx, page } = await nueva({ sinJs: true });
  await page.goto(PAG, { waitUntil: 'load' });
  const r = await page.evaluate(() => ({ h1: document.querySelector('h1').getBoundingClientRect().height > 0, resp: getComputedStyle(document.querySelector('.mundo__nombre')).display !== 'none', sitios: [...document.querySelectorAll('.sitio, .sitios--previstos li')].filter((s) => s.getBoundingClientRect().height > 0).length, aptos: [...document.querySelectorAll('.apto__hoja')].filter((a) => getComputedStyle(a).opacity === '1').length, cal: !!document.querySelector('.cal__sin'), mando: document.querySelector('#mando').hidden, ck: document.querySelector('#cookies').hidden }));
  comprobar(r.h1 && r.resp && r.sitios > 5 && r.aptos === 5 && r.cal && r.mando, 'sin JS: portada, respaldo verde del mundo, las cinco fichas de Altamirano, la lista de «A un paso» y el enlace al motor', r);
  await ctx.close();
}

/* ================= 11. mando de maqueta (?revision) ================= */
if (toca(11)) {
  console.log('\n11. Mando de maqueta: «Antiguo» y «Sobria»');
  const { ctx, page } = await nueva({ cookies: true });
  await ir(page, PAG + '&revision');
  const m0 = await page.evaluate(() => document.querySelector('#mando').hidden);
  await page.click('#ck-si');
  const m1 = await page.evaluate(() => document.querySelector('#mando').hidden);
  const p0 = await page.evaluate(() => window.Antiguo.recorrido.puntos().length);
  await page.click('#mando [data-densidad="sobria"]');
  await page.waitForTimeout(200);
  const s = await page.evaluate(() => ({ cls: document.documentElement.classList.contains('densidad-sobria'), url: location.search, ev: window.__mundo.densidad.slice(), puntos: window.Antiguo.recorrido.puntos().map((p) => p.k), tabla: getComputedStyle(document.querySelector('.vistazo')).display, filas: document.querySelectorAll('.vistazo tbody tr').length, pres: [...document.querySelectorAll('#mando button')].map((b) => b.getAttribute('aria-pressed')) }));
  comprobar(m0 && !m1, 'el mando se aparta mientras está el aviso de cookies y aparece al cerrarlo');
  comprobar(s.cls && /densidad=sobria/.test(s.url) && s.ev.join() === 'sobria' && p0 === 19 && s.puntos.join() === '0,1,2,3,4,4,5,6,7' && s.tabla === 'block' && s.filas === 8 && s.pres.join() === 'false,true', '«Sobria»: clase, antiguo:densidad, menos paradas (sin las cinco subparadas) y AÑADE «Los dieciséis, de un vistazo»', s);
  const d = await sinDesborde(page);
  comprobar(d.sw <= d.w, 'en «Sobria», sin desborde horizontal', d);
  await page.click('#mando [data-densidad="antiguo"]');
  const v = await page.evaluate(() => ({ cls: document.documentElement.classList.contains('densidad-sobria'), ev: window.__mundo.densidad.slice(), n: window.Antiguo.recorrido.puntos().length }));
  comprobar(!v.cls && v.ev.join() === 'sobria,antiguo' && v.n === 19, 'y se puede volver a «Antiguo»', v);
  await ctx.close();
  const { ctx: c2, page: p2 } = await nueva();
  await ir(p2, PAG);
  comprobar(await p2.evaluate(() => document.querySelector('#mando').hidden && !document.documentElement.classList.contains('revision')), 'sin ?revision, el mando no existe para el visitante');
  await c2.close();
}

/* ================= 12. con el mundo de Mundo (sin WebGL) ================= */
if (toca(12)) {
  console.log('\n12. Con el js/mundo.js de Mundo, sin WebGL');
  if (!MUNDO_REAL) nota('Mundo aún no ha entregado js/mundo.js: este bloque se salta');
  else {
    const { ctx, page } = await nueva({ mundoReal: true });
    await ir(page, PAG);
    await page.waitForTimeout(1500);
    const r = await page.evaluate(() => ({ montado: !!document.querySelector('#mundo[data-montado]'), sin: document.documentElement.classList.contains('sin-mundo'), resp: !!document.querySelector('#mundo .mundo__respaldo'), hijos: document.querySelector('#mundo').children.length, vista: document.querySelector('#mundo').dataset.vista || null, canvas: document.querySelectorAll('#mundo canvas').length }));
    comprobar(r.montado && !r.sin && r.hijos > 0, 'su módulo se monta sin errores con ?sin-webgl (su plan B en el hueco)', r);
    nota(`plan B de Mundo: respaldo de la Web ${r.resp ? 'aún' : 'ya no'} está; data-vista=${r.vista}; lienzos: ${r.canvas}`);
    const alto = await page.evaluate(() => document.documentElement.scrollHeight - innerHeight);
    for (let y = 0; y <= alto; y += 900) await irY(page, y);
    comprobar(page.errores.length === 0, 'recorrer la página entera con su mundo (sin WebGL): sin errores ni 404', page.errores);
    await ctx.close();
  }
}

/* ================= 13. con movimiento (una vez, al final) ================= */
if (toca(13)) {
  console.log('\n13. Con movimiento (una vez): las cartelas se posan y los rótulos entran');
  const { ctx, page } = await nueva({ movimiento: true });
  await ir(page, PAG);
  const a = await page.evaluate(() => ({ abajo: document.querySelectorAll('.cartela.va-a-salir').length, total: document.querySelectorAll('.cartela').length, mov: window.Antiguo.web.motion }));
  const alto = await page.evaluate(() => document.documentElement.scrollHeight - innerHeight);
  for (let y = 0; y <= alto; y += 300) { await page.mouse.wheel(0, 300); await page.waitForTimeout(40); }
  await page.waitForTimeout(900);
  const b = await page.evaluate(() => ({ quedan: document.querySelectorAll('.cartela.va-a-salir').length, rotulos: document.querySelectorAll('.rotulo.es-visto').length, op: [...document.querySelectorAll('.cartela')].map((c) => getComputedStyle(c).opacity) }));
  comprobar(a.mov && a.abajo >= 8 && b.quedan === 0 && b.rotulos === 2 && b.op.every((o) => o === '1'), 'con movimiento, las cartelas de abajo esperan y se posan al llegar; los dos rótulos del descenso entran', { a, b: { quedan: b.quedan, rotulos: b.rotulos } });
  comprobar(page.errores.length === 0, 'sin errores con movimiento', page.errores);
  await ctx.close();
}

/* ================= 14. rendimiento: móvil de gama media ================= */
if (toca(14)) {
  console.log('\n14. Rendimiento (412×915, DPR 2,6, CPU ×4, 4G lenta)');
  for (const real of MUNDO_REAL ? [false, true] : [false]) {
    const pf = await nueva({ viewport: { width: 412, height: 915 }, movil: true, touch: true, dpr: 2.625, mundoReal: real });
    const cdp = await pf.ctx.newCDPSession(pf.page);
    await cdp.send('Network.enable'); await cdp.send('Network.emulateNetworkConditions', { offline: false, latency: 150, downloadThroughput: (1.6 * 1024 * 1024) / 8, uploadThroughput: (750 * 1024) / 8 });
    await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });
    await pf.page.addInitScript(() => { window.__lcp = 0; window.__lt = []; new PerformanceObserver((l) => { for (const e of l.getEntries()) { window.__lcp = e.startTime; window.__lcpEl = (e.element && (e.element.tagName + '.' + (e.element.className && e.element.className.baseVal !== undefined ? e.element.className.baseVal : e.element.className || '') + ' ' + (e.url || '').split('/').pop())) || ''; } }).observe({ type: 'largest-contentful-paint', buffered: true }); new PerformanceObserver((l) => { for (const e of l.getEntries()) window.__lt.push(Math.round(e.duration)); }).observe({ type: 'longtask', buffered: true }); });
    await pf.page.goto(PAG, { waitUntil: 'load' });
    await pf.page.waitForFunction(() => window.Antiguo && window.Antiguo.web);
    await pf.page.waitForTimeout(2500);
    const r = await pf.page.evaluate(() => ({ lcp: Math.round(window.__lcp), el: window.__lcpEl, lt: window.__lt, cls: +performance.getEntriesByType('layout-shift').reduce((s2, e) => s2 + (e.hadRecentInput ? 0 : e.value), 0).toFixed(3) }));
    comprobar(r.lcp > 0 && r.lcp < 2500 && r.cls < 0.1, `${real ? 'con el mundo de Mundo (sin WebGL)' : 'solo la Web (mundo de prueba)'}: LCP ${(r.lcp / 1000).toFixed(2)} s en móvil estrangulado (${r.el}); tareas largas: ${r.lt.join(', ') || 'ninguna'} ms; CLS ${r.cls}`, r);
    const tiempos = await pf.page.evaluate(() => ({ fp: Math.round((performance.getEntriesByName('first-paint')[0] || {}).startTime || 0), peso: Math.round(performance.getEntriesByType('resource').reduce((s, e) => s + (e.transferSize || 0), 0) / 1024) }));
    nota(`primer pintado ${tiempos.fp} ms; ${tiempos.peso} KB transferidos al cargar`);
    comprobar(pf.page.errores.length === 0, 'sin errores con la red y la CPU estranguladas', pf.page.errores);
    await pf.ctx.close();
  }
}

  } finally { await browser.close(); }
}
servidor.close();
const ext = [...new Set(externas.map((u) => new URL(u).hostname))];
if (ext.length) nota('peticiones a terceros cortadas: ' + ext.join(', '));
console.log(`\n${nOk} bien, ${fallos.length} mal${fallos.length ? ':\n  - ' + fallos.join('\n  - ') : ''}`);
process.exitCode = fallos.length ? 1 : 0;

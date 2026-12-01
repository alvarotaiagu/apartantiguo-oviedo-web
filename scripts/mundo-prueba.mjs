/* Comprobación del mundo de Apartantiguo (agente Mundo 3D). NO pinta WebGL (reglas del PC: el 3D lo mira Álvaro).
   1. Node: funciones puras de js/mundo.js (sol, luna, luz, raíl, axonometría, sombras 2D, textos).
   2. Datos: contratos de data/mundo-casas.json y data/mundo-sitios.json (los del ENCARGO), data/mundo-escena.json,
      img/mundo/ y pesos.
   3. Geometrías del 3D con Three.js de verdad en Node (sin renderizador): ciudad, torre, suelo, canto, jardín, cintas,
      ventanas; sin NaN, índices en rango, tejados hacia arriba, muros hacia fuera; triángulos contados.
   4. Navegador (Chromium SIN WebGL: --disable-3d-apis): página de prueba scripts/mundo-prueba.html; plan B montado
      (escritorio y móvil), data-vista, póster, rótulos por parada, sitio, rutas, sombras de día y de noche, tocar un
      edificio suyo, Sobria, ?mundo=3d sin WebGL → vuelve al plano, destruir(), sin errores, sin desborde.
   Uso: node scripts/mundo-prueba.mjs                 (puerto 9062; un solo Chromium, 1280×800 y 390×844, escala 1)
        node scripts/mundo-prueba.mjs --sin-navegador (solo 1–3)
   Antes de lanzarlo, mira que no haya otra prueba de Playwright en marcha (CLAUDE.md de WEBS NEGOCIOS); si la hay, el
   script se niega (salvo --aunque-haya-otra). */
import { createRequire } from 'node:module';
import { execSync } from 'node:child_process';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath, pathToFileURL } from 'node:url';

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const PUERTO = +(process.env.PUERTO || 9062);
let mal = 0, bien = 0;
const ok = (c, txt, extra) => { if (c) { bien++; console.log('  ok  ', txt); } else { mal++; console.log('  MAL ', txt, extra !== undefined ? JSON.stringify(extra).slice(0, 600) : ''); } };
const lee = (f) => fs.readFileSync(path.join(RAIZ, f), 'utf8');
const json = (f) => JSON.parse(lee(f));
const kb = (f) => Math.round(fs.statSync(path.join(RAIZ, f)).size / 1024);
const args = process.argv.slice(2);

/* ---------- 1. funciones puras ---------- */
console.log('1. Funciones puras de js/mundo.js');
const caja = { window: { location: { href: 'http://x/', search: '' } }, URL, URLSearchParams, console };
caja.globalThis = caja.window;
vm.createContext(caja);
vm.runInContext(lee('js/mundo.js'), caja);
const M = caja.window.Antiguo.mundo, F = M._;
ok(typeof M.montar === 'function' && F && typeof F.sol === 'function', 'Antiguo.mundo expone montar() (y las funciones puras para la prueba)');
const ESC = json('data/mundo-escena.json'), SIT = json('data/mundo-sitios.json'), CAS = json('data/mundo-casas.json');
const LAT = CAS.altamirano.lat, LON = CAS.altamirano.lon;
{
  // 21 de junio, mediodía solar en Oviedo (~14:23 hora de Madrid = 12:23 UTC): 90 − 43,36 + 23,44 ≈ 70,1°
  let mx = { alt: -99 };
  for (let m = 0; m < 240; m++) { const s = F.sol(new Date(Date.UTC(2026, 5, 21, 11, m)), LAT, LON); if (s.alt > mx.alt) mx = { ...s, m }; }
  ok(Math.abs(mx.alt - 70.1) < 0.4 && Math.abs(mx.az - 180) < 3, `sol a mediodía del 21-jun: ${mx.alt.toFixed(2)}° al ${mx.az.toFixed(1)}° a las ${11 + Math.floor(mx.m / 60)}:${String(mx.m % 60).padStart(2, '0')} UTC (esperado ≈70,1° al sur, ~12:23 UTC)`);
  let mn = { alt: -99 };
  for (let m = 0; m < 240; m++) { const s = F.sol(new Date(Date.UTC(2026, 11, 21, 11, m)), LAT, LON); if (s.alt > mn.alt) mn = { ...s, m }; }
  ok(Math.abs(mn.alt - 23.2) < 0.4, `sol a mediodía del 21-dic: ${mn.alt.toFixed(2)}° (esperado ≈ 90 − 43,36 − 23,44 = 23,2°)`);
  const am = F.sol(new Date(Date.UTC(2026, 11, 1, 7, 50)), LAT, LON), pm = F.sol(new Date(Date.UTC(2026, 11, 1, 17, 0)), LAT, LON);
  ok(am.az > 100 && am.az < 135 && pm.az > 225 && pm.az < 255, `1-dic: el sol sale por el sudeste (${am.az.toFixed(0)}°) y se pone por el suroeste (${pm.az.toFixed(0)}°)`);
  const lu = F.luna(new Date(Date.UTC(2026, 11, 24, 0, 0)), LAT, LON);
  ok(lu.fraccion > 0.97, `luna llena el 24-dic-2026 (fracción iluminada ${lu.fraccion.toFixed(3)})`);
  const c1 = F.cielo(new Date(Date.UTC(2026, 11, 1, 12, 0)), LAT, LON), c2 = F.cielo(new Date(Date.UTC(2026, 11, 1, 22, 0)), LAT, LON);
  ok(c1.sombras && c1.luz.noche === 0 && /sol a \d+° por el sur/.test(F.fraseCielo(c1)) && !c2.sombras !== undefined && c2.luz.noche > 0.9 && /noche/.test(F.fraseCielo(c2)),
    `el cielo: «${F.fraseCielo(c1)}» a las 13:00 y «${F.fraseCielo(c2)}» a las 23:00 del 1-dic (noche ${c2.luz.noche.toFixed(2)})`);
  const L = [-20, -5, 0, 5, 20, 60].map((a) => F.luz(a));
  ok(L.every((l) => l.a.length === 3 && l.a.every((v) => v >= 0 && v <= 1) && l.i >= 0) && L[0].noche === 1 && L[5].noche === 0 && L[5].i > L[3].i, 'la tabla de luz da colores válidos y crece con la altura del sol');
}
const dec = F.decodificar(ESC);
{
  const eds = dec.edificios, vert = eds.reduce((s, e) => s + e.anillos.reduce((t, r) => t + r.length / 2, 0), 0);
  ok(eds.length === ESC.edificios.n && eds.every((e) => isFinite(e.y0) && e.y1 > e.y0 && e.anillos[0].length >= 6 && e.r >= 0 && e.r <= 1),
    `decodifica ${eds.length} edificios (${vert} vértices), con base, alto y retraso válidos`);
  const lejos = eds.filter((e) => e.anillos.some((r) => { for (let i = 0; i < r.length; i += 2) if (r[i] < ESC.caja.x0 - 0.5 || r[i] > ESC.caja.x1 + 0.5 || r[i + 1] < ESC.caja.z0 - 0.5 || r[i + 1] > ESC.caja.z1 + 0.5) return true; return false; }));
  ok(lejos.length === 0, 'ningún edificio se sale del bloque (recortados por el canto)', lejos.length);
  const area = (r) => { let a = 0; const n = r.length / 2; for (let i = 0; i < n; i++) { const j = (i + 1) % n; a += r[i * 2] * r[j * 2 + 1] - r[j * 2] * r[i * 2 + 1]; } return a / 2; };
  ok(eds.every((e) => area(e.anillos[0]) > 0 && e.anillos.slice(1).every((h) => area(h) < 0)), 'exteriores con área positiva y patios negativa en (x, z) (muros hacia fuera)');
  const cli = eds.filter((e) => e.f === 1 || e.f === 2);
  ok(cli.length === 4 && ESC.clientes.altamirano.length === 2 && ESC.clientes['san-isidoro'].length === 2 && cli.every((e) => e.r === 0),
    'sus dos edificios: 2 partes cada uno (Catastro), los primeros en levantarse');
  const hA = Math.max(...cli.filter((e) => e.f === 1).map((e) => e.y1 - dec.alturaEn(e.c[0], e.c[1])));
  const hS = Math.max(...cli.filter((e) => e.f === 2).map((e) => e.y1 - dec.alturaEn(e.c[0], e.c[1])));
  ok(hA > 13 && hA < 16 && hS > 13 && hS < 16, `alturas en la maqueta: Altamirano ${hA.toFixed(1)} m y San Isidoro ${hS.toFixed(1)} m (4 niveles)`);
  ok(Math.abs(dec.alturaEn(0, 0)) < 1.5, `el relieve en el portal de Altamirano: ${dec.alturaEn(0, 0).toFixed(2)} m sobre su cota (MDT05 suavizado)`);
  const cat = eds.filter((e) => e.f === 4);
  ok(cat.length > 3 && cat.every((e) => e.y1 - e.y0 >= 20) && ESC.torre.punta - ESC.torre.y0 > 75, `la Catedral: ${cat.length} partes ≥ 21 m y su torre a ${(ESC.torre.punta - ESC.torre.y0).toFixed(0)} m`);
}
const rail = F.crearRail(dec, SIT, CAS);
{
  const ss = []; for (let s = 0; s <= 7.0001; s += 0.01) ss.push(+s.toFixed(2));
  const poses = ss.map((s) => rail.pose(s, false)), posesS = ss.map((s) => rail.pose(s, true));
  const fin = (p) => [p.t[0], p.t[1], p.t[2], p.d, p.az, p.el].every(Number.isFinite);
  ok(poses.every(fin) && posesS.every(fin), `el raíl da poses finitas en ${ss.length} puntos (Antiguo y Sobria)`);
  const alturas = poses.map((p) => { const c = F.camaraDe(p); return c.pos[1] - dec.alturaEn(c.pos[0], c.pos[2]); });
  ok(Math.min(...alturas) > 60, `la cámara siempre vuela por encima: al menos ${Math.min(...alturas).toFixed(0)} m sobre el relieve (máximo ${Math.max(...alturas).toFixed(0)} m)`);
  // entre dos paradas seguidas, en 100 pasos: ningún paso mueve la cámara más de un 6 % de su distancia
  let salto = 0, donde = '';
  const ks = rail.claves.map((c) => c.s);
  for (let i = 0; i < ks.length - 1; i++) for (let j = 1; j <= 100; j++) {
    const s0 = ks[i] + (ks[i + 1] - ks[i]) * (j - 1) / 100, s1 = ks[i] + (ks[i + 1] - ks[i]) * j / 100;
    const p1 = rail.pose(s1, false), a = F.camaraDe(rail.pose(s0, false)).pos, b = F.camaraDe(p1).pos, v = Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]) / p1.d;
    if (v > salto) { salto = v; donde = ks[i] + '→' + ks[i + 1]; }
  }
  ok(salto < 0.06, `sin saltos: entre dos paradas, cada 1 % del tramo mueve la cámara como mucho un ${(salto * 100).toFixed(1)} % de su distancia (${donde})`);
  const k = rail.claves.map((c) => c.s);
  ok(k.join() === '0,1,2,2.1,2.2,2.3,2.4,2.5,3,4,5,6,7', 'paradas del raíl: 0, 1, 2, 2.1…2.5, 3, 4, 5, 6, 7', k);
  const p0 = rail.pose(0, false), pT = rail.torre;
  const dT = Math.hypot(p0.t[0] - pT[0], p0.t[2] - pT[1]);
  ok(dT < 200 && p0.d > 900, `portada: alta (${p0.d} m) y mirando junto a la torre de la Catedral (a ${dT.toFixed(0)} m)`);
  const aps = SIT.apartamentos.map((ap, i) => { const p = rail.pose(2 + (i + 1) / 10, false); return ap.sitios.every((s) => { const q = F.aLocalCon(ESC.origen)(s.lat, s.lon); return Math.hypot(q[0] - p.t[0], q[1] - p.t[2]) < p.d * Math.tan(15 * Math.PI / 180); }); });
  ok(aps.every(Boolean), 'cada parada 2.x encuadra las plazas o calles de su pareja', aps);
  const sob = rail.pose(2.3, true), sob2 = rail.pose(2, true);
  ok(Math.hypot(sob.t[0] - sob2.t[0], sob.t[2] - sob2.t[2]) < 120, 'con Sobria no se vuela a las plazas (de 2 a 3 directo)');
  const p3 = rail.pose(3, false);
  ok(Math.hypot(p3.t[0] - ESC.jardin.centro[0], p3.t[2] - ESC.jardin.centro[1]) < 10 && p3.el >= 60, 'San Isidoro: el jardín visto desde arriba (≥ 60°)');
  const p5 = rail.pose(5, false), loc = F.aLocalCon(ESC.origen);
  const A5 = F.axo(p5.az, p5.el), h5 = p5.d * Math.tan(15 * Math.PI / 180);
  const fuera5 = SIT.sitios.filter((s) => { const q = loc(s.lat, s.lon); return Math.abs(A5.u(q[0], q[1]) - A5.u(p5.t[0], p5.t[2])) > h5 || Math.abs((A5.prof(q[0], q[1]) - A5.prof(p5.t[0], p5.t[2])) * A5.se) > h5; });
  ok(fuera5.length === 0, `«A un paso»: sube a ${p5.d.toFixed(0)} m y caben todos los sitios, estaciones incluidas`, fuera5.map((s) => s.id));
}
let SVG;
{
  const t0 = performance.now();
  SVG = F.svgMaqueta(dec, {});
  const ms = performance.now() - t0;
  ok(SVG.n > 2000 && SVG.svg.length < 1500000 && /<image /.test(SVG.svg) && /pb-cl|pb-cr|pb-ct/.test(SVG.svg) && /pb-jardin/.test(SVG.svg) && /pb-aguja/.test(SVG.svg),
    `plan B: SVG de ${SVG.n} edificios del núcleo en ${SVG.bandas} bandas, ${Math.round(SVG.svg.length / 1024)} KB de texto, ${ms.toFixed(0)} ms en Node; con suelo, sus dos edificios, el jardín y la torre`);
  const nu = ESC.nucleo;
  const eds = dec.edificios.filter((e) => e.c[0] > nu.x0 && e.c[0] < nu.x1 && e.c[1] > nu.z0 && e.c[1] < nu.z1);
  const t1 = performance.now();
  const d1 = F.sombras2D(eds, SVG.P, 23, 180, SVG.X, SVG.Y), d2 = F.sombras2D(eds, SVG.P, 1, 240, SVG.X, SVG.Y);
  ok(d1.length > 10000 && (d1.match(/M/g) || []).length === eds.length && d2 === '', `sombras 2D: ${eds.length} envolventes (${Math.round(d1.length / 1024)} KB, ${(performance.now() - t1).toFixed(0)} ms); con el sol bajo el horizonte, ninguna`);
  const P = SVG.P;
  const u0 = P.u(0, 100), u1 = P.u(100, 100);
  ok(u1 > u0 && P.prof(0, -100) > P.prof(0, 100), 'axonometría desde el sur-suroeste: el este a la derecha, el norte al fondo');
  const h = F.envolvente([[0, 0], [2, 0], [2, 2], [0, 2], [1, 1]]);
  ok(h.length === 4 && F.dentroConvexo(h, 1, 1, 0) && !F.dentroConvexo(h, 3, 1, 0), 'envolvente convexa y prueba de dentro');
  const t = F.textosSitio(SIT.sitios.find((s) => s.id === 'catedral'));
  ok(t.nombre === 'Catedral de San Salvador' && /^Altamirano 3 min · San Isidoro 3 min a pie$/.test(t.linea), `rótulo de un sitio: «${t.nombre} — ${t.linea}»`);
}

/* ---------- 2. datos ---------- */
console.log('\n2. Datos (contratos del ENCARGO)');
{
  const c = CAS;
  const okCasa = (k) => ['lat', 'lon', 'cota', 'catastro', 'fuente'].every((x) => c[k][x] !== undefined) && /Catastro/.test(c[k].fuente);
  ok(okCasa('altamirano') && okCasa('san-isidoro'), 'mundo-casas.json: { altamirano, "san-isidoro" } con lat, lon, cota, catastro y fuente');
  ok(c.altamirano.catastro === '9650002TP6095S' && c['san-isidoro'].catastro === '9750309TP6095S' && c.altamirano.portal_a_lindero_m < 1.5 && c['san-isidoro'].portal_a_lindero_m < 1.5,
    `parcelas 9650002TP6095S y 9750309TP6095S; portal a ${c.altamirano.portal_a_lindero_m} y ${c['san-isidoro'].portal_a_lindero_m} m de su lindero`);
  ok(c.altamirano.partida.a_metros_del_portal < 8 && c['san-isidoro'].partida.a_metros_del_portal < 20 && c.entre_portales_linea_recta_m > 200 && c.entre_portales_linea_recta_m < 250,
    `las coordenadas de DATOS a ${c.altamirano.partida.a_metros_del_portal} y ${c['san-isidoro'].partida.a_metros_del_portal} m; ${c.entre_portales_linea_recta_m} m entre portales en línea recta`);
  ok(c['san-isidoro'].sin_edificar && c['san-isidoro'].sin_edificar.m2 > 150, `el jardín de San Isidoro: ${c['san-isidoro'].sin_edificar.m2} m² sin edificar en su parcela`);
  const s = SIT;
  const nombres = s.apartamentos.map((a) => a.nombres.join('/'));
  ok(nombres.join(' · ') === 'Porlier/Cimadevilla · El Paraguas/El Sol · El Riego/Trascorrales · Feijoo · El Fontán', 'apartamentos en el orden de la tabla (2.1 … 2.5)', nombres);
  ok(s.apartamentos.every((a) => a.desde === 'altamirano' && Number.isInteger(a.min) && a.min >= 1 && a.m > 0 && a.sitios.length && a.sitios.every((x) => /^(way|node|relation)\/\d+$/.test(x.osm) && isFinite(x.lat) && isFinite(x.lon) && x.min >= 1)),
    'cada apartamento: id, nombres, sitios {nombre, lat, lon, osm}, desde, min y m');
  const ids = ['catedral', 'teatro-campoamor', 'bulevar-sidra', 'parque-san-francisco', 'mercado-fontan', 'calle-uria', 'estacion-tren', 'estacion-autobus'];
  ok(ids.every((id) => s.sitios.some((x) => x.id === id)) && s.sitios.filter((x) => x.tipo === 'aparcamiento').length >= 4,
    `sitios de «A un paso»: los ocho pedidos y ${s.sitios.filter((x) => x.tipo === 'aparcamiento').length} aparcamientos públicos`);
  ok(s.sitios.every((x) => ['altamirano', 'san-isidoro'].every((k) => x.desde[k] && Number.isInteger(x.desde[k].min) && x.desde[k].min >= 1 && x.desde[k].m > 0 && x.desde[k].m >= x.detalle[k].linea_recta_m * 0.95)),
    'cada sitio: desde { altamirano: {min, m}, "san-isidoro": {min, m} }, y nunca menos que la línea recta');
  const vel = s.sitios.flatMap((x) => ['altamirano', 'san-isidoro'].map((k) => x.detalle[k].m_exactos / (x.desde[k].min * 60)));
  ok(vel.every((v) => v > 0.8 && v < 1.9), `velocidades a pie coherentes (${Math.min(...vel).toFixed(2)}–${Math.max(...vel).toFixed(2)} m/s con los minutos redondeados)`);
  ok(s.entre_edificios.min === 4 && s.entre_edificios.m === 280 && s.entre_edificios.ruta.length > 4, `entre los dos edificios: ${s.entre_edificios.min} min · ${s.entre_edificios.m} m (${s.entre_edificios.m_exactos} m), con su ruta`);
  ok(/OpenStreetMap/.test(s.fuentes) && /OSRM/.test(s.fuentes) && /ODbL/.test(s.licencias), 'fuentes y licencias (OSM ODbL, OSRM)');
  const e = ESC;
  ok(e.relieve.nx * e.relieve.nz === e.relieve.dm.length && e.arboles.length % 4 === 0 && e.vista0 && e.nucleo && e.torre && e.jardin && Object.keys(e.resaltar).length >= 3,
    `mundo-escena.json: relieve ${e.relieve.nx}×${e.relieve.nz}, ${e.arboles.length / 4} árboles, torre, jardín, vista0, núcleo y ${Object.keys(e.resaltar).length} sitios con edificio que se resalta`);
  const imgs = fs.readdirSync(path.join(RAIZ, 'img/mundo')).sort();
  const esperadas = ['poster-1080x1920.webp', 'poster-1280x720.webp', 'poster-1920x1080.webp', 'poster-720x1280.webp', 'suelo-1024.webp', 'suelo-2048.webp'];
  ok(JSON.stringify(imgs) === JSON.stringify(esperadas), 'img/mundo: los cuatro pósteres y los dos planos, nada de más', imgs);
  const pesos = { escena: kb('data/mundo-escena.json'), sitios: kb('data/mundo-sitios.json'), casas: kb('data/mundo-casas.json'), poster: kb('img/mundo/poster-1920x1080.webp'), posterMovil: kb('img/mundo/poster-720x1280.webp'), suelo: kb('img/mundo/suelo-2048.webp'), sueloMovil: kb('img/mundo/suelo-1024.webp'), three: kb('vendor/three-0.160.0.module.min.js'), mundo: kb('js/mundo.js'), escenaJs: kb('js/mundo/escena.js') };
  ok(pesos.poster < 120 && pesos.posterMovil < 60 && pesos.escena < 900, 'pesos: ' + Object.entries(pesos).map(([k, v]) => `${k} ${v} KB`).join(' · '));
}

/* ---------- 3. geometrías con Three.js (sin pintar) ---------- */
console.log('\n3. Geometrías del 3D con Three.js en Node (no se pinta nada)');
{
  const E3 = await import(pathToFileURL(path.join(RAIZ, 'js/mundo/escena.js')).href);
  const THREE = await import(pathToFileURL(path.join(RAIZ, 'vendor/three-0.160.0.module.min.js')).href);
  const revisa = (g, nombre) => {
    const p = g.attributes.position.array, n = g.attributes.position.count, ix = g.index ? g.index.array : null;
    const nan = p.some((v) => !Number.isFinite(v)) || (g.attributes.normal && g.attributes.normal.array.some((v) => !Number.isFinite(v)));
    const fuera = ix ? ix.some((i) => i >= n) : false;
    const tri = ix ? ix.length / 3 : n / 3;
    ok(!nan && !fuera && tri > 0, `${nombre}: ${Math.round(tri).toLocaleString('es-ES')} triángulos, ${n.toLocaleString('es-ES')} vértices, sin NaN ni índices fuera`);
    return tri;
  };
  const normales = dec.edificios.filter((e) => e.f !== 1 && e.f !== 2);
  const t0 = performance.now();
  const gC = E3.geometriaEdificios(normales);
  const msC = performance.now() - t0;
  let tri = revisa(gC, `la ciudad (${normales.length} edificios, ${msC.toFixed(0)} ms)`);
  {
    // tejados hacia arriba y muros hacia fuera: la normal geométrica de cada triángulo coincide con la guardada
    const p = gC.attributes.position.array, nn = gC.attributes.normal.array, ix = gC.index.array;
    let malos = 0, vistos = 0;
    for (let t = 0; t < ix.length; t += 3 * 37) {
      const a = ix[t], b = ix[t + 1], c = ix[t + 2];
      const ux = p[b * 3] - p[a * 3], uy = p[b * 3 + 1] - p[a * 3 + 1], uz = p[b * 3 + 2] - p[a * 3 + 2];
      const vx = p[c * 3] - p[a * 3], vy = p[c * 3 + 1] - p[a * 3 + 1], vz = p[c * 3 + 2] - p[a * 3 + 2];
      const gx = uy * vz - uz * vy, gy = uz * vx - ux * vz, gz = ux * vy - uy * vx, L = Math.hypot(gx, gy, gz);
      if (L < 1e-6) continue;
      vistos++;
      if ((gx * nn[a * 3] + gy * nn[a * 3 + 1] + gz * nn[a * 3 + 2]) / L < 0.5) malos++;
    }
    ok(malos === 0, `caras bien orientadas (${vistos} triángulos muestreados: tejados arriba, muros hacia fuera)`, malos);
  }
  const cli = ['altamirano', 'san-isidoro'].map((id, i) => E3.geometriaEdificios(dec.edificios.filter((e) => e.f === i + 1)));
  cli.forEach((g, i) => { tri += revisa(g, i ? 'San Isidoro 10' : 'Altamirano 13'); });
  const [gT, gA] = E3.geometriaTorre(ESC.torre);
  tri += revisa(gT, 'la torre de la Catedral') + revisa(gA, 'su aguja');
  gA.computeBoundingBox();
  ok(Math.abs(gA.boundingBox.max.y - ESC.torre.punta) < 0.01, `la aguja llega a ${ESC.torre.punta} m (80 m sobre su base)`);
  const gS = E3.geometriaSuelo(dec); tri += revisa(gS, 'el relieve (10 m)');
  const gK = E3.geometriaCanto(dec, ESC.relieve.min - 14); tri += revisa(gK, 'el canto del bloque');
  const gJ = E3.geometriaPlana(ESC.jardin.anillo, ESC.jardin.y); tri += revisa(gJ, 'el jardín de San Isidoro');
  const lin = SIT.entre_edificios.ruta.map((q) => F.aLocalCon(ESC.origen)(q[0], q[1]));
  revisa(E3.geometriaCinta(lin, 3, dec.alturaEn, 0.35), 'la cinta de la ruta entre los dos portales');
  const todosCli = dec.edificios.filter((e) => e.f === 1 || e.f === 2);
  const cerca = dec.edificios.filter((e) => todosCli.some((c) => Math.abs(c.c[0] - e.c[0]) < 45 && Math.abs(c.c[1] - e.c[1]) < 45));
  const vs = E3.ventanas(todosCli, cerca);
  ok(vs.length > 12 && vs.length < 160 && vs.every((v) => [v.x, v.y, v.z, v.ang].every(Number.isFinite)), `${vs.length} ventanas para la noche en sus fachadas a la calle (sin medianeras)`);
  const arb = ESC.arboles.length / 4;
  tri += arb * (80 + 10);
  ok(tri < 450000, `presupuesto: ~${Math.round(tri / 1000)}k triángulos en escritorio (ciudad ${Math.round(gC.index.count / 3000)}k, ${arb} árboles de 80 triángulos y su palito); en el móvil (árboles de 20) ~${Math.round((tri - arb * 60) / 1000)}k`);
  const llamadas = 1 + 2 + 2 + 1 + 1 + 1 + 2 + 1 + 2;
  ok(llamadas <= 16, `~${llamadas} llamadas de dibujo (+ las mismas en el mapa de sombras, sin el suelo ni el canto)`);
  void THREE;
}

/* ---------- 4. navegador sin WebGL ---------- */
if (args.includes('--sin-navegador')) {
  console.log(`\n${bien} bien, ${mal} mal (sin navegador)`);
  process.exit(mal ? 1 : 0);
}
console.log('\n4. Navegador sin WebGL (plan B, rótulos, eventos)');
try {
  const otros = execSync('powershell -NoProfile -Command "(Get-CimInstance Win32_Process -Filter \\"Name=\'chrome-headless-shell.exe\'\\" | Measure-Object).Count"').toString().trim();
  if (+otros > 0 && !args.includes('--aunque-haya-otra')) { console.log(`  Hay ${otros} procesos chrome-headless-shell en marcha (otra prueba): me niego. Repite cuando acabe.`); process.exit(2); }
} catch (e) { /* sin PowerShell: sigue */ }
const require = createRequire(import.meta.url);
let pw;
for (const d of [RAIZ, path.join(RAIZ, '..', 'apartamentos-turisticos-llanes-web'), path.join(RAIZ, '..', 'plantillas-negocios-web')]) {
  try { pw = createRequire(path.join(d, 'x.js'))('playwright'); break; } catch (e) { /* siguiente */ }
}
if (!pw) { try { pw = require('playwright'); } catch (e) { console.log('  Sin Playwright: no se prueba el navegador'); process.exit(mal ? 1 : 0); } }
const TIPOS = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.webp': 'image/webp', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.woff2': 'font/woff2' };
const servidor = http.createServer((q, r) => {
  const u = decodeURIComponent(new URL(q.url, 'http://x').pathname), f = path.join(RAIZ, u.endsWith('/') ? u + 'index.html' : u);
  if (!f.startsWith(RAIZ) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { r.writeHead(404); r.end('no'); return; }
  r.writeHead(200, { 'Content-Type': TIPOS[path.extname(f)] || 'application/octet-stream', 'Cache-Control': 'no-store' });
  fs.createReadStream(f).pipe(r);
});
await new Promise((ok2) => servidor.listen(PUERTO, ok2));
const navegador = await pw.chromium.launch({ args: ['--disable-3d-apis', '--disable-gpu'] });
try {
  const BASE = `http://localhost:${PUERTO}/scripts/mundo-prueba.html`;
  for (const [nombre, vp, movil] of [['escritorio 1280×800', { width: 1280, height: 800 }, false], ['móvil 390×844', { width: 390, height: 844 }, true]]) {
    console.log(`  · ${nombre}`);
    const ctx = await navegador.newContext({ viewport: vp, deviceScaleFactor: 1, reducedMotion: 'no-preference', isMobile: movil, hasTouch: movil });
    const page = await ctx.newPage();
    const errores = [];
    page.on('pageerror', (e) => errores.push(e.message));
    page.on('console', (m) => { if (m.type() === 'error') errores.push(m.text()); });
    page.on('response', (r) => { if (r.status() >= 400) errores.push(r.status() + ' ' + r.url()); });
    const pedidos = [];
    page.on('request', (r) => pedidos.push(r.url()));
    await page.goto(BASE + '?fecha=2026-12-01&hora=13:00', { waitUntil: 'load' });
    await page.waitForFunction(() => document.querySelector('#mundo.mundo--planb-listo .pb-svg'), null, { timeout: 15000 });
    const r0 = await page.evaluate(() => {
      const el = document.querySelector('#mundo'), svg = el.querySelector('.pb-svg');
      return { vista: el.dataset.vista, motivo: el.dataset.motivo, poster: !!el.querySelector('.mundo-poster img'), lienzos: el.querySelectorAll('canvas').length,
        paths: svg.querySelectorAll('path').length, sombra: svg.querySelector('.pb-sombra').getAttribute('d').length, nota: el.querySelector('.mundo-nota').textContent,
        rot: [...el.querySelectorAll('.mundo-rotulo.es-visto b')].map((b) => b.textContent), t: window.__tiempoPlanB };
    });
    ok(r0.vista === 'plano' && r0.motivo === 'navegador-automatizado' && r0.poster && r0.lienzos === 0 && r0.paths > 500,
      `plan B montado sin lienzo (data-vista=${r0.vista}, motivo ${r0.motivo}); póster y ${r0.paths} trazados`, r0);
    ok(!pedidos.some((u) => /vendor\/three|mundo\/escena\.js/.test(u)), 'no pide Three.js ni la escena 3D');
    ok(r0.sombra > 10000 && /^Oviedo, 13:00 · sol a 2\d° por el sur/.test(r0.nota), `sombras del sol de las 13:00 (${Math.round(r0.sombra / 1024)} KB) y la nota «${r0.nota}»`);
    ok(r0.rot.join() === 'Catedral', `en la portada, solo el rótulo de la Catedral (${r0.rot.join(', ')})`);
    const en = async (s) => {
      await page.evaluate((x) => document.dispatchEvent(new CustomEvent('antiguo:recorrido', { detail: { s: x }, bubbles: true })), s);
      await page.waitForTimeout(80);
      await page.waitForFunction(() => { const e = window.Antiguo.mundo.ultimo.estado(); return Math.abs(e.sCam - e.s) < 0.002; }, null, { timeout: 8000 });
      await page.waitForTimeout(60);
      return page.evaluate(() => ({ rot: [...document.querySelectorAll('#mundo .mundo-rotulo.es-visto')].map((r) => r.querySelector('b').textContent), rutas: document.querySelectorAll('#mundo .pb-ruta').length,
        lam: getComputedStyle(document.querySelector('.mundo-planb__lamina')).transform }));
    };
    const r1 = await en(1);
    ok(r1.rot.includes('4 min a pie') && r1.rot.includes('Altamirano 13') && r1.rot.includes('San Isidoro 10') && r1.rutas === 1, `parada 1: sus dos casas y «4 min a pie», con la ruta dibujada (${r1.rot.join(', ')})`, r1);
    const r21 = await en(2.1);
    ok(r21.rot.includes('Plaza Porlier') && r21.rot.includes('Calle Cimadevilla') && r21.rutas === 2, `parada 2.1: Plaza Porlier y Calle Cimadevilla con sus rutas (${r21.rot.join(', ')})`, r21);
    const r24 = await en(2.4);
    ok(r24.rot.includes('Plaza Feijoo') && !r24.rot.includes('Plaza Porlier'), `parada 2.4: Plaza Feijoo (${r24.rot.join(', ')})`);
    const r3 = await en(3);
    ok(r3.rot.includes('El jardín'), `parada 3: el jardín de San Isidoro (${r3.rot.join(', ')})`);
    const r5 = await en(5);
    await page.evaluate(() => document.dispatchEvent(new CustomEvent('antiguo:sitio', { detail: { id: 'estacion-tren' }, bubbles: true })));
    await page.waitForTimeout(700);
    const r5b = await page.evaluate(() => ({ rot: [...document.querySelectorAll('#mundo .mundo-rotulo.es-visto')].map((r) => r.textContent), anillo: !!document.querySelector('#mundo .pb-anillo'), rutas: document.querySelectorAll('#mundo .pb-ruta').length,
      dentro: (() => { const r = [...document.querySelectorAll('#mundo .mundo-rotulo.es-visto')].find((x) => /tren/.test(x.textContent)); if (!r) return false; const b = r.querySelector('.mundo-rotulo__caja').getBoundingClientRect(); return (b.left >= 0 && b.right <= innerWidth && b.top >= 0 && b.bottom <= innerHeight) || [b.left, b.right, b.top, b.bottom, r.style.transform, r.style.getPropertyValue('--desvio')].join(' '); })() }));
    ok(r5b.rot.some((t) => /Estación de tren.*Altamirano 14 min · San Isidoro 17 min a pie/.test(t)) && r5b.anillo && r5b.rutas === 2 && r5b.dentro === true,
      `parada 5 + antiguo:sitio: «${(r5b.rot.find((t) => /tren/.test(t)) || '').trim()}», con anillo, dos rutas y el rótulo dentro de la pantalla`, r5b);
    void r5;
    await page.evaluate(() => document.dispatchEvent(new CustomEvent('antiguo:sitio', { detail: { id: null }, bubbles: true })));
    await page.waitForTimeout(80);
    ok(await page.evaluate(() => !document.querySelector('#mundo .pb-anillo') && !document.querySelector('#mundo .pb-ruta')), 'antiguo:sitio { id: null } lo quita');
    // tocar un edificio suyo → antiguo:edificio
    await en(1);
    const clic = await page.evaluate(() => {
      const est = window.Antiguo.mundo.ultimo; const p = est._proyectarCasa('altamirano');
      return p;
    });
    await page.evaluate(() => { window.__edificio = []; document.addEventListener('antiguo:edificio', (e) => window.__edificio.push(e.detail.id)); });
    await page.mouse.click(clic[0], clic[1]);
    await page.mouse.click(5, vp.height - 5);
    ok((await page.evaluate(() => window.__edificio)).join() === 'altamirano', `tocar Altamirano en la maqueta emite antiguo:edificio { id: "altamirano" } (y tocar lejos, nada)`, await page.evaluate(() => window.__edificio));
    // de noche: sin sombras del sol; la nota dice noche
    const noche = await page.evaluate(async () => {
      const u = new URL(location.href); u.searchParams.set('hora', '23:30');
      return u.href;
    });
    await page.goto(noche, { waitUntil: 'load' });
    await page.waitForFunction(() => document.querySelector('#mundo.mundo--planb-listo .pb-svg'), null, { timeout: 15000 });
    const rn = await page.evaluate(() => ({ nota: document.querySelector('#mundo .mundo-nota').textContent, sombraOp: getComputedStyle(document.querySelector('.pb-svg')).getPropertyValue('--pb-sombra').trim(), luces: document.querySelectorAll('#mundo .pb-luz').length, noche: document.querySelector('#mundo').classList.contains('mundo--noche') }));
    ok(/23:30 · noche/.test(rn.nota) && rn.luces === 2 && rn.noche, `de noche (23:30): «${rn.nota}», sus dos edificios con luz`, rn);
    // sin desborde
    const sw = await page.evaluate(() => [document.documentElement.scrollWidth, innerWidth]);
    ok(sw[0] <= sw[1], 'sin scroll horizontal', sw);
    // destruir() repone el respaldo
    const des = await page.evaluate(() => { window.Antiguo.mundo.ultimo.destruir(); const el = document.querySelector('#mundo'); return { resp: !!el.querySelector('.mundo__respaldo'), vista: el.dataset.vista || null, hijos: el.children.length }; });
    ok(des.resp && des.vista === null && des.hijos === 1, 'destruir() repone el respaldo de la Web y quita data-vista', des);
    ok(errores.length === 0, 'sin errores ni 404', errores);
    await ctx.close();
  }
  // movimiento reducido y Sobria; y ?mundo=3d sin WebGL → vuelve al plano sin errores
  {
    const ctx = await navegador.newContext({ viewport: { width: 1280, height: 800 }, deviceScaleFactor: 1, reducedMotion: 'reduce' });
    const page = await ctx.newPage(); const errores = [];
    page.on('pageerror', (e) => errores.push(e.message)); page.on('console', (m) => { if (m.type() === 'error') errores.push(m.text()); });
    await page.goto(BASE + '?fecha=2026-12-01&hora=10:00&densidad=sobria', { waitUntil: 'load' });
    await page.waitForFunction(() => document.querySelector('#mundo.mundo--planb-listo .pb-svg'), null, { timeout: 15000 });
    const a = await page.evaluate(() => getComputedStyle(document.querySelector('.mundo-planb__lamina')).transform);
    await page.evaluate(() => document.dispatchEvent(new CustomEvent('antiguo:recorrido', { detail: { s: 2.1 }, bubbles: true })));
    await page.waitForTimeout(200);
    const b = await page.evaluate(() => ({ t: getComputedStyle(document.querySelector('.mundo-planb__lamina')).transform, rot: [...document.querySelectorAll('#mundo .mundo-rotulo.es-visto b')].map((x) => x.textContent) }));
    ok(a === b.t && !b.rot.includes('Plaza Porlier'), 'con movimiento reducido el plano se queda quieto; con Sobria no salen los rótulos de las plazas', { a, b });
    await page.goto(BASE + '?fecha=2026-12-01&mundo=3d', { waitUntil: 'load' });
    await page.waitForFunction(() => document.querySelector('#mundo.mundo--planb-listo .pb-svg'), null, { timeout: 15000 });
    const c = await page.evaluate(() => ({ vista: document.querySelector('#mundo').dataset.vista, motivo: document.querySelector('#mundo').dataset.motivo }));
    ok(c.vista === 'plano' && c.motivo === 'sin-webgl' && errores.length === 0, `?mundo=3d en un navegador sin WebGL: vuelve al plano (motivo ${c.motivo}) sin errores`, { c, errores });
    await ctx.close();
  }
} finally {
  await navegador.close();
  servidor.close();
}
console.log(`\n${bien} bien, ${mal} mal`);
process.exit(mal ? 1 : 0);

/* ------------------------------------------------------------------
   Apartantiguo · mundo.js · «El Antiguo en maqueta» (agente Mundo 3D)
   window.Antiguo.mundo.montar(el, { movimiento, densidad, webgl, ligera }) → { destruir(), listo, vista() }

   El casco antiguo de Oviedo como maqueta blanca de arquitecto: los edificios reales del Catastro (huella y plantas),
   el relieve del MDT05, calles y plazas un punto más oscuras, árboles de OSM como bolitas y la base cortada como un
   bloque. Sus dos edificios (Altamirano 13 y San Isidoro 10) van en su verde. El sol y la luna son los de ahora
   (Antiguo.ahora(), que admite ?fecha= y ?hora=): echan las sombras y, de noche, se encienden sus ventanas.
   La cámara va sobre un raíl de paradas que mueve el scroll (antiguo:recorrido { s }); vuela por encima, como quien
   mira una maqueta. Al cargar, la ciudad se levanta de su plano (≤ 1,6 s, de sus dos casas hacia fuera).

   Este fichero (sin Three.js): carga de datos, sol y luna, raíl, rótulos HTML proyectados, gesto (la maqueta se
   inclina), toque en sus edificios, y el PLAN B: la misma maqueta en axonometría SVG, generada aquí desde los mismos
   datos, con las sombras del sol de ahora calculadas en 2D; quieta con movimiento reducido. El póster de la portada
   (img/mundo/poster-*.webp, el plano en la misma axonometría) se pinta antes que nada.
   El 3D está en js/mundo/escena.js (Three.js 0.160.0, vendor/), pedido con import() solo si el aparato pasa la prueba.
   El HTML que trae `el` es el respaldo de la Web: se guarda y se repone al destruir.
   Parámetros: ?fps · ?ligera · ?sin-webgl / ?sin-3d · ?mundo=3d (fuerza el 3D en un navegador automatizado; pruebas).
   Datos: data/mundo-escena.json, data/mundo-sitios.json, data/mundo-casas.json (scripts/mundo-*.py). Ver MUNDO.md.
   ------------------------------------------------------------------ */
(function () {
  'use strict';
  var W = typeof window !== 'undefined' ? window : globalThis;
  var A = (W.Antiguo = W.Antiguo || {});
  if (A.mundo && A.mundo.montar) return;

  var DOC = typeof document !== 'undefined' ? document : null;
  var SCRIPT = (DOC && DOC.currentScript && DOC.currentScript.src) || '';
  var RAIZ = SCRIPT ? new URL('../', SCRIPT).href : (W.location ? new URL('./', W.location.href).href : './');
  var VER = SCRIPT.indexOf('?') > 0 ? SCRIPT.slice(SCRIPT.indexOf('?')) : '';
  var RAD = Math.PI / 180;
  var NS = 'http://www.w3.org/2000/svg';

  /* ================= utilidades ================= */
  var lim = function (v, a, b) { return Math.max(a, Math.min(b, v)); };
  var lerp = function (a, b, t) { return a + (b - a) * t; };
  var suave = function (a, b, x) { var t = lim((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
  var suavisimo = function (t) { t = lim(t, 0, 1); return t * t * t * (t * (t * 6 - 15) + 10); };
  var esc = function (s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); };
  var hexRGB = function (h) { h = String(h).trim(); if (h[0] === '#' && h.length === 4) h = '#' + h[1] + h[1] + h[2] + h[2] + h[3] + h[3]; return [1, 3, 5].map(function (i) { return parseInt(h.slice(i, i + 2), 16) / 255; }); };
  var rgbHex = function (c) { return '#' + c.map(function (v) { return ('0' + Math.round(lim(v, 0, 1) * 255).toString(16)).slice(-2); }).join(''); };
  var mezcla = function (a, b, t) { return a.map(function (v, i) { return v + (b[i] - v) * t; }); };
  var angDif = function (a, b) { return ((b - a + 540) % 360) - 180; };

  /* ================= el sol y la luna (fórmulas de SunCalc, V. Agafonkin, BSD-2) ================= */
  var eps = RAD * 23.4397;
  var dias = function (d) { return d.valueOf() / 864e5 - 0.5 + 2440588 - 2451545; };
  var ar = function (l, b) { return Math.atan2(Math.sin(l) * Math.cos(eps) - Math.tan(b) * Math.sin(eps), Math.cos(l)); };
  var dc = function (l, b) { return Math.asin(Math.sin(b) * Math.cos(eps) + Math.cos(b) * Math.sin(eps) * Math.sin(l)); };
  var sideral = function (d, lw) { return RAD * (280.16 + 360.9856235 * d) - lw; };
  var acimutH = function (H, phi, dec) { return Math.atan2(Math.sin(H), Math.cos(H) * Math.sin(phi) - Math.tan(dec) * Math.cos(phi)); };
  var alturaH = function (H, phi, dec) { return Math.asin(Math.sin(phi) * Math.sin(dec) + Math.cos(phi) * Math.cos(dec) * Math.cos(H)); };
  function solCoord(d) {
    var M = RAD * (357.5291 + 0.98560028 * d);
    var L = M + RAD * (1.9148 * Math.sin(M) + 0.02 * Math.sin(2 * M) + 0.0003 * Math.sin(3 * M)) + RAD * 102.9372 + Math.PI;
    return { dec: dc(L, 0), ra: ar(L, 0) };
  }
  /** Sol: { az (grados desde el norte, sentido horario), alt (grados) } */
  function sol(fecha, lat, lon) {
    var lw = RAD * -lon, phi = RAD * lat, d = dias(fecha), c = solCoord(d), H = sideral(d, lw) - c.ra;
    var alt = alturaH(H, phi, c.dec) / RAD;
    // refracción (Bennett) para alturas por encima de −1°
    if (alt > -1) alt += 1.02 / Math.tan(RAD * (alt + 10.3 / (alt + 5.11))) / 60;
    return { az: (acimutH(H, phi, c.dec) / RAD + 180 + 360) % 360, alt: alt };
  }
  /** Luna: { az, alt, fraccion (0–1 iluminada), fase (0 nueva … 0,5 llena … 1) } */
  function luna(fecha, lat, lon) {
    var lw = RAD * -lon, phi = RAD * lat, d = dias(fecha);
    var L = RAD * (218.316 + 13.176396 * d), M = RAD * (134.963 + 13.064993 * d), F = RAD * (93.272 + 13.22935 * d);
    var l = L + RAD * 6.289 * Math.sin(M), b = RAD * 5.128 * Math.sin(F), dist = 385001 - 20905 * Math.cos(M);
    var c = { ra: ar(l, b), dec: dc(l, b) }, H = sideral(d, lw) - c.ra, s = solCoord(d), sd = 149598000;
    var fi = Math.acos(Math.sin(s.dec) * Math.sin(c.dec) + Math.cos(s.dec) * Math.cos(c.dec) * Math.cos(s.ra - c.ra));
    var inc = Math.atan2(sd * Math.sin(fi), dist - sd * Math.cos(fi));
    var ang = Math.atan2(Math.cos(s.dec) * Math.sin(s.ra - c.ra), Math.sin(s.dec) * Math.cos(c.dec) - Math.cos(s.dec) * Math.sin(c.dec) * Math.cos(s.ra - c.ra));
    return { az: (acimutH(H, phi, c.dec) / RAD + 180 + 360) % 360, alt: alturaH(H, phi, c.dec) / RAD,
      fraccion: (1 + Math.cos(inc)) / 2, fase: 0.5 + 0.5 * inc * (ang < 0 ? -1 : 1) / Math.PI };
  }

  /* ================= la luz según la altura del sol (la comparten 3D y plan B) =================
     fondo/horizonte: el fondo del hueco (de día, la escayola de la página); sol: color de la luz directa y su
     intensidad i; hc/hs/hi: luz de cielo, de suelo y su intensidad; noche: 0–1 (ventanas y estrellas).
     Intensidades para Three.js sin tone mapping (luces físicas de r160): la escayola al sol no satura. */
  var TABLA = [
    { alt: -18, a: '#0c1422', b: '#1b2840', sol: '#9fb2dc', i: 0, hc: '#4a5a86', hs: '#10131a', hi: 0.95, noche: 1 },
    { alt: -8, a: '#16223a', b: '#33405e', sol: '#9fb2dc', i: 0, hc: '#58668f', hs: '#16171c', hi: 1.0, noche: 0.88 },
    { alt: -2, a: '#3a4870', b: '#b08d84', sol: '#ff9a66', i: 0.35, hc: '#8590b4', hs: '#2a2420', hi: 1.0, noche: 0.4 },
    { alt: 3, a: '#cfd5da', b: '#e9cdb0', sol: '#ffb27a', i: 1.3, hc: '#b6c2d6', hs: '#5a4c3c', hi: 1.05, noche: 0.04 },
    { alt: 10, a: '#e2e6e6', b: '#efe7da', sol: '#ffe0bd', i: 1.7, hc: '#c8d2df', hs: '#6b6250', hi: 1.12, noche: 0 },
    { alt: 25, a: '#e9ecea', b: '#f0efe9', sol: '#fff3e2', i: 1.9, hc: '#d3dce6', hs: '#7a725f', hi: 1.16, noche: 0 },
    { alt: 60, a: '#eceeeb', b: '#f2f2ed', sol: '#fffaf1', i: 2.0, hc: '#d8e0e8', hs: '#7e7763', hi: 1.18, noche: 0 },
  ].map(function (k) { return { alt: k.alt, a: hexRGB(k.a), b: hexRGB(k.b), sol: hexRGB(k.sol), i: k.i, hc: hexRGB(k.hc), hs: hexRGB(k.hs), hi: k.hi, noche: k.noche }; });
  function luz(alt) {
    var i = 0;
    while (i < TABLA.length - 2 && alt > TABLA[i + 1].alt) i++;
    var a = TABLA[i], b = TABLA[i + 1], f = lim((alt - a.alt) / (b.alt - a.alt), 0, 1);
    return { a: mezcla(a.a, b.a, f), b: mezcla(a.b, b.b, f), sol: mezcla(a.sol, b.sol, f), i: lerp(a.i, b.i, f),
      hc: mezcla(a.hc, b.hc, f), hs: mezcla(a.hs, b.hs, f), hi: lerp(a.hi, b.hi, f), noche: lerp(a.noche, b.noche, f) };
  }
  /** Todo lo del cielo de un instante: sol, luna, luz y de dónde viene la luz directa (el sol o, de noche, la luna). */
  function cielo(fecha, lat, lon) {
    var so = sol(fecha, lat, lon), lu = luna(fecha, lat, lon), L = luz(so.alt);
    var deLuna = so.alt < -4 && lu.alt > 3;
    var dirAz = deLuna ? lu.az : so.az, dirAlt = deLuna ? lu.alt : so.alt;
    var directa = deLuna ? 0.1 + 0.35 * lu.fraccion : (so.alt > -1 ? L.i : 0);
    return { sol: so, luna: lu, luz: L, deLuna: deLuna, az: dirAz, alt: dirAlt, directa: directa,
      color: deLuna ? hexRGB('#a9b8de') : L.sol, sombras: directa > 0.08 && dirAlt > 2.5 };
  }
  var RUMBOS = ['norte', 'nordeste', 'este', 'sudeste', 'sur', 'suroeste', 'oeste', 'noroeste'];
  /** «sol a 23° por el sur» / «noche · luna creciente» */
  function fraseCielo(c) {
    if (c.sol.alt > 0.5) return 'sol a ' + Math.round(c.sol.alt) + '° por el ' + RUMBOS[Math.round(c.sol.az / 45) % 8];
    if (c.sol.alt > -6) return 'el sol en el horizonte';
    if (c.luna.alt > 0) return 'noche · luna ' + (c.luna.fraccion > 0.95 ? 'llena' : c.luna.fraccion < 0.05 ? 'nueva' : (c.luna.fase < 0.5 ? 'creciente' : 'menguante'));
    return 'noche cerrada';
  }

  /* ================= los datos ================= */
  /** Decodifica data/mundo-escena.json: edificios [{anillos: [[x, z, …] (Float32), …], y0, y1, f, r}], relieve y altura. */
  function decodificar(esc) {
    var E = esc.edificios, p = E.p, xz = E.xz, k = 0, n = -1, eds = [];
    for (var i = 0; i < p.length; i++) {
      var c = Math.abs(p[i]), r = new Float32Array(c * 2), x = xz[k++], z = xz[k++];
      r[0] = x / 10; r[1] = z / 10;
      for (var j = 1; j < c; j++) { x += xz[k++]; z += xz[k++]; r[j * 2] = x / 10; r[j * 2 + 1] = z / 10; }
      if (p[i] > 0) { n++; eds.push({ i: n, anillos: [r], y0: E.y0[n] / 10, y1: E.y1[n] / 10, f: E.f[n], r: E.r[n] / 99 }); }
      else eds[n].anillos.push(r);
    }
    for (var e = 0; e < eds.length; e++) {
      var a = eds[e].anillos[0], sx = 0, sz = 0, m = a.length / 2, x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9;
      for (var q = 0; q < m; q++) { var X = a[q * 2], Z = a[q * 2 + 1]; sx += X; sz += Z; if (X < x0) x0 = X; if (X > x1) x1 = X; if (Z < z0) z0 = Z; if (Z > z1) z1 = Z; }
      eds[e].c = [sx / m, sz / m]; eds[e].caja = [x0, x1, z0, z1];
    }
    var R = esc.relieve, nx = R.nx, nz = R.nz, h = new Float32Array(nx * nz);
    for (var fz = 0; fz < nz; fz++) { var acc = 0; for (var fx = 0; fx < nx; fx++) { acc += R.dm[fz * nx + fx]; h[fz * nx + fx] = acc / 10; } }
    var cj = esc.caja;
    function alturaEn(x, z) {
      var gx = lim((x - cj.x0) / R.paso, 0, nx - 1.0001), gz = lim((z - cj.z0) / R.paso, 0, nz - 1.0001);
      var ix = Math.floor(gx), iz = Math.floor(gz), fx2 = gx - ix, fz2 = gz - iz, o = iz * nx + ix;
      return lerp(lerp(h[o], h[o + 1], fx2), lerp(h[o + nx], h[o + nx + 1], fx2), fz2);
    }
    var ar0 = esc.arboles, arb = new Float32Array(ar0.length);
    for (var t = 0; t < ar0.length; t++) arb[t] = ar0[t] / 10;
    return { edificios: eds, relieve: h, nx: nx, nz: nz, paso: R.paso, alturaEn: alturaEn, caja: cj, arboles: arb, esc: esc };
  }
  function aLocalCon(origen) {
    return function (lat, lon) { return [(lon - origen.lon) * origen.kx, (origen.lat - lat) * origen.kz]; };
  }

  /* ================= el raíl: una pose por parada =================
     pose = { t: [x, y, z] (lo que se mira), d (distancia), az (rumbo DESDE el que se mira), el (altura en grados) }.
     Paradas: 0 portada · 1 dos casas · 2 Altamirano · 2.1…2.5 los nombres (orden de mundo-sitios.json) · 3 San
     Isidoro · 4 la hoja · 5 A un paso · 6 reservar · 7 llegar. Entre paradas, curva suave (se para en cada una);
     entre las de Altamirano la cámara sube un poco en medio (vuela por encima). Con «Sobria», sin las 2.x. */
  var TAN = Math.tan(15 * RAD);   // medio campo vertical (30°)
  function crearRail(dec, sit, cas) {
    var esc0 = dec.esc, loc = aLocalCon(esc0.origen), V = esc0.vista0;
    var PA = loc(cas.altamirano.lat, cas.altamirano.lon), PS = loc(cas['san-isidoro'].lat, cas['san-isidoro'].lon);
    var torre = esc0.torre.centro, jar = esc0.jardin.centro;
    var mid = [(PA[0] + PS[0]) / 2, (PA[1] + PS[1]) / 2];
    function encuadre(pts, extra) {   // centro y distancia para que quepan los puntos (radio R a ~70 % de medio campo)
      var cx = 0, cz = 0;
      pts.forEach(function (p) { cx += p[0]; cz += p[1]; });
      cx /= pts.length; cz /= pts.length;
      var R = 0;
      pts.forEach(function (p) { R = Math.max(R, Math.hypot(p[0] - cx, p[1] - cz)); });
      return { t: [cx, cz], d: lim((R + (extra || 30)) / (0.72 * TAN), 220, 2600) };
    }
    var K = [
      { s: 0, t: V.t, d: V.d, az: V.az, el: V.el },
      { s: 1, t: [mid[0], mid[1] - 10], d: 430, az: 197, el: 50 },
      { s: 2, t: [PA[0] - 6, PA[1] + 10], d: 170, az: 222, el: 33 },
    ];
    sit.apartamentos.forEach(function (ap, i) {
      var pts = ap.sitios.map(function (s) { return loc(s.lat, s.lon); }).concat([PA]);
      var e = encuadre(pts, 40);
      K.push({ s: +(2 + (i + 1) / 10).toFixed(1), t: e.t, d: lim(e.d, 260, 620), az: 200 + (i % 2 ? -6 : 6), el: 46, sub: true, ap: ap.id });
    });
    K.push({ s: 3, t: [jar[0] + 2, jar[1]], d: 150, az: 206, el: 62 });
    K.push({ s: 4, t: [mid[0], mid[1]], d: 560, az: 200, el: 50 });
    // «A un paso»: sube hasta que quepan todos los sitios (estaciones incluidas) medidos en la vista (u a lo ancho,
    // profundidad × sen(el) a lo alto): se ve la maqueta entera, como un objeto
    var todos = sit.sitios.map(function (s) { return loc(s.lat, s.lon); }).concat([PA, PS]);
    var P5 = axo(200, 54), us = todos.map(function (p) { return P5.u(p[0], p[1]); }), vs = todos.map(function (p) { return P5.prof(p[0], p[1]) * P5.se; });
    var u0 = Math.min.apply(null, us), u1 = Math.max.apply(null, us), v0 = Math.min.apply(null, vs), v1 = Math.max.apply(null, vs);
    var uc = (u0 + u1) / 2, pc = (v0 + v1) / 2 / P5.se, det = P5.rx * P5.hz - P5.rz * P5.hx;
    var t5 = [(uc * P5.hz - P5.rz * pc) / det, (P5.rx * pc - uc * P5.hx) / det];
    K.push({ s: 5, t: t5, d: (Math.max(u1 - u0, v1 - v0) / 2 + 70) / (0.8 * TAN), az: 200, el: 54 });
    K.push({ s: 6, t: [mid[0], mid[1] + 5], d: 660, az: 198, el: 46 });
    K.push({ s: 7, t: [mid[0], mid[1] + 5], d: 700, az: 198, el: 48 });
    K.forEach(function (k) { k.y = dec.alturaEn(k.t[0], k.t[1]); });

    function pose(s, sobria) {
      var L = sobria ? K.filter(function (k) { return !k.sub; }) : K;
      s = lim(s, 0, 7);
      var i = 0;
      while (i < L.length - 2 && s > L[i + 1].s) i++;
      var a = L[i], b = L[i + 1], f = lim((s - a.s) / (b.s - a.s), 0, 1), e = suavisimo(f);
      var vuela = (a.sub || b.sub) || (a.s === 2 && b.sub) ? 0.22 * Math.sin(Math.PI * f) : 0;
      var d = Math.exp(lerp(Math.log(a.d), Math.log(b.d), e)) * (1 + vuela);
      return { t: [lerp(a.t[0], b.t[0], e), lerp(a.y, b.y, e), lerp(a.t[1], b.t[1], e)], d: d,
        az: a.az + angDif(a.az, b.az) * e, el: lerp(a.el, b.el, e) };
    }
    /** La vista quieta (movimiento reducido en el plan B): todo el núcleo. */
    function fija() {
      var n = esc0.nucleo, e = encuadre([[n.x0, n.z0], [n.x1, n.z0], [n.x0, n.z1], [n.x1, n.z1]], 0);
      return { t: [e.t[0], 0, e.t[1]], d: e.d * 0.72, az: V.az, el: V.el };
    }
    return { pose: pose, fija: fija, claves: K, PA: PA, PS: PS, torre: torre, jardin: jar, mid: mid };
  }
  /** Cámara de una pose: posición y punto mirado (x este, y arriba, z sur). */
  function camaraDe(p) {
    var a = p.az * RAD, e = p.el * RAD;
    return { pos: [p.t[0] + p.d * Math.sin(a) * Math.cos(e), p.t[1] + p.d * Math.sin(e), p.t[2] - p.d * Math.cos(a) * Math.cos(e)], mira: p.t };
  }

  /* ================= la axonometría (plan B y póster) =================
     Ortográfica desde el rumbo az y la altura el de vista0. u (derecha) y v (arriba) en metros del plano de la vista. */
  function axo(az, el) {
    var a = az * RAD, e = el * RAD, hx = -Math.sin(a), hz = Math.cos(a), rx = -hz, rz = hx, se = Math.sin(e), ce = Math.cos(e);
    return { hx: hx, hz: hz, rx: rx, rz: rz, se: se, ce: ce,
      u: function (x, z) { return x * rx + z * rz; },
      v: function (x, y, z) { return (x * hx + z * hz) * se + y * ce; },
      prof: function (x, z) { return x * hx + z * hz; } };
  }
  var KS = 2;   // unidades del SVG por metro (0,5 m de resolución)

  /** El SVG del plan B: suelo (el plano), canto del bloque, sombras (se rellenan aparte), edificios del núcleo en bandas
      de profundidad (pintor), sus dos edificios en verde y el jardín. Devuelve { svg (texto), caja, clientes, medidas }. */
  function svgMaqueta(dec, opc) {
    opc = opc || {};
    var esc0 = dec.esc, V = esc0.vista0, P = axo(V.az, V.el), cj = esc0.caja, nu = esc0.nucleo;
    var X = function (x, z) { return Math.round(P.u(x, z) * KS); };
    var Y = function (x, y, z) { return Math.round(-P.v(x, y, z) * KS); };
    // caja del SVG: las esquinas del bloque (arriba y con su canto)
    var BASE = 14, us = [], vs = [];
    [[cj.x0, cj.z0], [cj.x1, cj.z0], [cj.x0, cj.z1], [cj.x1, cj.z1]].forEach(function (c) {
      us.push(X(c[0], c[1])); vs.push(Y(c[0], 60, c[1]), Y(c[0], -BASE, c[1]));
    });
    var vb = [Math.min.apply(null, us) - 20, Math.min.apply(null, vs) - 20, 0, 0];
    vb[2] = Math.max.apply(null, us) + 20 - vb[0]; vb[3] = Math.max.apply(null, vs) + 20 - vb[1];
    // el suelo: la imagen del plano con su transformación afín
    var IW = 1024, IH = Math.round(1024 * (cj.z1 - cj.z0) / (cj.x1 - cj.x0)), sx = (cj.x1 - cj.x0) / IW, sz = (cj.z1 - cj.z0) / IH;
    var m = [KS * P.rx * sx, -KS * P.se * P.hx * sx, KS * P.rz * sz, -KS * P.se * P.hz * sz, KS * (P.rx * cj.x0 + P.rz * cj.z0), -KS * P.se * (P.hx * cj.x0 + P.hz * cj.z0)];
    // el canto del bloque: las dos caras que se ven (normal hacia el que mira)
    var caras = [[[cj.x0, cj.z1], [cj.x1, cj.z1], [0, 1]], [[cj.x0, cj.z0], [cj.x0, cj.z1], [-1, 0]], [[cj.x1, cj.z0], [cj.x1, cj.z1], [1, 0]], [[cj.x0, cj.z0], [cj.x1, cj.z0], [0, -1]]];
    var canto = '';
    caras.forEach(function (c) {
      if (c[2][0] * P.hx + c[2][1] * P.hz >= 0) return;
      var a = c[0], b = c[1], cls = c[2][0] * P.rx + c[2][1] * P.rz < 0 ? 'pb-canto-l' : 'pb-canto-r';
      canto += '<path class="' + cls + '" d="M' + X(a[0], a[1]) + ',' + Y(a[0], 0, a[1]) + 'L' + X(b[0], b[1]) + ',' + Y(b[0], 0, b[1]) + 'L' + X(b[0], b[1]) + ',' + Y(b[0], -BASE, b[1]) + 'L' + X(a[0], a[1]) + ',' + Y(a[0], -BASE, a[1]) + 'Z"/>';
    });
    // los edificios del núcleo, de lejos a cerca, en bandas de 3 m
    var eds = dec.edificios.filter(function (e) { return e.c[0] > nu.x0 && e.c[0] < nu.x1 && e.c[1] > nu.z0 && e.c[1] < nu.z1; });
    eds.sort(function (a, b) { return P.prof(b.c[0], b.c[1]) - P.prof(a.c[0], a.c[1]); });
    var bandas = [], banda = null, ultima = null, cli = { altamirano: [], 'san-isidoro': [] };
    eds.forEach(function (e) {
      var pr = Math.floor(P.prof(e.c[0], e.c[1]) / 3);
      if (pr !== ultima) { banda = { l: '', r: '', t: '', cl: '', cr: '', ct: '' }; bandas.push(banda); ultima = pr; }
      var h = Math.max(2, e.y1 - e.y0 - 0.4), esC = e.f === 1 || e.f === 2, pre = esC ? 'c' : '';
      if (esC) cli[e.f === 1 ? 'altamirano' : 'san-isidoro'].push(e.i);
      e.anillos.forEach(function (r) {
        var n = r.length / 2;
        for (var i = 0; i < n; i++) {
          var j = (i + 1) % n, ax = r[i * 2], az = r[i * 2 + 1], bx = r[j * 2], bz = r[j * 2 + 1];
          var dx = bx - ax, dz = bz - az, L = Math.hypot(dx, dz);
          if (L < 0.05) continue;
          var nx = dz / L, nz = -dx / L;
          if (nx * P.hx + nz * P.hz >= 0) continue;
          var d = 'M' + X(ax, az) + ',' + Y(ax, 0, az) + 'L' + X(bx, bz) + ',' + Y(bx, 0, bz) + 'L' + X(bx, bz) + ',' + Y(bx, h, bz) + 'L' + X(ax, az) + ',' + Y(ax, h, az) + 'Z';
          banda[pre + (nx * P.rx + nz * P.rz < 0 ? 'l' : 'r')] += d;
        }
      });
      var t = '';
      e.anillos.forEach(function (r) {
        var n = r.length / 2;
        t += 'M' + X(r[0], r[1]) + ',' + Y(r[0], h, r[1]);
        for (var i = 1; i < n; i++) t += 'L' + X(r[i * 2], r[i * 2 + 1]) + ',' + Y(r[i * 2], h, r[i * 2 + 1]);
        t += 'Z';
      });
      banda[pre + 't'] += t;
    });
    var cuerpo = '';
    bandas.forEach(function (b) {
      if (b.l) cuerpo += '<path class="pb-l" d="' + b.l + '"/>';
      if (b.r) cuerpo += '<path class="pb-r" d="' + b.r + '"/>';
      if (b.t) cuerpo += '<path class="pb-t" d="' + b.t + '"/>';
      if (b.cl) cuerpo += '<path class="pb-cl" d="' + b.cl + '"/>';
      if (b.cr) cuerpo += '<path class="pb-cr" d="' + b.cr + '"/>';
      if (b.ct) cuerpo += '<path class="pb-ct" d="' + b.ct + '"/>';
    });
    // el jardín de San Isidoro (su parcela, a ras de suelo, bajo los edificios)
    var ja = esc0.jardin.anillo, jd = 'M' + ja.map(function (q) { return X(q[0], q[1]) + ',' + Y(q[0], 0.1, q[1]); }).join('L') + 'Z';
    // la torre de la Catedral (prisma y aguja), dibujada en su banda: va al final del núcleo si está dentro
    var tr = esc0.torre, th = tr.y1 - tr.y0, tp = tr.punta - tr.y0, tc = tr.centro, torre = '';
    (function () {
      var r = tr.anillo, n = r.length, l = '', rr = '', t = 'M';
      for (var i = 0; i < n; i++) {
        var j = (i + 1) % n, a = r[i], b = r[j], dx = b[0] - a[0], dz = b[1] - a[1], L = Math.hypot(dx, dz);
        if (L < 0.05) continue;
        var nx = dz / L, nz = -dx / L;
        if (nx * P.hx + nz * P.hz < 0) {
          var d = 'M' + X(a[0], a[1]) + ',' + Y(a[0], 0, a[1]) + 'L' + X(b[0], b[1]) + ',' + Y(b[0], 0, b[1]) + 'L' + X(b[0], b[1]) + ',' + Y(b[0], th, b[1]) + 'L' + X(a[0], a[1]) + ',' + Y(a[0], th, a[1]) + 'Z';
          if (nx * P.rx + nz * P.rz < 0) l += d; else rr += d;
        }
        t += (i ? 'L' : '') + X(a[0], a[1]) + ',' + Y(a[0], th, a[1]);
      }
      // aguja: pirámide desde el contorno del prisma hasta la punta
      var pt = X(tc[0], tc[1]) + ',' + Y(tc[0], tp, tc[1]), ag = '';
      for (var k = 0; k < n; k++) { var a2 = r[k], b2 = r[(k + 1) % n]; ag += 'M' + X(a2[0], a2[1]) + ',' + Y(a2[0], th, a2[1]) + 'L' + X(b2[0], b2[1]) + ',' + Y(b2[0], th, b2[1]) + 'L' + pt + 'Z'; }
      torre = '<path class="pb-l" d="' + l + '"/><path class="pb-r" d="' + rr + '"/><path class="pb-t" d="' + t + 'Z"/><path class="pb-aguja" d="' + ag + '"/>';
    })();
    var svg = '<svg xmlns="' + NS + '" class="pb-svg" viewBox="' + vb.join(' ') + '" width="' + vb[2] + '" height="' + vb[3] + '" aria-hidden="true" focusable="false">' +
      '<g class="pb-base">' + canto + '<image class="pb-suelo" href="' + esc(opc.suelo || 'img/mundo/suelo-1024.webp') + '" width="' + IW + '" height="' + IH + '" preserveAspectRatio="none" transform="matrix(' + m.map(function (v) { return +v.toFixed(5); }).join(' ') + ')"/>' +
      '<path class="pb-jardin" d="' + jd + '"/><path class="pb-sombra" d=""/><g class="pb-rutas"></g></g>' +
      '<g class="pb-edificios">' + cuerpo + torre + '</g>' +
      '<rect class="pb-noche" x="' + vb[0] + '" y="' + vb[1] + '" width="' + vb[2] + '" height="' + vb[3] + '"/>' +
      '<g class="pb-luces"></g><g class="pb-marca"></g></svg>';
    return { svg: svg, vb: vb, P: P, X: X, Y: Y, n: eds.length, bandas: bandas.length, clientes: cli, suelo: { m: m, w: IW, h: IH } };
  }

  /** Envolvente convexa (monótona de Andrew) de puntos [x, z]; sentido antihorario en (x, z). */
  function envolvente(pts) {
    pts = pts.slice().sort(function (a, b) { return a[0] - b[0] || a[1] - b[1]; });
    if (pts.length < 3) return pts;
    var cruz = function (o, a, b) { return (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]); };
    var lo = [], hi = [];
    pts.forEach(function (p) { while (lo.length >= 2 && cruz(lo[lo.length - 2], lo[lo.length - 1], p) <= 0) lo.pop(); lo.push(p); });
    for (var i = pts.length - 1; i >= 0; i--) { var p = pts[i]; while (hi.length >= 2 && cruz(hi[hi.length - 2], hi[hi.length - 1], p) <= 0) hi.pop(); hi.push(p); }
    hi.pop(); lo.pop();
    return lo.concat(hi);
  }
  /** Las sombras en el suelo del plan B: por edificio, la envolvente de su huella y la huella desplazada por la sombra
      de su altura (alt, az de la luz directa). Un solo trazado (las que se pisan se unen, no se oscurecen dos veces). */
  function sombras2D(eds, P, alt, az, X, Y) {
    if (alt < 2.5) return '';
    var k = 1 / Math.tan(alt * RAD), sx = -Math.sin(az * RAD), sz = Math.cos(az * RAD), d = '';
    for (var e = 0; e < eds.length; e++) {
      var E = eds[e], h = Math.max(2, E.y1 - E.y0 - 0.4), L = Math.min(h * k, h * 9), ox = sx * L, oz = sz * L;
      var r = E.anillos[0], n = r.length / 2, pts = [];
      for (var i = 0; i < n; i++) { pts.push([r[i * 2], r[i * 2 + 1]]); pts.push([r[i * 2] + ox, r[i * 2 + 1] + oz]); }
      var hull = envolvente(pts);
      d += 'M' + hull.map(function (q) { return X(q[0], q[1]) + ',' + Y(q[0], 0, q[1]); }).join('L') + 'Z';
    }
    return d;
  }

  /** Tonos del plan B para un cielo: muros de cada lado, tejados, sombra y noche (los colores de la misma tabla). */
  function tonosPlanB(c, P, colores) {
    var L = c.luz, base = hexRGB(colores.escayola), cli = hexRGB(colores.marca);
    var sh = [Math.cos(c.alt * RAD) * Math.sin(c.az * RAD), Math.sin(c.alt * RAD), -Math.cos(c.alt * RAD) * Math.cos(c.az * RAD)];
    var nl = [-P.hx - P.rx, 0, -P.hz - P.rz], nr = [-P.hx + P.rx, 0, -P.hz + P.rz];
    var nn = function (v) { var l = Math.hypot(v[0], v[2]); return [v[0] / l, 0, v[2] / l]; };
    nl = nn(nl); nr = nn(nr);
    var dot = function (n) { return Math.max(0, n[0] * sh[0] + n[1] * sh[1] + n[2] * sh[2]); };
    var amb = 0.55 + 0.1 * (1 - L.noche), dif = c.directa > 0 ? lim(c.directa / 2, 0, 1) * 0.5 : 0;
    var tono = function (b, col) { var x = lim(amb + dif * b, 0, 1.02); return rgbHex(mezcla(mezcla(L.hc, col, 0.82).map(function (v) { return v * 0.92; }), col, x > 1 ? 1 : x).map(function (v) { return v * lim(x + 0.05, 0, 1.05); })); };
    return {
      '--pb-t': tono(dot([0, 1, 0]) + 0.25, base), '--pb-l': tono(dot(nl), base), '--pb-r': tono(dot(nr), base),
      '--pb-ct': tono(dot([0, 1, 0]) + 0.25, cli), '--pb-cl': tono(dot(nl), cli), '--pb-cr': tono(dot(nr), cli),
      '--pb-sombra': String(c.sombras ? (c.deLuna ? 0.18 : 0.26) : 0), '--pb-noche': String(L.noche * 0.62),
      '--mundo-fondo-a': rgbHex(L.a), '--mundo-fondo-b': rgbHex(L.b),
    };
  }

  /* ================= textos de los rótulos ================= */
  var minTxt = function (m) { return m + ' min'; };
  function textosSitio(s) {
    var d = s.desde || {};
    var partes = [];
    if (d.altamirano) partes.push('Altamirano ' + minTxt(d.altamirano.min));
    if (d['san-isidoro']) partes.push('San Isidoro ' + minTxt(d['san-isidoro'].min));
    return { nombre: s.nombre, linea: partes.join(' · ') + ' a pie' };
  }

  /* ================= ¿3D o plano? ================= */
  function hayWebGL2() { try { var c = DOC.createElement('canvas'), g = c.getContext('webgl2'); if (g) { var x = g.getExtension('WEBGL_lose_context'); x && x.loseContext(); } return !!g; } catch (e) { return false; } }
  function sinTarjeta() {
    try {
      var g = DOC.createElement('canvas').getContext('webgl2'), x = g && g.getExtension('WEBGL_debug_renderer_info');
      var r = x ? g.getParameter(x.UNMASKED_RENDERER_WEBGL) : '';
      g && g.getExtension('WEBGL_lose_context') && g.getExtension('WEBGL_lose_context').loseContext();
      return /swiftshader|llvmpipe|software|basic render|microsoft basic/i.test(r);
    } catch (e) { return false; }
  }
  var pedido3d = false, ultimaVista = null;
  function decidir(o) {
    var q = new URLSearchParams(W.location.search);
    var movil = W.matchMedia('(pointer: coarse)').matches || W.innerWidth < 760;
    var forzar = q.get('mundo') === '3d' || (pedido3d && o.webgl !== false);
    if (q.has('sin-3d') || q.has('sin-webgl')) return { modo: 'plano', motivo: 'pedido' };
    if (o.webgl === false) return { modo: 'plano', motivo: 'pedido' };
    if (!forzar && W.navigator.webdriver) return { modo: 'plano', motivo: 'navegador-automatizado' };
    if (!forzar && o.movimiento === false) return { modo: 'plano', motivo: 'movimiento-reducido' };
    if (!forzar && W.navigator.connection && W.navigator.connection.saveData) return { modo: 'plano', motivo: 'ahorro-de-datos' };
    if (!hayWebGL2()) return { modo: 'plano', motivo: 'sin-webgl' };
    if (!forzar && sinTarjeta()) return { modo: 'plano', motivo: 'sin-tarjeta-grafica' };
    if (!forzar && movil && W.navigator.deviceMemory && W.navigator.deviceMemory < 4) return { modo: 'plano', motivo: 'poca-memoria' };
    return { modo: '3d', ligera: !!(o.ligera || q.has('ligera') || movil), movil: movil };
  }

  /* ================= carga ================= */
  var cache = null;
  function cargar() {
    if (cache) return cache;
    var j = function (f) { return fetch(RAIZ + 'data/' + f + VER).then(function (r) { if (!r.ok) throw new Error(f + ' ' + r.status); return r.json(); }); };
    cache = Promise.all([j('mundo-escena.json'), j('mundo-sitios.json'), j('mundo-casas.json')]).then(function (x) {
      var dec = decodificar(x[0]);
      return { dec: dec, sit: x[1], cas: x[2], rail: crearRail(dec, x[1], x[2]), loc: aLocalCon(x[0].origen) };
    });
    cache.catch(function () { cache = null; });
    return cache;
  }

  /* ================= montar ================= */
  function montar(el, o) {
    o = o || {};
    var raiz = DOC.documentElement, q = new URLSearchParams(W.location.search);
    var respaldo = el.innerHTML;
    var movimiento = o.movimiento !== false && !W.matchMedia('(prefers-reduced-motion: reduce)').matches;
    var sobria = o.densidad === 'sobria';
    if (ultimaVista === 'plano' && o.webgl !== false) pedido3d = true;   // «Ver en 3D» pulsado: se intenta aunque la prueba no lo diera
    var dec0 = decidir(o);
    var colores = leerColores();
    var vivo = true, quitar = [];
    var escucha = function (t, ev, fn, op) { t.addEventListener(ev, fn, op); quitar.push(function () { t.removeEventListener(ev, fn, op); }); };

    // ---- lo que hay en el hueco: póster, capa del plan B, lienzo del 3D, rótulos, medidor
    el.innerHTML = '';
    el.classList.add('mundo--montado');
    var fondo = mk('div', 'mundo-fondo');
    var poster = mkPoster();
    var capaB = mk('div', 'mundo-planb'); capaB.hidden = true;
    var lamina = mk('div', 'mundo-planb__lamina'); capaB.appendChild(lamina);
    var capa3d = mk('div', 'mundo-3d'); capa3d.hidden = true;
    var rotulos = mk('div', 'mundo-rotulos'); rotulos.setAttribute('aria-hidden', 'true');
    var nota = mk('p', 'mundo-nota'); nota.setAttribute('aria-live', 'off');
    el.append(fondo, poster, capaB, capa3d, rotulos, nota);
    var medidor = q.has('fps') ? mk('pre', 'mundo-fps') : null;
    if (medidor) el.appendChild(medidor);
    el.dataset.vista = dec0.modo === '3d' ? '3d' : 'plano';
    el.dataset.motivo = dec0.motivo || '';
    ultimaVista = el.dataset.vista;

    function mk(t, c) { var x = DOC.createElement(t); x.className = c; return x; }
    function mkPoster() {
      var pic = DOC.createElement('picture'); pic.className = 'mundo-poster';
      var s1 = DOC.createElement('source'); s1.media = '(orientation: portrait)'; s1.type = 'image/webp';
      s1.srcset = RAIZ + 'img/mundo/poster-720x1280.webp 720w, ' + RAIZ + 'img/mundo/poster-1080x1920.webp 1080w'; s1.sizes = '100vw';
      var im = DOC.createElement('img'); im.alt = ''; im.decoding = 'async'; im.setAttribute('fetchpriority', 'high');
      im.srcset = RAIZ + 'img/mundo/poster-1280x720.webp 1280w, ' + RAIZ + 'img/mundo/poster-1920x1080.webp 1920w'; im.sizes = '100vw';
      im.src = RAIZ + 'img/mundo/poster-1280x720.webp'; im.width = 1280; im.height = 720;
      pic.append(s1, im);
      return pic;
    }

    // ---- estado
    var datos = null, sObj = (A.estado && A.estado.s) || 0, sCam = sObj, sitioId = null;
    var cielo0 = null, obra = sobria || !movimiento ? 1 : 0, obraInicio = 0, ancho = el.clientWidth, alto = el.clientHeight;
    var incl = { x: 0, y: 0, vx: 0, vy: 0, tx: 0, ty: 0 };
    var vista = null;           // la que pinta: plan B o 3D
    var planB = null, escena3d = null;
    var bucle = false, tUlt = 0, tiempos = [];
    var ahora = function () { return (A.ahora && A.ahora()) || new Date(); };

    function leerColores() {
      var cs = W.getComputedStyle(el), v = function (n, d) { var x = cs.getPropertyValue(n).trim(); return /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.test(x) ? x : d; };
      return { marca: v('--marca', '#334D2A'), texto: v('--texto', '#18211A'), cobalto: v('--cobalto', '#24449A'), fondo: v('--fondo', '#EEEFEA'),
        fondo2: v('--fondo-2', '#E3E5DE'), superficie: v('--superficie', '#F9F9F6'), linea: v('--linea', '#CDD1C8'), escayola: '#F1EEE8' };
    }

    // ---- el cielo de ahora (se rehace cada minuto)
    function ponerCielo() {
      if (!datos) return;
      var o2 = datos.dec.esc.origen;
      cielo0 = cielo(ahora(), o2.lat, o2.lon);
      el.style.setProperty('--mundo-fondo-a', rgbHex(cielo0.luz.a));
      el.style.setProperty('--mundo-fondo-b', rgbHex(cielo0.luz.b));
      el.classList.toggle('mundo--noche', cielo0.luz.noche > 0.5);
      var hm = '';
      try { hm = new Intl.DateTimeFormat('es-ES', { timeZone: 'Europe/Madrid', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(ahora()); } catch (e) { /* sin Intl */ }
      nota.textContent = (hm ? 'Oviedo, ' + hm + ' · ' : '') + fraseCielo(cielo0);
      if (vista) vista.cielo(cielo0);
      pedir();
    }
    var reloj = W.setInterval(function () { if (!DOC.hidden) ponerCielo(); }, 60000);
    quitar.push(function () { W.clearInterval(reloj); });

    // ---- rótulos (HTML proyectado)
    var R = {};   // id → { el, x, y, z, alto, quiere, tipo }
    function rotulo(id, tipo, nombre, linea, x, z, alto2) {
      var r = R[id];
      if (!r) {
        var d = mk('div', 'mundo-rotulo mundo-rotulo--' + tipo);
        d.innerHTML = '<span class="mundo-rotulo__caja"><b></b><span></span></span><i class="mundo-rotulo__palo"></i>';
        rotulos.appendChild(d);
        r = R[id] = { el: d, tipo: tipo, visto: false };
      }
      r.el.querySelector('b').textContent = nombre;
      var sp = r.el.querySelector('.mundo-rotulo__caja > span'); sp.textContent = linea || ''; sp.hidden = !linea;
      r.x = x; r.z = z; r.y = datos.dec.alturaEn(x, z); r.alto = alto2; r.w = 0;
      return r;
    }
    function prepararRotulos() {
      var d = datos, rl = d.rail, cas = d.cas;
      var hA = 0, hS = 0;
      d.dec.edificios.forEach(function (e) { if (e.f === 1) hA = Math.max(hA, e.y1 - d.dec.alturaEn(e.c[0], e.c[1])); if (e.f === 2) hS = Math.max(hS, e.y1 - d.dec.alturaEn(e.c[0], e.c[1])); });
      rotulo('altamirano', 'casa', 'Altamirano 13', '', rl.PA[0], rl.PA[1] + 6, hA + 4);
      rotulo('san-isidoro', 'casa', 'San Isidoro 10', '', rl.PS[0] - 8, rl.PS[1], hS + 4);
      var tr = d.dec.esc.torre;
      rotulo('catedral', 'ref', 'Catedral', '', tr.centro[0], tr.centro[1], tr.punta - tr.y0 + 4);
      var en = d.sit.entre_edificios, ruta = en.ruta, med = ruta[Math.floor(ruta.length / 2)], pm = d.loc(med[0], med[1]);
      rotulo('entre', 'dato', en.min + ' min a pie', 'entre los dos portales · ' + en.m + ' m', pm[0], pm[1], 14);
      rotulo('jardin', 'dato', 'El jardín', 'de San Isidoro', rl.jardin[0], rl.jardin[1], 10);
      d.sit.apartamentos.forEach(function (ap) {
        ap.sitios.forEach(function (s, k) {
          var p = d.loc(s.lat, s.lon);
          rotulo('ap-' + ap.id + '-' + k, 'plaza', s.nombre, minTxt(s.min) + ' a pie', p[0], p[1], 16 + k * 6).ap = ap.id;
        });
      });
      d.sit.sitios.forEach(function (s) {
        var p = d.loc(s.lat, s.lon), t = textosSitio(s);
        rotulo('sitio-' + s.id, 'sitio', t.nombre, t.linea, p[0], p[1], s.tipo === 'aparcamiento' ? 16 : 26).sitio = s.id;
      });
      void cas;
    }
    function quiereRotulo(id, r, s) {
      if (r.tipo === 'casa') return (s > 0.55 && s < 3.7) || s > 4.6;
      if (id === 'catedral') return s < 1.15 || (s > 4.6 && s < 5.6 && !sitioId);
      if (id === 'entre') return s > 0.72 && s < 1.6;
      if (id === 'jardin') return s > 2.78 && s < 3.5;
      if (r.ap) { if (sobria) return false; var i = datos.sit.apartamentos.findIndex(function (a) { return a.id === r.ap; }); return Math.abs(s - (2.1 + i / 10)) < 0.045; }
      if (r.sitio) return r.sitio === sitioId && s > 4.4 && s < 5.8;
      return false;
    }
    function pintarRotulos(proy) {
      if (!datos) return;
      var s = sCam;
      for (var id in R) {
        var r = R[id], quiere = quiereRotulo(id, r, s), cabe = false;
        if (quiere) {
          var a = proy(r.x, r.y + r.alto, r.z), b = proy(r.x, r.y, r.z);
          cabe = a && b && a[0] > -40 && a[0] < ancho + 40 && a[1] > -40 && a[1] < alto + 40;
          if (cabe) {
            var palo = Math.max(0, b[1] - a[1]);
            r.el.style.transform = 'translate3d(' + a[0].toFixed(1) + 'px,' + a[1].toFixed(1) + 'px,0)';
            r.el.style.setProperty('--palo', palo.toFixed(1) + 'px');
            // la cartela no se sale de la pantalla (el palo sigue en su sitio)
            if (!r.w) r.w = r.el.firstChild.offsetWidth || 120;
            var izq = a[0] - r.w / 2, desvio = lim(izq, 8, ancho - r.w - 8) - izq;
            r.el.style.setProperty('--desvio', desvio.toFixed(1) + 'px');
          }
        }
        var ver = quiere && cabe;
        if (ver !== r.visto) { r.visto = ver; r.el.classList.toggle('es-visto', ver); }
      }
    }

    // ---- las rutas a pie que se dibujan: entre los dos portales (s≈1), a los sitios de la pareja (2.x) y al sitio elegido (5)
    var rutaClave = '', rutaLineas = [];
    function rutasDe(s) {
      var cl = '';
      if (s > 0.72 && s < 1.6) cl = 'entre';
      else if (!sobria && s > 2.05 && s < 2.55) { var i = Math.round((s - 2) * 10) - 1; if (Math.abs(s - (2.1 + i / 10)) < 0.045 && datos.sit.apartamentos[i]) cl = 'ap:' + i; }
      else if (sitioId && s > 4.4 && s < 5.8) cl = 'sitio:' + sitioId;
      if (cl === rutaClave) return { clave: rutaClave, lineas: rutaLineas };
      var L = [];
      if (cl === 'entre') L = [datos.sit.entre_edificios.ruta];
      else if (cl.indexOf('ap:') === 0) L = datos.sit.apartamentos[+cl.slice(3)].sitios.map(function (x) { return x.ruta; });
      else if (cl) { var st = datos.sit.sitios.find(function (x) { return x.id === cl.slice(6); }); if (st) L = [st.rutas.altamirano, st.rutas['san-isidoro']]; }
      rutaClave = cl;
      rutaLineas = L.map(function (r) { return r.map(function (q) { return datos.loc(q[0], q[1]); }); });
      return { clave: rutaClave, lineas: rutaLineas };
    }

    // ---- el bucle (solo cuando algo cambia)
    function pedir() { if (vivo && !bucle && !DOC.hidden) { bucle = true; tUlt = performance.now(); W.requestAnimationFrame(cuadro); } }
    function cuadro(t) {
      if (!vivo) { bucle = false; return; }
      var dt = Math.min(0.1, (t - tUlt) / 1000); tUlt = t;
      var mueve = false;
      if (movimiento) {
        var k = 1 - Math.exp(-dt * 3.2);
        sCam += (sObj - sCam) * k;
        if (Math.abs(sObj - sCam) < 1e-4) sCam = sObj; else mueve = true;
        // el muelle de la inclinación
        var ks = 60, am = 11;
        incl.vx += (incl.tx - incl.x) * ks * dt - incl.vx * am * dt; incl.vy += (incl.ty - incl.y) * ks * dt - incl.vy * am * dt;
        incl.x += incl.vx * dt; incl.y += incl.vy * dt;
        if (Math.abs(incl.tx - incl.x) + Math.abs(incl.ty - incl.y) + Math.abs(incl.vx) + Math.abs(incl.vy) > 1e-3) mueve = true;
        else { incl.x = incl.tx; incl.y = incl.ty; incl.vx = incl.vy = 0; }
      } else { sCam = sObj; }
      if (obra < 1) {
        if (!obraInicio) obraInicio = t;
        obra = lim((t - obraInicio) / 1600, 0, 1); mueve = true;
      }
      var hoja = raiz.dataset.zona === 'hoja';
      if (vista && datos && !hoja) {
        var p = vista.fija ? datos.rail.fija() : datos.rail.pose(sCam, sobria);
        p.az += incl.x * 5; p.el = lim(p.el + incl.y * 3.5, 12, 80);
        var t0 = performance.now();
        vista.pintar({ pose: p, s: sCam, obra: obra, incl: incl, sitio: sitioId, verde: suave(0.2, 0.85, sCam), dt: dt, mueve: mueve, rutas: rutasDe(sCam) });
        pintarRotulos(vista.proyectar);
        if (mueve) { tiempos.push(dt * 1000); if (tiempos.length >= 30) { var med = tiempos.reduce(function (a, b) { return a + b; }) / tiempos.length; tiempos.length = 0; if (vista.calidad) vista.calidad(med); } }
        if (medidor && vista.info) medidor.textContent = vista.info(dt, performance.now() - t0) + '\n' + (nota.textContent || '');
      }
      if (mueve && vivo && !DOC.hidden) W.requestAnimationFrame(cuadro);
      else { bucle = false; tiempos.length = 0; if (vista && vista.quieta) vista.quieta(); }
    }

    // ---- lo que llega de la página
    escucha(W, 'antiguo:recorrido', function (e) { if (e.detail && isFinite(e.detail.s)) { sObj = +e.detail.s; pedir(); } });
    escucha(W, 'antiguo:sitio', function (e) { sitioId = (e.detail && e.detail.id) || null; if (vista && vista.sitio) vista.sitio(sitioId); pedir(); });
    escucha(W, 'antiguo:densidad', function (e) { var d = e.detail && (e.detail.densidad || e.detail); sobria = d === 'sobria'; if (sobria) obra = 1; pedir(); });
    escucha(W, 'antiguo:resize', function () { medir(true); });
    escucha(DOC, 'visibilitychange', function () { if (!DOC.hidden) { ponerCielo(); pedir(); } });
    if (W.ResizeObserver) { var ro = new W.ResizeObserver(function () { medir(false); }); ro.observe(el); quitar.push(function () { ro.disconnect(); }); }
    if (W.MutationObserver) { var mo = new W.MutationObserver(function () { pedir(); }); mo.observe(raiz, { attributes: true, attributeFilter: ['data-zona'] }); quitar.push(function () { mo.disconnect(); }); }
    function medir(forzar) {
      var w = el.clientWidth, h = el.clientHeight;
      if (!w || !h) return;
      if (!forzar && w === ancho && Math.abs(h - alto) < 160) return;   // la barra del móvil no rehace nada
      ancho = w; alto = h;
      if (vista) vista.medir(w, h);
      pedir();
    }

    // ---- gesto: la maqueta se inclina un poco con el ratón o el dedo (muelle); tocar uno de sus edificios
    var fino = W.matchMedia('(pointer: fine)').matches;
    function sobreCliente(x, y) { return vista && vista.cliente ? vista.cliente(x, y) : null; }
    var toque = null;
    escucha(el, 'pointermove', function (e) {
      if (!movimiento) return;
      if (e.pointerType === 'mouse') {
        incl.tx = lim(e.clientX / ancho * 2 - 1, -1, 1); incl.ty = lim(-(e.clientY / alto * 2 - 1), -1, 1);
        el.classList.toggle('mundo--sobre', !!sobreCliente(e.clientX, e.clientY));
      } else if (toque) {
        incl.tx = lim((e.clientX - toque.x) / 160, -1, 1); incl.ty = lim(-(e.clientY - toque.y) / 160, -1, 1);
      }
      pedir();
    }, { passive: true });
    escucha(el, 'pointerdown', function (e) { if (e.pointerType !== 'mouse') toque = { x: e.clientX, y: e.clientY, t: performance.now() }; }, { passive: true });
    var suelta = function () { toque = null; incl.tx = 0; incl.ty = 0; pedir(); };
    escucha(el, 'pointerup', suelta, { passive: true });
    escucha(el, 'pointercancel', suelta, { passive: true });
    escucha(el, 'pointerleave', function (e) { if (e.pointerType === 'mouse') { incl.tx = 0; incl.ty = 0; el.classList.remove('mundo--sobre'); pedir(); } }, { passive: true });
    escucha(el, 'click', function (e) {
      var id = sobreCliente(e.clientX, e.clientY);
      if (id) DOC.dispatchEvent(new CustomEvent('antiguo:edificio', { detail: { id: id }, bubbles: true }));
    });
    void fino;

    // ---- arranque: datos → plan B (si toca) → 3D (si toca)
    var listo = cargar().then(function (d) {
      if (!vivo) return;
      datos = d;
      prepararRotulos();
      ponerCielo();
      if (dec0.modo === '3d') return arrancar3d().catch(function (er) { console.warn('El 3D no ha podido cargar; queda el plano.', er); return arrancarPlanB('error-3d'); });
      return arrancarPlanB(dec0.motivo);
    });
    listo.catch(function (er) { console.warn('Mundo: sin datos, queda el póster.', er); });

    function arrancarPlanB(motivo) {
      if (!vivo) return;
      el.dataset.vista = 'plano'; el.dataset.motivo = motivo || ''; ultimaVista = 'plano';
      if (escena3d) { try { escena3d.destruir(); } catch (e) { /* nada */ } escena3d = null; capa3d.hidden = true; capa3d.innerHTML = ''; }
      return new Promise(function (ok) {
        var hazlo = function () {
          if (!vivo) return ok();
          planB = crearPlanB();
          vista = planB;
          capaB.hidden = false;
          vista.medir(ancho, alto);
          W.setTimeout(function () { if (vivo && vista === planB) { planB.cielo(cielo0); pedir(); } }, 0);   // las sombras, en otra tarea
          el.classList.add('mundo--plano');
          W.requestAnimationFrame(function () { el.classList.add('mundo--planb-listo'); });
          pedir();
          ok();
        };
        if (W.requestIdleCallback) W.requestIdleCallback(hazlo, { timeout: 600 }); else W.setTimeout(hazlo, 30);
      });
    }

    function arrancar3d() {
      var url = new URL('mundo/escena.js' + VER, SCRIPT || (RAIZ + 'js/mundo.js')).href;
      return new Promise(function (ok, mal) {
        var ir = function () { import(url).then(ok, mal); };
        if (DOC.readyState === 'complete') (W.requestIdleCallback ? W.requestIdleCallback(ir, { timeout: 1200 }) : W.setTimeout(ir, 60));
        else W.addEventListener('load', function () { W.requestIdleCallback ? W.requestIdleCallback(ir, { timeout: 1200 }) : W.setTimeout(ir, 60); }, { once: true });
      }).then(function (m) {
        if (!vivo) return;
        return m.crear({ capa: capa3d, datos: datos, util: { camaraDe: camaraDe, hexRGB: hexRGB, lim: lim, suave: suave, envolvente: envolvente, dentroConvexo: dentroConvexo, TAN: TAN },
          colores: colores, ligera: dec0.ligera, movil: dec0.movil, sobria: sobria, raiz: RAIZ, ver: VER,
          perdido: function () { arrancarPlanB('contexto-perdido'); } });
      }).then(function (api) {
        if (!vivo || !api) { api && api.destruir(); return; }
        escena3d = api; vista = api;
        capa3d.hidden = false;
        api.medir(ancho, alto);
        api.cielo(cielo0);
        if (sitioId) api.sitio(sitioId);
        obra = sobria || !movimiento ? 1 : 0; obraInicio = 0;
        // el primer fotograma (ciudad plana, como el póster) y, después, el póster se va
        pedir();
        W.requestAnimationFrame(function () { W.requestAnimationFrame(function () { el.classList.add('mundo--3d-listo'); }); });
      });
    }

    /* ================= el plan B ================= */
    function crearPlanB() {
      var d = datos, S = svgMaqueta(d.dec, { suelo: RAIZ + 'img/mundo/suelo-1024.webp' });
      lamina.innerHTML = S.svg;
      var svg = lamina.firstChild, gSombra = svg.querySelector('.pb-sombra'), gRutas = svg.querySelector('.pb-rutas'), gLuces = svg.querySelector('.pb-luces'), gMarca = svg.querySelector('.pb-marca');
      // el suelo va en un lienzo bajo la lámina: como <image> del SVG, a pantalla completa, Chrome lo tomaba por el LCP
      // (4 s en el móvil lento); un <canvas> no cuenta y se ve igual. La noche (multiply) lo oscurece igual: lámina y
      // lienzo están en el mismo contexto de apilamiento.
      (function () {
        var im0 = svg.querySelector('.pb-suelo'); if (!im0) return;
        var src = im0.getAttribute('href'), F = 0.35, cv = DOC.createElement('canvas');
        im0.parentNode.removeChild(im0);
        cv.className = 'pb-lienzo'; cv.setAttribute('aria-hidden', 'true');
        cv.width = Math.round(S.vb[2] * F); cv.height = Math.round(S.vb[3] * F);
        cv.style.width = S.vb[2] + 'px'; cv.style.height = S.vb[3] + 'px';
        lamina.insertBefore(cv, svg);
        var im = new Image();
        im.onload = function () {
          var c = cv.getContext('2d'), g = S.suelo.m; if (!c) return;
          c.setTransform(F, 0, 0, F, -S.vb[0] * F, -S.vb[1] * F); c.transform(g[0], g[1], g[2], g[3], g[4], g[5]);
          c.imageSmoothingQuality = 'high'; c.drawImage(im, 0, 0, S.suelo.w, S.suelo.h);
        };
        im.src = src;
      })();
      var V = d.dec.esc.vista0, P = S.P, nu = d.dec.esc.nucleo;
      var nucleo = d.dec.edificios.filter(function (e) { return e.c[0] > nu.x0 && e.c[0] < nu.x1 && e.c[1] > nu.z0 && e.c[1] < nu.z1; });
      var clis = { altamirano: [], 'san-isidoro': [] };
      d.dec.edificios.forEach(function (e) { if (e.f === 1) clis.altamirano.push(e); if (e.f === 2) clis['san-isidoro'].push(e); });
      var tr = { x: 0, y: 0, k: 1 }, act = { x: 0, y: 0, k: 1 }, ultC = '';
      var fija = !movimiento;
      // de punto del mundo a pantalla
      function proyectar(x, y, z) {
        var sx = (P.u(x, z) * KS - S.vb[0]) * act.k + act.x, sy = (-P.v(x, y, z) * KS - S.vb[1]) * act.k + act.y;
        return [sx, sy];
      }
      function escala(p) { return Math.min(ancho, alto) / (2 * p.d * TAN) / KS; }
      function ancla() { return ancho >= alto ? [ancho * 0.6, alto * 0.46] : [ancho * 0.5, alto * 0.4]; }
      function medir2() { }
      function pintar(e) {
        var p = e.pose, k = escala(p), a = ancla();
        var px = (P.u(p.t[0], p.t[2]) * KS - S.vb[0]) * k, py = (-P.v(p.t[0], 0, p.t[2]) * KS - S.vb[1]) * k;
        tr.k = k; tr.x = a[0] - px; tr.y = a[1] - py;
        act.k = tr.k; act.x = tr.x; act.y = tr.y;
        var rx = fija ? 0 : (-e.incl.y * 4).toFixed(2), ry = fija ? 0 : (e.incl.x * 5).toFixed(2);
        lamina.style.transform = 'translate3d(' + act.x.toFixed(1) + 'px,' + act.y.toFixed(1) + 'px,0) scale(' + act.k.toFixed(5) + ')';
        capaB.style.transform = fija ? '' : 'perspective(1400px) rotateX(' + rx + 'deg) rotateY(' + ry + 'deg)';
        if (e.mueve) lamina.classList.add('se-mueve');
        if (e.rutas.clave !== ultC) {
          ultC = e.rutas.clave;
          gRutas.innerHTML = e.rutas.lineas.map(function (l, i) {
            return '<polyline class="pb-ruta' + (i ? ' pb-ruta--b' : '') + '" points="' + l.map(function (q) { return S.X(q[0], q[1]) + ',' + S.Y(q[0], 0.3, q[1]); }).join(' ') + '"/>';
          }).join('');
        }
      }
      function cielo2(c) {
        if (!c) return;
        var t = tonosPlanB(c, P, colores);
        for (var k in t) (k.indexOf('--mundo') === 0 ? el : svg).style.setProperty(k, t[k]);
        // sombras del sol (o de la luna) de ahora
        gSombra.setAttribute('d', sombras2D(nucleo, P, c.alt, c.az, S.X, S.Y));
        // de noche: ventanas encendidas en sus dos edificios (un halo cálido)
        gLuces.innerHTML = c.luz.noche > 0.3 ? ['altamirano', 'san-isidoro'].map(function (id) {
          var es = clis[id], cx = 0, cz = 0, n = 0, h = 0;
          es.forEach(function (e) { cx += e.c[0]; cz += e.c[1]; n++; h = Math.max(h, e.y1 - e.y0); });
          cx /= n; cz /= n;
          return '<circle class="pb-luz" cx="' + S.X(cx, cz) + '" cy="' + S.Y(cx, h * 0.6, cz) + '" r="' + Math.round(26 * KS) + '"/>';
        }).join('') : '';
        svg.style.setProperty('--pb-luces', String(lim((c.luz.noche - 0.3) / 0.5, 0, 1)));
      }
      function sitio2(id) {
        gMarca.innerHTML = '';
        var s = id && d.sit.sitios.find(function (x) { return x.id === id; });
        if (!s) return;
        var p = d.loc(s.lat, s.lon);
        gMarca.innerHTML = '<ellipse class="pb-anillo" cx="' + S.X(p[0], p[1]) + '" cy="' + S.Y(p[0], 0, p[1]) + '" rx="' + Math.round(11 * KS) + '" ry="' + Math.round(11 * KS * P.se) + '"/>';
      }
      // ¿el puntero está sobre uno de sus edificios? (envolvente de su volumen en pantalla)
      function cliente(x, y) {
        for (var id in clis) {
          var pts = [];
          clis[id].forEach(function (e) {
            var r = e.anillos[0], h = e.y1 - e.y0;
            for (var i = 0; i < r.length; i += 2) { pts.push(proyectar(r[i], 0, r[i + 1])); pts.push(proyectar(r[i], h, r[i + 1])); }
          });
          if (dentroConvexo(envolvente(pts), x, y, 6)) return id;
        }
        return null;
      }
      return {
        fija: fija, proyectar: proyectar, pintar: pintar, medir: medir2, cielo: cielo2, sitio: sitio2, cliente: cliente,
        quieta: function () { lamina.classList.remove('se-mueve'); },
        info: function () { return 'plano · ' + S.n + ' edificios en ' + S.bandas + ' bandas'; },
        destruir: function () { lamina.innerHTML = ''; },
        medidas: S,
      };
    }

    var api = {
      listo: listo,
      /** Para la prueba: el centro de uno de sus edificios en pantalla. */
      _proyectarCasa: function (id) {
        if (!vista || !datos) return null;
        var eds = datos.dec.edificios.filter(function (e) { return e.f === (id === 'altamirano' ? 1 : 2); }), x = 0, z = 0, y = 0;
        eds.forEach(function (e) { x += e.c[0]; z += e.c[1]; y = Math.max(y, (e.y1 + e.y0) / 2); });
        return vista.proyectar(x / eds.length, y, z / eds.length);
      },
      vista: function () { return el.dataset.vista; },
      estado: function () { return { s: sObj, sCam: sCam, obra: obra, sitio: sitioId, vista: el.dataset.vista, motivo: el.dataset.motivo, rotulos: Object.keys(R).filter(function (k) { return R[k].visto; }) }; },
      destruir: function () {
        if (!vivo) return;
        vivo = false;
        quitar.forEach(function (f) { try { f(); } catch (e) { /* nada */ } });
        if (escena3d) { try { escena3d.destruir(); } catch (e) { /* nada */ } }
        if (planB) planB.destruir();
        el.classList.remove('mundo--montado', 'mundo--plano', 'mundo--planb-listo', 'mundo--3d-listo', 'mundo--noche', 'mundo--sobre');
        el.style.removeProperty('--mundo-fondo-a'); el.style.removeProperty('--mundo-fondo-b');
        delete el.dataset.vista; delete el.dataset.motivo;
        el.innerHTML = respaldo;
      },
    };
    A.mundo.ultimo = api;
    return api;
  }
  function dentroConvexo(h, x, y, holgura) {
    if (!h || h.length < 3) return false;
    var signo = 0;
    for (var i = 0; i < h.length; i++) {
      var a = h[i], b = h[(i + 1) % h.length], c = (b[0] - a[0]) * (y - a[1]) - (b[1] - a[1]) * (x - a[0]);
      var L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
      if (Math.abs(c / L) < holgura) continue;
      var sg = c > 0 ? 1 : -1;
      if (!signo) signo = sg; else if (sg !== signo) return false;
    }
    return true;
  }

  A.mundo = {
    montar: montar,
    // para las pruebas (node scripts/mundo-prueba.mjs): funciones puras
    _: { sol: sol, luna: luna, luz: luz, cielo: cielo, fraseCielo: fraseCielo, decodificar: decodificar, crearRail: crearRail,
      camaraDe: camaraDe, axo: axo, svgMaqueta: svgMaqueta, sombras2D: sombras2D, envolvente: envolvente, tonosPlanB: tonosPlanB,
      textosSitio: textosSitio, aLocalCon: aLocalCon, dentroConvexo: dentroConvexo, KS: KS },
  };
})();

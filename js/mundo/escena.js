/* ------------------------------------------------------------------
   Apartantiguo · la maqueta en 3D (agente Mundo 3D). La carga js/mundo.js con import() solo si el aparato pasa la
   prueba; aquí no hay bucle propio: mundo.js llama a pintar() cuando algo cambia (cámara, obra, sol, gesto).

   Una escena, pocas llamadas de dibujo:
   - la ciudad: TODOS los edificios del Catastro en UNA malla (muros + tejados planos, ~156.000 triángulos), y la torre
     de la Catedral con su aguja; la obra (la ciudad se levanta de su plano) va en el sombreador de vértices (aBase,
     aRetraso), también en el de la sombra;
   - sus dos edificios: dos mallas aparte (se tiñen de su verde al bajar), con sus ventanas para la noche;
   - el suelo: el relieve del MDT05 a 10 m con el plano de la maqueta (img/mundo/suelo-*.webp) y el canto del bloque;
   - los árboles: bolitas instanciadas (y su palito), de OSM;
   - el jardín de San Isidoro en verde, rutas a pie como cintas y el anillo / edificio resaltado del sitio elegido.
   Luz: el sol (o la luna) de ahora como luz direccional con sombras (mapa ajustado a lo que se ve y rehecho solo cuando
   cambia algo) + luz de cielo. Sin transmission, sin RectAreaLight, sin bloom, sin tone mapping; colores en sRGB.
   Calidad automática: si la media de 30 fotogramas en movimiento pasa de 24 ms, baja un escalón.
   ------------------------------------------------------------------ */
import * as THREE from '../../vendor/three-0.160.0.module.min.js';

const ESCAYOLA = '#F1EEE8', ARBOL = '#E4E1D7', PALO = '#CBC5B8', CANTO = '#DAD5CB', LUZ_VENTANA = '#FFD8A0';

/* ---------------- geometrías (puras: también las usa la prueba en Node) ---------------- */

/** Muros y tejados de una lista de edificios decodificados, en una sola geometría indexada.
    Atributos extra: aBase (altura de su base) y aRetraso (0–1, cuándo se levanta). */
export function geometriaEdificios(eds) {
  let nv = 0, ni = 0;
  for (const e of eds) for (const r of e.anillos) { const n = r.length / 2; nv += n * 4 + n; ni += n * 6 + (n - 2) * 3; }
  const pos = new Float32Array(nv * 3), nor = new Float32Array(nv * 3), base = new Float32Array(nv), ret = new Float32Array(nv);
  const idx = new Uint32Array(ni + 64);
  let v = 0, k = 0;
  const pon = (x, y, z, nx, ny, nz, b, r) => { pos[v * 3] = x; pos[v * 3 + 1] = y; pos[v * 3 + 2] = z; nor[v * 3] = nx; nor[v * 3 + 1] = ny; nor[v * 3 + 2] = nz; base[v] = b; ret[v] = r; return v++; };
  for (const e of eds) {
    const y0 = e.y0, y1 = e.y1, r0 = e.r;
    // muros: un quad por lado, normal hacia fuera (exterior con área positiva en (x, z): n = (dz, −dx))
    for (const r of e.anillos) {
      const n = r.length / 2;
      for (let i = 0; i < n; i++) {
        const j = (i + 1) % n, ax = r[i * 2], az = r[i * 2 + 1], bx = r[j * 2], bz = r[j * 2 + 1];
        const dx = bx - ax, dz = bz - az, L = Math.hypot(dx, dz) || 1, nx = dz / L, nz = -dx / L;
        const a0 = pon(ax, y0, az, nx, 0, nz, y0, r0), b0 = pon(bx, y0, bz, nx, 0, nz, y0, r0);
        const b1 = pon(bx, y1, bz, nx, 0, nz, y0, r0), a1 = pon(ax, y1, az, nx, 0, nz, y0, r0);
        idx[k++] = a0; idx[k++] = b1; idx[k++] = b0; idx[k++] = a0; idx[k++] = a1; idx[k++] = b1;
      }
    }
    // tejado plano: triangulado con sus patios
    const v2 = (r) => { const out = []; for (let i = 0; i < r.length; i += 2) out.push(new THREE.Vector2(r[i], r[i + 1])); return out; };
    const cont = v2(e.anillos[0]), huecos = e.anillos.slice(1).map(v2);
    let tris;
    try { tris = THREE.ShapeUtils.triangulateShape(cont, huecos); } catch (er) { tris = []; }
    const todos = cont.concat(...huecos), primero = v;
    for (const p of todos) pon(p.x, y1, p.y, 0, 1, 0, y0, r0);
    for (const t of tris) {
      const A = todos[t[0]], B = todos[t[1]], C = todos[t[2]];
      // normal +y: (B−A)×(C−A) en y = (Bz−Az)(Cx−Ax) − (Bx−Ax)(Cz−Az)
      const ny = (B.y - A.y) * (C.x - A.x) - (B.x - A.x) * (C.y - A.y);
      if (ny >= 0) { idx[k++] = primero + t[0]; idx[k++] = primero + t[1]; idx[k++] = primero + t[2]; }
      else { idx[k++] = primero + t[0]; idx[k++] = primero + t[2]; idx[k++] = primero + t[1]; }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos.subarray(0, v * 3), 3));
  g.setAttribute('normal', new THREE.BufferAttribute(nor.subarray(0, v * 3), 3));
  g.setAttribute('aBase', new THREE.BufferAttribute(base.subarray(0, v), 1));
  g.setAttribute('aRetraso', new THREE.BufferAttribute(ret.subarray(0, v), 1));
  g.setIndex(new THREE.BufferAttribute(idx.subarray(0, k), 1));
  g.computeBoundingSphere();
  return g;
}

/** La torre de la Catedral: prisma hasta y1 y aguja (pirámide) hasta la punta. */
export function geometriaTorre(t) {
  const r = t.anillo.flat(), e = { anillos: [new Float32Array(r)], y0: t.y0, y1: t.y1, r: 0.02 };
  const g = geometriaEdificios([e]);
  // la aguja, aparte (normales por cara)
  const n = t.anillo.length, [cx, cz] = t.centro, pos = [], nor = [], base = [], ret = [];
  for (let i = 0; i < n; i++) {
    const a = t.anillo[i], b = t.anillo[(i + 1) % n];
    const A = new THREE.Vector3(a[0], t.y1, a[1]), B = new THREE.Vector3(b[0], t.y1, b[1]), P = new THREE.Vector3(cx, t.punta, cz);
    const N = new THREE.Vector3().subVectors(B, A).cross(new THREE.Vector3().subVectors(P, A)).normalize();
    const fuera = N.x * ((a[0] + b[0]) / 2 - cx) + N.z * ((a[1] + b[1]) / 2 - cz) + N.y * 0.01 > 0;
    const tri = fuera ? [A, B, P] : [A, P, B];
    if (!fuera) N.negate();
    for (const p of tri) { pos.push(p.x, p.y, p.z); nor.push(N.x, N.y, N.z); base.push(t.y0); ret.push(0.02); }
  }
  const ga = new THREE.BufferGeometry();
  ga.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  ga.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  ga.setAttribute('aBase', new THREE.Float32BufferAttribute(base, 1));
  ga.setAttribute('aRetraso', new THREE.Float32BufferAttribute(ret, 1));
  return [g, ga];
}

/** El relieve (rejilla de 10 m) con coordenadas de textura para el plano. */
export function geometriaSuelo(dec) {
  const { nx, nz, paso, relieve: h, caja } = dec;
  const pos = new Float32Array(nx * nz * 3), uv = new Float32Array(nx * nz * 2), idx = new Uint32Array((nx - 1) * (nz - 1) * 6);
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
    const o = j * nx + i;
    pos[o * 3] = caja.x0 + i * paso; pos[o * 3 + 1] = h[o]; pos[o * 3 + 2] = caja.z0 + j * paso;
    uv[o * 2] = i / (nx - 1); uv[o * 2 + 1] = 1 - j / (nz - 1);
  }
  let k = 0;
  for (let j = 0; j < nz - 1; j++) for (let i = 0; i < nx - 1; i++) {
    const a = j * nx + i, b = a + nx, c = a + 1, d = b + 1;
    idx[k++] = a; idx[k++] = b; idx[k++] = c; idx[k++] = c; idx[k++] = b; idx[k++] = d;
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  g.setIndex(new THREE.BufferAttribute(idx, 1));
  g.computeVertexNormals();
  g.computeBoundingSphere();
  return g;
}

/** El canto del bloque: del borde del relieve hasta la base (yb), con normales hacia fuera. */
export function geometriaCanto(dec, yb) {
  const { nx, nz, paso, relieve: h, caja } = dec, pos = [], nor = [];
  const lado = (pts, n) => {
    for (let i = 0; i < pts.length - 1; i++) {
      const [ax, ay, az] = pts[i], [bx, by, bz] = pts[i + 1];
      const A0 = [ax, yb, az], B0 = [bx, yb, bz], A1 = [ax, ay, az], B1 = [bx, by, bz];
      const e1 = [B0[0] - A0[0], 0, B0[2] - A0[2]], up = [0, 1, 0];
      // (B0−A0)×(A1−A0) apunta hacia fuera si coincide con n
      const c = [e1[1] * up[2] - e1[2] * up[1], e1[2] * up[0] - e1[0] * up[2], e1[0] * up[1] - e1[1] * up[0]];
      const fuera = c[0] * n[0] + c[2] * n[2] > 0;
      const tris = fuera ? [A0, B0, A1, A1, B0, B1] : [A0, A1, B0, A1, B1, B0];
      for (const p of tris) { pos.push(...p); nor.push(n[0], 0, n[2]); }
    }
  };
  const fila = (j) => Array.from({ length: nx }, (_, i) => [caja.x0 + i * paso, h[j * nx + i], caja.z0 + j * paso]);
  const col = (i) => Array.from({ length: nz }, (_, j) => [caja.x0 + i * paso, h[j * nx + i], caja.z0 + j * paso]);
  lado(fila(0), [0, 0, -1]); lado(fila(nz - 1), [0, 0, 1]); lado(col(0), [-1, 0, 0]); lado(col(nx - 1), [1, 0, 0]);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  return g;
}

/** Polígono plano (x, z) a la altura y, triangulado. */
export function geometriaPlana(anillo, y) {
  const cont = anillo.map((p) => new THREE.Vector2(p[0], p[1]));
  const tris = THREE.ShapeUtils.triangulateShape(cont, []), pos = [];
  for (const t of tris) {
    let [a, b, c] = t.map((i) => cont[i]);
    if ((b.y - a.y) * (c.x - a.x) - (b.x - a.x) * (c.y - a.y) < 0) [b, c] = [c, b];
    for (const p of [a, b, c]) pos.push(p.x, y, p.y);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.computeVertexNormals();
  return g;
}

/** Cinta sobre el relieve a lo largo de una línea [[x, z] …], de ancho w, a +dy del suelo; un punto cada ≤ 4 m. */
export function geometriaCinta(linea, w, alturaEn, dy) {
  const pts = [];
  for (let i = 0; i < linea.length - 1; i++) {
    const [ax, az] = linea[i], [bx, bz] = linea[i + 1], L = Math.hypot(bx - ax, bz - az), n = Math.max(1, Math.ceil(L / 4));
    for (let k = 0; k < n; k++) pts.push([ax + (bx - ax) * k / n, az + (bz - az) * k / n]);
  }
  pts.push(linea[linea.length - 1]);
  const pos = [], idx = [];
  for (let i = 0; i < pts.length; i++) {
    const p = pts[i], a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)];
    let dx = b[0] - a[0], dz = b[1] - a[1]; const L = Math.hypot(dx, dz) || 1; dx /= L; dz /= L;
    const y = alturaEn(p[0], p[1]) + dy;
    pos.push(p[0] - dz * w / 2, y, p[1] + dx * w / 2, p[0] + dz * w / 2, y, p[1] - dx * w / 2);
    if (i) { const o = (i - 1) * 2; idx.push(o, o + 2, o + 1, o + 1, o + 2, o + 3); }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  return g;
}

function dentroPoligono(x, z, r) {
  let d = false;
  for (let i = 0, n = r.length / 2, j = n - 1; i < n; j = i++) {
    const xi = r[i * 2], zi = r[i * 2 + 1], xj = r[j * 2], zj = r[j * 2 + 1];
    if ((zi > z) !== (zj > z) && x < (xj - xi) * (z - zi) / (zj - zi) + xi) d = !d;
  }
  return d;
}
/** Ventanas de sus edificios: en los lados que dan fuera (no medianeras), una por cada ~2,7 m y planta (desde la 1.ª). */
export function ventanas(clientes, vecinos) {
  const out = [];
  for (const e of clientes) {
    const r = e.anillos[0], n = r.length / 2, pisos = Math.max(1, Math.round((e.y1 - e.y0 - 4.8) / 3.1) + 1);
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n, ax = r[i * 2], az = r[i * 2 + 1], bx = r[j * 2], bz = r[j * 2 + 1];
      const dx = bx - ax, dz = bz - az, L = Math.hypot(dx, dz);
      if (L < 2.2) continue;
      const nx = dz / L, nz = -dx / L, mx = (ax + bx) / 2 + nx * 1.6, mz = (az + bz) / 2 + nz * 1.6;
      if (vecinos.some((v) => v !== e && dentroPoligono(mx, mz, v.anillos[0]))) continue;   // medianera
      const cuantas = Math.max(1, Math.floor(L / 2.7));
      for (let p = 1; p < pisos; p++) {
        const y = e.y0 + 0.4 + 4.2 + (p - 1) * 3.1 + 1.25;
        if (y > e.y1 - 0.8) break;
        for (let w = 0; w < cuantas; w++) {
          const t = (w + 0.5) / cuantas;
          out.push({ x: ax + dx * t + nx * 0.06, y, z: az + dz * t + nz * 0.06, ang: Math.atan2(nx, nz) });
        }
      }
    }
  }
  return out;
}

/* ---------------- la obra en el sombreador ---------------- */
const OBRA_DECL = 'attribute float aBase;\nattribute float aRetraso;\nuniform float uObra;\n';
const OBRA_VERT = `
  float kObra = clamp((uObra - aRetraso * 0.56) / 0.44, 0.0, 1.0);
  kObra = kObra * kObra * (3.0 - 2.0 * kObra);
  transformed.y = aBase + (transformed.y - aBase) * max(kObra, 0.004);`;
function conObra(mat, U) {
  mat.onBeforeCompile = (sh) => {
    sh.uniforms.uObra = U.uObra;
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\n' + OBRA_DECL)
      .replace('#include <begin_vertex>', '#include <begin_vertex>' + OBRA_VERT);
  };
  mat.customProgramCacheKey = () => 'obra';
  return mat;
}
function conCrecer(mat, U) {   // árboles: crecen al final de la obra
  mat.onBeforeCompile = (sh) => {
    sh.uniforms.uArbol = U.uArbol;
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nuniform float uArbol;\n')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\n  transformed *= max(uArbol, 0.001);');
  };
  mat.customProgramCacheKey = () => 'arbol';
  return mat;
}

/* ---------------- la escena ---------------- */
export async function crear(ctx) {
  const { capa, datos, util, colores, ligera, movil } = ctx;
  const dec = datos.dec, esc = dec.esc;
  const lienzo = document.createElement('canvas');
  lienzo.className = 'mundo-lienzo';
  lienzo.setAttribute('aria-hidden', 'true');
  let perdido = false;
  lienzo.addEventListener('webglcontextlost', (e) => { e.preventDefault(); perdido = true; ctx.perdido && ctx.perdido(); });
  const renderer = new THREE.WebGLRenderer({ canvas: lienzo, antialias: !movil, alpha: true, powerPreference: 'high-performance' });
  const DPR_MAX = movil ? 1.5 : 1.75;
  let dpr = Math.min(DPR_MAX, window.devicePixelRatio || 1);
  if (ligera && !movil) dpr = Math.min(dpr, 1.25);
  renderer.setPixelRatio(dpr);
  renderer.setClearColor(0x000000, 0);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.NoToneMapping;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.shadowMap.autoUpdate = false;

  const escena = new THREE.Scene();
  const camara = new THREE.PerspectiveCamera(30, 1, 2, 9000);
  const U = { uObra: { value: 0 }, uArbol: { value: 0 } };
  const quitar = [];

  // ---- la ciudad (una malla) y sus dos edificios (dos mallas)
  const normales = dec.edificios.filter((e) => e.f !== 1 && e.f !== 2);
  const matCiudad = conObra(new THREE.MeshLambertMaterial({ color: ESCAYOLA }), U);
  const sombraObra = () => conObra(new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking }), U);
  const ciudad = new THREE.Mesh(geometriaEdificios(normales), matCiudad);
  ciudad.castShadow = ciudad.receiveShadow = true;
  ciudad.customDepthMaterial = sombraObra();
  escena.add(ciudad);
  const [gTorre, gAguja] = geometriaTorre(esc.torre);
  for (const g of [gTorre, gAguja]) {
    const m = new THREE.Mesh(g, matCiudad); m.castShadow = m.receiveShadow = true; m.customDepthMaterial = ciudad.customDepthMaterial; escena.add(m);
  }
  const verde = new THREE.Color(colores.marca), blanco = new THREE.Color(ESCAYOLA);
  const matCli = conObra(new THREE.MeshLambertMaterial({ color: ESCAYOLA }), U);
  const cliMallas = {};
  for (const [id, f] of [['altamirano', 1], ['san-isidoro', 2]]) {
    const eds = dec.edificios.filter((e) => e.f === f);
    const m = new THREE.Mesh(geometriaEdificios(eds), matCli);
    m.castShadow = m.receiveShadow = true; m.customDepthMaterial = ciudad.customDepthMaterial;
    m.userData = { id, eds };
    escena.add(m); cliMallas[id] = m;
  }
  // ventanas para la noche
  const todosCli = [...cliMallas.altamirano.userData.eds, ...cliMallas['san-isidoro'].userData.eds];
  const cerca = dec.edificios.filter((e) => todosCli.some((c) => Math.abs(c.c[0] - e.c[0]) < 45 && Math.abs(c.c[1] - e.c[1]) < 45));
  const vs = ventanas(todosCli, cerca);
  const matVentana = new THREE.MeshBasicMaterial({ color: LUZ_VENTANA, transparent: true, opacity: 0, toneMapped: false, depthWrite: false, side: THREE.DoubleSide });
  const mVentanas = new THREE.InstancedMesh(new THREE.PlaneGeometry(1.05, 1.45), matVentana, Math.max(1, vs.length));
  { const o = new THREE.Object3D(); vs.forEach((w, i) => { o.position.set(w.x, w.y, w.z); o.rotation.set(0, w.ang, 0); o.updateMatrix(); mVentanas.setMatrixAt(i, o.matrix); }); mVentanas.count = vs.length; }
  mVentanas.visible = false; mVentanas.frustumCulled = false;
  escena.add(mVentanas);
  // halo de sus edificios de noche (dibujado, sin bloom)
  const halo = (() => {
    const c = document.createElement('canvas'); c.width = c.height = 128;
    const x = c.getContext('2d'), gr = x.createRadialGradient(64, 64, 0, 64, 64, 64);
    gr.addColorStop(0, 'rgba(255,214,150,.55)'); gr.addColorStop(0.4, 'rgba(255,200,130,.18)'); gr.addColorStop(1, 'rgba(255,200,130,0)');
    x.fillStyle = gr; x.fillRect(0, 0, 128, 128);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
  })();
  const halos = Object.values(cliMallas).map((m) => {
    const eds = m.userData.eds; let cx = 0, cz = 0, y = 0;
    eds.forEach((e) => { cx += e.c[0]; cz += e.c[1]; y = Math.max(y, e.y1); }); cx /= eds.length; cz /= eds.length;
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: halo, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false }));
    s.position.set(cx, y - 4, cz); s.scale.setScalar(46); s.visible = false; escena.add(s); return s;
  });

  // ---- el suelo, el canto y el jardín
  const tex = await new THREE.TextureLoader().loadAsync(ctx.raiz + (movil || ligera ? esc.suelo.img[1] : esc.suelo.img[0]));
  tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  const suelo = new THREE.Mesh(geometriaSuelo(dec), new THREE.MeshLambertMaterial({ map: tex }));
  suelo.receiveShadow = true;
  escena.add(suelo);
  const YB = esc.relieve.min - 14;
  const canto = new THREE.Mesh(geometriaCanto(dec, YB), new THREE.MeshLambertMaterial({ color: CANTO, side: THREE.DoubleSide }));
  escena.add(canto);
  const matJardin = new THREE.MeshLambertMaterial({ color: new THREE.Color(colores.marca).lerp(new THREE.Color('#ffffff'), 0.28), polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
  const jardin = new THREE.Mesh(geometriaPlana(esc.jardin.anillo, esc.jardin.y + 0.12), matJardin);
  jardin.receiveShadow = true;
  escena.add(jardin);

  // ---- árboles: bolitas instanciadas con su palito
  const nArb = dec.arboles.length / 4;
  const matArb = conCrecer(new THREE.MeshLambertMaterial({ color: ARBOL }), U), matPalo = conCrecer(new THREE.MeshLambertMaterial({ color: PALO }), U);
  const bolas = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, ligera ? 0 : 1), matArb, nArb);
  const palos = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.16, 0.2, 1, 5, 1, true), matPalo, nArb);
  {
    const o = new THREE.Object3D(), A = dec.arboles;
    for (let i = 0; i < nArb; i++) {
      const x = A[i * 4], z = A[i * 4 + 1], y = A[i * 4 + 2], r = A[i * 4 + 3], g = dec.alturaEn(x, z);
      o.position.set(x, y, z); o.scale.setScalar(r); o.rotation.set(0, 0, 0); o.updateMatrix(); bolas.setMatrixAt(i, o.matrix);
      const hp = Math.max(0.5, y - r * 0.6 - g);
      o.position.set(x, g + hp / 2, z); o.scale.set(1, hp, 1); o.updateMatrix(); palos.setMatrixAt(i, o.matrix);
    }
  }
  bolas.castShadow = palos.castShadow = true; bolas.receiveShadow = true;
  const depArb = conCrecer(new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking }), U);
  bolas.customDepthMaterial = palos.customDepthMaterial = depArb;
  escena.add(bolas, palos);

  // ---- luces
  const sol = new THREE.DirectionalLight('#ffffff', 2);
  sol.castShadow = true;
  let mapa = movil || ligera ? 1024 : 2048;
  sol.shadow.mapSize.set(mapa, mapa);
  sol.shadow.bias = -0.0004;
  escena.add(sol, sol.target);
  // Three r160 (luces físicas) divide la luz de cielo entre π: sin este factor la maqueta sale gris de día y, de noche,
  // del mismo azul que el fondo (no se veía). 2,6 ≈ π × 0,83: de día escayola casi blanca sin quemar; de noche, azul claro.
  const K_CIELO = 2.6;
  const cieloL = new THREE.HemisphereLight('#d3dce6', '#7a725f', 1.16 * K_CIELO);
  escena.add(cieloL);

  // ---- lo que marca un sitio: anillo, edificio resaltado; rutas
  const tinta = new THREE.Color(colores.texto), cobalto = new THREE.Color(colores.cobalto);
  const anillo = new THREE.Mesh(new THREE.RingGeometry(8.5, 11, 48).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: cobalto, toneMapped: false, transparent: true, opacity: 0.95, depthWrite: false }));
  anillo.visible = false; anillo.renderOrder = 3; escena.add(anillo);
  const matResalte = new THREE.MeshLambertMaterial({ color: cobalto.clone().lerp(new THREE.Color('#ffffff'), 0.35), polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 });
  let resalte = null;
  function sitio(id) {
    if (resalte) { escena.remove(resalte); resalte.geometry.dispose(); resalte = null; }
    anillo.visible = false;
    const s = id && datos.sit.sitios.find((x) => x.id === id);
    if (!s) return;
    const p = datos.loc(s.lat, s.lon);
    anillo.position.set(p[0], dec.alturaEn(p[0], p[1]) + 0.6, p[1]); anillo.visible = true;
    const ids = esc.resaltar && esc.resaltar[id];
    if (ids && ids.length) {
      const eds = ids.map((i) => dec.edificios[i]).map((e) => ({ ...e, r: 0 }));
      resalte = new THREE.Mesh(geometriaEdificios(eds), matResalte);
      escena.add(resalte);
    }
    sombraPend = true;
  }
  const matRuta = new THREE.MeshBasicMaterial({ color: tinta, toneMapped: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -6 });
  const matRutaB = new THREE.MeshBasicMaterial({ color: cobalto, toneMapped: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -6 });
  const rutas = new THREE.Group(); escena.add(rutas);
  let rutaClave = null, rutaAncho = 0;
  function ponerRutas(r, d) {
    const w = Math.max(1.6, Math.min(9, d * 0.0055));
    if (r.clave === rutaClave && Math.abs(w - rutaAncho) / rutaAncho < 0.25) return;
    rutaClave = r.clave; rutaAncho = w;
    rutas.children.slice().forEach((m) => { rutas.remove(m); m.geometry.dispose(); });
    r.lineas.forEach((l, i) => { if (l.length > 1) rutas.add(new THREE.Mesh(geometriaCinta(l, w, dec.alturaEn, 0.35), i ? matRutaB : matRuta)); });
  }

  // ---- tamaño
  let W = 1, H = 1;
  function medir(w, h) {
    W = w; H = h;
    renderer.setSize(w, h, false);
    camara.aspect = w / h;
    // «encaja la dimensión menor»: 30° en vertical en horizontal; en vertical, 30° a lo ancho
    camara.fov = w >= h ? 30 : 2 * Math.atan(Math.tan(15 * Math.PI / 180) / camara.aspect) * 180 / Math.PI;
    const a = w >= h ? [w * 0.6, h * 0.46] : [w * 0.5, h * 0.4];
    camara.setViewOffset(w, h, w / 2 - a[0], h / 2 - a[1], w, h);
    camara.updateProjectionMatrix();
  }

  // ---- el cielo de ahora
  let noche = 0, cieloAct = null, sombraPend = true;
  const vSol = new THREE.Vector3();
  function cielo(c) {
    if (!c) return;
    cieloAct = c;
    const az = c.az * Math.PI / 180, al = c.alt * Math.PI / 180;
    vSol.set(Math.sin(az) * Math.cos(al), Math.sin(al), -Math.cos(az) * Math.cos(al));
    sol.color.setRGB(c.color[0], c.color[1], c.color[2], THREE.SRGBColorSpace);
    sol.intensity = c.directa;
    sol.castShadow = c.sombras && niveles.sombras;
    cieloL.color.setRGB(c.luz.hc[0], c.luz.hc[1], c.luz.hc[2], THREE.SRGBColorSpace);
    cieloL.groundColor.setRGB(c.luz.hs[0], c.luz.hs[1], c.luz.hs[2], THREE.SRGBColorSpace);
    cieloL.intensity = c.luz.hi * K_CIELO;
    noche = c.luz.noche;
    const v = util.lim((noche - 0.3) / 0.5, 0, 1);
    mVentanas.visible = v > 0.01; matVentana.opacity = v;
    halos.forEach((s) => { s.visible = v > 0.01; s.material.opacity = v * 0.85; });
    sombraPend = true;
  }

  // ---- calidad automática
  const niveles = { escalon: 0, sombras: true };
  function calidad(media) {
    if (media <= 24 || niveles.escalon >= 5) return;
    niveles.escalon++;
    const e = niveles.escalon;
    if (e === 1 && dpr > 1) { dpr = Math.max(1, dpr - 0.25); renderer.setPixelRatio(dpr); medir(W, H); }
    else if (e <= 2 && mapa > 1024) { mapa = 1024; sol.shadow.mapSize.set(mapa, mapa); sol.shadow.map && sol.shadow.map.dispose(); sol.shadow.map = null; }
    else if (e <= 3) { bolas.count = palos.count = Math.floor(nArb * 0.5); }
    else if (e <= 4) { niveles.sombras = false; sol.castShadow = false; }
    else { dpr = 0.75; renderer.setPixelRatio(dpr); medir(W, H); }
    capa.dataset.calidad = String(e);
    sombraPend = true;
  }

  // ---- pintar
  const cPos = new THREE.Vector3(), cMira = new THREE.Vector3(), ultSombra = { x: 1e9, z: 1e9, r: 0 };
  let cuadros = 0, verdeAct = -1;
  function pintar(e) {
    if (perdido) return;
    const cam = util.camaraDe(e.pose);
    cPos.fromArray(cam.pos); cMira.fromArray(cam.mira);
    // nunca por debajo de 25 m sobre el relieve
    const g = dec.alturaEn(cPos.x, cPos.z) + 25;
    if (cPos.y < g) cPos.y = g;
    camara.position.copy(cPos); camara.lookAt(cMira);
    camara.updateMatrixWorld();
    // la obra
    const ob = e.obra;
    U.uObra.value = ob; U.uArbol.value = util.suave(0.55, 1, ob);
    if (ob < 1) sombraPend = true;
    // el verde de sus dos edificios (al bajar a la plaza del Riego)
    if (Math.abs(e.verde - verdeAct) > 0.002) { verdeAct = e.verde; matCli.color.copy(blanco).lerp(verde, e.verde); }
    // la luz directa y su mapa de sombras: alrededor de lo que se mira, del tamaño de lo que se ve
    const r = util.lim(e.pose.d * 0.95, 110, 1300);
    if (Math.abs(cMira.x - ultSombra.x) > r * 0.06 || Math.abs(cMira.z - ultSombra.z) > r * 0.06 || Math.abs(r - ultSombra.r) / r > 0.08) {
      ultSombra.x = cMira.x; ultSombra.z = cMira.z; ultSombra.r = r; sombraPend = true;
    }
    if (sombraPend && (cuadros % 3 === 0 || !e.mueve)) {
      const t = new THREE.Vector3(ultSombra.x, cMira.y, ultSombra.z);
      sol.target.position.copy(t); sol.position.copy(t).addScaledVector(vSol, 1500);
      const sc = sol.shadow.camera; sc.left = -r; sc.right = r; sc.top = r; sc.bottom = -r; sc.near = 200; sc.far = 3200; sc.updateProjectionMatrix();
      sol.shadow.normalBias = (2 * r / mapa) * 1.2;
      sol.target.updateMatrixWorld(); sol.updateMatrixWorld();
      renderer.shadowMap.needsUpdate = true; sombraPend = false;
    }
    if (e.rutas) ponerRutas(e.rutas, e.pose.d);
    renderer.render(escena, camara);
    cuadros++;
  }
  const vP = new THREE.Vector3();
  function proyectar(x, y, z) {
    vP.set(x, y, z).project(camara);
    if (vP.z > 1 || vP.z < -1) return null;
    return [(vP.x + 1) / 2 * W, (1 - vP.y) / 2 * H];
  }
  function cliente(x, y) {
    for (const id in cliMallas) {
      const pts = [];
      for (const e of cliMallas[id].userData.eds) {
        const r = e.anillos[0];
        for (let i = 0; i < r.length; i += 2) {
          const a = proyectar(r[i], e.y0, r[i + 1]), b = proyectar(r[i], e.y1, r[i + 1]);
          if (a) pts.push(a); if (b) pts.push(b);
        }
      }
      if (util.dentroConvexo(util.envolvente(pts), x, y, 6)) return id;
    }
    return null;
  }
  function info(dt, ms) {
    const i = renderer.info.render;
    return `${Math.round(1 / Math.max(dt, 1e-3))} fps · ${ms.toFixed(1)} ms · calidad ${niveles.escalon} · DPR ${dpr} · sombra ${niveles.sombras && sol.castShadow ? mapa : 'no'}\n` +
      `${(i.triangles / 1000).toFixed(0)}k triángulos · ${i.calls} llamadas · ${bolas.count} árboles` +
      (cieloAct ? ` · luz ${cieloAct.alt.toFixed(1)}° al ${Math.round(cieloAct.az)}°${cieloAct.deLuna ? ' (luna)' : ''}` : '');
  }

  capa.appendChild(lienzo);
  renderer.compile(escena, camara);
  function destruir() {
    quitar.forEach((f) => f());
    escena.traverse((o) => { if (o.geometry) o.geometry.dispose(); if (o.material) [].concat(o.material).forEach((m) => { m.map && m.map.dispose(); m.dispose(); }); });
    tex.dispose(); halo.dispose();
    renderer.dispose();
    renderer.forceContextLoss && renderer.forceContextLoss();
    lienzo.remove();
  }
  return { pintar, proyectar, medir, cielo, sitio, cliente, calidad, info, destruir, quieta() {}, _: { renderer, escena, camara, ventanas: vs.length, arboles: nArb } };
}

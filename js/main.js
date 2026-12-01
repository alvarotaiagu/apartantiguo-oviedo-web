/* ------------------------------------------------------------------
   Apartantiguo · «El Antiguo en maqueta» · lo común de la página (Web). Utillaje de ../apartamentos-turisticos-llanes-web y
   ../casa-rural-mundo-web (s con marcadores [data-parada]).
   - El recorrido: s (número continuo, 0 … 7) sale de los marcadores [data-parada] de las secciones (en las subparadas de
     Altamirano, 2.1 … 2.5) y se emite como «antiguo:recorrido» { s } en cada fotograma de scroll. Mundo solo escucha.
     Entre los dos marcadores 4 (la hoja de «Lo que tienen») s se queda en 4: el mundo no pinta.
   - Monta los módulos con su respaldo: el mundo al cargar (Antiguo.mundo, de Mundo) y el buscador al acercarse.
     Contrato: Antiguo.<mod>.montar(el, { movimiento, densidad, webgl, ligera }) → { destruir() }.
   - «Ver en 3D» / «Ver plano», cabecera, menú, galería por estancias, visor (por NOMBRE, nunca amplía), «Ver fechas»,
     «A un paso» (antiguo:sitio), antiguo:edificio (Mundo) → su sección, mapa y recorrido virtual a petición, cookies, el
     foco con escuadras y el mando de maqueta (no viaja al cliente).
   Eventos (se lanzan en document con bubbles, así que también llegan a window): antiguo:recorrido, antiguo:resize
   (resizes de verdad, no la barra del móvil), antiguo:densidad ({ densidad: 'antiguo' | 'sobria' }), antiguo:sitio ({ id }).
   ------------------------------------------------------------------ */
(function () {
  'use strict';

  const raiz = document.documentElement;
  const quieto = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const motion = !quieto;
  const sobria = () => raiz.classList.contains('densidad-sobria');
  const $ = (s, c) => (c || document).querySelector(s);
  const $$ = (s, c) => Array.from((c || document).querySelectorAll(s));
  const M = (window.Antiguo = window.Antiguo || {});
  const emitir = (nombre, detail) => document.dispatchEvent(new CustomEvent(nombre, { detail, bubbles: true }));

  // el resize de la barra del móvil (mismo ancho, poca altura) no rehace NADA (checklist punto 10)
  let anchoVista = innerWidth, altoVista = innerHeight;
  const esBarra = () => innerWidth === anchoVista && Math.abs(innerHeight - altoVista) < 160;

  /* ============ 1. el recorrido: s ============ */
  let puntos = [], sActual = -1;
  M.estado = M.estado || { s: 0 };
  function medirPuntos() {
    const vh = altoVista, y0 = scrollY;
    puntos = $$('[data-parada]').filter((el) => !(sobria() && el.hasAttribute('data-sub'))).map((el) => {
      let y;
      if (el.dataset.en != null) {
        const sec = el.closest('section') || el.parentElement;
        y = sec.getBoundingClientRect().top + y0 + (+el.dataset.en) * (sec.offsetHeight - vh);
      } else y = el.getBoundingClientRect().top + y0 - vh / 2;
      return { k: +el.dataset.parada, y: Math.max(0, y), el };
    }).sort((a, b) => a.y - b.y || a.k - b.k);
    recorrido(true);
  }
  function sDe(y) {
    if (!puntos.length) return 0;
    if (y <= puntos[0].y) return puntos[0].k;
    for (let i = 0; i < puntos.length - 1; i++) {
      const a = puntos[i], b = puntos[i + 1];
      if (y <= b.y) return a.k + (b.k - a.k) * ((y - a.y) / Math.max(1, b.y - a.y));
    }
    return puntos[puntos.length - 1].k;
  }
  const hoja = $('#equipamiento .hoja__in');
  function recorrido(forzar) {
    const s = Math.round(sDe(scrollY) * 10000) / 10000;
    if (forzar || s !== sActual) {
      sActual = s; M.estado.s = s;
      emitir('antiguo:recorrido', { s });
    }
    // ¿la hoja tapa la vista? (el botón «Ver plano» se esconde: no hay maqueta que ver)
    if (hoja) {
      const r = hoja.getBoundingClientRect();
      const zona = r.top < altoVista * 0.3 && r.bottom > altoVista * 0.7 ? 'hoja' : 'mundo';
      if (raiz.dataset.zona !== zona) raiz.dataset.zona = zona;
    }
  }
  M.recorrido = { medir: medirPuntos, s: () => sActual, puntos: () => puntos.map((p) => ({ k: p.k, y: Math.round(p.y) })) };

  /* ============ 2. ir a un sitio ============ */
  const cabAlto = () => parseFloat(getComputedStyle(raiz).getPropertyValue('--cabecera')) || 64;
  let viaje = 0, tocado = false;
  // a una sección se llega a su cartela (o a su hoja), no al hueco de la maqueta que la precede
  const destinoDe = (el) => (el.matches('section') && $('.cartela, .hoja__in, .casas__in, .portada__in', el)) || el;
  function irA(sel) {
    const el0 = typeof sel === 'string' ? $(sel) : sel;
    if (!el0) return;
    const el = el0.id === 'inicio' ? el0 : destinoDe(el0);
    const tope = cabAlto() + 12;
    const y = el0.id === 'inicio' ? 0 : el.getBoundingClientRect().top + scrollY - tope;
    scrollTo({ top: Math.max(0, y), behavior: quieto ? 'auto' : 'smooth' });
    const marca = ++viaje;
    [quieto ? 260 : 1100, quieto ? 700 : 2000].forEach((ms) => setTimeout(() => {
      if (marca !== viaje || tocado || el0.id === 'inicio') return;
      const d = el.getBoundingClientRect().top - tope;
      if (Math.abs(d) > 6) scrollTo({ top: Math.max(0, scrollY + d), behavior: 'auto' });
    }, ms));
  }
  ['wheel', 'touchstart', 'keydown'].forEach((ev) => addEventListener(ev, () => { tocado = true; viaje++; setTimeout(() => { tocado = false; }, 50); }, { passive: true }));

  /* ============ 3. cabecera: fija con fondo al bajar y el enlace de la sección que se ve ============ */
  const cab = $('#cab');
  const enlaces = $$('.cab__nav a');
  const secciones = enlaces.map((a) => $(a.getAttribute('href'))).filter(Boolean);
  let actualNav = null;
  function pintarCabecera() {
    cab.classList.toggle('es-fija', scrollY > 24);
    const y = cabAlto() + altoVista * 0.3;
    let sec = null;
    for (const s of secciones) { const r = s.getBoundingClientRect(); if (r.top <= y && r.bottom > y) sec = s; }
    if (sec !== actualNav) {
      actualNav = sec;
      enlaces.forEach((a) => { if (sec && a.getAttribute('href') === '#' + sec.id) a.setAttribute('aria-current', 'location'); else a.removeAttribute('aria-current'); });
    }
  }

  /* ============ 4. módulos ============ */
  const montados = new Map();
  const esperando = new Set();
  const modulo = (el) => { const m = M[el.dataset.modulo]; return m && typeof m.montar === 'function' ? m : null; };
  let vistaPedida = raiz.classList.contains('sin-webgl') ? 'plano' : 'auto';
  const opciones = (el) => ({
    movimiento: motion, densidad: sobria() ? 'sobria' : 'antiguo',
    webgl: el && el.dataset.modulo === 'mundo' ? vistaPedida !== 'plano' : !raiz.classList.contains('sin-webgl'),
    ligera: raiz.classList.contains('ligera'),
  });
  function fallo(el, respaldo, er) {
    console.warn('Módulo ' + el.dataset.modulo + ': se queda el respaldo', er);
    if (respaldo !== null && el.innerHTML !== respaldo) el.innerHTML = respaldo;
    delete el.dataset.montado;
    el.classList.add('sin-modulo');
    raiz.classList.add('sin-' + el.dataset.modulo);
  }
  function montarModulo(el) {
    if (montados.has(el)) return;
    const mod = modulo(el);
    if (!mod) { esperando.add(el); if (document.readyState === 'complete') { el.classList.add('sin-modulo'); raiz.classList.add('sin-' + el.dataset.modulo); } return; }
    esperando.delete(el);
    el.classList.remove('sin-modulo');
    raiz.classList.remove('sin-' + el.dataset.modulo);
    const respaldo = el.innerHTML;
    try {
      const inst = mod.montar(el, opciones(el));
      montados.set(el, { inst, respaldo });
      el.dataset.montado = '1';
      if (inst && inst.listo && typeof inst.listo.catch === 'function') inst.listo.catch((er) => { try { inst.destruir && inst.destruir(); } catch (e) { /* nada */ } fallo(el, respaldo, er); });
    } catch (er) {
      fallo(el, respaldo, er);
      montados.set(el, { inst: null, respaldo });
    }
    // (en el fotograma siguiente: el botón de la vista se declara más abajo)
    if (el.dataset.modulo === 'mundo') requestAnimationFrame(() => { pintarVista(); recorrido(true); });
  }
  function desmontar(el) {
    const m = montados.get(el);
    if (!m) return;
    try { m.inst && m.inst.destruir && m.inst.destruir(); } catch (er) { console.warn(er); }
    if (m.respaldo !== null && el.innerHTML !== m.respaldo) el.innerHTML = m.respaldo;
    el.classList.remove('sin-modulo');
    delete el.dataset.montado;
    montados.delete(el);
  }
  const reintentar = () => { if (esperando.size) [...esperando].forEach(montarModulo); };
  addEventListener('load', () => { reintentar(); esperando.forEach((el) => { el.classList.add('sin-modulo'); raiz.classList.add('sin-' + el.dataset.modulo); }); });
  const elMundo = $('[data-modulo="mundo"]');
  if (elMundo) montarModulo(elMundo);
  const resto = $$('[data-modulo]').filter((el) => el !== elMundo);
  if ('IntersectionObserver' in window) {
    const ioMod = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) { ioMod.unobserve(e.target); montarModulo(e.target); } }), { rootMargin: '900px 0px' });
    resto.forEach((el) => ioMod.observe(el));
  } else resto.forEach(montarModulo);
  const instDe = (nombre) => { for (const [el, v] of montados) if (el.dataset.modulo === nombre) return v.inst; return null; };

  /* ============ 5. «Ver en 3D» / «Ver plano» ============ */
  const btnVista = $('#vista');
  // lo que se ve: si Mundo lo dice (data-vista="3d" | "plano" en su hueco) manda eso; si no, lo pedido
  const vistaActual = () => (elMundo && /^(3d|plano)$/.test(elMundo.dataset.vista || '') ? elMundo.dataset.vista : vistaPedida === 'plano' ? 'plano' : '3d');
  function pintarVista() {
    if (!btnVista) return;
    btnVista.hidden = !(elMundo && modulo(elMundo));
    const en3d = vistaActual() === '3d';
    btnVista.innerHTML = `<svg class="ico" width="20" height="20" aria-hidden="true"><use href="#i-${en3d ? 'plano' : 'cubo'}" width="20" height="20"/></svg><span>${en3d ? 'Ver plano' : 'Ver en 3D'}</span>`;
    btnVista.setAttribute('aria-label', en3d ? 'Ver la maqueta como plano, sin 3D' : 'Ver la maqueta en 3D');
  }
  if (btnVista) {
    btnVista.addEventListener('click', () => {
      vistaPedida = vistaActual() === '3d' ? 'plano' : '3d';
      if (vistaPedida === '3d') raiz.classList.remove('sin-webgl');
      desmontar(elMundo);
      montarModulo(elMundo);
      requestAnimationFrame(() => { pintarVista(); recorrido(true); });
    });
    if (elMundo && 'MutationObserver' in window) new MutationObserver(pintarVista).observe(elMundo, { attributes: true, attributeFilter: ['data-vista'] });
    addEventListener('load', pintarVista);
  }

  /* ============ 6. menú ============ */
  const btnMenu = $('#menu-btn'), menu = $('#menu-movil');
  const cerrarMenu = () => {
    document.body.classList.remove('menu');
    btnMenu.setAttribute('aria-expanded', 'false');
    menu.setAttribute('aria-hidden', 'true');
  };
  btnMenu.addEventListener('click', () => {
    const abierto = document.body.classList.toggle('menu');
    btnMenu.setAttribute('aria-expanded', String(abierto));
    menu.setAttribute('aria-hidden', String(!abierto));
  });
  addEventListener('keydown', (e) => { if (e.key === 'Escape' && document.body.classList.contains('menu')) { cerrarMenu(); btnMenu.focus(); } });

  /* ============ 7. la galería por estancias: el índice marca la que se ve (también quieto) ============ */
  const galerias = $$('[data-galeria]').map((g) => ({ g, tira: $('.galeria__tira', g), grupos: $$('.galeria__grupo', g), idx: $$('.galeria__indice a', g) }));
  function marcarEstancia(G) {
    const r0 = G.tira.getBoundingClientRect();
    let id = null, mejor = -1;
    const fin = G.tira.scrollLeft >= G.tira.scrollWidth - G.tira.clientWidth - 2;
    if (fin && G.tira.scrollLeft > 2) id = G.grupos[G.grupos.length - 1].dataset.estancia;
    else for (const gr of G.grupos) {
      const r = gr.getBoundingClientRect();
      const visible = Math.max(0, Math.min(r.right, r0.right) - Math.max(r.left, r0.left));
      if (visible > mejor + 1) { mejor = visible; id = gr.dataset.estancia; }
    }
    G.idx.forEach((a) => a.setAttribute('aria-current', String(a.dataset.estancia === id)));
  }
  function desbordaTira(G) {
    // focusable SOLO si desborda (PLIEGO §5)
    if (G.tira.scrollWidth > G.tira.clientWidth + 2) G.tira.setAttribute('tabindex', '0'); else G.tira.removeAttribute('tabindex');
  }
  galerias.forEach((G) => {
    let pend = 0;
    G.tira.addEventListener('scroll', () => { if (!pend) pend = requestAnimationFrame(() => { pend = 0; marcarEstancia(G); }); }, { passive: true });
    G.idx.forEach((a) => a.addEventListener('click', (e) => {
      e.preventDefault();
      const gr = $('#' + a.getAttribute('href').slice(1));
      if (!gr) return;
      G.tira.scrollTo({ left: gr.offsetLeft - G.tira.offsetLeft, behavior: quieto ? 'auto' : 'smooth' });
      G.idx.forEach((x) => x.setAttribute('aria-current', String(x === a)));
    }));
    desbordaTira(G);
    marcarEstancia(G);
  });
  if ('IntersectionObserver' in window) {
    const ioGal = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) { const G = galerias.find((x) => x.g === e.target); if (G) { desbordaTira(G); marcarEstancia(G); } } }), { rootMargin: '200px 0px' });
    galerias.forEach((G) => ioGal.observe(G.g));
  }

  /* ============ 8. el visor: por NOMBRE (checklist 11); nunca más grande que la foto ============ */
  const visor = $('#visor');
  const FOTOS = (() => { try { return JSON.parse($('#datos-fotos').textContent); } catch (e) { return []; } })();
  const NOMBRE_GRUPO = { 'porlier-cimadevilla': 'Porlier y Cimadevilla', 'paraguas-sol': 'El Paraguas y El Sol', 'riego-trascorrales': 'Lofts El Riego y Trascorrales', feijoo: 'Feijoo', fontan: 'El Fontán', bajos: 'San Isidoro · bajos con terraza', exteriores: 'San Isidoro · exteriores con balcón', ultima: 'San Isidoro · última planta', altamirano: 'Altamirano, 13', 'san-isidoro': 'San Isidoro, 10' };
  let serie = FOTOS, pos = 0, desde = null;
  const urlFoto = (f, w) => 'img/fotos/' + f.n + '-' + w + '.jpg';
  function mostrar(i) {
    pos = (i + serie.length) % serie.length;
    const f = serie[pos], img = $('#visor-img');
    const chica = f.anchos.find((w) => w >= 800) || f.anchos[f.anchos.length - 1], grande = f.anchos[f.anchos.length - 1];
    img.style.setProperty('--nat', f.ancho + 'px');
    img.width = f.ancho; img.height = f.alto;
    img.src = urlFoto(f, chica);
    img.alt = f.alt;
    img.dataset.nombre = f.n;
    if (grande !== chica) { const g = new Image(); g.onload = () => { if (img.dataset.nombre === f.n) img.src = g.src; }; g.src = urlFoto(f, grande); }
    $('#visor-tit').textContent = NOMBRE_GRUPO[f.g] || 'Fotos';
    $('#visor-pie').textContent = f.alt;
    $('#visor-cuenta').textContent = (pos + 1) + ' de ' + serie.length;
  }
  function abrirVisor(nombre, origen) {
    if (!visor || !FOTOS.length) return;
    const f0 = FOTOS.find((f) => f.n === nombre);
    serie = f0 ? FOTOS.filter((f) => f.g === f0.g) : FOTOS;
    const i = serie.findIndex((f) => f.n === nombre);
    desde = origen || null;
    mostrar(i < 0 ? 0 : i);
    if (typeof visor.showModal === 'function') visor.showModal(); else visor.setAttribute('open', '');
  }
  if (visor) {
    const cerrar = () => { if (visor.open && visor.close) visor.close(); else visor.removeAttribute('open'); };
    visor.addEventListener('close', () => { if (desde) desde.focus(); });
    $('#visor-cerrar').addEventListener('click', cerrar);
    $('#visor-ant').addEventListener('click', () => mostrar(pos - 1));
    $('#visor-sig').addEventListener('click', () => mostrar(pos + 1));
    visor.addEventListener('keydown', (e) => { if (e.key === 'ArrowLeft') mostrar(pos - 1); if (e.key === 'ArrowRight') mostrar(pos + 1); });
    visor.addEventListener('click', (e) => { if (e.target === visor) cerrar(); });
    let x0 = null;
    visor.addEventListener('pointerdown', (e) => { x0 = e.clientX; });
    visor.addEventListener('pointerup', (e) => { if (x0 !== null && Math.abs(e.clientX - x0) > 50) mostrar(pos + (e.clientX < x0 ? 1 : -1)); x0 = null; });
  }
  M.visor = { abrir: abrirVisor, estado: () => ({ abierto: !!(visor && visor.open), nombre: $('#visor-img') && $('#visor-img').dataset.nombre, pos, serie: serie.map((f) => f.n) }) };

  /* ============ 9. «Ver fechas», enlaces internos y el visor ============ */
  M.reservar = function (edificio, tipo) {
    const r = instDe('reserva');
    if (r && r.elegir) r.elegir(edificio, tipo);
    else M.pedido = { edificio, tipo };
    cerrarMenu();
    irA('#reservar');
  };
  document.addEventListener('click', (e) => {
    if (e.defaultPrevented) return;
    const v = e.target.closest('[data-visor]');
    if (v) { e.preventDefault(); abrirVisor(v.dataset.visor, v); return; }
    const r = e.target.closest('[data-reservar]');
    if (r) { e.preventDefault(); M.reservar(r.dataset.reservar, r.dataset.tipo || ''); return; }
    const a = e.target.closest('a[href^="#"]');
    if (!a || a.closest('.galeria__indice')) return;
    const destino = a.getAttribute('href');
    if (destino.length < 2 || !$(destino) || destino === '#contenido') return;
    e.preventDefault();
    cerrarMenu();
    irA(destino);
    setTimeout(() => {
      const t = $(destino);
      if (!t.hasAttribute('tabindex')) t.setAttribute('tabindex', '-1');
      t.focus({ preventScroll: true });
    }, quieto ? 50 : 900);
  });
  // Mundo: tocar uno de sus dos edificios lleva a su sección
  addEventListener('antiguo:edificio', (e) => {
    const id = e.detail && e.detail.id;
    if (id === 'altamirano' || id === 'san-isidoro') irA('#' + id);
  });

  /* ============ 10. A un paso: elegir un sitio lo marca en la maqueta (antiguo:sitio) ============ */
  const sitios = $$('.sitio[data-sitio]');
  sitios.forEach((b) => b.addEventListener('click', () => {
    const ya = b.getAttribute('aria-pressed') === 'true';
    sitios.forEach((x) => x.setAttribute('aria-pressed', String(!ya && x === b)));
    emitir('antiguo:sitio', { id: ya ? null : b.dataset.sitio });
  }));

  /* ============ 11. cookies (el mando se aparta mientras están) ============ */
  const ck = $('#cookies');
  const LLAVE = 'antiguo-cookies';
  const leerCk = () => { try { return localStorage.getItem(LLAVE); } catch (e) { return null; } };
  const guardarCk = (v) => { try { localStorage.setItem(LLAVE, v); } catch (e) { /* sin almacenamiento */ } };
  let verMando = () => {};
  const cerrarCk = (v) => { guardarCk(v); ck.hidden = true; verMando(); };
  $('#ck-si').addEventListener('click', () => cerrarCk('si'));
  $('#ck-no').addEventListener('click', () => cerrarCk('no'));
  $('#abrir-cookies').addEventListener('click', () => { ck.hidden = false; verMando(); $('#ck-si').focus(); });
  if (!leerCk()) ck.hidden = false;

  /* ============ 12. terceros solo al pedirlos: el mapa de Google y el recorrido virtual ============ */
  const mapaBtn = $('#mapa-btn');
  if (mapaBtn) mapaBtn.addEventListener('click', () => {
    const marco = document.createElement('iframe');
    marco.src = 'https://www.google.com/maps?q=' + encodeURIComponent($('#mapa').dataset.q) + '&z=17&output=embed';
    marco.loading = 'lazy';
    marco.title = 'Mapa de Google con la calle Altamirano y el casco antiguo de Oviedo';
    marco.referrerPolicy = 'no-referrer-when-downgrade';
    $('#mapa').appendChild(marco);
    mapaBtn.remove();
    const n = $('.mapa__nota'); if (n) n.remove();
  });
  const recBtn = $('#recorrido-btn');
  if (recBtn) recBtn.addEventListener('click', () => {
    const marco = document.createElement('iframe');
    marco.src = 'https://my.matterport.com/show/?m=icZy6EvcxGw';
    marco.title = 'Recorrido virtual de un apartamento (Matterport)';
    marco.allow = 'fullscreen; xr-spatial-tracking';
    marco.setAttribute('allowfullscreen', '');
    $('#recorrido').appendChild(marco);
    recBtn.closest('.recorrido__acc').remove();
  });

  /* ============ 13. el foco con escuadras (PLIEGO §5 bis) ============ */
  const foco = $('#foco');
  let enfocado = null;
  if (foco) raiz.classList.add('con-foco');
  function ponerFoco() {
    if (!foco) return;
    const el = enfocado;
    if (!el || !el.matches(':focus-visible') || !el.isConnected) { foco.classList.remove('es-visible'); return; }
    const r = el.getBoundingClientRect();
    if (!r.width || !r.height) { foco.classList.remove('es-visible'); return; }
    const m = 6;
    foco.style.transform = `translate(${Math.round(r.left - m)}px, ${Math.round(r.top - m)}px)`;
    foco.style.width = Math.round(r.width + 2 * m) + 'px';
    foco.style.height = Math.round(r.height + 2 * m) + 'px';
    foco.classList.toggle('es-claro', !!el.closest('.verde, .visor, [data-foco="claro"]'));
    foco.classList.add('es-visible');
  }
  document.addEventListener('focusin', (e) => { enfocado = e.target; requestAnimationFrame(ponerFoco); });
  document.addEventListener('focusout', () => { enfocado = null; requestAnimationFrame(ponerFoco); });
  if (visor && foco) { visor.addEventListener('close', () => document.body.appendChild(foco)); new MutationObserver(() => { if (visor.open) visor.appendChild(foco); }).observe(visor, { attributes: true, attributeFilter: ['open'] }); }

  /* ============ 14. apariciones: la cartela se posa (solo con movimiento; el contenido está siempre) ============ */
  if (motion && 'IntersectionObserver' in window) {
    const cartelas = $$('.cartela').filter((c) => c.getBoundingClientRect().top > altoVista);
    cartelas.forEach((c) => c.classList.add('va-a-salir'));
    const ioC = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) { e.target.classList.remove('va-a-salir'); ioC.unobserve(e.target); } }), { rootMargin: '0px 0px -8% 0px' });
    cartelas.forEach((c) => ioC.observe(c));
    const ioR = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) { e.target.classList.add('es-visto'); ioR.unobserve(e.target); } }), { rootMargin: '0px 0px -15% 0px' });
    $$('.rotulo').forEach((r) => ioR.observe(r));
  } else $$('.rotulo').forEach((r) => r.classList.add('es-visto'));

  /* ============ con el scroll (un rAF por fotograma, pasivo) ============ */
  let pend = 0;
  function alScroll() { pend = 0; recorrido(false); pintarCabecera(); reintentar(); if (enfocado) ponerFoco(); }
  addEventListener('scroll', () => { if (!pend) pend = requestAnimationFrame(alScroll); }, { passive: true });

  /* ============ 15. MANDO DE MAQUETA (no viaja al cliente) ============ */
  const mando = $('#mando');
  if (mando && raiz.classList.contains('revision')) {
    verMando = () => { mando.hidden = !ck.hidden; };
    const botones = $$('button[data-densidad]', mando);
    const pintarMando = () => botones.forEach((b) => b.setAttribute('aria-pressed', String((b.dataset.densidad === 'sobria') === sobria())));
    botones.forEach((b) => b.addEventListener('click', () => {
      const antes = sobria();
      raiz.classList.toggle('densidad-sobria', b.dataset.densidad === 'sobria');
      const u = new URL(location.href);
      if (b.dataset.densidad === 'sobria') u.searchParams.set('densidad', 'sobria'); else u.searchParams.delete('densidad');
      history.replaceState(null, '', u);
      pintarMando();
      if (antes === sobria()) return;
      emitir('antiguo:densidad', { densidad: sobria() ? 'sobria' : 'antiguo' });
      medirPuntos();
    }));
    pintarMando();
    verMando();
  }
  /* fin del MANDO DE MAQUETA */

  /* ============ 16. medir, y el resize de verdad (no el de la barra del móvil) ============ */
  medirPuntos();
  pintarCabecera();
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(medirPuntos);
  addEventListener('load', medirPuntos);
  if ('ResizeObserver' in window) {
    let alto = document.body.scrollHeight;
    new ResizeObserver(() => { const h = document.body.scrollHeight; if (Math.abs(h - alto) > 2) { alto = h; medirPuntos(); } }).observe(document.body);
  }
  let tRes = 0;
  addEventListener('resize', () => {
    if (esBarra()) return;
    clearTimeout(tRes);
    tRes = setTimeout(() => {
      anchoVista = innerWidth; altoVista = innerHeight;
      galerias.forEach((G) => { desbordaTira(G); marcarEstancia(G); });
      medirPuntos();
      emitir('antiguo:resize', { ancho: anchoVista, alto: altoVista });
      alScroll();
    }, 200);
  });
  // recargar a media página: se entra arriba (checklist 12)
  addEventListener('pageshow', () => { if (!location.hash && scrollY > 0) scrollTo(0, 0); });

  M.web = { motion, quieto, sobria, irA, montados, instDe, get altoVista() { return altoVista; } };
  emitir('antiguo:web', {});
})();

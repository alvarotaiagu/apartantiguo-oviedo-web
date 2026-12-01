/* =====================================================================
   Apartantiguo · el buscador propio y su MOTOR REAL (FNS Booking, alojamiento 7907) en un iframe (módulo Antiguo.reserva).
   Receta de ../apartamentos-turisticos-llanes-web/js/reserva.js y ../apartamentos-cean-bermudez-gijon-web/js/reserva.js
   (su mismo motor).
   - Calendario propio (dos meses en escritorio, uno en móvil), edificio, apartamento (solo pista), adultos y niños.
   - LA URL DE BÚSQUEDA. Su formulario (dispo_global.js, comprobar()) manda un GET a busqueda.php (busquedaMobile.php si
     la ventana mide 480 px o menos) con entrada/salida dd/mm/aaaa, accion=D, release (como en su código),
     datos=--7907--7907------------, idioma=es, alojamiento_id=7907 y bookingonline=1. Pedida así desde fuera (curl y
     Chrome sin ventana, 2026-12-01), esa página sale CORTADA, sin resultados. Así que el iframe abre su «bookingonline»
     (el calendario y las tarifas de su motor) y el buscador solo lo abre y deja las fechas escritas para elegirlas allí.
     Con ?motor-fechas en la dirección se prueba la búsqueda con fechas (para comprobarla en un navegador normal).
   - El motor solo lleva ALTAMIRANO. Con «San Isidoro» no se abre el iframe: teléfono y correo con las fechas escritas,
     y el mismo motor en otra pestaña por si acaso.
   - El iframe NO existe hasta que alguien pulsa «Buscar en su motor» o «Abrir su motor sin fechas»: dentro van Google
     Analytics y sus cookies (lo dicen el aviso de cookies y la política). Lo que se reserve dentro es REAL. «Abrir en
     pestaña nueva» está siempre a la vista.
   Antiguo.reserva.montar(el) → { destruir(), estado, urlMotor(), urlBusqueda(), abrir(conFechas), elegir(edificio, tipo),
   fechas(a, b) }
   ===================================================================== */
(function () {
  'use strict';
  const A = (window.Antiguo = window.Antiguo || {});
  const BASE = 'https://booking.ehotelesasturias.com/es/alojamiento/Apartantiguo/';
  const MOTOR = BASE + 'bookingonline';
  const ID = '7907';
  const TEL = '+34619060491', TEL_TEXTO = '619 060 491';
  const CORREO = 'reservas@apartantiguo.com';
  const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
  const SEM = ['L', 'M', 'X', 'J', 'V', 'S', 'D'];
  const DIAS_L = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'];
  const DIAS_C = ['dom', 'lun', 'mar', 'mié', 'jue', 'vie', 'sáb'];
  const LIM = { adultos: [1, 6], ninos: [0, 5] };
  // los apartamentos de cada edificio, su máximo (su web) y cómo se llama su tarifa en el motor (correspondencia DEDUCIDA:
  // por confirmar con ellos)
  const TIPOS = {
    altamirano: [
      { id: 'porlier-cimadevilla', nombre: 'Porlier o Cimadevilla', max: 3, tarifa: '«Apartamento 3 Personas (cama 150 y sofa cama de 110)»' },
      { id: 'paraguas-sol', nombre: 'El Paraguas o El Sol', max: 4, tarifa: '«Apartamento 4 Personas (cama de 150 y sofa cama de 140)» o «Apartamento Superior» (por confirmar cuál)' },
      { id: 'riego-trascorrales', nombre: 'Loft El Riego o Trascorrales', max: 4, tarifa: '«Loft 4 Pax cama 150 y sofá cama de 140»' },
      { id: 'feijoo', nombre: 'Feijoo', max: 4, tarifa: '«Apartamento Superior» o «Apartamento 4 Personas (cama de 150 y sofa cama de 140)» (por confirmar cuál)' },
      { id: 'fontan', nombre: 'El Fontán', max: 4, tarifa: '«Apartamento 4 Personas (2 camas de 90 y un sofá cama de 140)»' },
    ],
    'san-isidoro': [
      { id: 'bajos', nombre: 'Bajo con terraza (B01 o B02)', max: 6 },
      { id: 'exteriores', nombre: 'Exterior con balcón (101, 102, 201 o 202)', max: 6 },
      { id: 'ultima', nombre: 'Última planta (301 o 302)', max: 5 },
    ],
  };
  const EDIFICIO = { altamirano: 'Altamirano, 13', 'san-isidoro': 'San Isidoro, 10' };

  A.reserva = {
    montar(el) {
      const $ = (s) => el.querySelector(s);
      const $$ = (s) => Array.from(el.querySelectorAll(s));
      const form = $('#busca'), calEl = $('#cal'), motor = $('#motor'), sel = $('#busca-tipo');
      if (!form || !calEl || !motor || !sel) throw new Error('falta el buscador');
      const quitar = [];
      const on = (o, ev, fn, opc) => { o.addEventListener(ev, fn, opc); quitar.push(() => o.removeEventListener(ev, fn, opc)); };
      const conFechasPrueba = /[?&]motor-fechas(=|&|$)/.test(location.search);

      const hoy = () => { const d = A.ahora ? A.ahora() : new Date(); d.setHours(0, 0, 0, 0); return d; };
      const mas = (d, n) => { const x = new Date(d); x.setDate(x.getDate() + n); return x; };
      const igual = (a, b) => !!a && !!b && a.getTime() === b.getTime();
      const noches = (a, b) => Math.round((b - a) / 864e5);
      const dd = (n) => String(n).padStart(2, '0');
      const iso = (d) => `${d.getFullYear()}-${dd(d.getMonth() + 1)}-${dd(d.getDate())}`;
      const fns = (d) => `${dd(d.getDate())}/${dd(d.getMonth() + 1)}/${d.getFullYear()}`;
      const corto = (d) => `${DIAS_C[d.getDay()]} ${d.getDate()} ${MESES[d.getMonth()].slice(0, 3)}`;
      const largo = (d) => `${DIAS_L[d.getDay()]} ${d.getDate()} de ${MESES[d.getMonth()]}`;

      const estado = { entrada: null, salida: null, espera: 'entrada', sobre: null, adultos: 2, ninos: 0, edificio: 'altamirano', tipo: '' };
      const h0 = hoy();
      let ver = new Date(h0.getFullYear(), h0.getMonth(), 1);
      let foco = null;
      const nMeses = () => (matchMedia('(min-width: 700px)').matches ? 2 : 1);

      /* ---------------- calendario ---------------- */
      function pintar(enfocar) {
        const h = hoy(), n = nMeses();
        const min = new Date(h.getFullYear(), h.getMonth(), 1);
        const max = new Date(h.getFullYear() + 1, h.getMonth(), 1);
        let html = `<div class="cal__nav"><button type="button" class="cal__flecha" data-nav="-1" aria-label="Mes anterior"${ver <= min ? ' disabled' : ''}><svg class="ico" aria-hidden="true"><use href="#i-flecha-izq"/></svg></button>`
          + `<button type="button" class="cal__flecha" data-nav="1" aria-label="Mes siguiente"${new Date(ver.getFullYear(), ver.getMonth() + n, 1) > max ? ' disabled' : ''}><svg class="ico" aria-hidden="true"><use href="#i-flecha-der"/></svg></button></div>`;
        html += `<div class="cal__meses" style="--meses:${n}">`;
        const f0 = foco || estado.entrada || h;
        for (let m = 0; m < n; m++) {
          const ini = new Date(ver.getFullYear(), ver.getMonth() + m, 1);
          const dias = new Date(ini.getFullYear(), ini.getMonth() + 1, 0).getDate();
          const hueco = (ini.getDay() + 6) % 7;
          html += `<div class="cal__mes"><p class="cal__tit">${MESES[ini.getMonth()]} ${ini.getFullYear()}</p><div class="cal__sem" aria-hidden="true">${SEM.map((x) => `<span>${x}</span>`).join('')}</div><div class="cal__dias">`;
          for (let i = 0; i < hueco; i++) html += '<span></span>';
          for (let i = 1; i <= dias; i++) {
            const d = new Date(ini.getFullYear(), ini.getMonth(), i);
            const pasado = d < h;
            html += `<button type="button" data-d="${d.getTime()}" data-k="${iso(d)}" tabindex="${igual(d, f0) ? 0 : -1}"${pasado ? ' disabled' : ''}${igual(d, h) ? ' class="es-hoy"' : ''} aria-label="${largo(d)}${igual(d, h) ? ', hoy' : ''}">${i}</button>`;
          }
          html += '</div></div>';
        }
        html += '</div>';
        calEl.innerHTML = html;
        if (!calEl.querySelector('button[data-d][tabindex="0"]')) { const p = calEl.querySelector('button[data-d]:not([disabled])'); if (p) p.tabIndex = 0; }
        marcar();
        if (enfocar && foco) { const b = calEl.querySelector(`button[data-d="${foco.getTime()}"]`); if (b) { calEl.querySelectorAll('button[data-d]').forEach((x) => (x.tabIndex = -1)); b.tabIndex = 0; b.focus(); } }
      }
      function marcar() {
        const { entrada, salida, sobre } = estado;
        const fin = salida || (sobre && entrada && sobre > entrada ? sobre : null);
        calEl.querySelectorAll('button[data-d]').forEach((b) => {
          const d = new Date(+b.dataset.d);
          const ini = igual(d, entrada), ult = igual(d, salida);
          b.classList.toggle('es-ini', ini);
          b.classList.toggle('es-fin', ult || (!salida && igual(d, fin)));
          b.classList.toggle('es-entre', !!(entrada && fin && d > entrada && d < fin));
          b.setAttribute('aria-pressed', String(ini || ult));
        });
      }
      function mover(n, enfocar) {
        const h = hoy();
        const v = new Date(ver.getFullYear(), ver.getMonth() + n, 1);
        if (v < new Date(h.getFullYear(), h.getMonth(), 1) || v > new Date(h.getFullYear() + 1, h.getMonth(), 1)) return;
        ver = v; pintar(enfocar);
      }
      on(calEl, 'click', (e) => {
        const nav = e.target.closest('[data-nav]');
        if (nav && !nav.disabled) { mover(+nav.dataset.nav); return; }
        const b = e.target.closest('button[data-d]');
        if (b && !b.disabled) elegirDia(new Date(+b.dataset.d));
      });
      on(calEl, 'pointerover', (e) => {
        const b = e.target.closest('button[data-d]');
        if (!b || estado.espera !== 'salida' || !estado.entrada) return;
        estado.sobre = new Date(+b.dataset.d); marcar();
      });
      on(calEl, 'pointerleave', () => { estado.sobre = null; marcar(); });
      on(calEl, 'keydown', (e) => {
        const b = e.target.closest('button[data-d]');
        if (!b) return;
        const salto = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 }[e.key];
        if (!salto) return;
        e.preventDefault();
        let d = mas(new Date(+b.dataset.d), salto);
        if (d < hoy()) d = hoy();
        foco = d;
        const ultimoVisible = new Date(ver.getFullYear(), ver.getMonth() + nMeses(), 0);
        if (d > ultimoVisible) mover(1, true); else if (d < ver) mover(-1, true); else pintar(true);
      });
      function elegirDia(d) {
        if (estado.espera === 'entrada' || !estado.entrada || d <= estado.entrada) { estado.entrada = d; estado.salida = null; estado.espera = 'salida'; }
        else { estado.salida = d; estado.espera = 'entrada'; }
        estado.sobre = null; foco = d;
        actualizar();
      }

      /* ---------------- edificio, apartamento y personas ---------------- */
      function opcionesTipo() {
        const lista = TIPOS[estado.edificio];
        sel.innerHTML = '<option value="">Cualquiera</option>' + lista.map((t) => `<option value="${t.id}">${t.nombre}</option>`).join('');
        if (!lista.some((t) => t.id === estado.tipo)) estado.tipo = '';
        sel.value = estado.tipo;
      }
      $$('input[name="edificio"]').forEach((r) => on(r, 'change', () => { if (r.checked) { estado.edificio = r.value; opcionesTipo(); actualizar(); } }));
      $$('.paso').forEach((p) => {
        const k = p.dataset.paso;
        on(p, 'click', (e) => {
          const b = e.target.closest('[data-acc]');
          if (!b) return;
          estado[k] = Math.min(LIM[k][1], Math.max(LIM[k][0], estado[k] + (b.dataset.acc === 'mas' ? 1 : -1)));
          actualizar();
        });
      });
      on(sel, 'change', () => { estado.tipo = sel.value; actualizar(); });

      /* ---------------- textos y el correo con las fechas escritas ---------------- */
      const tipoDe = () => TIPOS[estado.edificio].find((t) => t.id === estado.tipo) || null;
      function mensaje() {
        const { entrada, salida, adultos, ninos, edificio } = estado;
        const t = tipoDe();
        let m = `Hola, ¿tenéis libre ${t ? t.nombre : 'algún apartamento'} en ${EDIFICIO[edificio]}`;
        if (entrada && salida) m += ` del ${largo(entrada)} al ${largo(salida)} de ${salida.getFullYear()} (${noches(entrada, salida)} ${noches(entrada, salida) === 1 ? 'noche' : 'noches'})`;
        else if (entrada) m += ` desde el ${largo(entrada)}`;
        m += ` para ${adultos} ${adultos === 1 ? 'adulto' : 'adultos'}${ninos ? ` y ${ninos} ${ninos === 1 ? 'niño' : 'niños'}` : ''}? Gracias.`;
        return m;
      }
      const mailto = () => `mailto:${CORREO}?subject=${encodeURIComponent(`Reserva en ${EDIFICIO[estado.edificio]}`)}&body=${encodeURIComponent(mensaje())}`;
      function actualizar() {
        const { entrada, salida } = estado;
        $$('[data-fecha="entrada"]').forEach((e) => (e.textContent = entrada ? corto(entrada) : 'Elige día'));
        $$('[data-fecha="salida"]').forEach((e) => (e.textContent = salida ? corto(salida) : 'Elige día'));
        const n = entrada && salida ? noches(entrada, salida) : 0;
        $('[data-noches]').textContent = n ? `${n} ${n === 1 ? 'noche' : 'noches'}` : '';
        let r;
        if (!entrada) r = 'Elige el día de llegada.';
        else if (!salida) r = `Llegada el ${largo(entrada)}. Ahora, el día de salida.`;
        else r = `Del ${largo(entrada)} al ${largo(salida)}.`;
        $('[data-resumen]').textContent = r;
        $$('.paso').forEach((p) => {
          const k = p.dataset.paso;
          p.querySelector('[data-valor]').textContent = estado[k];
          p.querySelector('[data-acc="menos"]').disabled = estado[k] <= LIM[k][0];
          p.querySelector('[data-acc="mas"]').disabled = estado[k] >= LIM[k][1];
        });
        $$('input[name="edificio"]').forEach((r2) => { r2.checked = r2.value === estado.edificio; });
        sel.value = estado.tipo;
        const total = estado.adultos + estado.ninos, t = tipoDe();
        let pista;
        if (estado.edificio === 'san-isidoro') pista = 'San Isidoro no está en su motor: al buscar, te damos el teléfono y el correo con estas fechas escritas.';
        else if (t) pista = `En su motor, ${t.nombre} sale como ${t.tarifa}. Es para ${t.max} personas como máximo.`;
        else pista = 'Su motor enseña los apartamentos de Altamirano por tipo de tarifa.';
        if (t && total > t.max) pista = `Sois ${total} y ${t.nombre} es para ${t.max} como máximo: mira otro o pregúntales.`;
        else if (!t && estado.edificio === 'altamirano' && total > 4) pista = `Sois ${total}: en Altamirano caben 4 como mucho por apartamento. En San Isidoro hay de 5 y de 6.`;
        $('[data-pista]').textContent = pista;
        marcar();
        document.querySelectorAll('[data-contacto="correo"], #si-correo').forEach((a) => { a.href = mailto(); });
        const fuera = $('#motor-fuera'); if (fuera && !iframe) fuera.href = urlMotor(true);
      }

      /* ---------------- el motor ---------------- */
      let iframe = null;
      function urlBusqueda(ancho) {
        const { entrada, salida } = estado;
        // «release» como en su código: horas que faltan si la llegada es en menos de 5 días
        const ahora = A.ahora ? A.ahora() : new Date();
        let dias = Math.round((entrada - ahora) / 864e5); if (dias < 0) dias = 0;
        const release = dias < 5 ? dias * 24 + (24 - ahora.getHours()) : 500;
        const p = new URLSearchParams({ entrada: fns(entrada), salida: fns(salida), codigopromocional: '', accion: 'D', release: String(release), datos: `--${ID}--${ID}------------`, idioma: 'es', alojamiento_id: ID, bookingonline: '1' });
        return BASE + ((ancho || 1000) <= 480 ? 'busquedaMobile.php' : 'busqueda.php') + '?' + p.toString();
      }
      function urlMotor(conFechas) {
        if (conFechas && conFechasPrueba && estado.entrada && estado.salida) return urlBusqueda(motor.clientWidth);
        return MOTOR;
      }
      function abrir(conFechas) {
        $('#motor-si').hidden = true;
        const url = urlMotor(conFechas);
        const vacio = $('#motor-vacio');
        if (vacio) vacio.remove();
        motor.classList.add('esta-cargando');
        $('#motor-estado').textContent = 'Abriendo su motor de reservas… Si no aparece, ábrelo en una pestaña nueva.';
        $('#motor-fuera').href = url;
        if (!iframe) {
          iframe = document.createElement('iframe');
          iframe.className = 'motor__iframe';
          iframe.id = 'motor-iframe';
          iframe.title = 'Motor de reservas de Apartantiguo (FNS Booking, reservas reales)';
          iframe.setAttribute('referrerpolicy', 'strict-origin-when-cross-origin');
          iframe.setAttribute('allow', 'payment');
          iframe.addEventListener('load', () => {
            motor.classList.remove('esta-cargando');
            const { entrada, salida } = estado;
            $('#motor-estado').textContent = iframe.dataset.fechas === '1'
              ? `Su motor, con tu búsqueda: del ${corto(entrada)} al ${corto(salida)}.`
              : entrada && salida ? `Su motor: elige allí del ${corto(entrada)} al ${corto(salida)} (su motor no recibe las fechas desde fuera).` : 'Su motor, con su calendario: elige allí las fechas.';
          });
          motor.insertBefore(iframe, $('.motor__fuera'));
        }
        iframe.dataset.fechas = url === MOTOR ? '0' : '1';
        iframe.src = url;
        motor.dataset.url = url;
        return url;
      }
      function sanIsidoro() {
        const vacio = $('#motor-vacio');
        if (vacio) vacio.remove();
        if (iframe) { iframe.remove(); iframe = null; }
        $('#motor-si').hidden = false;
        $('#motor-fuera').href = MOTOR;
        $('#si-correo').href = mailto();
        $('#si-tel').href = 'tel:' + TEL;
        const { entrada, salida } = estado;
        $('#motor-estado').textContent = `San Isidoro, del ${corto(entrada)} al ${corto(salida)}: por teléfono (${TEL_TEXTO}) o por correo.`;
      }
      const reducido = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
      on(form, 'submit', (e) => {
        e.preventDefault();
        if (!(estado.entrada && estado.salida)) {
          $('[data-resumen]').textContent = estado.entrada ? 'Falta el día de salida.' : 'Falta el día de llegada.';
          const b = calEl.querySelector('button[data-d][tabindex="0"]'); if (b) b.focus();
          return;
        }
        if (estado.edificio === 'san-isidoro') sanIsidoro(); else abrir(true);
        motor.scrollIntoView({ behavior: reducido() ? 'auto' : 'smooth', block: 'start' });
      });
      on($('#motor-sin-fechas'), 'click', () => abrir(false));

      let anchoVista = innerWidth;
      on(window, 'resize', () => { if (innerWidth === anchoVista) return; anchoVista = innerWidth; pintar(); });
      const api = {
        estado, urlMotor, urlBusqueda, abrir,
        elegir(edificio, tipo) {
          if (edificio in TIPOS) estado.edificio = edificio;
          opcionesTipo();
          estado.tipo = TIPOS[estado.edificio].some((t) => t.id === tipo) ? tipo : '';
          actualizar();
        },
        fechas(a, b) { estado.entrada = a ? new Date(a + 'T00:00') : null; estado.salida = b ? new Date(b + 'T00:00') : null; estado.espera = 'entrada'; if (estado.entrada) ver = new Date(estado.entrada.getFullYear(), estado.entrada.getMonth(), 1); pintar(); actualizar(); },
        destruir() { quitar.forEach((f) => f()); if (iframe) iframe.remove(); },
      };
      pintar();
      opcionesTipo();
      if (A.pedido) { const p = A.pedido; A.pedido = null; api.elegir(p.edificio, p.tipo); }
      actualizar();
      return api;
    },
  };
})();

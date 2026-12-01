/* Genera los *.src.html de las páginas legales y el 404 con una plantilla común (receta de
   ../apartamentos-turisticos-llanes-web). Uso: node scripts/legales.mjs  (después, node construir.mjs)
   Titular y NIF: los de su aviso legal actual (data/apartantiguo.json), marcados «por confirmar con el titular».
   Solo castellano; noindex en todas. */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const RAIZ = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const D = JSON.parse(fs.readFileSync(path.join(RAIZ, 'data/apartantiguo.json'), 'utf8'));
const T = D.telefonos, E = D.edificios;
const TEL = `<a href="tel:${T.principal.tel}">${T.principal.texto}</a> o <a href="tel:${T.otro.tel}">${T.otro.texto}</a>`;
const CORREO = `<a href="mailto:${D.correo}">${D.correo}</a>`;
const LLAVE = 'antiguo-cookies';
const TITULAR = `<dl>
  <dt>Titular</dt><dd>${D.titular.nombre}</dd>
  <dt>NIF</dt><dd>${D.titular.cif}</dd>
  <dt>Domicilio social</dt><dd>${D.titular.domicilio}</dd>
  <dt>Registro</dt><dd>Inscrita en el ${D.titular.registro}</dd>
  <dt>Nombre comercial</dt><dd>${D.nombre}</dd>
  <dt>Teléfono</dt><dd>${TEL}</dd>
  <dt>Correo</dt><dd>${CORREO}</dd>
  <dt>Registro de turismo</dt><dd>${E.altamirano.calle}: ${E.altamirano.registro} (Principado de Asturias). ${E['san-isidoro'].calle}: ${E['san-isidoro'].registro}, por confirmar.</dd>
</dl>
<p class="aviso">Por confirmar con el titular antes de publicar: estos datos son los de su aviso legal actual, su motor de reservas y la ficha de Turismo de Asturias. El correo del titular sale distinto en dos sitios (${D.titular.correo} y ${D.titular.correo_otro}). Esta web es una propuesta que nadie ha encargado todavía.</p>`;

const paginas = {
  'aviso-legal': {
    titulo: 'Aviso legal',
    cuerpo: `
<p>En cumplimiento del artículo 10 de la Ley 34/2002, de Servicios de la Sociedad de la Información y de Comercio Electrónico (LSSI-CE), estos son los datos del titular de esta web:</p>
${TITULAR}
<h2>Uso de la web</h2>
<p>Esta web informa sobre ${D.nombre}: dieciséis apartamentos turísticos en dos edificios del casco antiguo de Oviedo, en la ${E.altamirano.calle} y la ${E['san-isidoro'].calle}. El precio, la disponibilidad y las condiciones de cada reserva los da su motor de reservas o el propio establecimiento.</p>
<p>El buscador de «Reservar» abre el <b>motor de reservas real</b> de los apartamentos (FNS Booking) dentro de esta página o en otra pestaña. Las reservas que se hagan en él son de verdad y se rigen por las condiciones que enseña ese motor.</p>
<h2>Propiedad intelectual</h2>
<p>Los textos son de esta web; las descripciones de los apartamentos resumen las de su web actual. Las fotos de los apartamentos, del jardín y de los portales son las de su web actual. El logotipo es el suyo, tal cual.</p>
<p>La maqueta del casco antiguo se ha hecho con datos públicos: los edificios, de la Dirección General del Catastro (reutilización con cita de la fuente); el relieve y la ortofoto, del Instituto Geográfico Nacional («© Instituto Geográfico Nacional», CC BY 4.0); las calles, los sitios y las rutas a pie, de OpenStreetMap (© colaboradores de OpenStreetMap, ODbL, <a href="https://www.openstreetmap.org/copyright">openstreetmap.org/copyright</a>), con el enrutador OSRM.</p>
<p>La letra Instrument Sans se usa con su licencia libre (SIL Open Font License) y va alojada en esta misma web. Los iconos son de Phosphor Icons (licencia MIT).</p>
<h2>Responsabilidad</h2>
<p>Los enlaces a otras webs (el motor de reservas, el recorrido virtual, el mapa de Google y las rutas de Google Maps) llevan a servicios de terceros con sus propias condiciones. Los tiempos a pie y en coche son orientativos: no cuentan el tráfico, las esperas ni las obras. El precio «desde» es el que enseñaba su motor el día indicado.</p>
<h2>Ley aplicable</h2>
<p>Estas condiciones se rigen por la ley española.</p>`,
  },
  privacidad: {
    titulo: 'Política de privacidad',
    cuerpo: `
<h2>Responsable</h2>
${TITULAR}
<h2>Qué datos tratamos y para qué</h2>
<p>Los que nos das al escribirnos, al llamarnos o al reservar: nombre, teléfono, correo, las fechas, cuántos venís y lo que quieras contarnos. Los usamos para contestarte y gestionar tu reserva.</p>
<p>Al alojarte, la ley obliga a registrar los datos de los viajeros y comunicarlos a las autoridades (Real Decreto 933/2021).</p>
<h2>El buscador y el motor de reservas</h2>
<p>El buscador de esta web no guarda ni envía ningún dato tuyo: solo abre el motor y, si eliges San Isidoro, prepara un correo con las fechas que tú envías desde tu programa de correo. El motor de reservas es un servicio de FNS Booking: lo que escribas dentro lo trata por cuenta del establecimiento, con su propia política de privacidad, y lleva Google Analytics.</p>
<h2>Base legal y plazos</h2>
<p>La base es tu consentimiento al escribirnos, la gestión de la reserva que pides y, para el registro de viajeros, una obligación legal. Los datos se guardan mientras dura la relación y, después, el tiempo que exige la ley.</p>
<h2>Con quién se comparten</h2>
<p>Con nadie, salvo lo que obliga la ley (el registro de viajeros), el motor de reservas y el banco o la pasarela con que pagues.</p>
<h2>Tus derechos</h2>
<p>Puedes pedir el acceso, la rectificación, la supresión, la oposición, la limitación o la portabilidad de tus datos escribiendo a ${CORREO} o llamando al ${TEL}. Si crees que no se han respetado, puedes reclamar ante la Agencia Española de Protección de Datos (<a href="https://www.aepd.es">aepd.es</a>).</p>
<h2>Lo que guarda esta web en tu navegador</h2>
<p>Una sola cosa: <code>${LLAVE}</code> en el almacenamiento local, para recordar que ya has visto el aviso de cookies. Más detalles en <a href="cookies.html">cookies</a>.</p>`,
  },
  cookies: {
    titulo: 'Política de cookies',
    cuerpo: `
<p>Esta web no usa cookies propias de análisis ni de publicidad.</p>
<h2>Lo que se guarda en tu navegador</h2>
<ul>
  <li><b>${LLAVE}</b> (almacenamiento local): recuerda que has visto el aviso, para no enseñártelo en cada visita. Es técnica y no caduca sola; puedes borrarla desde tu navegador.</li>
</ul>
<h2>Servicios de terceros (solo si los pides)</h2>
<ul>
  <li><b>Motor de reservas (FNS Booking)</b>: se carga solo al pulsar «Buscar en su motor» o «Abrir su motor sin fechas». Lleva sus propias cookies y Google Analytics.</li>
  <li><b>Recorrido virtual (Matterport)</b>: solo se carga si pulsas «Abrir el recorrido virtual». Lleva sus propias cookies.</li>
  <li><b>Google Maps</b>: el mapa de «Llegar» solo se carga si pulsas «Ver el mapa de Google». A partir de ese momento, Google puede poner sus cookies. Los enlaces de las rutas abren Google Maps en otra pestaña.</li>
</ul>
<h2>Las letras, las fotos, las distancias y la maqueta</h2>
<p>Se sirven desde esta misma web y se dibujan en tu navegador: no ponen cookies ni llaman a otros servidores.</p>
<p>Puedes volver a ver el aviso desde «Preferencias de cookies», en el pie de la página.</p>`,
  },
  accesibilidad: {
    titulo: 'Declaración de accesibilidad',
    cuerpo: `
<p>El titular se compromete a que esta web sea accesible conforme a la norma UNE-EN 301 549 (nivel AA de las WCAG 2.1).</p>
<h2>Situación de cumplimiento</h2>
<p class="aviso">Por completar tras la revisión de accesibilidad previa a la publicación.</p>
<p>La web se ha construido para poder usarse entera con el teclado y con lector de pantalla: contrastes de al menos 4,5:1 en el texto, foco visible (con cuatro escuadras, como las que señalan una pieza en una maqueta), textos alternativos en las fotos, el calendario con flechas, los rótulos de la maqueta en texto normal y los minutos andando también en una lista. Las animaciones se quitan si tu sistema pide reducir el movimiento, y la maqueta se puede ver como plano, sin 3D.</p>
<h2>Contenido de terceros</h2>
<p>El motor de reservas (FNS Booking), el recorrido virtual (Matterport) y el mapa de Google no dependen de esta web: su accesibilidad es la de sus servicios.</p>
<h2>Contacto</h2>
<p>Si encuentras una barrera, llama al ${TEL} o escribe a ${CORREO}. Te daremos la información en un formato accesible.</p>`,
  },
};

const cabeza = (titulo) => `<!DOCTYPE html>
<html lang="es">
<head>
<meta charset="utf-8">
<meta name="robots" content="noindex, nofollow">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${titulo} · Apartantiguo</title>
<link rel="stylesheet" href="css/fuentes.css">
<link rel="stylesheet" href="css/base.css">
<link rel="stylesheet" href="css/legal.css">
<link rel="icon" href="marca/favicon.svg" type="image/svg+xml">
<link rel="icon" href="marca/favicon-32.png" sizes="32x32" type="image/png">
</head>`;
const MARCA = `<a class="legal-marca" href="./" aria-label="Apartantiguo, a la portada"><img src="marca/logo-original.webp" width="{{logo_w}}" height="{{logo_h}}" alt=""><span>Apartantiguo</span></a>`;

for (const [nombre, p] of Object.entries(paginas)) {
  fs.writeFileSync(path.join(RAIZ, `${nombre}.src.html`), `${cabeza(p.titulo)}
<body>
<header class="legal-cab">
  <div class="env">
    ${MARCA}
    <a class="volver" href="./">Volver a la portada</a>
  </div>
</header>
<main class="legal">
  <div class="env">
    <h1>${p.titulo}</h1>
${p.cuerpo}
  </div>
</main>
<footer class="legal-pie">
  <div class="env">
    <a href="aviso-legal.html">Aviso legal</a>
    <a href="privacidad.html">Privacidad</a>
    <a href="cookies.html">Cookies</a>
    <a href="accesibilidad.html">Accesibilidad</a>
  </div>
</footer>
</body>
</html>
`);
  console.log(`${nombre}.src.html`);
}
// el 404: una cartela de maqueta vacía, sobre la escayola
fs.writeFileSync(path.join(RAIZ, '404.src.html'), `${cabeza('Página no encontrada')}
<body class="no-hay">
  <main class="no">
    ${MARCA}
    <div class="no__cartela">
      <h1>Esta página no existe</h1>
      <p>En la maqueta no hay nada en este sitio: la página que buscas no está, o ha cambiado de dirección. Los apartamentos siguen en Altamirano, 13 y en San Isidoro, 10.</p>
      <p><a class="btn btn--marca" href="./">Volver a la portada</a></p>
    </div>
  </main>
</body>
</html>
`);
console.log('404.src.html');

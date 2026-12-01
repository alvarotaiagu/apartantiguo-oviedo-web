// Cómo llegar en coche: tiempos y kilómetros con OSRM (routing.openstreetmap.de, coche) desde el aeropuerto de Asturias,
// Gijón y León hasta el aparcamiento público más cercano a Altamirano (el casco es peatonal: el coche se deja ahí).
//   node scripts/llegar-rutas.mjs   → data/llegar.json
// - Los orígenes, buscados en Nominatim (OpenStreetMap) por nombre; se guarda el punto que devuelve.
// - El destino: el aparcamiento (tipo «parking») más cercano a Altamirano de data/mundo-sitios.json (agente Mundo: las
//   cifras a pie son las suyas). Si aún no existe, el portal de Altamirano de data/mundo-casas.json o, si tampoco, el de
//   DATOS (Turismo Asturias), y se anota.
// - Sin tráfico: orientativos. Agente de usuario genérico, una petición cada segundo.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const RAIZ = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const leerSi = (f) => { const p = path.join(RAIZ, f); return fs.existsSync(p) ? JSON.parse(fs.readFileSync(p, 'utf8')) : null; };
const D = leerSi('data/apartantiguo.json');
const SITIOS = leerSi('data/mundo-sitios.json');
const CASAS = leerSi('data/mundo-casas.json');
const UA = 'datos-mapa-script/1.0 (uso puntual)';
const dormir = (ms) => new Promise((r) => setTimeout(r, ms));
async function pedir(url) {
  for (let i = 0; i < 3; i++) {
    try {
      const r = await fetch(url, { headers: { 'User-Agent': UA, 'Accept-Language': 'es' }, signal: AbortSignal.timeout(40000) });
      if (r.ok) return r.json();
    } catch (e) { /* reintento */ }
    await dormir(2500);
  }
  throw new Error('sin respuesta: ' + url);
}

const alt = CASAS && CASAS.altamirano ? CASAS.altamirano : D.edificios.altamirano;
const dist = (a, b) => { const R = 6371000, r = Math.PI / 180; const x = (b.lon - a.lon) * r * Math.cos(((a.lat + b.lat) / 2) * r), y = (b.lat - a.lat) * r; return R * Math.hypot(x, y); };
let destino = { nombre: 'Calle Altamirano, 13 (el casco es peatonal: el coche se deja en un aparcamiento)', lat: alt.lat, lon: alt.lon, de: CASAS ? 'mundo-casas' : 'DATOS' };
if (SITIOS && Array.isArray(SITIOS.sitios)) {
  const parkings = SITIOS.sitios.filter((s) => /parking|aparcamiento/i.test(s.tipo || ''));
  if (parkings.length) {
    const p = parkings.sort((a, b) => dist(alt, a) - dist(alt, b))[0];
    destino = { nombre: p.nombre, id: p.id, lat: p.lat, lon: p.lon, de: 'mundo-sitios' };
  }
}
const ORIGENES = [
  { id: 'aeropuerto', nombre: 'el aeropuerto de Asturias', q: 'Aeropuerto de Asturias, Castrillón' },
  { id: 'gijon', nombre: 'Gijón', q: 'Plaza Mayor, Gijón, Asturias' },
  { id: 'leon', nombre: 'León', q: 'Plaza de Santo Domingo, León' },
];
const salida = { fecha: new Date().toISOString().slice(0, 10), destino, fuente: 'OSRM (routing.openstreetmap.de, coche) sobre OpenStreetMap (ODbL); orígenes de Nominatim', rutas: [] };
for (const o of ORIGENES) {
  const n = await pedir(`https://nominatim.openstreetmap.org/search?format=json&limit=1&q=${encodeURIComponent(o.q)}`);
  await dormir(1100);
  if (!n.length) { console.warn('sin origen', o.q); continue; }
  const lat = +n[0].lat, lon = +n[0].lon;
  const r = await pedir(`https://routing.openstreetmap.de/routed-car/route/v1/driving/${lon},${lat};${destino.lon},${destino.lat}?overview=false`);
  await dormir(1100);
  const ruta = r.routes && r.routes[0];
  if (!ruta) { console.warn('sin ruta', o.id); continue; }
  const fila = { id: o.id, nombre: o.nombre, lat, lon, osm: n[0].osm_type + '/' + n[0].osm_id, minutos: Math.round(ruta.duration / 60), km: Math.round(ruta.distance / 100) / 10 };
  salida.rutas.push(fila);
  console.log(o.id.padEnd(11), fila.minutos + ' min', fila.km + ' km', '←', n[0].display_name.slice(0, 70));
}
fs.writeFileSync(path.join(RAIZ, 'data/llegar.json'), JSON.stringify(salida, null, 1));
console.log('destino:', destino.nombre, '(' + destino.de + ') → data/llegar.json');

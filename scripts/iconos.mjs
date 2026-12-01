// Iconos (receta de ../apartamentos-turisticos-llanes-web): Phosphor Icons, peso «light» (licencia MIT), bajados de unpkg una
// vez a ref/raw/phosphor/ y montados en un sprite en línea (partes/iconos.html). Una sola familia y un solo peso.
//   node scripts/iconos.mjs
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const RAIZ = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const CACHE = path.join(RAIZ, 'ref/raw/phosphor');
fs.mkdirSync(CACHE, { recursive: true });
// nombre en la web → nombre en Phosphor (con alternativas)
const ICONOS = {
  cocina: ['cooking-pot'], induccion: ['fire-simple', 'fire'], lavavajillas: ['bowl-steam', 'bowl-food'], nevera: ['snowflake'], microondas: ['oven', 'microwave', 'cooking-pot'],
  cafe: ['coffee'], tostadora: ['bread'], menaje: ['fork-knife'], cama: ['bed'], sofa: ['couch'], mesa: ['chair'], tv: ['television-simple', 'television'], wifi: ['wifi-high'],
  armario: ['coat-hanger'], clima: ['thermometer-simple', 'thermometer'], toalla: ['drop'], secador: ['hair-dryer', 'wind'], ducha: ['shower'], espejo: ['mirror', 'circle-half'],
  lavadora: ['washing-machine', 't-shirt'], plancha: ['t-shirt'], ascensor: ['elevator', 'arrows-down-up'], llave: ['key'], nino: ['baby'], mantas: ['stack-simple', 'stack'],
  tel: ['phone'], correo: ['envelope-simple'], facebook: ['facebook-logo'], instagram: ['instagram-logo'], pin: ['map-pin'], mapa: ['map-trifold'], pie: ['person-simple-walk'],
  coche: ['car-simple', 'car'], tren: ['train-simple', 'train'], bus: ['bus'], avion: ['airplane-tilt', 'airplane'], parking: ['garage', 'car'], fuera: ['arrow-up-right'],
  cerrar: ['x'], 'flecha-izq': ['caret-left'], 'flecha-der': ['caret-right'], flecha: ['arrow-right'], mas: ['plus'], menos: ['minus'], calendario: ['calendar-blank'],
  info: ['info'], iglesia: ['church'], teatro: ['mask-happy'], sidra: ['beer-bottle', 'wine'], parque: ['tree'], mercado: ['storefront'], compras: ['shopping-bag'],
  edificio: ['buildings'], jardin: ['plant', 'flower'], personas: ['users'], cubo: ['cube'], plano: ['map-trifold'], estrella: ['star'], universidad: ['bank'], euro: ['currency-eur'],
  reloj: ['clock'], ojo: ['eye'], ok: ['check'], galeria: ['frame-corners', 'squares-four'], terraza: ['sun'], balcon: ['door-open', 'door'], escalera: ['stairs', 'steps'],
};
const UA = 'datos-mapa-script/1.0 (uso puntual)';
const dormir = (ms) => new Promise((r) => setTimeout(r, ms));
async function svg(n) {
  const f = path.join(CACHE, n + '-light.svg');
  if (fs.existsSync(f)) return fs.readFileSync(f, 'utf8');
  const r = await fetch(`https://unpkg.com/@phosphor-icons/core@2.1.1/assets/light/${n}-light.svg`, { headers: { 'User-Agent': UA }, signal: AbortSignal.timeout(30000) });
  await dormir(150);
  if (!r.ok) return null;
  const t = await r.text();
  if (!t.includes('<svg')) return null;
  fs.writeFileSync(f, t);
  return t;
}
let sprite = '<!-- Iconos: Phosphor Icons «light» (MIT, phosphoricons.com). Sprite generado por scripts/iconos.mjs: no editar a mano. -->\n<svg class="sprite" width="0" height="0" aria-hidden="true" focusable="false">\n';
const usados = {};
for (const [nombre, candidatos] of Object.entries(ICONOS)) {
  let hecho = false;
  for (const c of candidatos) {
    const t = await svg(c);
    if (!t) continue;
    const dentro = t.replace(/^[\s\S]*?<svg[^>]*>/, '').replace(/<\/svg>\s*$/, '').replace(/<rect width="256" height="256" fill="none"\/>/g, '').trim();
    sprite += `<symbol id="i-${nombre}" viewBox="0 0 256 256">${dentro}</symbol>\n`;
    usados[nombre] = c; hecho = true; break;
  }
  if (!hecho) console.warn('  SIN ICONO:', nombre, candidatos);
}
sprite += '</svg>\n';
fs.writeFileSync(path.join(RAIZ, 'partes/iconos.html'), sprite);
console.log(Object.keys(usados).length + ' iconos → partes/iconos.html', (sprite.length / 1024).toFixed(0) + ' KB', JSON.stringify(usados));

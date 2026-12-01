// Contraste de las parejas de color de css/base.css: WCAG 2 para el mínimo y APCA para comprobar el texto de los botones
// (claro u oscuro, el de mayor |Lc|). Receta de ../apartamentos-turisticos-llanes-web.   node scripts/paleta.mjs → sale con 1 si algo no llega
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const RAIZ = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const css = fs.readFileSync(path.join(RAIZ, 'css/base.css'), 'utf8');
function bloque(selector) {
  const i = css.indexOf(selector + ' {');
  if (i < 0) throw new Error('falta ' + selector);
  const v = {};
  for (const m of css.slice(css.indexOf('{', i) + 1, css.indexOf('\n}', i)).matchAll(/--([\w-]+):\s*(#[0-9A-Fa-f]{6})/g)) v[m[1]] = m[2];
  return v;
}
const canal = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);
const lum = (hex) => { const c = canal(hex).map((x) => (x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4)); return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]; };
export const contraste = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };
export function apca(texto, fondo) {
  const Y = (hex) => { const [r, g, b] = canal(hex).map((x) => x ** 2.4); let y = 0.2126729 * r + 0.7151522 * g + 0.072175 * b; return y < 0.022 ? y + (0.022 - y) ** 1.414 : y; };
  const t = Y(texto), f = Y(fondo);
  if (Math.abs(f - t) < 0.0005) return 0;
  const lc = f > t ? (f ** 0.56 - t ** 0.57) * 1.14 : (f ** 0.65 - t ** 0.62) * 1.14;
  return Math.abs(lc) < 0.1 ? 0 : (lc > 0 ? lc - 0.027 : lc + 0.027) * 100;
}
const filas = [];
const R = bloque(':root'), V = { ...R, ...bloque('.verde') };
const par = (v, a, b, min, que, donde) => filas.push([donde, a, b, v[a] || a, v[b] || b, min, que]);
for (const f of ['fondo', 'fondo-2', 'superficie', 'galeria']) {
  par(R, 'texto', f, 7, 'texto', 'claro'); par(R, 'texto-suave', f, 4.5, 'texto secundario', 'claro'); par(R, 'acento-texto', f, 4.5, 'enlaces', 'claro');
  par(R, 'marca-texto', f, 4.5, 'cifras y acentos de texto', 'claro'); par(R, 'piedra-texto', f, 4.5, '«por confirmar» y notas', 'claro');
  par(R, 'cobalto', f, 4.5, 'el cobalto como texto', 'claro');
  par(R, 'foco', f, 3, 'foco', 'claro'); par(R, 'linea-fuerte', f, 3, 'filetes que separan (gráfico)', 'claro');
}
par(R, 'linea-fuerte', 'superficie', 3, 'días pasados del calendario (inactivos)', 'claro');
par(R, 'sobre-acento', 'acento', 7, 'botón principal (verde)', 'claro'); par(R, 'sobre-acento', 'acento-fuerte', 7, 'botón al pasar', 'claro');
par(R, 'sobre-acento', 'marca', 4.5, 'días elegidos del calendario (verde)', 'claro');
par(R, 'sobre-acento', 'cobalto', 4.5, 'texto claro sobre el cobalto', 'claro');
par(R, 'texto', 'canto', 7, 'texto sobre el canto', 'claro');
for (const f of ['fondo', 'fondo-2', 'superficie']) {
  par(V, 'texto', f, 7, 'texto', 'verde'); par(V, 'texto-suave', f, 4.5, 'secundario', 'verde'); par(V, 'acento-texto', f, 4.5, 'enlaces', 'verde');
  par(V, 'piedra-texto', f, 4.5, '«por confirmar»', 'verde'); par(V, 'foco', f, 3, 'foco', 'verde'); par(V, 'linea-fuerte', f, 3, 'filetes (gráfico)', 'verde');
}
par(V, 'sobre-acento', 'acento', 7, 'botón sobre el verde', 'verde');
let mal = 0;
for (const [donde, a, b, ca, cb, min, que] of filas) {
  if (!/^#/.test(ca) || !/^#/.test(cb)) { console.log(`  falta --${a} o --${b}`); mal++; continue; }
  const c = contraste(ca, cb), ok = c >= min; if (!ok) mal++;
  console.log(`  ${ok ? 'ok ' : 'MAL'} ${c.toFixed(2).padStart(6)} ≥ ${String(min).padEnd(3)} ${donde.padEnd(6)} ${a} sobre ${b}  (${que})  APCA Lc ${apca(ca, cb).toFixed(0)}`);
}
console.log('\nTexto de los botones (APCA: el de mayor |Lc|):');
for (const [n, fondo, elegido, otro] of [['principal', R.acento, R['sobre-acento'], R.texto], ['sobre el verde', V.acento, V['sobre-acento'], '#FFFFFF']]) {
  const a = apca(elegido, fondo), b = apca(otro, fondo), bien = Math.abs(a) >= Math.abs(b);
  if (!bien) mal++;
  console.log(`  ${bien ? 'ok ' : 'MAL'} ${n.padEnd(14)} fondo ${fondo}: elegido ${elegido} Lc ${a.toFixed(0)} · el otro ${otro} Lc ${b.toFixed(0)}`);
}
console.log(mal ? `\n${mal} parejas por debajo` : '\nTodas las parejas llegan a su mínimo');
process.exitCode = mal ? 1 : 0;

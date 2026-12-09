// Общие помощники для всех модулей «стихии и сезоны» (те же, что в Mayhem City и пробах).
export const TAU = Math.PI * 2;
export const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
export const lerp = (a, b, t) => a + (b - a) * t;
export const smooth = t => t * t * (3 - 2 * t);
export const dist = (ax, ay, bx, by) => Math.hypot(bx - ax, by - ay);
export function angDiff(from, to) { let d = (to - from) % TAU; if (d > Math.PI) d -= TAU; else if (d < -Math.PI) d += TAU; return d; }
// повторяемый кубик: в тестах и в «одинаковом круге» результат один и тот же
export function rng(seed = 1) { let a = seed | 0; const r = () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  r.range = (lo, hi) => lo + r() * (hi - lo); r.chance = p => r() < p; r.int = n => Math.floor(r() * n); return r; }
// Целочисленный хэш, одинаковый в JS и GLSL (см. gibrid.mjs: HASH_GLSL) — процессор и видеокарта видят одно поле.
export const OFS = 32768;
export function ih(x, y) { let h = (Math.imul(x + OFS, 374761393) + Math.imul(y + OFS, 668265263)) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; }
export function hash(x, y, s = 0) { let h = (x * 374761393 + y * 668265263 + s * 982451653) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); h ^= h >>> 16; return (h >>> 0) / 4294967296; }
export function vnoise(x, y) { const ix = Math.floor(x), iy = Math.floor(y), fx = smooth(x - ix), fy = smooth(y - iy);
  return lerp(lerp(ih(ix, iy), ih(ix + 1, iy), fx), lerp(ih(ix, iy + 1), ih(ix + 1, iy + 1), fx), fy); }
// точка внутри многоугольника (льдина, двор, зона)
export function inPoly(pts, x, y) { let inside = false; for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) { const [xi, yi] = pts[i], [xj, yj] = pts[j];
  if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) inside = !inside; } return inside; }
// псевдо-3D «наклон от центра экрана»: крыши, фонари и вагоны на мосту смещаются от камеры
export const lean = (x, y, h, cx, cy, k = 0.0011) => [(x - cx) * h * k, (y - cy) * h * k];

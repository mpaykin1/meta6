// КАМЕРА, СТРИМИНГ И СКОРОСТЬ — как огромный мир идёт на телефоне без тормозов (из Atlas × Lithium 14–15).
// Правило: ../../01-stil-i-grafika/ATLAS_LITHIUM_MIR.md §8–9. Без DOM.

const sm = x => { x = Math.max(0, Math.min(1, x)); return x * x * (3 - 2 * x); };
// Облёт по кадрам (render): между кадрами smoothstep; если цель переезжает дальше 25, камера взлетает дугой (до +25),
// чтобы не лететь сквозь горы.
export function oblet(shots, u) { const n = shots.length - 1, k = ((Math.floor(u) % n) + n) % n; let f = u - Math.floor(u); f = sm(f);
  const lerp = (a, b) => a.map((v, i) => v + (b[i] - v) * f), E = lerp(shots[k][0], shots[k + 1][0]), T = lerp(shots[k][1], shots[k + 1][1]);
  const travel = Math.hypot(shots[k + 1][1][0] - shots[k][1][0], shots[k + 1][1][2] - shots[k][1][2]); if (travel > 25) E[1] += Math.sin(f * Math.PI) * Math.min(25, travel * .32); return { E, T }; }

// Камера вокруг цели: портретный экран отодвигает камеру (×1.23, дальние ×1.55), палец крутит az, наклон tilt, зум zoom.
export function vokrugCeli(E, T, { az = 0, tilt = 0, zoom = 1, portrait = false, minH = 2.2 } = {}) { let d = E.map((v, i) => v - T[i]); const dist = Math.hypot(...d);
  if (portrait) d = d.map(v => v * (dist > 60 ? 1.55 : 1.23)); d = d.map(v => v * zoom); const x = d[0], z = d[2];
  d[0] = x * Math.cos(az) + z * Math.sin(az); d[2] = z * Math.cos(az) - x * Math.sin(az); d[1] = Math.max(minH, d[1] + tilt); return T.map((v, i) => v + d[i]); }

// Адаптивное качество: средний кадр (ema) > 24 мс → разрешение ×0.87 (не ниже 0.6); < 18 мс → ×1.04 (до 1).
// Проверка раз в 120 кадров, чтобы картинка не «дышала». Пиксели устройства ограничены 1.4.
export function kachestvo(scale, ema) { if (ema > 24 && scale > .6) return Math.max(.6, scale * .87); if (ema < 18 && scale < 1) return Math.min(1, scale * 1.04); return scale; }
export const ema = (prev, dtMs) => prev * .97 + dtMs * .03;

// Рамка экрана для объёма (храм): 8 углов коробки в экран. Все за спиной → не рисовать вообще; часть за спиной → весь экран;
// иначе — прямоугольник (scissor). Дорогие проходы (луч, фильтр, сборка) работают только внутри него.
export function ramkaEkrana(box0, box1, E, F, R, U, lens, w, h) { const pts = []; let behind = 0;
  for (let i = 0; i < 8; i++) { const p = [i & 1 ? box1[0] : box0[0], i & 2 ? box1[1] : box0[1], i & 4 ? box1[2] : box0[2]], d = p.map((v, j) => v - E[j]), z = d[0] * F[0] + d[1] * F[1] + d[2] * F[2];
    if (z <= .1) { behind++; continue; } const dot = a => d[0] * a[0] + d[1] * a[1] + d[2] * a[2]; pts.push([w * .5 + dot(R) * lens * h / (2 * z), h * .5 + dot(U) * lens * h / (2 * z)]); }
  if (behind === 8) return { skip: true }; if (behind) return { full: true };
  const x = Math.max(0, Math.floor(Math.min(...pts.map(p => p[0])))), y = Math.max(0, Math.floor(Math.min(...pts.map(p => p[1])))), X = Math.min(w, Math.ceil(Math.max(...pts.map(p => p[0])))), Y = Math.min(h, Math.ceil(Math.max(...pts.map(p => p[1]))));
  if (X <= x || Y <= y) return { skip: true }; return { rect: [x, y, X - x, Y - y] }; }
// Расширить рамку на m пикселей (фильтру нужны соседи: шаг à-trous 2 → запас 4, очистка 8)
export const rasshirit = (r, m, w, h) => { const x = Math.max(0, r[0] - m), y = Math.max(0, r[1] - m); return [x, y, Math.min(w, r[0] + r[2] + m) - x, Math.min(h, r[1] + r[3] + m) - y]; };

// Стриминг дальних островов: плитки 48×48 в радиусе 7, LOD = расстояние в плитках (0…7, шаг сетки 1…16),
// ближние первыми, внутри круга 125 своя карта (плиток нет). Лишние плитки — освобождаются из видеопамяти.
export const SHAG_LOD = [1, 2, 3, 4, 6, 8, 12, 16];
export function nuzhnyePlitki(E, L = 48, R = 7, vnutri = 125) { const cx = Math.floor(E[0] / L), cz = Math.floor(E[2] / L), out = [];
  for (let dz = -R; dz <= R; dz++) for (let dx = -R; dx <= R; dx++) { const x = cx + dx, z = cz + dz, dist = Math.max(Math.abs(dx), Math.abs(dz)); if (Math.hypot((x + .5) * L, (z + .5) * L) < vnutri) continue; out.push({ x, z, dist, lod: Math.min(7, dist), key: x + ',' + z }); }
  return out.sort((a, b) => a.dist - b.dist); }
// План кадра: что выбросить (нет в нужных), что строить (нет в кэше или LOD поменялся), не больше budget за кадр.
export function planStriminga(cache, wanted, budget = 1) { const keys = new Map(wanted.map(a => [a.key, a.lod])), dispose = [...cache.keys()].filter(k => !keys.has(k)), build = [];
  for (const a of wanted) { const o = cache.get(a.key); if (o && o.lod === a.lod) continue; build.push(a); if (build.length >= budget) break; } return { dispose, build }; }
// Плитка дальнего моря: квад воды только там, где под ним глубоко И он вне круглого океана (r > 149) — иначе два моря
// на одной высоте мерцают прямыми краями (ошибка версии 14, исправлена в 15).
export const nuzhnaVodaPlitki = (corners, h) => Math.min(...corners.map(p => h(p[0], p[2]))) < -1.1 && Math.max(...corners.map(p => Math.hypot(p[0], p[2]))) > 149;

// Трава по расстоянию: ближе 60 — вся, до 95 — 60%, дальше — 35%, сверху (камера выше 48) — 20%. Экземпляры перемешаны,
// поэтому первые N — равномерная выборка по всему полю: густота падает плавно, без проплешин.
export function travaDolya(dist, high, scale) { if (high) return .2; return Math.min(scale < .8 ? .65 : 1, dist < 60 ? 1 : dist < 95 ? .6 : .35); }

// Звук комнаты: 18 лучей по сфере Фибоначчи от слушателя; доля попаданий = «закрытость», средняя дистанция = размер.
// Эхо выбирается из 4 импульсов (0.3, 0.8, 1.8, 4 с) смешиванием двух соседних.
export function zvukKomnaty(hits, sumDist) { const enclosure = hits / 18, avg = sumDist / Math.max(1, hits), T = Math.min(4, .3 + 3.7 * enclosure * enclosure * Math.min(1, avg / 5)), slots = [.3, .8, 1.8, 4], w = [0, 0, 0, 0];
  if (T >= 4) w[3] = 1; else { const j = Math.max(0, slots.findIndex(v => v > T) - 1), f = Math.log(T / slots[j]) / Math.log(slots[j + 1] / slots[j]); w[j] = 1 - f; w[j + 1] = f; }
  return { enclosure, T, ves: w, delay: Math.min(.16, Math.max(.008, 2 * avg / 343)) }; }
export const sferaLuchey = (n = 18) => Array.from({ length: n }, (_, j) => { const y = 1 - 2 * (j + .5) / n, a = j * 2.39996, r = Math.sqrt(1 - y * y); return [r * Math.cos(a), y, r * Math.sin(a)]; });

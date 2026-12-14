// МЕХАНИЗМЫ И СУЩЕСТВА НА ОБЩИХ ЧАСАХ — всё движется от одного времени t, поэтому сохраняется, повторяется и не рассинхронится.
// Правило: ../../01-stil-i-grafika/ATLAS_LITHIUM_MIR.md §7. Позы считаются в JS, меш один — сдвигается матрицей поворота (mat3) и точкой.
import { smooth, mix, tide } from './relef.mjs';
const TAU = Math.PI * 2;

// Матрицы 3×3 (столбцами, как ждёт uniformMatrix3fv)
export const yaw = a => [Math.cos(a), 0, -Math.sin(a), 0, 1, 0, Math.sin(a), 0, Math.cos(a)];
export const roll = a => [Math.cos(a), Math.sin(a), 0, -Math.sin(a), Math.cos(a), 0, 0, 0, 1];
export const pitchX = a => [1, 0, 0, 0, Math.cos(a), Math.sin(a), 0, -Math.sin(a), Math.cos(a)];
export const mult = (a, b) => Array.from({ length: 9 }, (_, i) => { const r = i % 3, c = i - r; return a[r] * b[c] + a[r + 3] * b[c + 1] + a[r + 6] * b[c + 2]; });
export const apply = (M, p) => [M[0] * p[0] + M[3] * p[1] + M[6] * p[2], M[1] * p[0] + M[4] * p[1] + M[7] * p[2], M[2] * p[0] + M[5] * p[1] + M[8] * p[2]];
// segment: матрица, которая ставит единичный цилиндр (0,0,0)-(0,1,0) между точками a и b — кость ноги, рука стража
export function segment(a, b) { const d = b.map((v, i) => v - a[i]), l = Math.hypot(...d) || 1, u = d.map(v => v / l);
  const t = Math.abs(u[2]) > .94 ? [1, 0, 0] : [0, 0, 1]; let x = [u[1] * t[2] - u[2] * t[1], u[2] * t[0] - u[0] * t[2], u[0] * t[1] - u[1] * t[0]]; const xl = Math.hypot(...x); x = x.map(v => v / xl);
  const z = [x[1] * u[2] - x[2] * u[1], x[2] * u[0] - x[0] * u[2], x[0] * u[1] - x[1] * u[0]]; return [...x, ...d, ...z]; }

// Разводной мост: цель 0…1.12 рад по синусу времени или по кнопке; реальный угол догоняет со скоростью 0.42 рад/с (вес пролёта)
export function mostUgol(actual, goal, dt) { return actual + Math.max(-dt * .42, Math.min(dt * .42, goal - actual)); }
export const mostCel = (t, manual = null) => manual === null ? 1.12 * smooth(0, 1, .5 + .5 * Math.sin(t * .38 - 1.3)) : manual;

// Канатная дорога: трос провисает параболой (максимум 2.2 в середине), кабина едет туда-обратно (cos)
export const cable = (A, B, f, off = 0) => [mix(A[0], B[0], f), mix(A[1], B[1], f) + 2.9 - 2.2 * 4 * f * (1 - f), mix(A[2], B[2], f) + off];
export const gondola = (A, B, t) => cable(A, B, .5 - .5 * Math.cos(t * .22));

// Шлюз: 24-секундный цикл — открыть запад, поднять воду, открыть восток, опустить. Лодка стоит на воде.
export function lockState(s, low, high, K0 = 41) { const f = (s % 24 + 24) % 24;
  const h = f < 4 ? low : f < 11 ? mix(low, high, smooth(4, 11, f)) : f < 16 ? high : f < 23 ? mix(high, low, smooth(16, 23, f)) : low;
  return { h, west: 1 - smooth(1, 4, f), east: smooth(11, 13, f) * (1 - smooth(14, 16, f)), x: K0 + .35 * Math.sin(f * TAU / 24) }; }

// Железная дорога «восьмёрка»: две петли радиуса r касаются в стрелке; на каждом круге поезд меняет петлю.
export function railPath(C, r, Y, k, a, off = 0) { const s = k === 0 ? -1 : 1; return [C[0] + s * r * (1 - Math.cos(a)) + s * off * Math.cos(a), Y, C[1] + (r - off) * Math.sin(a)]; }
// train(d): пройденный путь d → точка, курс, угол колеса d/радиус (колесо не проскальзывает)
export function train(C, r, Y, d, wheelR = .30) { const lap = Math.floor(d / (TAU * r)), a = ((d / r) % TAU + TAU) % TAU, k = ((lap % 2) + 2) % 2, s = k === 0 ? -1 : 1;
  return { p: railPath(C, r, Y, k, a), kurs: -Math.atan2(Math.cos(a), s * Math.sin(a)), koleso: -d / wheelR, petlya: k }; }

// Киты: каждые 18 с выпрыгивают по очереди (смещение 6 с); наклон тела = скорость подъёма (нос вверх при взлёте)
export function whalePose(i, s, W = [86, 10]) { const a = s * .13 + i * 2.094, u = ((s + i * 6) % 18 + 18) % 18;
  const rise = u > 3 && u < 9 ? Math.sin((u - 3) * Math.PI / 6) ** 2 : 0, dRise = u > 3 && u < 9 ? Math.PI / 6 * Math.sin((u - 3) * Math.PI / 3) : 0;
  return { pos: [W[0] + 6 * Math.cos(a), tide(s) - 1.65 + 4.8 * rise, W[1] + 5.5 * Math.sin(a)], yaw: Math.atan2(5.5 * Math.cos(a), -6 * Math.sin(a)), pitch: Math.atan2(dRise * 4.8, .78) * .65, ph: i * 3.7, rise }; }
// Крабы: бродят по спирали подсолнуха, а прилив гонит их на 6.2 вверх по пляжу
export function crabPose(i, s, C = [72, -29], ground = () => 0) { const a = i * 2.39996 + s * (.10 + .014 * (i % 3)), r = 1.4 + 3.6 * Math.sqrt((i + .5) / 24);
  const x = C[0] + Math.cos(a) * r; let z = C[1] + 4.8 + Math.sin(a) * r * .61; z += 6.2 * smooth(-1.45, -.43, tide(s)); return { pos: [x, ground(x, z) + .24, z], yaw: a, ph: i * 1.73 }; }

// Олени: стадо по эллипсам; шаг ноги — синус, диагональные пары в противофазе; копыто ставится на землю (ground)
export function deerPath(t, i, C = [1, 51]) { const a = t * .12 - i * .105, rx = 6.8 + (i % 3) * .9, rz = 4.8 + (i % 4) * .65; return { x: C[0] + rx * Math.cos(a), z: C[1] + rz * Math.sin(a), angle: -Math.atan2(rz * Math.cos(a), -rx * Math.sin(a)) }; }
export function deerLeg(t, i, k) { const ph = t * 4.8 - i * .71, p = ph + (k === 0 || k === 3 ? 0 : Math.PI); return { stride: .20 * Math.sin(p), lift: .13 * Math.max(0, Math.cos(p)) }; }
// Каменный страж просыпается, когда игрок ближе 32 и полностью — ближе 12 (active 0…1)
export const strazhAktiven = dist => 1 - smooth(12, 32, dist);

// Дирижабль по кругу радиуса 13 и пропеллер (матрица = курс × вращение 18 рад/с)
export function airship(t, X, Y, Z) { const a = t * .12; return { P: [X + 13 * Math.cos(a), Y + 5 + .48 * Math.sin(t * 1.2), Z + 13 * Math.sin(a)], M: yaw(-a - Math.PI / 2), prop: mult(yaw(-a - Math.PI / 2), roll(t * 18)) }; }

// Опоры для героя (support): плоские площадки, мост, рельсы. Возвращает высоту пола или −1e4, если тут опоры нет.
export function opora(platforms, x, z, near) { let h = -1e4; for (const o of platforms) if (Math.hypot(x - o.p[0], z - o.p[2]) < o.r * .91 && near >= o.p[1] - .25) h = Math.max(h, o.p[1]); return h; }

// РЕЛЬЕФ ОДНОЙ ФУНКЦИЕЙ — острова, река, берег, бездна, бесконечные дальние земли (из Atlas × Lithium).
// Правило: ../../01-stil-i-grafika/ATLAS_LITHIUM_MIR.md §4. Одна функция высоты = сетка земли, вода, коллизия героя, звук, камера.

export const mix = (a, b, t) => a + (b - a) * t;
export const smooth = (a, b, x) => { const f = Math.max(0, Math.min(1, (x - a) / (b - a))); return f * f * (3 - 2 * f); };

// height(s,x,z): профиль острова s в его локальных координатах. 0 — травяная долина с холмом, 1 — огненная, 2 — кристаллы,
// 3 — каменные гряды (без впадины под пруд), 4 — ночной лес. Центр ниже воды = пруд, края поднимаются.
export function height(s, x, z) {
  const r0 = Math.hypot(x * .84, z * .94), r = Math.min(r0, 8) + Math.max(0, r0 - 8) * .24, wave = .20 * Math.sin(x * .83 + z * .27) + .14 * Math.cos(z * 1.4 - x * .3) + .09 * Math.sin(x * 2.1 - z * 1.6);
  if (s == 0) return -1.15 + Math.max(0, r - 3.1) * .52 + wave + 2.1 * Math.exp(-((x + 6) ** 2 + (z + 5) ** 2) / 6);
  if (s == 1) return -.5 + Math.max(0, r - 2.7) * .43 + wave * .9 + 3.3 * Math.exp(-((x + 3.9) ** 2 + (z + 6) ** 2) / 8);
  if (s == 2) return -.7 + Math.max(0, r - 2.2) * .52 + wave + 2.1 * Math.exp(-((x - 4) ** 2 + (z + 5) ** 2) / 7);
  if (s == 3) return .35 + .62 * Math.sin(x * .42 + Math.sin(z * .37) * 1.8) + .42 * Math.cos(z * .48 - x * .18) + .17 * Math.sin(z * .95);
  return -.43 + Math.max(0, r - 2.8) * .46 + wave;
}

// Река с извилистым берегом (БЕЗ РОВНЫХ КРАЁВ): ширина колеблется двумя синусами, за водопадом русло уходит вниз.
export const bankW = x => 3 + .65 * Math.sin(x * .26) + .27 * Math.sin(x * .8);
export const riverW = x => x < -12 ? -.8 * Math.min(1, (-12 - x) * 1.8) : 0;
export function meadow(x, z) { const d = Math.abs(z) - bankW(x); return d < 0 ? riverW(x) - .46 : riverW(x) + .28 + Math.min(Math.max(d, 0) * .38, 1.25) + .26 * Math.sin(x * .32) * Math.cos(z * .42) + .16 * Math.sin(z * .83 + x * .45); }

// Смешать острова в один материк: вес 1/d⁵ (ближний остров главный, швы мягкие), у самого острова — его точный профиль.
export function smeshatOstrova(x, z, centers, profil = height) {
  let total = 0, hs = 0, closest = 1e9, bi = 0;
  for (let i = 0; i < centers.length; i++) { const dx = x - centers[i][0], dz = z - centers[i][1], d = Math.hypot(dx, dz); if (d < closest) { closest = d; bi = i; }
    const k = 1 / Math.pow(Math.max(5, d), 5); total += k; hs += profil(i, dx, dz) * k; }
  return mix(profil(bi, x - centers[bi][0], z - centers[bi][1]), hs / total, smooth(14, 23, closest));
}

export const CENTERS = [[44, 0], [37, -40], [-37, -40], [-44, 0], [0, 44]];
// globalHeight Atlas целиком: острова + центральная долина с рекой + рукав реки к восточному морю + неровный край материка
// (радиус 77 ± синусы) + бездна под подводным дворцом + бухта приливных руин.
export function globalHeight(x, z) {
  let h = smeshatOstrova(x, z, CENTERS);
  const cw = 1 - smooth(0, 9, Math.max(Math.abs(x) - 24.8, Math.abs(z) - 19.8)); h = mix(h, meadow(x, z), cw);
  if (x > 24.5 && x < 44) { const width = mix(bankW(x), 3.6, smooth(26, 40, x)), v = (1 - smooth(width - .7, width + .8, Math.abs(z))) * smooth(24.5, 27, x) * (1 - smooth(39, 44, x)); h = mix(h, -.52, v); }
  const a = Math.atan2(z, x), edge = 77 + 4 * Math.sin(a * 3.1 + .6) + 2.8 * Math.sin(a * 7), rim = smooth(edge - 7, edge + 5, Math.hypot(x, z));
  const base = mix(h, -2.7 + .12 * Math.sin(x * .3) * Math.cos(z * .4), rim) - 9.8 * (1 - smooth(9, 19, Math.hypot(x - 86, z - 35)));
  const bay = 1 - smooth(5, 12, Math.hypot(x - 72, z + 26)); return mix(base, -1.28 + .105 * (z + 26) + .075 * Math.sin(x * 1.1), bay);
}

// Дальние бесконечные острова (стриминг): шум с зерном + хребты; до радиуса 145 — море, 145…185 — плавный подъём суши.
const hash2 = (x, z) => { let v = Math.imul(x, 374761393) + Math.imul(z, 668265263) | 0; v = Math.imul(v ^ (v >>> 13), 1274126177); return ((v ^ (v >>> 16)) >>> 0) / 4294967295; };
export function noise(x, z) { const i = Math.floor(x), j = Math.floor(z); let u = x - i, v = z - j; u = u * u * (3 - 2 * u); v = v * v * (3 - 2 * v); return mix(mix(hash2(i, j), hash2(i + 1, j), u), mix(hash2(i, j + 1), hash2(i + 1, j + 1), u), v); }
export function dalnieZemli(x, z) { const d = Math.hypot(x, z), v = noise(x * .009, z * .009) * .67 + noise(x * .027, z * .027) * .24 + noise(x * .08, z * .08) * .09, ridge = 1 - Math.abs(2 * noise(x * .019 + 71, z * .019 - 14) - 1);
  const land = -3.8 + Math.max(0, v - .40) * 31 + ridge * ridge * Math.max(0, v - .51) * 22 + noise(x * .17, z * .17) * .55; return mix(-2.7, land, smooth(145, 185, d)); }

// Прилив: одни часы на всё (вода, крабы, открытая дорога, звук). Период 2π/0.23 ≈ 27 с.
export const tide = s => -1.15 + .72 * Math.sin(s * .23);
// Ледник: девять плит, между ними настоящие трещины (iceTop — высота плиты, edge — край j-й трещины).
export function iceTop(x, z, IX = -37, IZ = -62, base = 0) { const u = (x - IX) / 7.4, v = (z - IZ) / 9, h = Math.max(0, 1 - u * u); return base + Math.max(0, 4.5 - 2.8 * v) * Math.pow(h, .64) + .22 * Math.sin(x * 2.2 + z * .9); }
export const edge = (z, j, IX = -37) => IX - 7.4 + 14.8 * j / 9 + .25 * Math.sin(z * .8 + j * 2.7) + .12 * Math.sin(z * 2.4 + j);
// Дюны ползут: гребни бегут по ветру, а холм за руиной растёт 32 с и засыпает ворота. ТО ЖЕ уравнение в вершинном шейдере.
export function lift(x, z, t, SX = -58, SZ = -20) { const u = x - SX, v = z - SZ, env = 1 - smooth(8, 14, Math.hypot(u, v)), ridge = Math.pow(.5 + .5 * Math.sin(u * .64 + v * .29 - t * .32 + .9 * Math.sin(v * .41)), 3), pile = Math.exp(-((u - 2) ** 2 + (v - 1) ** 2) * .13); return env * (.18 + 1.85 * ridge + 4.15 * pile * smooth(0, 32, t)); }

// Сетка высот на шаг step (landMap): высоты считаются ОДИН раз в массив, нормали — разностью соседей.
export function setkaVysot(f, min, max, step) { const N = Math.round((max - min) / step), hh = new Float32Array((N + 1) * (N + 1));
  for (let i = 0; i <= N; i++) for (let j = 0; j <= N; j++) hh[i * (N + 1) + j] = f(min + i * step, min + j * step); return { N, hh, at: (i, j) => hh[i * (N + 1) + j] }; }

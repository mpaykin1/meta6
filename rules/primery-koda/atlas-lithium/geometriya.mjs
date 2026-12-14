// ПРОЦЕДУРНАЯ ГЕОМЕТРИЯ — весь мир Atlas собран из десятка строителей; файл моделей не нужен (0 КБ ассетов).
// Правило: ../../01-stil-i-grafika/ATLAS_LITHIUM_MIR.md §3. Формат вершины как в игре: позиция 3 + нормаль 3 + материал 1 + aux 2 = 9 чисел.
// aux.x — «высота на стебле/ветке» для ветра (0 у корня), aux.y — фаза: у каждой травинки и листа свой ритм.

export const add = (a, b) => a.map((x, i) => x + b[i]), sub = (a, b) => a.map((x, i) => x - b[i]), mul = (a, s) => a.map(x => x * s);
export const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
export const norm = a => mul(a, 1 / (Math.hypot(...a) || 1));
const TAU = Math.PI * 2;

// Набор строителей над одним массивом вершин. rnd — случайность с зерном (одно зерно = тот же мир при каждой загрузке).
export function sozdatGeometriyu(rnd = Math.random) {
  const G = { verts: [] }, rand = (a, b) => a + (b - a) * rnd();
  // tri: треугольник с плоской нормалью или нормалями вершин (рельеф — гладкий)
  G.tri = (a, b, c, m, aa = [0, 0], ab = aa, ac = aa, ns) => { const n = norm(cross(sub(b, a), sub(c, a))); [a, b, c].forEach((p, i) => G.verts.push(...p, ...(ns ? ns[i] : n), m, ...[aa, ab, ac][i])); };
  G.quad = (a, b, c, d, m, aa = [0, 0], ab = aa, ac = aa, ad = aa) => { G.tri(a, b, c, m, aa, ab, ac); G.tri(a, c, d, m, aa, ac, ad); };
  // tube: сужающаяся труба — стволы, ветки, колонны, рельсы, тросы, лианы. wa/wb — «высота для ветра» на концах.
  G.tube = (a, b, r1, r2, m, N = 7, wa = 0, wb = 0) => { const d = norm(sub(b, a)), u = norm(cross(d, Math.abs(d[1]) > .9 ? [1, 0, 0] : [0, 1, 0])), v = cross(d, u);
    for (let i = 0; i < N; i++) { const s = TAU * i / N, e = TAU * (i + 1) / N, q = k => add(mul(u, Math.cos(k)), mul(v, Math.sin(k)));
      G.quad(add(a, mul(q(s), r1)), add(a, mul(q(e), r1)), add(b, mul(q(e), r2)), add(b, mul(q(s), r2)), m, [wa, 0], [wa, 0], [wb, 0], [wb, 0]); } };
  // rock: валун из 4 колец с шумом радиуса — ни один камень не повторяет другой
  G.rock = (x, y, z, sx, sy, sz, m = 2, N = 8) => { const rows = []; for (let j = 0; j < 4; j++) { const h = [-.24, .08, .63, 1][j], r = [.63, 1, .78, .13][j], row = [];
      for (let i = 0; i < N; i++) { const a = TAU * i / N + .18 * j, k = rand(.8, 1.2); row.push([x + Math.cos(a) * sx * r * k, y + h * sy + rand(-.07, .07) * sy, z + Math.sin(a) * sz * r * k]); } rows.push(row); }
    for (let j = 0; j < 3; j++) for (let i = 0; i < N; i++) G.quad(rows[j][i], rows[j][(i + 1) % N], rows[j + 1][(i + 1) % N], rows[j + 1][i], m);
    for (let i = 0; i < N; i++) G.tri(rows[3][i], rows[3][(i + 1) % N], [x, y + sy * 1.06, z], m); };
  // crystal: шестигранный кристалл с наклоном; aux.y = фаза пульса свечения
  G.crystal = (x, y, z, h, r, m = 6, tilt = .15) => { const N = 6, b = [], top = [], a = rand(0, TAU), dx = rand(-tilt, tilt) * h, dz = rand(-tilt, tilt) * h;
    for (let i = 0; i < N; i++) { const k = a + i * TAU / N; b.push([x + Math.cos(k) * r, y, z + Math.sin(k) * r]); top.push([x + dx + Math.cos(k) * r * .83, y + h * .74, z + dz + Math.sin(k) * r * .83]); }
    for (let i = 0; i < N; i++) { const j = (i + 1) % N; G.quad(b[i], b[j], top[j], top[i], m, [0, a]); G.tri(top[i], top[j], [x + dx * 1.3, y + h, z + dz * 1.3], m, [0, a]); } };
  // blade: изогнутая травинка/лист из двух сегментов; корень aux.x=0, середина .35, кончик 1 — ветер гнёт только верх
  G.blade = (x, y, z, h, w, a, m = 3) => { const dx = Math.cos(a) * w, dz = Math.sin(a) * w, bend = rand(.1, .35) * h, side = a + Math.PI / 2, ph = rand(0, TAU);
    const b = [x, y, z], mid = [x + Math.cos(side) * bend * .3, y + h * .52, z + Math.sin(side) * bend * .3], tip = [x + Math.cos(side) * bend, y + h, z + Math.sin(side) * bend];
    G.quad(add(b, [-dx, 0, -dz]), add(b, [dx, 0, dz]), add(mid, [dx * .65, 0, dz * .65]), add(mid, [-dx * .65, 0, -dz * .65]), m, [0, ph], [0, ph], [.35, ph], [.35, ph]);
    G.tri(add(mid, [-dx * .65, 0, -dz * .65]), add(mid, [dx * .65, 0, dz * .65]), tip, m, [.35, ph], [.35, ph], [1, ph]); };
  // ell (oval): эллипсоид — облака, кроны, тела животных, капли, медузы
  G.ell = (c, r, m, N = 16, K = 8) => { const p = (i, j) => { const a = Math.PI * i / K, b = TAU * j / N; return [c[0] + r[0] * Math.cos(a), c[1] + r[1] * Math.sin(a) * Math.cos(b), c[2] + r[2] * Math.sin(a) * Math.sin(b)]; };
    for (let i = 0; i < K; i++) for (let j = 0; j < N; j++) G.quad(p(i, j), p(i + 1, j), p(i + 1, j + 1), p(i, j + 1), m); };
  // box (block, slab): плита/блок без нижней грани — кладка, ступени, шлюзы, вагоны
  G.box = (x, y, z, w, h, d, m) => { const A = [x - w / 2, y, z - d / 2], B = [x + w / 2, y, z - d / 2], C = [x + w / 2, y, z + d / 2], D = [x - w / 2, y, z + d / 2], up = p => add(p, [0, h, 0]);
    G.quad(up(A), up(D), up(C), up(B), m); G.quad(A, B, up(B), up(A), m); G.quad(B, C, up(C), up(B), m); G.quad(C, D, up(D), up(C), m); G.quad(D, A, up(A), up(D), m); };
  // disc: круг-портал с радиальным aux (0.5,0.5 в центре) — для шейдера волн от центра
  G.disc = (x, y, z, r, m, N = 48) => { for (let i = 0; i < N; i++) { const a = TAU * i / N, b = TAU * (i + 1) / N;
    G.tri([x, y, z], [x + r * Math.cos(a), y + r * Math.sin(a), z], [x + r * Math.cos(b), y + r * Math.sin(b), z], m, [.5, .5], [.5 + .5 * Math.cos(a), .5 + .5 * Math.sin(a)], [.5 + .5 * Math.cos(b), .5 + .5 * Math.sin(b)]); } };
  // ring: кольцо из труб — перила, обода, армиллярная сфера
  G.ring = (C, r, m, width = .11, N = 40) => { for (let j = 0; j < N; j++) { const a = j * TAU / N, b = (j + 1) * TAU / N; G.tube(add(C, [r * Math.cos(a), 0, r * Math.sin(a)]), add(C, [r * Math.cos(b), 0, r * Math.sin(b)]), width, width, m, 5); } };
  G.count = () => G.verts.length / 9;
  // Пометить кусок как «сосуд»: материал +100 — шейдер качает его как лодку (весь кусок одним телом)
  G.vessel = start => { for (let i = start + 6; i < G.verts.length; i += 9) G.verts[i] += 100; };
  return G;
}

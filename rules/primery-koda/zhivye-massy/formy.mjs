// Формы: каждая вершина [x, y, z, гибкость 0…1]. 0 — закреплено, 1 — движется сильнее всего.
const TAU = Math.PI * 2;
const norm = a => { const l = Math.hypot(...a) || 1; return a.map(x => x / l); };
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
export const tri = (m, a, b, c) => { for (const p of [a, b, c]) m.push(p[0], p[1], p[2], p[3] || 0); };
export const quad = (m, a, b, c, d) => { tri(m, a, b, c); tri(m, a, c, d); };

export function tube(m, a, b, r0, r1, n = 5, w0 = 0, w1 = 0) {
  const d = norm(b.map((x, i) => x - a[i])), u = norm(cross(d, Math.abs(d[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0]));
  const v = cross(d, u);
  const at = (c, r, k, w) => [...c.map((x, i) => x + r * (u[i] * Math.cos(k * TAU / n) + v[i] * Math.sin(k * TAU / n))), w];
  for (let i = 0; i < n; i++) quad(m, at(a, r0, i, w0), at(a, r0, i + 1, w0), at(b, r1, i + 1, w1), at(b, r1, i, w1));
  return m;
}
export function ball(m, x, y, z, rx, ry, rz, n = 7, rings = 4, w = 0, rough = 0) {
  const at = (i, j) => {
    const p = i * Math.PI / rings, a = j * TAU / n, k = 1 + rough * Math.sin((j % n) * 9 + i * 5);
    return [x + rx * Math.sin(p) * Math.cos(a) * k, y + ry * Math.cos(p) * k, z + rz * Math.sin(p) * Math.sin(a) * k,
      typeof w === 'function' ? w(i / rings) : w];
  };
  for (let i = 0; i < rings; i++) for (let j = 0; j < n; j++) quad(m, at(i, j), at(i + 1, j), at(i + 1, j + 1), at(i, j + 1));
  return m;
}
export function box(m, x, y, z, w, h, d, flex = 0) {
  const p = [-1, 1].flatMap(a => [-1, 1].flatMap(b => [0, 1].map(c => [x + a * w / 2, y + c * h, z + b * d / 2, flex * (1 - c)])));
  for (const f of [[0, 1, 3, 2], [4, 6, 7, 5], [0, 4, 5, 1], [2, 3, 7, 6], [1, 5, 7, 3], [0, 2, 6, 4]]) quad(m, ...f.map(i => p[i]));
  return m;
}
export const sprite = () => { const m = []; quad(m, [-0.5, -0.5, 0], [0.5, -0.5, 0], [0.5, 0.5, 0], [-0.5, 0.5, 0]); return m; };

// ---- растения ----
export function blade(width = 0.07, parts = 2, lean = 0.2) { // плоская травинка: 3 треугольника вместо 36
  const m = [], at = (k, s) => [s * width * (1 - k * 0.6), k, lean * k * k, k];
  for (let i = 0; i < parts; i++) {
    const a = i / (parts + 1) * 1.1, b = (i + 1) / (parts + 1) * 1.1;
    quad(m, at(a, -1), at(a, 1), at(b, 1), at(b, -1));
  }
  const top = parts / (parts + 1) * 1.1; tri(m, at(top, -1), at(top, 1), [0, 1, lean, 1]);
  return m;
}
export const tuft = () => [0, 1, 2].flatMap(i => {
  const m = blade(0.06, 1, 0.3), c = Math.cos(i * 2.1), s = Math.sin(i * 2.1), out = [];
  for (let k = 0; k < m.length; k += 4) out.push(m[k] * c - m[k + 2] * s + c * 0.1, m[k + 1], m[k] * s + m[k + 2] * c + s * 0.1, m[k + 3]);
  return out;
});
export function petals(n = 6, size = 0.16) {
  const m = [];
  for (let i = 0; i < n; i++) {
    const a = i * TAU / n, p = (k, r, y) => [Math.cos(a + k) * r, 1 + y, Math.sin(a + k) * r, 1];
    quad(m, [0, 0.98, 0, 1], p(-0.45, size * 0.75, 0.05), p(0, size * 1.25, 0.09), p(0.45, size * 0.75, 0.05));
  }
  return m;
}
export const heart = () => { const m = []; for (let i = 0; i < 5; i++) tri(m, [0, 1.08, 0, 1], ...[i, i + 1].map(k => [Math.cos(k * TAU / 5) * 0.07, 1, Math.sin(k * TAU / 5) * 0.07, 1])); return m; };
export function fern() {
  const m = [];
  for (let k = 0; k < 6; k++) {
    const a = k * TAU / 6, at = (f, s = 0) => [Math.cos(a + s * 0.25 * (1 - f)) * f * 0.7, Math.sin(f * 2.2) * 0.6, Math.sin(a + s * 0.25 * (1 - f)) * f * 0.7, f];
    for (let j = 0; j < 3; j++) quad(m, at(j / 3, -1), at(j / 3, 1), at((j + 1) / 3, 1), at((j + 1) / 3, -1));
  }
  return m;
}
export function palm() { // листья дугой вниз
  const m = [];
  for (let k = 0; k < 9; k++) {
    const a = k * TAU / 9, at = (f, s) => [Math.cos(a) * f - Math.sin(a) * s * 0.13 * Math.sin(f * 3), 0.55 * Math.sin(f * 2.2) - f * f * 0.75, Math.sin(a) * f + Math.cos(a) * s * 0.13 * Math.sin(f * 3), f];
    for (let j = 0; j < 5; j++) quad(m, at(j / 5, -1), at(j / 5, 1), at((j + 1) / 5, 1), at((j + 1) / 5, -1));
  }
  return m;
}
export const trunk = () => {
  const m = tube([], [0, -0.1, 0], [0.06, 1, 0.03], 0.07, 0.025, 6);
  for (let i = 0; i < 4; i++) tube(m, [0.03, 0.5 + i * 0.08, 0], [Math.cos(i * 1.7) * 0.3, 0.85 + i * 0.05, Math.sin(i * 1.7) * 0.3], 0.025, 0.008, 4);
  return m;
};
export const crown = () => {
  const m = [];
  for (let i = 0; i < 7; i++) ball(m, Math.cos(i * 2.4) * 0.27, 0.95 + Math.sin(i * 2) * 0.14, Math.sin(i * 2.4) * 0.27, 0.26, 0.21, 0.26, 6, 3, 0.55, 0.1);
  return m;
};
export const pine = () => { const m = []; for (let i = 0; i < 4; i++) tube(m, [0, 0.2 + i * 0.2, 0], [0, 0.52 + i * 0.2, 0], 0.3 - i * 0.06, 0.01, 7, i * 0.2, i * 0.25 + 0.2); return m; };
export function kelp() {
  const m = [];
  for (let s = 0; s < 2; s++) for (let i = 0; i < 9; i++) {
    const at = (k, d) => [d * 0.022 * (1.15 - k) + s * 0.12 + 0.04 * Math.sin(k * 14 + s), k * (1 - s * 0.3), s * 0.1 + d * 0.012, k];
    quad(m, at(i / 9, -1), at(i / 9, 1), at((i + 1) / 9, 1), at((i + 1) / 9, -1));
  }
  return m;
}
export const mushroom = () => ball(tube([], [0, 0, 0], [0, 0.8, 0], 0.07, 0.05, 5, 0, 0.5), 0, 0.8, 0, 0.32, 0.2, 0.32, 8, 4, 0.6);

// ---- живые существа: нос по +z (стаи) или по +x (стада) ----
export const birdWings = () => { const m = []; for (const s of [-1, 1]) { tri(m, [0, 0, 0.16], [s * 0.62, 0.03, -0.1], [0, 0, -0.1]); tri(m, [0, 0, -0.1], [s * 0.3, 0.015, 0.03], [s * 0.34, 0, -0.16]); } return m; };
export const birdBody = () => { const m = ball([], 0, 0, 0, 0.065, 0.06, 0.22, 4, 2); tri(m, [0, 0, -0.16], [-0.09, 0, -0.36], [0.09, 0, -0.36]); return m; };
export const fishBody = () => {
  const m = ball([], 0, 0, 0, 0.06, 0.13, 0.28, 4, 3);
  for (let i = 0; i < m.length; i += 4) m[i + 3] = Math.max(0, 0.35 - m[i + 2]) * 0.8;
  tri(m, [0, 0, -0.22, 0.5], [0, 0.16, -0.46, 1], [0, -0.16, -0.46, 1]); tri(m, [0, 0.1, 0.1], [0, 0.22, -0.06, 0.2], [0, 0.08, -0.14, 0.3]);
  return m;
};
export const ray = () => { // скат
  const m = [];
  for (const s of [-1, 1]) for (let i = 0; i < 5; i++) quad(m, [s * i / 5, 0, 0.5 - i * 0.07], [s * (i + 1) / 5, 0, 0.43 - i * 0.07], [s * (i + 1) / 5, 0, -0.45 + i * 0.12], [s * i / 5, 0, -0.5 + i * 0.12]);
  return tube(m, [0, 0, -0.45], [0, 0, -1.4], 0.035, 0.004, 4);
};
export const jelly = () => {
  const m = [], at = (i, j) => [Math.cos(j * TAU / 12) * Math.sin(i * 0.36) * 0.5, Math.cos(i * 0.36) * 0.45, Math.sin(j * TAU / 12) * Math.sin(i * 0.36) * 0.5, i * 0.1];
  for (let i = 0; i < 5; i++) for (let j = 0; j < 12; j++) quad(m, at(i, j), at(i + 1, j), at(i + 1, j + 1), at(i, j + 1));
  for (let k = 0; k < 6; k++) for (let i = 0; i < 6; i++) {
    const a = k * TAU / 6, p = (q, s) => [Math.cos(a + s * 0.1) * 0.28, -q * 1.5 + 0.05, Math.sin(a + s * 0.1) * 0.28, 0.3 + q * 0.7];
    quad(m, p(i / 6, -1), p(i / 6, 1), p((i + 1) / 6, 1), p((i + 1) / 6, -1));
  }
  return m;
};
export function beast(horns = true) { // олень, волк, конь: ноги гибкие
  const m = ball([], 0, 0.82, 0, 0.5, 0.21, 0.17, 7, 4);
  tube(m, [0.4, 0.88, 0], [0.64, 1.22, 0], 0.12, 0.08, 5); ball(m, 0.74, 1.25, 0, 0.17, 0.085, 0.075, 5, 4); tube(m, [-0.46, 0.9, 0], [-0.68, 0.78, 0], 0.05, 0.02, 4);
  for (const x of [-0.34, 0.34]) for (const z of [-0.11, 0.11]) tube(m, [x, 0.75, z, 0], [x, 0, z], 0.065, 0.03, 4, 0, 1);
  if (horns) for (const s of [-1, 1]) { tube(m, [0.66, 1.32, s * 0.04], [0.5, 1.72, s * 0.22], 0.025, 0.01, 3); tube(m, [0.58, 1.52, s * 0.13], [0.74, 1.72, s * 0.2], 0.018, 0.006, 3); }
  return m;
}
export const person = () => {
  const m = ball([], 0, 1.02, 0, 0.16, 0.36, 0.21, 5, 3); ball(m, 0, 1.5, 0, 0.12, 0.14, 0.12, 5, 3);
  for (const z of [-0.08, 0.08]) tube(m, [0, 0.75, z], [0, 0, z], 0.09, 0.05, 3, 0, 1);
  return m;
};
export const umbrella = () => { const m = tube([], [0, 1.2, 0], [0, 2, 0], 0.015, 0.015, 3); for (let i = 0; i < 8; i++) { const p = k => [Math.cos(k * TAU / 8) * 0.58, 1.78, Math.sin(k * TAU / 8) * 0.58]; tri(m, [0, 2.04, 0], p(i), p(i + 1)); } return m; };
export const butterfly = () => { const m = []; for (const s of [-1, 1]) { quad(m, [0, 0, 0.1], [s * 0.3, 0, 0.28], [s * 0.34, 0, 0.08], [0, 0, 0]); quad(m, [0, 0, 0], [s * 0.24, 0, -0.02], [s * 0.2, 0, -0.2], [0, 0, -0.08]); } return m; };

// ---- предметы ----
export const cloth = (w = 1.75, h = 0.8, hang = false, n = 12) => {
  const m = [], at = (x, y) => [x / n * w, -y / 5 * h + (hang || n > 12 ? 0 : Math.sin(x / n * 2.5) * 0.09), 0.04 * Math.sin(y), hang ? y / 5 : x / n];
  for (let x = 0; x < n; x++) for (let y = 0; y < 5; y++) quad(m, at(x, y), at(x + 1, y), at(x + 1, y + 1), at(x, y + 1));
  return m;
};
export const pole = (h = 1) => tube([], [0, 0, 0], [0, h, 0], 0.04, 0.025, 5);
export const hull = () => {
  const m = [], at = (j, k) => { const f = j / 14, r = Math.pow(Math.max(0, Math.sin(f * Math.PI)), 0.65), a = k / 6 * Math.PI; return [(f - 0.5) * 3.8, -0.08 - Math.sin(a) * 0.49 * r + 0.3 * Math.pow(Math.abs(f - 0.5) * 2, 3), 0.68 * Math.cos(a) * r]; };
  for (let j = 0; j < 14; j++) { for (let k = 0; k < 6; k++) quad(m, at(j, k), at(j + 1, k), at(j + 1, k + 1), at(j, k + 1)); const d = p => [p[0], p[1] - 0.06, p[2]]; quad(m, d(at(j, 0)), d(at(j + 1, 0)), d(at(j + 1, 6)), d(at(j, 6))); }
  tube(m, [0, -0.2, 0], [0, 3, 0], 0.075, 0.035, 6); tube(m, [-0.95, 2.7, 0], [0.95, 2.7, 0], 0.035, 0.035, 4);
  return m;
};
export const sail = () => { const m = [], at = (j, k) => { const u = j / 10, v = k / 8, s = Math.sin(v * Math.PI) * Math.sin(u * Math.PI); return [(u - 0.5) * 1.8 * (0.8 + 0.2 * Math.sin(v * Math.PI)), 0.53 + v * 2.17, 0.48 * s, s]; }; for (let j = 0; j < 10; j++) for (let k = 0; k < 8; k++) quad(m, at(j, k), at(j + 1, k), at(j + 1, k + 1), at(j, k + 1)); return m; };
export const lantern = () => { const m = tube([], [0, 0, 0], [0, -0.29, 0], 0.02, 0.02, 4); tube(m, [0, -0.22, 0], [0, -0.32, 0], 0.025, 0.19, 6); tube(m, [0, -0.63, 0], [0, -0.7, 0], 0.15, 0.05, 6); return m; };
export const bulb = () => ball([], 0, -0.46, 0, 0.12, 0.16, 0.12, 6, 4);
export const rope = (length = 6) => { const m = [], at = k => [(k - 0.5) * length, -1.1 * Math.sin(k * Math.PI), 0]; for (let i = 0; i < 12; i++) tube(m, at(i / 12), at((i + 1) / 12), 0.025, 0.025, 3, Math.sin(i / 12 * Math.PI), Math.sin((i + 1) / 12 * Math.PI)); return m; };
export const millTower = () => { const m = tube([], [0, -0.5, 0], [0, 3.3, 0], 0.86, 0.55, 9); return tube(m, [0, 3.25, 0], [0, 4.05, 0], 0.72, 0.015, 9); };
export const millArms = () => { const m = []; for (let j = 0; j < 4; j++) { const a = j * TAU / 4, c = Math.cos(a), s = Math.sin(a), p = (f, w) => [c * f - s * w, s * f + c * w, 0]; tube(m, [0, 0, 0], [c * 1.75, s * 1.75, 0], 0.04, 0.025, 4); for (let k = 0; k < 5; k++) quad(m, p(0.35 + k * 0.28, 0.02), p(0.6 + k * 0.28, 0.02), p(0.6 + k * 0.28, 0.4), p(0.35 + k * 0.28, 0.4)); } return m; };
export const flames = () => { const m = []; for (let k = 0; k < 6; k++) { // язык пламени: узкий низ, живот, острый конец
  const a = k * 1.05, c = Math.cos(a), s = Math.sin(a), h = [1.25, 0.6, 0.95, 0.5, 1.1, 0.7][k];
  tube(m, [c * 0.16, 0, s * 0.16], [c * 0.2, h * 0.3, s * 0.2], 0.05, 0.1, 4, 0, 0.2); tube(m, [c * 0.2, h * 0.3, s * 0.2], [c * 0.06, h, s * 0.06], 0.1, 0.003, 4, 0.2, 1);
} return m; };
export const pebble = () => ball([], 0, 0, 0, 0.7, 0.6, 0.55, 5, 3, 0, 0.2);
export const stone = () => ball([], 0, 0.3, 0, 0.7, 0.75, 0.62, 7, 5, 0, 0.16);
export const crystal = () => { const m = tube([], [0, -0.1, 0], [0.06, 0.74, 0.03], 0.17, 0.14, 6); return tube(m, [0.06, 0.74, 0.03], [0.1, 1, 0.05], 0.14, 0.004, 6); };
export const ring = (r = 1.4, w = 0.2) => { const m = []; for (let i = 0; i < 20; i++) tube(m, [Math.cos(i * TAU / 20) * r, Math.sin(i * TAU / 20) * r, 0], [Math.cos((i + 1) * TAU / 20) * r, Math.sin((i + 1) * TAU / 20) * r, 0], w, w, 5); return m; };
export const disc = (r = 1.3) => { const m = []; for (let i = 0; i < 24; i++) tri(m, [0, 0, 0], [Math.cos(i * TAU / 24) * r, Math.sin(i * TAU / 24) * r, 0], [Math.cos((i + 1) * TAU / 24) * r, Math.sin((i + 1) * TAU / 24) * r, 0]); return m; };
export const web = () => { const m = []; for (let k = 0; k < 10; k++) { const p = (f, j) => [Math.cos(j * TAU / 10) * f, Math.sin(j * TAU / 10) * f, 0]; tube(m, [0, 0, 0], p(1, k), 0.008, 0.008, 3, 1, 0); for (let j = 1; j < 6; j++) tube(m, p(j / 6, k), p(j / 6, k + 1), 0.007, 0.007, 3, 1 - j / 6, 1 - j / 6); } return m; };
export const fall = () => { const m = []; for (let i = 0; i < 8; i++) quad(m, [(i - 4) * 0.4, 0, 0], [(i - 3) * 0.4, 0, 0], [(i - 3) * 0.4, -3, 0.5], [(i - 4) * 0.4, -3, 0.5]); return m; };
export const cloudShape = () => { const m = []; for (let j = 0; j < 6; j++) ball(m, (j - 2.5) * 0.7, 0.14 * Math.sin(j * 2), 0.3 * Math.cos(j * 3), 0.9, 0.34 + 0.12 * Math.sin(j * 2), 0.6, 9, 5); return m; };
export const car = () => { const m = box([], 0, 0.15, 0, 2, 0.45, 0.9); return box(m, -0.1, 0.55, 0, 1, 0.38, 0.78); };
export const lamps = (x, r = 0.1) => { const m = []; for (const z of [-0.3, 0.3]) ball(m, x, 0.4, z, r, r, r, 5, 2); return m; };
export const ship = () => { const m = tube([], [0, 0, -0.8], [0, 0, 1], 0.28, 0.02, 6); for (const s of [-1, 1]) tri(m, [0, 0, 0.3], [s * 1.1, 0, -0.7], [0, 0, -0.6]); tri(m, [0, 0, 0], [0, 0.55, -0.8], [0, 0, -0.75]); return m; };
export const grid = () => { // сетка земли: мелкая рядом, крупная вдали
  const m = [], n = 64, at = i => { const k = i / n * 2 - 1; return Math.sign(k) * (Math.abs(k) * 50 + Math.pow(Math.abs(k), 4) * 170); };
  for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) quad(m, [at(i), 0, at(j)], [at(i), 0, at(j + 1)], [at(i + 1), 0, at(j + 1)], [at(i + 1), 0, at(j)]);
  return m;
};

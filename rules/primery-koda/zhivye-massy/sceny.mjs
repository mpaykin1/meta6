// Восемь миров на одном движке. Свой мир: скопируй похожую сцену, поменяй цвета, формы и количества.
import { MOTION, LOOK } from './dvizhok.mjs';
import * as F from './formy.mjs';

let seed = 1;
const rnd = () => { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return seed / 4294967296; };
const r = (a, b) => a + (b - a) * rnd(), TAU = Math.PI * 2;
const hex = h => [16, 8, 0].map(s => (parseInt(h.slice(1), 16) >> s & 255) / 255);
// Экземпляр: место, размер, поворот, личное число 0…1, сила, дополнительно.
const item = (x, y, z, size = 1, yaw = 0, power = 1, extra = 1, own = rnd()) => [x, y, z, size, yaw, own, power, extra];
// Разбросать n штук по квадрату area. Квадрат сам повторяется вокруг камеры без края.
const scatter = (n, area, make) => Array.from({ length: n }, () => make(r(0, area), r(0, area)));
const rows = (n, area, size, power, extra = 1, y = 0) => scatter(n, area, (x, z) => item(x, y, z, r(...size), r(0, TAU), power, extra));

class World {
  constructor(params) { Object.assign(this, { hill: 1, fog: 0.009, light: 1, groups: [], eyeHeight: 3.2 }, params); }
  add(mesh, motion, look, items, colors, o = {}) {
    const c = [].concat(colors).map(hex);
    this.groups.push({ mesh, motion: MOTION[motion], look: LOOK[look], items: items.flat(), area: 100, place: 1, patch: 0,
      glow: 1, speed: 1, name: motion, lookName: look, ...o, colors: [c[0], c[1] || c[0], c[2] || c[1] || c[0]] });
    return this;
  }
  land(look, colors, patch = 0) { return this.add(F.grid(), 'ground', look, [item(0, 0, 0)], colors, { patch }); }
  pool(look, colors) { return this.add(F.grid(), 'ground', look, [item(0, 0, 0)], colors, { place: 2 }); }
  // Поле: густо рядом, кустами вдали. Всего два вызова отрисовки на десятки тысяч травинок.
  field(colors, { patch = 0.05, size = [0.45, 0.95], n = 13000, look = 'leaf', motion = 'grass', bend = 0.5, speed = 1 } = {}) {
    this.add(F.blade(), motion, look, rows(n, 46, size, bend), colors, { area: 46, patch, speed });
    const wide = size.map(s => s * 1.25);
    return this.add(F.tuft(), motion, look, rows(n * 0.42, 130, wide, bend), colors, { area: 130, patch, speed });
  }
  flowers(colors, n = 1600, patch = 0.07, size = [0.55, 0.95]) {
    const items = rows(n, 60, size, 0.4), o = { area: 60 };
    this.add(F.blade(0.02, 1, 0), 'grass', 'leaf', items, '#3f6b2c', o);
    this.add(F.petals(), 'grass', 'leaf', items, colors, { ...o, patch });
    return this.add(F.heart(), 'grass', 'leaf', items, '#ffd34d', o);
  }
  // Стаи: groups стай по n особей, радиус, высота.
  flock(kind, { groups = 3, n = 300, radius = 7, high = 12, size = [0.7, 1], colors = '#20242c', wings, place = 0, speed = 1,
    look = 'plain' } = {}) {
    const items = Array.from({ length: groups * n }, (_, i) => {
      const a = r(0, TAU), b = Math.acos(r(-1, 1)), d = Math.cbrt(rnd());
      return item(Math.sin(b) * Math.cos(a) * d, Math.cos(b) * d, Math.sin(b) * Math.sin(a) * d, r(...size), 0, radius,
        i % groups + 1 + high / 100);
    });
    const o = { place, speed };
    if (wings) this.add(wings, kind, look, items, colors, o);
    return this.add(kind === 'school' ? (this.fishMesh || F.fishBody()) : F.birdBody(), kind, look, items, colors, o);
  }
  herd(mesh, colors, { n = 40, speed = 4, size = [0.9, 1.2], jump = 0.35, band = 14, area = 150, look = 'plain', items } = {}) {
    const list = items || Array.from({ length: n }, () => {
      const g = Math.floor(r(0, 3)); return item(g * 50 + r(0, 34), 0, g * 47 + r(0, band), r(...size), 0, speed, jump);
    });
    this.add(mesh, 'herd', look, list, colors, { area }); return list;
  }
  air(kind, n, colors, o = {}) { // частицы: искры, дым, снег, песок, светлячки, дымка, дождь
    const { size = [0.1, 0.2], rate = [0.1, 0.25], y = [0.2, 1.5], extra = 1, area = 50, place = 1, at } = o;
    const make = (x, z) => item(x, r(...y), z, r(...size), 0, r(...rate), extra);
    const items = at ? at.flatMap(p => Array.from({ length: n }, () => item(p[0] + r(-0.3, 0.3), p[1] + r(...y), p[2] + r(-0.3, 0.3),
      r(...size), 0, r(...rate), extra))) : scatter(n, area, make);
    return this.add(F.sprite(), kind, kind === 'rain' ? 'streak' : 'soft', items, colors, { area, place, ...o });
  }
}

function meadow() {
  seed = 11;
  const w = new World({ hill: 2.2, river: true, water: -0.35, haze: hex('#cfd9c4'), top: hex('#3f86b8'), sun: [-0.6, 0.35, 0.5],
    sunColor: hex('#ffd9a0'), light: 1.12, fog: 0.011, eyeHeight: 3.4 });
  const grass = ['#4f9a35', '#d9b23c', '#b04a7c'];
  w.land('meadow', grass, 0.05).pool('water', ['#2a9a8c', '#0b3d50', '#8fe0c4']).field(grass);
  w.flowers(['#ff5d5d', '#ffffff', '#7c6bff']);
  w.add(F.fern(), 'grass', 'leaf', rows(260, 70, [0.6, 1.1], 0.3), ['#2f7a3a', '#4d8f2e'], { area: 70 });
  const reeds = scatter(260, 120, (x, z) => item(x, -0.3, (z > 60 ? 1 : -1) * r(5.5, 7.5), r(1, 1.8), r(0, 6), 0.3));
  w.add(F.tuft(), 'grass', 'leaf', reeds, ['#6f8f3a', '#9a8a3c'], { area: 120, place: 3 });
  const trees = rows(56, 160, [4, 7], 0.12), far = { area: 160 };
  w.add(F.trunk(), 'still', 'stone', trees, '#5a4030', far).add(F.crown(), 'grass', 'leaf', trees, ['#3d7a30', '#c98a2c', '#b5502c'], far);
  w.add(F.petals(2, 0.12), 'leafFall', 'leaf', trees.flatMap(t => [1, 2, 3, 4].map(() => item(t[0] + r(-1.5, 1.5), t[3] * 0.8, t[2] + r(-1.5, 1.5), 1,
    0, r(0.1, 0.2), t[3] * 0.8))), ['#e0912c', '#c9502c'], far);
  const boats = [item(30, 0.2, 0, 1, 0, 1, 0.3, 0.3), item(95, 0.2, 1, 0.9, 0.3, 1, 0.7, 0.7)], river = { area: 130, place: 3 };
  w.add(F.hull(), 'hull', 'stone', boats, '#7a5030', river).add(F.sail(), 'sail', 'cloth', boats, '#f3e3c0', river);
  w.add(F.ball([], 0, 0, 0, 0.16, 0.03, 0.09, 5, 3), 'wake', 'plain', Array.from({ length: 60 }, () => item(28.5, 0.1, r(-0.4, 0.4), r(0.8, 1.5),
    0, 1, 0.3)), '#d8f0e4', river);
  w.add(F.fishBody(), 'fish', 'metal', scatter(60, 130, x => item(x, -0.12, r(-2, 2), 0.8, 1.57, 1)), '#e08a3c', river);
  const mills = [item(20, 0, 40, 1.4, 0.3), item(100, 0, 110, 1.6, -0.4)];
  w.add(F.millTower(), 'still', 'stone', mills, '#b9ab8c', far);
  const arms = mills.map(m => item(m[0] + Math.sin(m[4]) * -1.2, 2.8 * m[3], m[2] + 1.15 * m[3] * 0.8, m[3], m[4], 1));
  w.add(F.millArms(), 'mill', 'cloth', arms, '#f0e6cc', far);
  const flags = rows(9, 160, [1.2, 1.6], 1).map(f => { f[4] = 0; return f; });
  w.add(F.pole(3), 'still', 'stone', flags, '#6a4a30', far);
  w.add(F.cloth(), 'flag', 'cloth', flags.map(f => item(f[0], 3 * f[3], f[2], f[3], 0)), ['#c8402c', '#2c6ac8', '#e0b02c'], far);
  w.flock('flock', { groups: 4, n: 260, radius: 8, high: 13, wings: F.birdWings(), colors: ['#2a2e38', '#3a3f4c'] });
  w.add(F.birdWings(), 'bird', 'plain', scatter(16, 90, (x, z) => item(x, r(4, 7), z, 1.1)), '#f5f5f0', { area: 90, place: 0 });
  w.add(F.butterfly(), 'butterfly', 'leaf', rows(130, 44, [0.5, 0.9], 1), ['#ff9d2e', '#5bb8ff', '#fff3a0'], { area: 44 });
  w.herd(F.beast(), ['#9a6a3c', '#7a5030', '#b58a5c'], { n: 42, speed: 5 });
  w.add(F.cloudShape(), 'cloud', 'cloud', scatter(14, 220, (x, z) => item(x, r(24, 34), z, r(2.5, 5))), '#ffffff', { area: 220, place: 0 });
  w.add(F.ball([], 0, 0, 0, 0.05, 0.05, 0.05, 4, 3), 'rise', 'flicker', rows(220, 46, [0.5, 1], 0.14, 1.6), '#fff2b0', { area: 46 });
  return w.air('mist', 60, '#f2f6ea', { size: [4, 8], glow: 0.14, rate: [0.03, 0.07], place: 3, y: [0.3, 0.8], area: 120 });
}

function sea() {
  seed = 23;
  const w = new World({ hill: 3, haze: hex('#12708c'), top: hex('#4fd0d8'), sun: [0.2, 0.95, 0.2], sunColor: hex('#b8fff0'), ridge: 0.8,
    light: 0.95, fog: 0.024, wind: [1, 0.5, 0.14, 0.3], eyeHeight: 4 });
  w.land('seabed', ['#c9b98a', '#5f9a8c', '#c8fff0']);
  w.field(['#1fa070', '#d86a9a', '#e0a83c'], { n: 8000, size: [0.35, 0.8], bend: 0.9, speed: 0.5, patch: 0.08 });
  w.add(F.kelp(), 'kelp', 'leaf', rows(520, 90, [4, 10], 1), ['#4a8a2c', '#8a8a2c', '#2c7a5a'], { area: 90 });
  w.add(F.crystal(), 'still', 'ice', rows(160, 90, [0.8, 2.4], 1), ['#ff7a9a', '#ff9d5c', '#ffd0e0'], { area: 90 });
  w.add(F.stone(), 'still', 'wetRock', rows(120, 110, [0.8, 3.4], 1), ['#3f5a5c', '#4f6a5c', '#8fe8dc'], { area: 110 });
  w.add(F.petals(9, 0.3), 'grass', 'glowLeaf', rows(500, 60, [0.4, 0.8], 0.9), ['#ff5d8a', '#b05dff', '#ffc0f0'], { area: 60, speed: 0.6 });
  const fish = (colors, o) => w.flock('school', { look: 'metal', place: 1, ...o, colors });
  fish(['#dff6ff', '#9fd8e8'], { groups: 4, n: 400, radius: 6, high: 8, size: [0.7, 1] });
  fish(['#ffb12e', '#ff7a2e'], { groups: 5, n: 120, radius: 4, high: 4.5, size: [0.9, 1.3] });
  fish(['#3f6aff', '#6a4fff'], { groups: 4, n: 110, radius: 4.5, high: 6, size: [0.8, 1.2] });
  w.add(F.ray(), 'fleet', 'plain', [0, 1, 2, 3, 4].map(i => item((i - 2) * 5, 13, -Math.abs(i - 2) * 4, 2.2, 0, 0.35, 1)), '#2a4a5c', { place: 0 });
  w.add(F.jelly(), 'jelly', 'glowLeaf', scatter(60, 100, (x, z) => item(x, r(3, 12), z, r(0.7, 2))), ['#ff9ae0', '#8af0ff', '#d8c0ff'], { area: 100 });
  w.add(F.ball([], 0, 0, 0, 0.07, 0.07, 0.07, 5, 4), 'rise', 'metal', rows(240, 60, [0.5, 1.6], 0.12, 9), '#d0fff8', { area: 60 });
  return w.air('snow', 500, '#d8fff4', { size: [0.05, 0.12], rate: [0.02, 0.05], y: [2, 11], extra: 0.7, glow: 0.6 });
}

function city() {
  seed = 31;
  const w = new World({ hill: 0, haze: hex('#2a2140'), top: hex('#0b0d22'), sun: [0.4, 0.5, 0.6], sunColor: hex('#6a7ac8'), light: 0.75, ridge: 2.4,
    fog: 0.012, eyeHeight: 3.8, street: true, wind: [1, 0.2, 0.2, 0.9] });
  w.land('street', ['#15161f', '#2c2c38', '#9ad0ff']);
  const A = 168, o = { area: A, place: 0 }, blocks = [];
  for (let i = 0; i < 7; i++) for (let j = 0; j < 7; j++) for (const a of [-1, 1]) for (const b of [-1, 1]) blocks.push([i * 24 + 12 + a * 3.9, j * 24 + 12 + b * 3.9]);
  for (let k = 0; k < 4; k++) {
    const tall = [9, 15, 23, 34][k];
    w.add(F.box(F.box([], 0, 0, 0, 6.6, tall, 6.6), 0, tall, 0, 3, 1.6, 3), 'still', 'windows', blocks.filter((_, i) => (i * 7 + (i >> 2)) % 4 === k)
      .map(p => item(p[0], 0, p[1])), ['#2a2c40', '#33283c', '#243440'], o);
  }
  const lane = (x, sign, n, speed) => Array.from({ length: n }, () => { // потоки машин в обе стороны
    const along = r(0, A), cross = Math.floor(r(0, 7)) * 24 + sign * x;
    return rnd() < 0.5 ? item(along, 0, cross, 1, sign > 0 ? 0 : Math.PI, speed, 0) : item(-cross, 0, along, 1, sign > 0 ? -Math.PI / 2 : Math.PI / 2, speed, 0);
  });
  const cars = [...lane(1.5, 1, 150, 8), ...lane(1.5, -1, 150, 8)];
  w.add(F.car(), 'stream', 'metal', cars, ['#b02c3c', '#d8dce8', '#2c4a8a'], o);
  w.add(F.lamps(1, 0.13), 'stream', 'light', cars, '#fff3c8', o).add(F.lamps(-1, 0.1), 'stream', 'light', cars, '#ff2a2a', o);
  const walk = Array.from({ length: 640 }, () => item(r(0, A), 0, Math.floor(r(0, 7)) * 24 + (rnd() < 0.5 ? 4.1 : -4.1) + r(-0.45, 0.45), r(1, 1.2), 0, rnd() < 0.5 ? 1.2 : -1.2, 0.05));
  w.herd(F.person(), ['#4a4f6a', '#6a4a4f', '#3c5a5a'], { items: walk, area: A });
  w.herd(F.umbrella(), ['#ff4a6a', '#ffd02e', '#4ad0ff'], { items: walk.filter((_, i) => i % 3), area: A, look: 'rune' });
  const signs = blocks.flatMap((p, i) => (i % 4 === 3 ? [] : [item(p[0] + r(-2, 2), r(3.4, 9), p[1] + (i % 2 ? 4.1 : -4.1), r(0.8, 1.3), Math.PI / 2)]));
  w.add(F.ring(0.75, 0.09), 'still', 'rune', signs, ['#ff2ea0', '#2ee0ff', '#ffc02e'], o).add(F.disc(0.5), 'still', 'portal', signs, ['#1a0a30', '#a04aff'], o);
  const lines = []; for (let i = 0; i < 49; i++) lines.push(item(i % 7 * 24 + r(6, 18), r(7, 9), Math.floor(i / 7) * 24, 1.45, Math.PI / 2));
  w.add(F.rope(), 'rope', 'stone', lines, '#15151c', o);
  const hang = lines.flatMap(l => [-2, 0, 2].map(k => item(l[0], l[1] - (k ? 0.95 : 1.55), l[2] + k * 1.3, 1.2)));
  w.add(F.lantern(), 'lamp', 'stone', hang, '#3a2020', o).add(F.bulb(), 'lamp', 'flicker', hang, ['#ff7a3c', '#ffc46a'], o);
  w.add(F.cloth(1.2, 3.4, true), 'banner', 'cloth', blocks.filter((_, i) => i % 5 === 1).map(p => item(p[0], 6.5, p[1] + 3.5, 1)), ['#c82c4a', '#2c8ac8'], o);
  w.flock('flock', { groups: 5, n: 90, radius: 5, high: 13, wings: F.birdWings(), colors: ['#c8ccd8', '#8a8fa0'], size: [0.5, 0.7] });
  const drones = scatter(14, A, (x, z) => [x, r(16, 26), z]);
  w.add(F.ball([], 0, 0, 0, 0.14, 0.14, 0.14, 5, 3), 'orbit', 'flicker', drones.flatMap(d => Array.from({ length: 14 }, (_, i) => item(...d, 1, 0, r(2.6, 3), 1, i / 14))),
    ['#2effc0', '#ff2ea0', '#fff'], o);
  w.air('smoke', 110, '#8a86a8', { size: [1.4, 2.6], rate: [0.06, 0.12], glow: 0.16, y: [0, 0.2], area: 72, place: 0 });
  return w.air('rain', 1500, '#a8c8ff', { size: [0.5, 0.9], rate: [0.6, 1], y: [5, 13], extra: 1.4, glow: 0.7, area: 44, place: 0 });
}

function space() {
  seed = 47;
  const w = new World({ hill: 4, haze: hex('#1c1238'), top: hex('#05050f'), sun: [-0.5, 0.3, 0.7], sunColor: hex('#ffc890'), light: 0.95, stars: 1,
    ridge: 1.4, fog: 0.011, eyeHeight: 4, wind: [1, 0.6, 0.12, 0.8] });
  const glow = ['#1a6a7a', '#6a2a8a', '#2affc8'];
  w.land('seabed', ['#3a2c58', '#1c2a4a', '#4a8aff']);
  w.field(glow, { look: 'glowLeaf', n: 9000, size: [0.4, 1], patch: 0 });
  w.add(F.mushroom(), 'grass', 'glowLeaf', rows(420, 80, [0.6, 2.8], 0.1), ['#c84aff', '#ff6a9a', '#ffb0ff'], { area: 80 });
  w.add(F.crystal(), 'still', 'ice', rows(150, 120, [1.5, 7], 1), ['#2a6aff', '#8ac8ff', '#7affff'], { area: 120 });
  const belt = (n, dist, y, size, power, tilt) => Array.from({ length: n }, () => item(r(0, TAU), y + r(-4, 4), r(...dist), r(...size), 0, power * r(0.7, 1.3), tilt));
  w.add(F.pebble(), 'belt', 'stone', belt(900, [70, 130], 42, [0.4, 2.6], 0.02, 0.22), ['#a08a7a', '#7a6a8a', '#c8a070'], { place: 0 });
  w.add(F.crystal(), 'belt', 'ice', belt(200, [80, 120], 42, [1, 3], 0.02, 0.22), ['#7affff', '#4a6aff', '#fff'], { place: 0 });
  for (const [g, y, n] of [[1, 16, 9], [2.6, 24, 13], [4.4, 34, 17]]) { // клинья кораблей
    const items = Array.from({ length: n }, (_, i) => { const k = i - (n - 1) / 2; return item(k * 3.2, y, -Math.abs(k) * 2.6, 1.5, 0, 0, g); });
    w.add(F.ship(), 'fleet', 'metal', items, ['#c8d0e8', '#8a9ac8'], { place: 0 });
    w.add(F.ball([], 0, 0, -1.1, 0.16, 0.16, 0.6, 6, 4), 'fleet', 'flicker', items, '#4ad8ff', { place: 0 });
  }
  const gates = [item(40, 3, 30, 2.4, 0.3), item(110, 3, 100, 2.8, -0.5)], far = { area: 150 };
  w.add(F.ring(), 'rock', 'stone', gates, '#8a80a8', far).add(F.disc(), 'rock', 'portal', gates, ['#12305c', '#5ab0ff'], far);
  w.add(F.ball([], 0, 0, 0, 0.1, 0.1, 0.1, 5, 3), 'orbit', 'rune', gates.flatMap(g => Array.from({ length: 30 }, (_, i) => item(g[0], g[1], g[2], 1.5, 0, 3.6 * r(0.95, 1.1), 1, i / 30))), '#6affff', far);
  // летающие острова, с половины стекают светящиеся водопады
  const isles = scatter(50, 130, (x, z) => item(x, r(6, 14), z, r(1.6, 3.6), r(0, 6)));
  w.add(F.stone(), 'rock', 'stone', isles, ['#5a4a7a', '#4a5a8a'], { area: 130 });
  w.add(F.fall(), 'rock', 'waterfall', isles.filter((_, i) => i % 2).map(i => [i[0], i[1] + 0.25 * i[3], i[2], i[3] * 0.5, ...i.slice(4)]), ['#2a4aff', '#9affff'], { area: 130 });
  w.flock('flock', { groups: 3, n: 200, radius: 6, high: 9, wings: F.butterfly(), colors: ['#7affe0', '#c08aff'], look: 'rune', size: [0.8, 1.2] });
  w.add(F.jelly(), 'jelly', 'glowLeaf', scatter(26, 130, (x, z) => item(x, r(9, 20), z, r(2, 4.5))), ['#4a8aff', '#ff6ac8', '#c8e0ff'], { area: 130 });
  return w.air('firefly', 420, ['#6affe0', '#ff9aff', '#fff'], { size: [0.1, 0.3], extra: 1.6, add: true });
}

function fire() {
  seed = 59;
  const w = new World({ hill: 3, water: -0.75, haze: hex('#5c1f1a'), top: hex('#160810'), sun: [0.5, 0.2, 0.6], sunColor: hex('#ff8a3c'), light: 0.9, ridge: 2.2,
    fog: 0.014, eyeHeight: 4.2, wind: [1, 0.2, 0.25, 1.1] });
  w.land('wetRock', ['#3a201c', '#3a201c', '#a0301a']).pool('lava', ['#2a0806', '#ff3a08', '#ffb03c']);
  w.field(['#8a2c14', '#e0641c', '#3c1c20'], { n: 9000, size: [0.35, 0.75], patch: 0.06 });
  w.add(F.stone(), 'still', 'stone', rows(180, 120, [0.8, 4], 1), ['#2c1a1c', '#40241f'], { area: 120 });
  const fires = rows(130, 110, [0.9, 2.4], 1), o = { area: 110 };
  w.add(F.flames(), 'fire', 'flame', fires, ['#e81c04', '#ffd85c'], o);
  w.air('ember', 8, '#ff8a2e', { at: fires, area: 110, size: [0.07, 0.16], rate: [0.3, 0.8], y: [0.4, 1], extra: 1.6, add: true });
  w.air('smoke', 3, '#2a1a1e', { at: fires, area: 110, size: [1, 2], rate: [0.08, 0.16], y: [1, 2], glow: 0.4 });
  const army = Array.from({ length: 360 }, (_, i) => item((i % 24) * 1.5 + r(-0.2, 0.2), 0, Math.floor(i / 24) * 1.5 + r(-0.2, 0.2), 1, 0, 1.6, 0.06));
  w.herd(F.person(), ['#5a5560', '#6a3a34', '#3c3a48'], { items: army, look: 'metal' });
  const front = army.filter((_, i) => i % 7 === 0), march = { area: 150 };
  const up = (list, y) => list.map(a => { const b = [...a]; b[1] = y; return b; });
  w.add(F.pole(2.6), 'stream', 'stone', front, '#2a1a16', march).add(F.cloth(1, 0.7), 'stream', 'cloth', up(front.filter((_, i) => i % 2), 2.6), '#c81c14', march);
  w.add(F.flames(), 'stream', 'flame', up(front.filter((_, i) => i % 2 === 0), 2.5), ['#ff3a08', '#ffe08a'], march);
  const posts = rows(26, 110, [1.2, 1.8], 1).map(p => { p[4] = 0; return p; });
  w.add(F.pole(2), 'still', 'stone', posts, '#2a1a16', o).add(F.flames(), 'torch', 'flame', posts.map(p => item(p[0], 2 * p[3], p[2], 0.8)), ['#ff3a08', '#ffe08a'], o);
  w.flock('flock', { groups: 5, n: 170, radius: 6, high: 11, wings: F.birdWings(), colors: '#12080c', speed: 1.5, size: [0.6, 0.9] });
  const eye = [[35, 0, 35], [95, 0, 80]];
  w.add(F.petals(3, 0.2), 'vortex', 'flicker', eye.flatMap(e => Array.from({ length: 420 }, () => item(...e, r(0.6, 1.5), 0, r(0.08, 0.2), 16))), ['#ff5a14', '#3a1a18', '#ffb04a'], o);
  return w.air('dust', 260, '#c8643c', { size: [0.6, 1.4], rate: [0.07, 0.16], y: [0.2, 1.6], glow: 0.12 });
}

function desert() {
  seed = 67;
  const w = new World({ hill: 5, haze: hex('#f0cf9c'), top: hex('#3a7ab0'), sun: [0.7, 0.4, 0.2], sunColor: hex('#ffe0a0'), light: 1.15, fog: 0.009, ridge: 1.5,
    water: -2.6, eyeHeight: 4.2, wind: [1, 0.3, 0.16, 1] });
  w.land('sand', '#d69a58').pool('water', ['#2ab8a8', '#0f5a6a', '#b8fff0']);
  w.field(['#c8b04a', '#8aa04a', '#e0c878'], { n: 4200, size: [0.5, 1.1], patch: 0.1 });
  const palms = rows(60, 140, [4, 7], 0.2), o = { area: 140 };
  w.add(F.pole(1), 'still', 'stone', palms.map(p => { const q = [...p]; q[3] *= 1.05; return q; }), '#8a6038', o);
  w.add(F.palm(), 'grass', 'leaf', palms.map(p => item(p[0], p[3] * 1.03, p[2], p[3] * 0.5, p[4], 0.2)), ['#4a8a38', '#6a9a3a'], o);
  w.add(F.stone(), 'still', 'stone', rows(70, 150, [1, 7], 1), ['#c07a48', '#a86438'], { area: 150 });
  const camels = Array.from({ length: 46 }, (_, i) => item(i * 3.1, 0, 40 + 5 * Math.sin(i * 0.25), r(1.2, 1.6), 0, 1.5, 0.08));
  w.herd(F.beast(false), ['#c89a5c', '#a87a48'], { items: camels });
  w.herd(F.person(), ['#f0f0e8', '#c8402c', '#2c5ac8'], { items: camels.map(c => item(c[0] + 1.6, 0, c[2] + 1.4, 1, 0, 1.5, 0.05)), look: 'cloth' });
  w.add(F.birdWings(), 'fleet', 'plain', Array.from({ length: 15 }, (_, i) => item((i - 7) * 2, 20, -Math.abs(i - 7) * 1.7, 1.9, 0, 0.8, 2)), '#4a3a34', { place: 0 });
  const tents = rows(12, 140, [1.6, 2.2], 1).map(t => { t[4] = 0; return t; });
  w.add(F.pole(2.4), 'still', 'stone', tents, '#6a4a30', o).add(F.cloth(2.2, 1), 'flag', 'cloth', tents.map(t => item(t[0], 2.4 * t[3], t[2], t[3])), ['#c8402c', '#e0a02c', '#2c8a8a'], o);
  w.add(F.petals(2, 0.2), 'vortex', 'sand', [[50, 0, 40], [110, 0, 100]].flatMap(e => Array.from({ length: 500 }, () => item(...e, r(0.5, 1.4), 0, r(0.08, 0.16), 14))), ['#e0b070', '#c08a50'], o);
  w.flock('flock', { groups: 3, n: 420, radius: 7, high: 5, wings: F.butterfly(), colors: ['#8a9a2c', '#c8a02c'], speed: 1.7, size: [0.25, 0.45], place: 1 });
  return w.air('dust', 700, '#ffe0ac', { size: [0.4, 1.3], rate: [0.07, 0.18], y: [0.1, 1.1], glow: 0.2 });
}

function winter() {
  seed = 83;
  const w = new World({ hill: 2.6, water: -0.7, haze: hex('#9db8d8'), top: hex('#14224e'), sun: [0.5, 0.3, 0.6], sunColor: hex('#ffd8e0'), light: 1.2, fog: 0.012,
    eyeHeight: 3.6, wind: [1, 0.3, 0.22, 0.8] });
  w.land('snow', '#eef6ff').pool('ice', ['#6aa8c8', '#d8f4ff', '#bff4ff']);
  w.field(['#b8ccd4', '#e8dcc0', '#8ab0c8'], { n: 5200, size: [0.4, 0.8], patch: 0.06 });
  const pines = rows(260, 150, [3, 8], 0.06), o = { area: 150 };
  w.add(F.pine(), 'grass', 'leaf', pines, ['#4a7a7a', '#6a98a0', '#b8d4dc'], o);
  const ice = rows(130, 100, [0.8, 3.6], 1);
  w.add(F.crystal(), 'still', 'ice', ice, ['#4a9ae0', '#c0ecff', '#8affff'], { area: 100 });
  w.add(F.web(), 'web', 'web', rows(40, 100, [1, 1.8], 1, 1, 1.4), '#eafaff', { area: 100 });
  w.herd(F.beast(false), ['#5a6270', '#3c424e', '#c8d0d8'], { n: 40, speed: 6.5, size: [0.75, 0.95], jump: 0.5 });
  w.add(F.ball([], 0, 0, 0, 0.03, 0.12, 0.03, 4, 3), 'drop', 'metal', ice.flatMap(i => [1, 2].map(() => item(i[0], i[3], i[2], 1, 0, r(0.3, 0.7), i[3]))), '#d0f4ff', { area: 100 });
  // небесные фонарики: медленный подъём из атласа, но их сотни
  const lights = scatter(260, 130, (x, z) => item(x, r(0, 10), z, r(1.4, 2.4), 0, r(0.012, 0.03), 26));
  w.add(F.tube([], [0, -0.2, 0], [0, 0.25, 0], 0.13, 0.19, 6), 'rise', 'flicker', lights, ['#ff9a3c', '#ffc86a'], { area: 130 });
  w.add(F.petals(3, 0.12), 'vortex', 'snow', Array.from({ length: 500 }, () => item(50, 0, 50, r(0.4, 1), 0, r(0.08, 0.2), 13)), '#ffffff', { area: 100 });
  const pole = [item(30, 0, 20, 1.3), item(90, 0, 75, 1.3)];
  w.add(F.pole(3), 'still', 'stone', pole, '#4a4038', o);
  // сияние: то же полотнище, только огромное и в небе
  w.add(F.cloth(4, 0.5, false, 56), 'flag', 'aurora', [0, 1, 2, 3, 4].map(i => item(i * 70, 46 + i * 3, i * 63, 46, i * 1.3)), ['#2affa0', '#7a4aff'],
    { area: 320, place: 0, speed: 0.1, glow: 0.5, add: true });
  return w.air('snow', 1500, '#ffffff', { size: [0.07, 0.17], rate: [0.07, 0.15], y: [3, 9], extra: 1.1 });
}

function shore() { // море и берег: морская волна, водопады, чайки, флот парусников
  seed = 97;
  const w = new World({ hill: 5.5, water: 0.1, haze: hex('#f0c8a8'), top: hex('#4a6ab8'), sun: [-0.7, 0.16, 0.5], sunColor: hex('#ffb070'), light: 1.05, fog: 0.009,
    eyeHeight: 4 });
  const grass = ['#5a8a3c', '#a89a4a', '#3c7a5a'];
  w.land('meadow', grass, 0.06).pool('water', ['#2ab0a0', '#0c3c64', '#b0f0e0']).field(grass, { n: 9000 }).flowers(['#ff8ac0', '#fff0a0', '#8ac0ff'], 900);
  const boats = scatter(34, 170, (x, z) => item(x, 0.25, z, r(0.8, 1.7), r(-0.3, 0.3))), o = { area: 170, place: 4 };
  w.add(F.hull(), 'hull', 'stone', boats, ['#7a4a2c', '#4a3a34'], o).add(F.sail(), 'sail', 'cloth', boats, ['#fff3dc', '#e86a4a', '#f0c04a'], o);
  w.add(F.ball([], 0, 0, 0, 0.3, 0.2, 0.3, 6, 4), 'sea', 'flicker', scatter(90, 170, (x, z) => item(x, 0.1, z)), ['#ffb04a', '#ff7a4a'], o);
  w.add(F.stone(), 'still', 'wetRock', rows(110, 120, [0.8, 4], 1), ['#7a6a64', '#5a6a6c', '#b0e0d0'], { area: 120 });
  w.add(F.ball([], 0, 0, 0, 0.5, 0.1, 0.5, 8, 3), 'river', 'leaf', scatter(120, 80, (x, z) => item(x, 0.05, z, r(0.5, 1.1))), ['#3c8a4a', '#5aa04a'], { area: 80, place: 4 });
  w.flock('flock', { groups: 5, n: 130, radius: 6, high: 8, wings: F.birdWings(), colors: ['#ffffff', '#e8ecf4'], size: [0.8, 1.1], place: 1 });
  w.add(F.cloudShape(), 'cloud', 'cloud', scatter(14, 220, (x, z) => item(x, r(22, 34), z, r(2.5, 5))), '#ffe0cc', { area: 220, place: 0 });
  return w.air('mist', 70, '#ffe8d8', { size: [4, 8], glow: 0.12, rate: [0.03, 0.06], y: [0.3, 1], area: 120, place: 4 });
}

export const WORLDS = { meadow, sea, city, space, shore, fire, desert, winter };

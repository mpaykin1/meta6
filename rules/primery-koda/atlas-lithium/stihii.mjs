// СТИХИИ НА ВОКСЕЛЯХ — вода держит объём, огонь ползёт по дереву и гаснет от воды, лес вырастает на пепле,
// лава встречает воду и становится обсидианом. Считаются только «разбуженные» клетки (списки), а не весь объём.
// Правило: ../../01-stil-i-grafika/ATLAS_LITHIUM_MIR.md §6. Шаг мира 0.14 с (7 раз в секунду) — дёшево на телефоне.
import { MAT } from './voksel.mjs';
const DIRS = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]];
export const SHAG = 0.14;

// hash(x,y,z): одинаковая «случайность» на каждом устройстве — мир повторяется точно (для отмены и сохранения).
// ВАЖНО: в Atlas 15 хеш без последнего перемешивания — соседние клетки дают почти одинаковые числа, и огонь в длинной
// цепочке дерева может не пойти дальше первой клетки. Здесь добавлено перемешивание (^ >>>13, ×1274126177, ^ >>>16).
export const hashAtlas = (x, y, z) => ((Math.imul(x + 11, 73856093) ^ Math.imul(y + 27, 19349663) ^ Math.imul(z + 7, 83492791)) >>> 0) / 4294967296;
export const hash = (x, y, z) => { let a = Math.imul(x + 11, 73856093) ^ Math.imul(y + 27, 19349663) ^ Math.imul(z + 7, 83492791); a = Math.imul(a ^ (a >>> 13), 1274126177); return ((a ^ (a >>> 16)) >>> 0) / 4294967296; };

// update: один шаг всех стихий. st = {water, fire, fall, grow, lava, tick}; original — исходный мир (что тут росло).
export function update(S, st, original, ground = () => -1) {
  st.tick++; const { tick } = st, nw = [], nf = [], ng = [], nd = [], seen = new Set(), get = S.get, put = S.put;
  // Вода: сначала вниз, потом в соседний столбец, где ниже; объём сохраняется (клетка переезжает, а не копируется)
  for (const [x, y, z] of st.water) { if (get(x, y, z) !== MAT.voda) continue; const k = S.idx(x, y, z); if (seen.has(k)) continue; seen.add(k); let dest = null;
    if (y > 0 && get(x, y - 1, z) === 0 && y - 1 > ground(x, z)) dest = [x, y - 1, z];
    else for (let j = 0; j < 4; j++) { const d = DIRS[[0, 1, 4, 5][(j + tick) % 4]], a = x + d[0], c = z + d[2]; if (S.inside(a, y, c) && get(a, y, c) === 0 && y > ground(a, c) && (get(a, y - 1, c) === 0 || hash(x + tick, y, z) > .96)) { dest = [a, y, c]; break; } }
    if (dest) { put(x, y, z, 0); put(...dest, MAT.voda); nw.push(dest); } else nw.push([x, y, z]); }
  st.water = nw;
  // Огонь: живёт 12 шагов, мокрый гаснет сразу; пепел там, где была листва, через 180+ шагов зарастает травой
  for (const [x, y, z, age] of st.fire) { if (get(x, y, z) !== MAT.plamya) continue; const wet = DIRS.some(d => get(x + d[0], y + d[1], z + d[2]) === MAT.voda);
    if (age > 12 || wet) { put(x, y, z, MAT.pepel); if (original[S.idx(x, y, z)] === MAT.listva) ng.push([x, y, z, tick + 180 + Math.floor(hash(x, y, z) * 100)]); continue; }
    nf.push([x, y, z, age + 1]);
    for (const d of DIRS) { const a = x + d[0], b = y + d[1], c = z + d[2], m = get(a, b, c); if ((m === MAT.derevo || m === MAT.listva || m === MAT.trava) && hash(a + tick, b, c) > .75 && nf.length < 500) { put(a, b, c, MAT.plamya); nf.push([a, b, c, 0]); } } }
  st.fire = nf;
  // Обломки падают, пока под ними пусто
  for (const [x, y, z, m] of st.fall) { if (get(x, y, z) !== m) continue; if (y > 0 && get(x, y - 1, z) === 0 && y - 1 > ground(x, z)) { put(x, y, z, 0); put(x, y - 1, z, m); nd.push([x, y - 1, z, m]); } }
  st.fall = nd;
  // Рост: пепел рядом с живым деревом/листвой/травой → трава; одинокий пепел рассыпается
  for (const [x, y, z, when] of st.grow) { if (tick < when) { ng.push([x, y, z, when]); continue; } const m = get(x, y, z);
    if (m === MAT.pepel || m === 0) { if (DIRS.some(d => [MAT.derevo, MAT.listva, MAT.trava].includes(get(x + d[0], y + d[1], z + d[2])))) put(x, y, z, MAT.trava); else if (m === MAT.pepel) put(x, y, z, 0); } }
  st.grow = ng;
  // Лава: втрое медленнее воды (каждый 3-й шаг), лёд → вода, дерево → огонь, вода рядом → обсидиан, старая (60) → обсидиан
  if (tick % 3 === 0) { const active = [];
    for (const [x, y, z, age] of st.lava) { if (get(x, y, z) !== MAT.lava) continue; let wet = false;
      for (const d of DIRS) { const a = x + d[0], b = y + d[1], c = z + d[2], m = get(a, b, c); if (m === MAT.voda) wet = true; if (m === MAT.led) { put(a, b, c, MAT.voda); st.water.push([a, b, c]); wet = true; } if (m === MAT.derevo || m === MAT.listva || m === MAT.trava) { put(a, b, c, MAT.plamya); st.fire.push([a, b, c, 0]); } }
      if (wet || age > 60) { put(x, y, z, MAT.obsidian); continue; } let dest = null;
      if (y > 0 && get(x, y - 1, z) === 0 && y - 1 > ground(x, z)) dest = [x, y - 1, z];
      else for (let j = 0; j < 4; j++) { const d = DIRS[[0, 1, 4, 5][(j + tick) % 4]], a = x + d[0], c = z + d[2]; if (S.inside(a, y, c) && get(a, y, c) === 0 && get(a, y - 1, c) === 0 && y > ground(a, c)) { dest = [a, y, c]; break; } }
      if (dest) { put(x, y, z, 0); put(...dest, MAT.lava); active.push([...dest, 0]); } else active.push([x, y, z, age + 1]); }
    st.lava = active; }
  return st;
}

// Кисти правки (cycleBrush): шар, куб, цилиндр, плита — одна функция «входит ли точка в кисть»
export const KISTI = ['◉', '▧', '⬡', '▱'];
export function vKisti(brush, a, b, z) { return brush === 0 ? a * a + b * b + z * z <= 12 : brush === 1 ? Math.max(Math.abs(a), Math.abs(b), Math.abs(z)) <= 2 : brush === 2 ? a * a + z * z <= 8 && Math.abs(b) <= 3 : Math.abs(b) <= 1 && a * a + z * z <= 12; }
// edit: копать или строить кистью вокруг точки p; при копании редкий камень сверху падает, срубленная листва отрастёт
export function edit(S, st, p, brush, build) {
  for (let z = -3; z <= 3; z++) for (let b = -3; b <= 3; b++) for (let a = -3; a <= 3; a++) { if (!vKisti(brush, a, b, z)) continue; const X = p[0] + a, Y = p[1] + b + (build ? 3 : 0), Z = p[2] + z; if (!S.inside(X, Y, Z)) continue; const old = S.get(X, Y, Z);
    if (build) { if (!old) S.put(X, Y, Z, MAT.izvestnyak); }
    else if (old) { S.put(X, Y, Z, 0); if ((old === 1 || old === 2) && hash(X, Y, Z) > .96 && S.get(X, Y + 1, Z) === 0 && S.inside(X, Y + 1, Z)) { S.put(X, Y + 1, Z, old); st.fall.push([X, Y + 1, Z, old]); } if (old === MAT.listva) st.grow.push([X, Y, Z, st.tick + 180]); } }
}
// release: открыть плотину — убрать стенку и разбудить всю воду за ней
export function release(S, st, wall, pool) { for (const [x, y, z] of wall) S.put(x, y, z, 0); for (const [x, y, z] of pool) if (S.get(x, y, z) === MAT.voda) st.water.push([x, y, z]); }
// ignite: поджечь первое дерево в зоне
export function ignite(S, st, zona) { for (const [x, y, z] of zona) if (S.get(x, y, z) === MAT.derevo) { S.put(x, y, z, MAT.plamya); st.fire.push([x, y, z, 0]); return true; } return false; }
// thermal: положить лёд и лаву рядом — реакция покажет себя сама
export function thermal(S, st, led, lava) { for (const p of led) S.put(...p, MAT.led); for (const p of lava) if (S.get(...p) === 0) { S.put(...p, MAT.lava); st.lava.push([...p, 0]); } }

// ВОКСЕЛЬНЫЙ МИР LITHIUM — разрушаемый храм: сетка, кирпичи 8³, «грязные» кирпичи, LOD, жадный меш, свет, отмена, сохранение.
// Правило: ../../01-stil-i-grafika/ATLAS_LITHIUM_MIR.md §5. Без DOM и WebGL: upload в игре берёт pending() и шлёт кирпичи в 3D-текстуру.

// Материалы храма (как в игре): 0 пусто, 1 известняк, 2 тёмный камень, 3 бронза, 4 огонь светильника, 5 вода, 6 витраж,
// 7 древесина, 8 листва, 9 пламя, 10 пепел, 11 молодая трава, 12 лёд, 13 лава, 14 обсидиан.
export const MAT = { pusto: 0, izvestnyak: 1, kamen: 2, bronza: 3, svetilnik: 4, voda: 5, vitrazh: 6, derevo: 7, listva: 8, plamya: 9, pepel: 10, trava: 11, led: 12, lava: 13, obsidian: 14 };
// SOLIDF: таблица «сплошной для света» вместо цепочки сравнений (вода, витраж, огонь, лёд, лава пропускают свет).
export const SOLIDF = (() => { const t = new Uint8Array(256); for (let m = 1; m < 256; m++) t[m] = (m !== 5 && m !== 6 && m !== 9 && m !== 12 && m !== 13) ? 1 : 0; return t; })();

export function sozdatSetku(W, H, D, B = 8) {
  const data = new Uint8Array(W * H * D), BW = W / B, BH = H / B, BD = D / B, bricks = new Uint8Array(BW * BH * BD), pending = new Set();
  const idx = (x, y, z) => x + W * (y + H * z), inside = (x, y, z) => x >= 0 && x < W && y >= 0 && y < H && z >= 0 && z < D;
  const S = { W, H, D, B, BW, BH, BD, data, bricks, idx, inside, track: false };
  S.get = (x, y, z) => inside(x, y, z) ? data[idx(x, y, z)] : 1;   // за краем — стена: вода и огонь не утекают из мира
  S.put = (x, y, z, m) => { if (!inside(x, y, z)) return; const i = idx(x, y, z); if (data[i] === m) return; data[i] = m; if (S.track) pending.add((x >> 3) + BW * ((y >> 3) + BH * (z >> 3))); };
  // rebuild: маска кирпичей — луч в шейдере перескакивает пустой кирпич 8³ за один шаг
  S.rebuild = () => { bricks.fill(0); for (let z = 0; z < D; z++) for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (data[idx(x, y, z)]) bricks[(x >> 3) + BW * ((y >> 3) + BH * (z >> 3))] = 1; };
  // pending → список изменённых кирпичей; в GPU уходят только они (8×8×8 = 512 байт вместо всего объёма)
  S.pending = () => { const out = [...pending]; pending.clear(); for (const k of out) { const X = k % BW * B, Y = Math.floor(k / BW) % BH * B, Z = Math.floor(k / (BW * BH)) * B; let used = 0;
    for (let z = 0; z < B; z++) for (let y = 0; y < B; y++) for (let x = 0; x < B; x++) used |= data[idx(X + x, Y + y, Z + z)]; bricks[k] = used ? 1 : 0; } return out; };
  // markFaceBrick: кирпич + соседи (кольцо в 1 кирпич) — их освещение граней пересчитать
  S.markFaceBrick = (bx, by, bz, set) => { for (let z = Math.max(0, bz - 1); z <= Math.min(BD - 1, bz + 1); z++) for (let y = Math.max(0, by - 1); y <= Math.min(BH - 1, by + 1); y++) for (let x = Math.max(0, bx - 1); x <= Math.min(BW - 1, bx + 1); x++) set.add(x + BW * (y + BH * z)); return set; };
  return S;
}

// reduceCell: клетка грубого уровня 2×2×2 — самый частый твёрдый материал; жидкость побеждает, только если её ≥ 4 из 8.
export function reduceCell(get, x, y, z) { const n = new Uint8Array(16); let best = 0, liquid = 0, lb = 0;
  for (let k = 0; k < 2; k++) for (let j = 0; j < 2; j++) for (let i = 0; i < 2; i++) { const m = get(x * 2 + i, y * 2 + j, z * 2 + k); n[m]++;
    if (m === 5 || m === 13) { liquid++; if (!lb || n[m] > n[lb]) lb = m; } else if (m && (!best || n[m] > n[best])) best = m; }
  return best || (liquid >= 4 ? lb : 0); }

// Уровни LOD для дальнего меша (карстовый город): каждый следующий в 2 раза грубее, «любой твёрдый — доминирующий материал».
export function urovniLOD(a, d, count = 8) { const grids = [{ a, d }];
  for (let l = 1; l < count; l++) { const p = grids[l - 1], nd = p.d.map(n => Math.ceil(n / 2)), na = new Uint8Array(nd[0] * nd[1] * nd[2]), c = new Uint8Array(256);
    for (let z = 0; z < nd[2]; z++) for (let y = 0; y < nd[1]; y++) for (let x = 0; x < nd[0]; x++) { c.fill(0); let best = 0;
      for (let k = 0; k < 2; k++) for (let j = 0; j < 2; j++) for (let i = 0; i < 2; i++) { const qx = x * 2 + i, qy = y * 2 + j, qz = z * 2 + k, m = qx < p.d[0] && qy < p.d[1] && qz < p.d[2] ? p.a[qx + p.d[0] * (qy + p.d[1] * qz)] : 0; if (m && ++c[m] > c[best]) best = m; }
      na[x + nd[0] * (y + nd[1] * z)] = best; }
    grids.push({ a: na, d: nd }); }
  return grids; }

// meshLevel: жадное слияние граней одного материала в одной плоскости. Пещеры и арки сохраняются целиком.
// Возвращает прямоугольники {ax, slice, i, j, w, h, m, znak}; знак + — грань смотрит вдоль оси, − — против.
export function zhadnyyMesh(a, d) { const out = [], d0 = d[0], d1 = d[1], d2 = d[2];
  const sample = (x, y, z) => x >= 0 && y >= 0 && z >= 0 && x < d0 && y < d1 && z < d2 ? a[x + d0 * (y + d1 * z)] : 0;
  for (let ax = 0; ax < 3; ax++) { const u = (ax + 1) % 3, v = (ax + 2) % 3, mask = new Int16Array(d[u] * d[v]);
    for (let slice = -1; slice < d[ax]; slice++) {
      for (let j = 0; j < d[v]; j++) for (let i = 0; i < d[u]; i++) { const p = [0, 0, 0]; p[ax] = slice; p[u] = i; p[v] = j; const m = sample(...p); p[ax]++; const n = sample(...p); mask[i + j * d[u]] = m && !n ? m : n && !m ? -n : 0; }
      for (let j = 0; j < d[v]; j++) for (let i = 0; i < d[u];) { const m = mask[i + j * d[u]]; if (!m) { i++; continue; } let w = 1, h = 1;
        while (i + w < d[u] && mask[i + w + j * d[u]] === m) w++;
        outer: while (j + h < d[v]) { for (let k = 0; k < w; k++) if (mask[i + k + (j + h) * d[u]] !== m) break outer; h++; }
        out.push({ ax, slice: slice + 1, i, j, w, h, m: Math.abs(m), znak: m > 0 ? 1 : -1 });
        for (let b = 0; b < h; b++) for (let k = 0; k < w; k++) mask[i + k + (j + b) * d[u]] = 0; i += w; } } }
  return out; }

// bakeLight: зонды света 4×4×4 вокселя: заслонённость, видимость неба сверху вниз, 5 проходов распространения от огня/лавы.
// Пересчитывается не чаще раза в 0.4 с и только после правок.
export function zapechSvet(S) { const LX = S.W / 4, LY = S.H / 4, LZ = S.D / 4, LN = LX * LY * LZ, li = (x, y, z) => x + LX * (y + LY * z);
  const occ = new Float32Array(LN), emit = new Float32Array(LN), sky = new Float32Array(LN), A = new Float32Array(LN), Bf = new Float32Array(LN), out = new Uint8Array(LN * 4);
  for (let z = 0; z < LZ; z++) for (let y = 0; y < LY; y++) for (let x = 0; x < LX; x++) { let solid = 0, e = 0;
    for (let dz = 0; dz < 4; dz++) for (let dy = 0; dy < 4; dy++) for (let dx = 0; dx < 4; dx++) { const m = S.data[x * 4 + dx + S.W * (y * 4 + dy + S.H * (z * 4 + dz))]; if (m && m !== 5 && m !== 6 && m !== 12) solid++; if (m === 4 || m === 9 || m === 13) e += m === 4 ? 1 : .7; }
    const k = li(x, y, z); occ[k] = solid / 64; emit[k] = Math.min(1, e * .17); A[k] = emit[k]; }
  for (let z = 0; z < LZ; z++) for (let x = 0; x < LX; x++) { let v = 1; for (let y = LY - 1; y >= 0; y--) { const k = li(x, y, z); sky[k] = v; v *= 1 - occ[k] * .92; } }
  const N6 = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]];
  for (let pass = 0; pass < 5; pass++) { for (let z = 0; z < LZ; z++) for (let y = 0; y < LY; y++) for (let x = 0; x < LX; x++) { const k = li(x, y, z); let v = emit[k];
      for (const [dx, dy, dz] of N6) { const X = x + dx, Y = y + dy, Z = z + dz; if (X >= 0 && Y >= 0 && Z >= 0 && X < LX && Y < LY && Z < LZ) v = Math.max(v, A[li(X, Y, Z)] * .69 * (1 - .75 * occ[k])); } Bf[k] = v; } A.set(Bf); }
  for (let k = 0; k < LN; k++) { out[k * 4] = Math.round(255 * sky[k]); out[k * 4 + 1] = Math.round(255 * A[k]); out[k * 4 + 2] = Math.round(255 * (1 - occ[k])); out[k * 4 + 3] = 255; }
  return { LX, LY, LZ, bytes: out, sky, light: A }; }

// История правок: command → snap до правки; back/forward — отмена/повтор; не больше 12 шагов (память телефона).
export function sozdatIstoriyu(S, state, MAX = 12) { const undo = [], redo = [];
  const snap = () => ({ d: S.data.slice(), st: JSON.parse(JSON.stringify(state())) });
  const restore = a => { for (let z = 0; z < S.D; z++) for (let y = 0; y < S.H; y++) for (let x = 0; x < S.W; x++) S.put(x, y, z, a.d[S.idx(x, y, z)]); return a.st; };
  return { command(fn) { undo.push(snap()); if (undo.length > MAX) undo.shift(); redo.length = 0; fn(); }, back() { if (!undo.length) return null; redo.push(snap()); return restore(undo.pop()); },
    forward() { if (!redo.length) return null; undo.push(snap()); return restore(redo.pop()); }, get size() { return undo.length; } }; }

// save/load: хранится только разница с исходным миром (пары индекс→материал), загрузка проверяет каждое число.
export function sohranit(S, original) { const diff = []; for (let i = 0; i < S.data.length; i++) if (S.data[i] !== original[i]) diff.push(i, S.data[i]); return { v: 2, diff }; }
export function zagruzit(S, original, a) { if (!a || a.v !== 2 || !Array.isArray(a.diff) || a.diff.length > S.data.length * 2) return false; const d = original.slice();
  for (let i = 0; i < a.diff.length; i += 2) { const k = a.diff[i], m = a.diff[i + 1]; if (!Number.isInteger(k) || k < 0 || k >= d.length || !Number.isInteger(m) || m < 0 || m > 14) return false; d[k] = m; }
  for (let i = 0; i < d.length; i++) if (S.data[i] !== d[i]) S.put(i % S.W, Math.floor(i / S.W) % S.H, Math.floor(i / (S.W * S.H)), d[i]); return true; }

// pick: луч из камеры шагом 0.35 вокселя до первого непустого (тап по храму → куда копать/строить)
export function pick(S, E, dir, base, size, maxT = 160) { for (let t = 0; t < maxT; t += size * .35) { const p = [0, 1, 2].map(i => Math.floor((E[i] + dir[i] * t - base[i]) / size)); if (S.inside(...p) && S.get(...p) > 0) return p; } return null; }

// Отколотый кусок летит телом: moveBody сдвигает все клетки на 1 по оси, если путь свободен; rotateBody — поворот на 90°.
export function moveBody(S, b, axis, dir, ground = () => -1) { const own = new Set(b.cells.map(c => S.idx(c[0], c[1], c[2])));
  for (const c of b.cells) { const q = c.slice(0, 3); q[axis] += dir; if (!S.inside(...q) || q[1] <= ground(q[0], q[2]) || (!own.has(S.idx(...q)) && S.get(...q) !== 0)) return false; }
  for (const c of b.cells) S.put(c[0], c[1], c[2], 0); for (const c of b.cells) { c[axis] += dir; S.put(c[0], c[1], c[2], c[3]); } return true; }
export function rotateBody(S, b, axis, sign, ground = () => -1) { const own = new Set(b.cells.map(c => S.idx(c[0], c[1], c[2]))), center = [0, 1, 2].map(k => Math.round(b.cells.reduce((n, c) => n + c[k], 0) / b.cells.length)), u = (axis + 1) % 3, v = (axis + 2) % 3;
  const next = b.cells.map(c => { const q = c.slice(); q[u] = center[u] - sign * (c[v] - center[v]); q[v] = center[v] + sign * (c[u] - center[u]); return q; });
  if (next.some(c => !S.inside(c[0], c[1], c[2]) || c[1] <= ground(c[0], c[2]) || (!own.has(S.idx(c[0], c[1], c[2])) && S.get(c[0], c[1], c[2]) !== 0))) return false;
  for (const c of b.cells) S.put(c[0], c[1], c[2], 0); for (const c of next) S.put(c[0], c[1], c[2], c[3]); b.cells = next; return true; }
// updateBodies: гравитация 9.81, шаг 0.14 с, трение по земле 0.88; остановившееся тело становится частью мира.
export function updateBodies(S, bodies, size, tick, ground = () => -1) { const alive = [];
  for (const b of bodies) { if (b.cells.some(c => S.get(c[0], c[1], c[2]) !== c[3])) continue; b.v[1] -= 9.81 * .14; let settled = false;
    for (const axis of [0, 2, 1]) { b.r[axis] += b.v[axis] * .14 / size; const count = Math.min(12, Math.floor(Math.abs(b.r[axis]))), dir = Math.sign(b.r[axis]);
      for (let i = 0; i < count; i++) { if (!moveBody(S, b, axis, dir, ground)) { if (axis === 1 && dir < 0) settled = true; b.v[axis] = 0; b.r[axis] = 0; break; } b.r[axis] -= dir; } }
    if (!settled && Math.hypot(...b.v) > 1 && tick % 3 === 0) { const axis = Math.abs(b.v[0]) > Math.abs(b.v[2]) ? 2 : 0, sign = axis === 2 ? Math.sign(b.v[0]) : Math.sign(-b.v[2]); if (sign) rotateBody(S, b, axis, sign, ground); }
    b.v[0] *= .88; b.v[2] *= .88; if (!settled) alive.push(b); }
  return alive; }

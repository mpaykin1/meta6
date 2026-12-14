// Проверка модулей Atlas × Lithium: node test-atlas.mjs [папка-копия] → «ИТОГ: PASS». Без браузера и библиотек.
import path from 'node:path';
import { readFileSync } from 'node:fs';
const dir = process.argv[2] ? path.resolve(process.argv[2], 'atlas-lithium') : import.meta.dirname;
const M = f => import('file://' + path.join(dir, f));
const Sj = await M('syuzhet-mira.mjs'), Ev = await M('sobytiya-atlas.mjs'), Pv = await M('poverhnosti.mjs'), G = await M('geometriya.mjs'), Rf = await M('relef.mjs'),
  Vx = await M('voksel.mjs'), St = await M('stihii.mjs'), Mh = await M('mekhanizmy.mjs'), Km = await M('kamera-i-skorost.mjs');
let fails = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fails++; };
const near = (a, b, e = 1e-6) => Math.abs(a - b) <= e;

// ===== 1. ДВИЖОК СЮЖЕТА =====
const r1 = Sj.sluchaynost(42), r2 = Sj.sluchaynost(42), r3 = Sj.sluchaynost(43), s1 = [1, 2, 3].map(r1), s2 = [1, 2, 3].map(r2);
ok(s1.join() === s2.join() && s1.join() !== [1, 2, 3].map(r3).join() && s1.every(x => x >= 0 && x < 1), 'sluchaynost: одно зерно — та же цепочка, другое — другая');
const EV = Ev.STORY_EVENTS, VIDY = ['вода', 'огонь', 'механизм', 'существа', 'рост', 'свет', 'камень', 'ветер', 'обзор'];
ok(new Set(EV.map(e => e.id)).size === EV.length && EV.length >= 40, 'STORY_EVENTS: ' + EV.length + ' событий, id не повторяются');
ok(EV.every(e => VIDY.includes(e.vid) && e.nastr.length && e.nastr.every(n => Sj.ARKA.includes(n)) && e.tochka && (e.view || e.mode || e.cam)), 'STORY_EVENTS: у каждого вид, место в дуге, точка и способ показа');
ok(Sj.ARKA.every(n => EV.filter(e => e.nastr.includes(n)).length >= 4), 'ARKA: на каждое настроение дуги есть минимум 4 события');
const igra = readFileSync(path.join(dir, 'istochnik/atlas-lithium.html'), 'utf8'), idsIgry = [...igra.slice(igra.indexOf('const STORY_EVENTS=[')).split('];')[0].matchAll(/\{id:'([^']+)'/g)].map(m => m[1]);
ok(idsIgry.length === EV.length && idsIgry.every((id, i) => id === EV[i].id), 'STORY_EVENTS: таблица модуля совпадает с таблицей в игре');
ok(Sj.ves({ id: 'a' }, [], { id: 'a' }) === 0 && Sj.ves({ id: 'a', rayon: 'x' }, [], { id: 'b', rayon: 'x' }) < Sj.ves({ id: 'a', rayon: 'x' }, [], { id: 'b', rayon: 'y' }), 'ves: тот же кадр подряд — 0; тот же район — реже');
ok(Sj.ves({ id: 'a' }, ['a', 'b', 'c'], null) < Sj.ves({ id: 'a' }, ['c', 'b', 'a'].slice(0, 0), null), 'ves: недавно показанное выпадает реже');
ok(Sj.vybrat([1, 2], Math.random, () => 0) === null && Sj.vybrat(['x', 'y'], () => .99, e => e === 'y' ? 1 : 0) === 'y', 'vybrat: нулевые веса не выбираются');
const P = Sj.sobratPrezentaciyu(EV, { rnd: Sj.sluchaynost(7) });
ok(P.length === Sj.ARKA.length && new Set(P.map(k => k.id)).size === P.length, 'sobratPrezentaciyu: кадр на каждое место дуги, без повторов');
ok(P.every((k, i) => EV.find(e => e.id === k.id).nastr.includes(Sj.ARKA[i])), 'sobratPrezentaciyu: событие подходит настроению места (пик — событие с действием)');
ok(P.every((k, i) => { const [a, b] = Sj.DERZHAT[Sj.ARKA[i]]; return k.derzhat >= a && k.derzhat <= b; }), 'DERZHAT: длина кадра по настроению');
const seqs = new Set(); for (let s = 1; s <= 30; s++) seqs.add(Sj.sobratPrezentaciyu(EV, { rnd: Sj.sluchaynost(s * 977) }).map(k => k.id).join());
ok(seqs.size === 30, 'случайность: 30 зёрен — 30 разных презентаций');
let firstIds = new Set(); for (let s = 1; s <= 30; s++) firstIds.add(Sj.sobratPrezentaciyu(EV, { rnd: Sj.sluchaynost(s * 131) })[0].id); ok(firstIds.size >= 8, 'случайность: начало презентации разное (' + firstIds.size + ' разных первых кадров)');
let mem = [], hitMem = 0, rr = Sj.sluchaynost(5); for (let n = 0; n < 60; n++) { const p = Sj.sobratPrezentaciyu(EV, { rnd: rr, pamyat: mem }); hitMem += p.filter(k => mem.slice(-8).includes(k.id)).length; mem = Sj.obnovitPamyat(mem, p); }
ok(hitMem / (60 * 8) < .12 && mem.length === 18, 'pamyat/obnovitPamyat: показанное в прошлый раз почти не повторяется (' + (hitMem / 4.8).toFixed(1) + '%), память 18');
const k0 = P[0], a0 = Sj.rakurs(k0, 0), a1 = Sj.rakurs(k0, k0.derzhat);
ok(near(a1.orbita - a0.orbita, k0.dreyf * k0.derzhat) && Math.abs(Sj.rakurs(k0, 1).dist - Sj.rakurs(k0, 1.01).dist) < .01, 'rakurs: медленный облёт и плавный наезд без рывков');
ok(Sj.perehod([0, 0, 0], [100, 0, 0]) === 'zatemnenie' && Sj.perehod([0, 0, 0], [10, 0, 0]) === 'polet', 'perehod: далеко — затемнение, близко — полёт камеры');
ok(near(Sj.zatemnenie(0, 8, true, false), 1) && near(Sj.zatemnenie(4, 8, true, true), 0) && near(Sj.zatemnenie(8, 8, false, true), 1) && near(Sj.zatemnenie(8, 8, false, false), 0), 'zatemnenie: вход из темноты, выход в темноту, середина ясная');
let c60 = [0, 0, 0], c30 = [0, 0, 0]; for (let i = 0; i < 60; i++) c60 = Sj.inerciya(c60, [10, 0, 0], 1 / 60); for (let i = 0; i < 30; i++) c30 = Sj.inerciya(c30, [10, 0, 0], 1 / 30);
ok(near(c60[0], c30[0], 1e-9) && c60[0] > 7 && c60[0] < 10, 'inerciya: тяжёлая камера одинакова на 30 и 60 к/с');
ok(Sj.nadZemley([0, 1, 0], [10, 1, 0], () => 3)[1] > 3.5 && Sj.nadZemley([0, 9, 0], [10, 9, 0], () => 3)[1] === 9, 'nadZemley: камера в холме поднимается, над землёй — не трогается');
const R = Sj.sozdatRezhissera(EV, { seed: 99 }); let prev = null, rep = 0, shots = 0; const kinds = new Set();
for (let i = 0; i < 60 * 60 * 10; i++) { const r = R.tick(1 / 60, (a, b) => Sj.perehod(EV.find(e => e.id === a.id).tochka, EV.find(e => e.id === b.id).tochka) === 'zatemnenie'); if (r.novyyKadr) { shots++; if (r.kadr.id === prev) rep++; prev = r.kadr.id; kinds.add(r.kadr.id); } }
ok(rep === 0 && shots > 60 && kinds.size >= 32 && R.krug >= 8, 'sozdatRezhissera: 10 минут — ' + shots + ' кадров, ' + kinds.size + ' разных событий, ' + R.krug + ' презентаций, повторов подряд 0');
const firstOf = seed => { const Rx = Sj.sozdatRezhissera(EV, { seed }); return Rx.kadry.slice(0, 8).map(k => k.id).join(); };
ok(new Set([11, 22, 33, 44, 55].map(firstOf)).size === 5 && firstOf(11) === firstOf(11), 'sozdatRezhissera: новое зерно (время запуска) — новая презентация, то же зерно — та же');
const t0 = R.t; R.pauza(); ok(R.tick(1) === null && R.t === t0, 'sozdatRezhissera: пауза останавливает показ'); R.start(); ok(R.tick(1 / 60).novyyKadr, 'sozdatRezhissera: старт — сразу новый кадр');
ok(Object.values(Sj.TEMY).every(a => a.length === 10) && Object.keys(Sj.TEMY).length >= 4, 'TEMY: 4 темы по 10 событий — один способ рассказа');

// ===== 2. ПОВЕРХНОСТИ И ВЕТЕР =====
const A = Pv.makeCausticAtlas(64, 7, 1), A2 = Pv.makeCausticAtlas(64, 7, 1); let mn = 255, mx = 0, seam = 0;
for (let i = 0; i < A.data.length; i += 4) { mn = Math.min(mn, A.data[i]); mx = Math.max(mx, A.data[i]); }
let inner = 0; for (let y = 0; y < 64; y++) { seam += Math.abs(A.data[4 * (y * 64)] - A.data[4 * (y * 64 + 63)]); for (let x = 0; x < 63; x++) inner += Math.abs(A.data[4 * (y * 64 + x)] - A.data[4 * (y * 64 + x + 1)]) / 63; }
ok(A.data.join() === A2.data.join() && mn < 30 && mx > 220 && seam < inner * 3.5, 'makeCausticAtlas: детерминированный, полный контраст, бесшовный по краю');
let thr = false; try { Pv.makeCausticAtlas(4); } catch { thr = true; } ok(thr && Pv.LIVING_SURFACES_GLSL.includes('lsShoreFoam') && Pv.WIND_GLSL.includes('raBend'), 'атлас: защита от неверного размера; шейдеры каустик и ветра есть строкой');
ok(Pv.ripple(0, 0, 0, 0, 7, 1, 1) === 0 && Math.abs(Pv.ripple(1, 0, 0, 0, 1, 1, 1)) > Math.abs(Pv.ripple(3, 0, 0, 0, 1, 1, 1)), 'ripple: круг от капли бежит и гаснет за 6 с');
ok(Pv.raHash(3, 4) === Pv.raHash(3, 4) && Pv.raHash(3, 4) !== Pv.raHash(4, 3) && Math.abs(Pv.raNoise(1.5, 2.5) - Pv.raNoise(1.501, 2.5)) < .01, 'raHash/raNoise: повторяемо и непрерывно');
const w = Pv.raWind(3, 4, 10); ok(w.length === 3 && w[2] >= 0 && w[2] <= 1 && Pv.raBend([1, 2, 3], w, 0, 1, 1).join() === '1,2,3', 'raWind/raBend: корень (h=0) неподвижен');
let gusts = new Set(); for (let t = 0; t < 30; t += 1) gusts.add(Pv.raWind(0, 0, t)[2].toFixed(2)); ok(gusts.size > 5, 'raWind: порывы меняются во времени');

// ===== 3. ГЕОМЕТРИЯ =====
const Gm = G.sozdatGeometriyu(Sj.sluchaynost(3));
Gm.tri([0, 0, 0], [1, 0, 0], [0, 0, -1], 5); ok(Gm.count() === 3 && near(Gm.verts[4], 1) && Gm.verts[6] === 5, 'tri: нормаль вверх, материал в вершине');
let n0 = Gm.count(); Gm.tube([0, 0, 0], [0, 2, 0], .3, .1, 8, 7, 0, 1); ok(Gm.count() - n0 === 42 && Gm.verts[(n0 + 2) * 9 + 7] === 1, 'tube: 7 граней × 6 вершин, «высота для ветра» на верхнем конце');
n0 = Gm.count(); Gm.blade(0, 0, 0, 1, .1, 0); const aux = []; for (let i = n0; i < Gm.count(); i++) aux.push(Gm.verts[i * 9 + 7]); ok(Math.min(...aux) === 0 && Math.max(...aux) === 1, 'blade: корень 0, кончик 1 — ветер гнёт только верх');
n0 = Gm.count(); Gm.rock(0, 0, 0, 1, 1, 1, 2, 8); ok(Gm.count() - n0 === 8 * 3 * 6 + 8 * 3, 'rock: валун 4 кольца + макушка');
n0 = Gm.count(); Gm.crystal(0, 0, 0, 2, .3); ok(Gm.count() - n0 === 6 * 9, 'crystal: шестигранник с остриём');
n0 = Gm.count(); Gm.ell([0, 0, 0], [1, 2, 1], 3, 8, 4); ok(Gm.count() - n0 === 8 * 4 * 6, 'ell (oval): эллипсоид');
n0 = Gm.count(); Gm.box(0, 0, 0, 1, 1, 1, 4); ok(Gm.count() - n0 === 30, 'box (block/slab): 5 граней без дна');
n0 = Gm.count(); Gm.disc(0, 0, 0, 1, 14, 12); ok(Gm.count() - n0 === 36 && Gm.verts[n0 * 9 + 7] === .5, 'disc: центр aux 0.5 — волны от центра портала');
n0 = Gm.count(); Gm.ring([0, 0, 0], 2, 29, .1, 10); ok(Gm.count() - n0 === 10 * 5 * 6, 'ring: кольцо из труб');
const before = Gm.verts.slice(); Gm.vessel(n0 * 9); ok(Gm.verts[n0 * 9 + 6] === before[n0 * 9 + 6] + 100, 'vessel: кусок помечен «сосудом» (+100) и качается целиком');
ok(near(G.norm([3, 0, 4])[0], .6) && near(G.norm([3, 0, 4])[2], .8) && G.cross([1, 0, 0], [0, 1, 0]).join() === '0,0,1' && G.add([1, 2], [3, 4]).join() === '4,6' && G.sub([1, 2], [1, 1]).join() === '0,1' && G.mul([1, 2], 2).join() === '2,4', 'norm/cross/add/sub/mul: векторы');

// ===== 4. РЕЛЬЕФ =====
ok(Rf.globalHeight(0, 140) < -2 && Rf.globalHeight(86, 35) < -8 && Rf.globalHeight(10, 10) > 0, 'globalHeight: море за краем, бездна под дворцом, суша в долине');
let jump = 0; for (let x = -80; x < 80; x += .5) for (let z = -80; z < 80; z += 4) jump = Math.max(jump, Math.abs(Rf.globalHeight(x + .5, z) - Rf.globalHeight(x, z))); ok(jump < 2.2, 'globalHeight: без обрывов-швов между островами (max шаг ' + jump.toFixed(2) + ')');
ok(near(Rf.smeshatOstrova(44, 0, Rf.CENTERS), Rf.height(0, 0, 0)) && Rf.CENTERS.length === 5, 'smeshatOstrova/height: в центре острова — его точный профиль');
ok(Rf.height(3, 0, 0) > Rf.height(0, 0, 0), 'height: у каменного острова нет пруда в центре');
ok(Rf.meadow(0, 0) < 0 && Rf.meadow(0, 8) > 0 && Rf.riverW(-20) < Rf.riverW(0) && Rf.bankW(0) > 2.5 && new Set([0, 3, 6, 9].map(x => Rf.bankW(x).toFixed(2))).size === 4, 'meadow/bankW/riverW: река с неровным берегом, после водопада ниже');
ok(Rf.dalnieZemli(100, 0) === -2.7 && Math.max(...[...Array(4000)].map((_, i) => Rf.dalnieZemli(190 + (i % 80) * 9, 190 + Math.floor(i / 80) * 9))) > 0, 'dalnieZemli/noise: внутри 145 море, дальше — острова');
ok(near(Rf.noise(2, 3), Rf.noise(2, 3)) && Rf.noise(2.5, 3) >= 0 && Rf.noise(2.5, 3) <= 1, 'noise: шум с зерном 0…1');
ok(Math.max(...[...Array(100)].map((_, i) => Rf.tide(i))) > -.5 && Math.min(...[...Array(100)].map((_, i) => Rf.tide(i))) < -1.8, 'tide: прилив ±0.72');
ok(Rf.iceTop(-37, -66) > Rf.iceTop(-37, -55) && Rf.edge(0, 0) < Rf.edge(0, 9), 'iceTop/edge: ледник выше у начала, трещины слева направо');
ok(Rf.lift(-56, -19, 40) - Rf.lift(-56, -19, 0) > 3, 'lift: песок за 32 с засыпает ворота');
const Sg = Rf.setkaVysot((x, z) => x + z, 0, 2, 1); ok(Sg.N === 2 && Sg.at(2, 2) === 4, 'setkaVysot: высоты считаются один раз в массив');
ok(Rf.smooth(0, 1, .5) === .5 && Rf.mix(0, 10, .3) === 3, 'smooth/mix');

// ===== 5. ВОКСЕЛИ =====
const S = Vx.sozdatSetku(16, 16, 16); S.track = true; S.put(1, 1, 1, 2); S.put(9, 1, 1, 0);
ok(S.get(1, 1, 1) === 2 && S.get(-1, 0, 0) === 1 && S.pending().length === 1 && S.bricks[0] === 1, 'sozdatSetku/pending: изменённый кирпич — один, пустой не трогается');
S.rebuild(); ok(S.bricks.reduce((a, b) => a + b) === 1, 'rebuild: маска непустых кирпичей');
ok(S.markFaceBrick(0, 0, 0, new Set()).size === 8, 'markFaceBrick: кирпич + соседи для пересчёта света граней');
ok(Vx.SOLIDF[5] === 0 && Vx.SOLIDF[2] === 1 && Vx.SOLIDF[13] === 0, 'SOLIDF: вода и лава пропускают свет, камень нет');
const g8 = (a) => (x, y, z) => a[x + 2 * (y + 2 * z)];
ok(Vx.reduceCell(g8([2, 2, 2, 1, 5, 5, 0, 0]), 0, 0, 0) === 2 && Vx.reduceCell(g8([5, 5, 5, 5, 0, 0, 0, 0]), 0, 0, 0) === 5 && Vx.reduceCell(g8([5, 5, 5, 0, 0, 0, 0, 0]), 0, 0, 0) === 0, 'reduceCell: побеждает частый камень; вода — только от 4 из 8');
const cube = new Uint8Array(4 * 4 * 4); for (let z = 1; z < 3; z++) for (let y = 1; y < 3; y++) for (let x = 1; x < 3; x++) cube[x + 4 * (y + 4 * z)] = 3;
const q = Vx.zhadnyyMesh(cube, [4, 4, 4]); ok(q.length === 6 && q.every(r => r.w === 2 && r.h === 2 && r.m === 3) && q.filter(r => r.znak > 0).length === 3, 'zhadnyyMesh: куб 2×2×2 — ровно 6 граней');
cube[1 + 4 * (1 + 4 * 1)] = 0; ok(Vx.zhadnyyMesh(cube, [4, 4, 4]).length > 6, 'zhadnyyMesh: вырез сохраняется (пещеры не пропадают)');
const lv = Vx.urovniLOD(cube, [4, 4, 4], 3); ok(lv.length === 3 && lv[1].d.join() === '2,2,2' && lv[2].a[0] === 3, 'urovniLOD: каждый уровень в 2 раза грубее, материал сохраняется');
const L = Vx.sozdatSetku(16, 16, 16); for (let x = 0; x < 16; x++) for (let z = 0; z < 16; z++) for (let y = 12; y < 16; y++) L.put(x, y, z, 2); L.put(2, 2, 2, Vx.MAT.svetilnik);
const sv = Vx.zapechSvet(L); ok(sv.sky[0 + 4 * (3 + 4 * 0)] === 1 && sv.sky[0] < .5 && sv.light[0] > sv.light[3] && sv.light[0] > 0, 'zapechSvet: под крышей темно, светильник светит и гаснет с расстоянием');
const Hs = Vx.sozdatSetku(8, 8, 8); let stH = { a: 1 }; const hist = Vx.sozdatIstoriyu(Hs, () => stH); hist.command(() => Hs.put(1, 1, 1, 2)); ok(Hs.get(1, 1, 1) === 2, 'sozdatIstoriyu: правка');
hist.back(); ok(Hs.get(1, 1, 1) === 0, 'sozdatIstoriyu: отмена'); hist.forward(); ok(Hs.get(1, 1, 1) === 2, 'sozdatIstoriyu: повтор');
for (let i = 0; i < 20; i++) hist.command(() => {}); ok(hist.size === 12, 'sozdatIstoriyu: не больше 12 шагов');
const orig = new Uint8Array(512), Ss = Vx.sozdatSetku(8, 8, 8); Ss.put(3, 3, 3, 7); const sv2 = Vx.sohranit(Ss, orig);
ok(sv2.diff.length === 2 && JSON.stringify(sv2).length < 40, 'sohranit: хранится только разница');
const Sl = Vx.sozdatSetku(8, 8, 8); ok(Vx.zagruzit(Sl, orig, sv2) && Sl.get(3, 3, 3) === 7 && !Vx.zagruzit(Sl, orig, { v: 2, diff: [1, 99] }), 'zagruzit: восстанавливает, чужие числа отвергает');
ok(Vx.pick(Ss, [3.5, 3.5, -2], [0, 0, 1], [0, 0, 0], 1)?.join() === '3,3,3', 'pick: луч из камеры находит воксель');
const Sb = Vx.sozdatSetku(8, 8, 8); Sb.put(4, 6, 4, 2); let bodies = [{ cells: [[4, 6, 4, 2]], v: [0, 0, 0], r: [0, 0, 0] }];
ok(!Vx.moveBody(Sb, { cells: [[4, 0, 4, 2]] }, 1, -1), 'moveBody: дно не пускает');
for (let i = 0; i < 40 && bodies.length; i++) bodies = Vx.updateBodies(Sb, bodies, 1, i); ok(bodies.length === 0 && Sb.get(4, 0, 4) === 2, 'updateBodies: кусок упал и лёг на дно');
const Sr = Vx.sozdatSetku(8, 8, 8), rb = { cells: [[3, 3, 3, 2], [4, 3, 3, 2]] }; Sr.put(3, 3, 3, 2); Sr.put(4, 3, 3, 2); ok(Vx.rotateBody(Sr, rb, 1, 1) && rb.cells.some(c => c[2] !== 3), 'rotateBody: поворот на 90°');

// ===== 6. СТИХИИ =====
const W = Vx.sozdatSetku(16, 16, 16), mt = Vx.MAT; for (let x = 0; x < 16; x++) for (let z = 0; z < 16; z++) W.put(x, 0, z, 2);
for (let y = 1; y < 4; y++) W.put(8, y, 8, mt.voda); let st = { water: [[8, 1, 8], [8, 2, 8], [8, 3, 8]], fire: [], fall: [], grow: [], lava: [], tick: 0 };
for (let i = 0; i < 30; i++) St.update(W, st, W.data.slice()); let vol = 0, top = 0; for (let i = 0; i < W.data.length; i++) if (W.data[i] === mt.voda) { vol++; top = Math.max(top, Math.floor(i / 16) % 16); }
ok(vol === 3 && top === 1, 'update/вода: столб растёкся по дну, объём сохранился (3 клетки)');
const F = Vx.sozdatSetku(16, 16, 16); for (let x = 2; x < 8; x++) F.put(x, 2, 2, mt.derevo); F.put(8, 2, 2, mt.listva); F.put(1, 2, 2, mt.plamya); const Forig = F.data.slice(); st = { water: [], fire: [[1, 2, 2, 0]], fall: [], grow: [], lava: [], tick: 0 };
let burned = 0; for (let i = 0; i < 80; i++) { St.update(F, st, Forig); for (let x = 2; x < 9; x++) if (F.get(x, 2, 2) === mt.pepel) burned = Math.max(burned, x); }
ok(burned >= 6, 'update/огонь: пламя прошло по дереву и оставило пепел');
const Fw = Vx.sozdatSetku(8, 8, 8); Fw.put(2, 2, 2, mt.plamya); Fw.put(3, 2, 2, mt.voda); st = { water: [], fire: [[2, 2, 2, 0]], fall: [], grow: [], lava: [], tick: 0 }; St.update(Fw, st, Fw.data.slice()); ok(Fw.get(2, 2, 2) === mt.pepel, 'update/огонь: вода гасит сразу');
const Gr = Vx.sozdatSetku(8, 8, 8), Gor = Gr.data.slice(); Gor[Gr.idx(2, 2, 2)] = mt.listva; Gr.put(2, 2, 2, mt.pepel); Gr.put(3, 2, 2, mt.derevo); st = { water: [], fire: [], fall: [], grow: [[2, 2, 2, 5]], lava: [], tick: 0 };
for (let i = 0; i < 6; i++) St.update(Gr, st, Gor); ok(Gr.get(2, 2, 2) === mt.trava, 'update/рост: на пепле у живого дерева выросла трава');
const Lv = Vx.sozdatSetku(8, 8, 8); for (let x = 0; x < 8; x++) for (let z = 0; z < 8; z++) Lv.put(x, 0, z, 2); Lv.put(4, 1, 4, mt.lava); Lv.put(5, 1, 4, mt.led); st = { water: [], fire: [], fall: [], grow: [], lava: [[4, 1, 4, 0]], tick: 2 };
St.update(Lv, st, Lv.data.slice()); ok(Lv.get(5, 1, 4) === mt.voda && Lv.get(4, 1, 4) === mt.obsidian && st.water.length === 1, 'update/лава: лёд → вода, лава у воды → обсидиан');
const Fl = Vx.sozdatSetku(8, 8, 8); Fl.put(3, 5, 3, 2); st = { water: [], fire: [], fall: [[3, 5, 3, 2]], grow: [], lava: [], tick: 0 }; for (let i = 0; i < 8; i++) St.update(Fl, st, Fl.data.slice()); ok(Fl.get(3, 0, 3) === 2, 'update/обломки: камень падает до дна');
ok(St.vKisti(0, 0, 0, 0) && !St.vKisti(1, 3, 0, 0) && St.vKisti(2, 0, 3, 0) && !St.vKisti(3, 0, 2, 0) && St.KISTI.length === 4, 'vKisti/KISTI: шар, куб, цилиндр, плита');
const Ed = Vx.sozdatSetku(16, 16, 16); st = { water: [], fire: [], fall: [], grow: [], lava: [], tick: 0 }; St.edit(Ed, st, [8, 8, 8], 1, true); let built = 0; for (const v of Ed.data) built += v === 1; ok(built === 125, 'edit: строит кистью-кубом 5×5×5');
St.edit(Ed, st, [8, 11, 8], 1, false); built = 0; for (const v of Ed.data) built += v === 1; ok(built < 125, 'edit: копает');
const Rl = Vx.sozdatSetku(8, 8, 8); Rl.put(1, 1, 1, mt.voda); Rl.put(2, 1, 1, 2); st = { water: [], fire: [], fall: [], grow: [], lava: [], tick: 0 }; St.release(Rl, st, [[2, 1, 1]], [[1, 1, 1]]); ok(Rl.get(2, 1, 1) === 0 && st.water.length === 1, 'release: плотина открыта, вода разбужена');
const Ig = Vx.sozdatSetku(8, 8, 8); Ig.put(1, 1, 1, mt.derevo); ok(St.ignite(Ig, st, [[0, 1, 1], [1, 1, 1]]) && Ig.get(1, 1, 1) === mt.plamya, 'ignite: поджигает первое дерево');
const Th = Vx.sozdatSetku(8, 8, 8); st.lava = []; St.thermal(Th, st, [[1, 1, 1]], [[2, 1, 1]]); ok(Th.get(1, 1, 1) === mt.led && st.lava.length === 1, 'thermal: лёд и лава рядом');
ok(St.hash(1, 2, 3) === St.hash(1, 2, 3) && St.SHAG === .14 && Math.abs(St.hash(3, 2, 2) - St.hash(4, 2, 2)) > .02 && St.hashAtlas(3, 2, 2) >= 0, 'hash/SHAG: одинаковый мир на каждом устройстве, 7 шагов в секунду');

// ===== 7. МЕХАНИЗМЫ =====
const Y1 = Mh.yaw(.7), dt9 = Mh.mult(Y1, Mh.yaw(-.7)); ok([1, 0, 0, 0, 1, 0, 0, 0, 1].every((v, i) => near(dt9[i], v)), 'yaw/mult: поворот и обратный дают единицу');
ok(near(Mh.apply(Mh.roll(Math.PI / 2), [1, 0, 0])[1], 1) && near(Mh.apply(Mh.pitchX(Math.PI / 2), [0, 1, 0])[2], 1), 'roll/pitchX/apply');
const sg = Mh.segment([1, 1, 1], [1, 3, 1]), tip = Mh.apply(sg, [0, 1, 0]); ok(near(tip[1], 2) && near(tip[0], 0), 'segment: единичная кость встаёт между двумя точками');
ok(near(Mh.mostUgol(0, 1, .5), .21) && Mh.mostCel(0, null) >= 0 && Mh.mostCel(0, null) <= 1.12 && Mh.mostCel(5, 1.12) === 1.12, 'mostUgol/mostCel: тяжёлый мост поднимается не быстрее 0.42 рад/с');
const cA = [0, 10, 0], cB = [20, 10, 0]; ok(Mh.cable(cA, cB, .5)[1] < Mh.cable(cA, cB, 0)[1] && near(Mh.gondola(cA, cB, 0)[0], 0), 'cable/gondola: трос провисает, кабина стартует у станции');
const l4 = Mh.lockState(4, 0, 2), l12 = Mh.lockState(12, 0, 2), l2 = Mh.lockState(2, 0, 2); ok(l4.h === 0 && near(l12.h, 2) && l2.west > 0 && l12.east >= .5, 'lockState: вода поднимается, ворота по очереди');
const t1 = Mh.train([0, 0], 7, 1, 10), t2 = Mh.train([0, 0], 7, 1, 10 + 2 * Math.PI * 7); ok(t1.petlya !== t2.petlya && near(t1.koleso, -10 / .3), 'train: каждый круг — другая петля, колесо не проскальзывает');
ok(Math.hypot(...Mh.railPath([0, 0], 7, 0, 0, 0).map((v, i) => v - Mh.railPath([0, 0], 7, 0, 1, 0)[i])) < 1e-9, 'railPath: петли касаются в стрелке');
const wp = [...Array(180)].map((_, i) => Mh.whalePose(0, i / 10)); ok(wp.some(p => p.rise > .9) && wp.some(p => p.rise === 0) && wp.some(p => p.pitch > .3), 'whalePose: кит выпрыгивает носом вверх и уходит под воду');
const cr0 = Mh.crabPose(3, 0), crHi = Mh.crabPose(3, 6.8); ok(Math.abs(cr0.pos[2] - crHi.pos[2]) > 1, 'crabPose: прилив гонит крабов по пляжу');
ok(near(Mh.deerLeg(1, 0, 0).stride, -Mh.deerLeg(1, 0, 1).stride) && Mh.deerPath(0, 0).x !== Mh.deerPath(5, 0).x, 'deerPath/deerLeg: диагональные ноги в противофазе, стадо идёт');
ok(Mh.strazhAktiven(5) === 1 && Mh.strazhAktiven(40) === 0, 'strazhAktiven: страж просыпается при приближении');
const as = Mh.airship(0, 0, 0, 0); ok(near(Math.hypot(as.P[0], as.P[2]), 13) && as.prop.length === 9, 'airship: дирижабль по кругу, пропеллер крутится');
ok(Mh.opora([{ p: [0, 5, 0], r: 2 }], .5, .5, 5.1) === 5 && Mh.opora([{ p: [0, 5, 0], r: 2 }], 9, 0, 5) === -1e4, 'opora: площадка держит героя только над собой');

// ===== 8. КАМЕРА И СКОРОСТЬ =====
const sh = [[[0, 5, 0], [0, 0, 0]], [[100, 5, 0], [100, 0, 0]]], mid = Km.oblet(sh, .5); ok(mid.E[1] > 20 && near(Km.oblet(sh, 0).E[0], 0), 'oblet: далёкий переезд — камера взлетает дугой');
const vc = Km.vokrugCeli([0, 5, 10], [0, 0, 0], { portrait: true }), vp = Km.vokrugCeli([0, 5, 10], [0, 0, 0]); ok(vc[2] > vp[2] && near(Km.vokrugCeli([0, 5, 10], [0, 0, 0], { az: Math.PI })[2], -10), 'vokrugCeli: портрет отодвигает, az облетает');
ok(Km.kachestvo(1, 30) < 1 && Km.kachestvo(.6, 40) === .6 && Km.kachestvo(.8, 12) > .8 && Km.kachestvo(1, 20) === 1, 'kachestvo: тормозит — ниже разрешение, свободно — выше, гистерезис 18…24 мс');
ok(near(Km.ema(16, 32), 16.48), 'ema: сглаженное время кадра');
const F0 = [0, 0, -1], R0 = [1, 0, 0], U0 = [0, 1, 0];
ok(Km.ramkaEkrana([-1, -1, 5], [1, 1, 7], [0, 0, 0], F0, R0, U0, 1.5, 800, 600).skip && Km.ramkaEkrana([-1, -1, -1], [1, 1, 1], [0, 0, 0], F0, R0, U0, 1.5, 800, 600).full, 'ramkaEkrana: за спиной — не рисовать, вокруг камеры — весь экран');
const rk = Km.ramkaEkrana([-1, -1, -12], [1, 1, -10], [0, 0, 0], F0, R0, U0, 1.5, 800, 600).rect; ok(rk && rk[2] < 200 && rk[3] < 200, 'ramkaEkrana: далёкий храм — маленькая рамка');
ok(Km.rasshirit([0, 0, 10, 10], 4, 12, 12).join() === '0,0,12,12', 'rasshirit: запас для фильтра, не за край экрана');
const wt = Km.nuzhnyePlitki([200, 0, 0]); ok(wt[0].dist === 0 && wt.every(a => a.lod <= 7) && !wt.some(a => Math.hypot((a.x + .5) * 48, (a.z + .5) * 48) < 125) && Km.SHAG_LOD.length === 8, 'nuzhnyePlitki/SHAG_LOD: ближние первыми, 8 LOD, свой остров не трогается');
const cache = new Map([['99,99', { lod: 0 }], [wt[0].key, { lod: wt[0].lod }]]), pl = Km.planStriminga(cache, wt, 2); ok(pl.dispose.join() === '99,99' && pl.build.length === 2 && !pl.build.some(a => a.key === wt[0].key), 'planStriminga: лишнее освобождается, бюджет 2 плитки на кадр');
ok(!Km.nuzhnaVodaPlitki([[130, 0, 0], [131, 0, 0]], () => -3) && Km.nuzhnaVodaPlitki([[150, 0, 0], [160, 0, 0]], () => -3), 'nuzhnaVodaPlitki: дальнее море не накладывается на ближнее');
ok(Km.travaDolya(30, false, 1) === 1 && Km.travaDolya(120, false, 1) === .35 && Km.travaDolya(10, true, 1) === .2, 'travaDolya: дальняя трава реже');
const zr = Km.zvukKomnaty(18, 18 * 2), zo = Km.zvukKomnaty(0, 0); ok(zr.enclosure === 1 && zo.enclosure === 0 && near(zr.ves.reduce((a, b) => a + b), 1) && zr.T > zo.T, 'zvukKomnaty: в пещере эхо длиннее, веса в сумме 1');
ok(Km.sferaLuchey().every(v => near(Math.hypot(...v), 1)) && Km.sferaLuchey().length === 18, 'sferaLuchey: 18 лучей по сфере');

console.log(fails ? `ИТОГ: FAIL (${fails})` : 'ИТОГ: PASS'); process.exit(fails ? 1 : 0);

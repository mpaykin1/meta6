// node test.mjs — все движения и поверхности используются, нагрузка в пределах телефона, шейдеры на месте.
import assert from 'node:assert/strict';
import { MOTION, LOOK, groundHeight } from './dvizhok.mjs';
import { WORLDS } from './sceny.mjs';

const motions = new Set(), looks = new Set();
for (const [name, make] of Object.entries(WORLDS)) {
  const scene = make(); let triangles = 0, phone = 0;
  for (const g of scene.groups) {
    assert.ok(g.motion !== undefined, `${name}: нет движения ${g.name}`);
    assert.ok(g.look !== undefined, `${name}: нет поверхности ${g.lookName}`);
    assert.ok(g.mesh.length % 12 === 0 && g.mesh.every(Number.isFinite), `${name}/${g.name}: сломана форма`);
    assert.ok(g.items.length > 0 && g.items.length % 8 === 0 && g.items.every(Number.isFinite), `${name}/${g.name}: экземпляры`);
    motions.add(g.name); looks.add(g.lookName);
    const n = g.items.length / 8, t = g.mesh.length / 12 * (g.shadow ? 2 : 1); // тень — вторая отрисовка той же формы
    triangles += n * t; phone += (n > 200 ? Math.ceil(n * 0.5) : n) * t;
  }
  const things = scene.groups.reduce((a, g) => a + g.items.length / 8, 0);
  console.log(`${name.padEnd(7)} вызовов ${scene.groups.length + 1}, экземпляров ${Math.round(things)}, треугольников ${Math.round(triangles / 1000)} тыс., на телефоне ${Math.round(phone / 1000)} тыс.`);
  assert.ok(scene.groups.length < 60, 'много вызовов отрисовки'); assert.ok(phone <= 180000, `${name}: тяжело для телефона`);
  assert.ok(Number.isFinite(groundHeight(scene, 5, 5)));
}
assert.deepEqual(Object.keys(MOTION).filter(m => !motions.has(m)), [], 'движения без дела');
assert.deepEqual(Object.keys(LOOK).filter(l => !looks.has(l)), [], 'поверхности без дела');
console.log(`Движений ${motions.size}, поверхностей ${looks.size}. ВСЁ ИСПОЛЬЗУЕТСЯ`);

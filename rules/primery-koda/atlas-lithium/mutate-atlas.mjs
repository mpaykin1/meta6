// node mutate-atlas.mjs — портит копии модулей и проверяет, что test-atlas.mjs это замечает (К5; «обман» — хардкод).
import { spawnSync } from 'node:child_process';
import { cpSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
const ROOT = path.resolve(import.meta.dirname, '..'), TEST = path.join(import.meta.dirname, 'test-atlas.mjs');
const MUTATIONS = [
  ['память-наоборот', 'syuzhet-mira.mjs', '((pamyat.length - 1 - k) / Math.max(1, pamyat.length))', '(k / Math.max(1, pamyat.length))'],
  ['повтор-подряд', 'syuzhet-mira.mjs', "if (prev && (e.id === prev.id)) return 0;", ''],
  ['презентация-не-случайная', 'syuzhet-mira.mjs', 'const rnd = sluchaynost(seed);', 'const rnd = sluchaynost(1);'],
  ['обман-одна-презентация', 'syuzhet-mira.mjs', 'const e = vybrat(kand, rnd, x => ves(x, pamyat, prev)) || kand[0];', 'const e = kand[0];'],
  ['без-затемнения', 'syuzhet-mira.mjs', "> porog ? 'zatemnenie' : 'polet'", "> porog ? 'polet' : 'polet'"],
  ['инерция-от-кадров', 'syuzhet-mira.mjs', 'const k = 1 - Math.exp(-dt * zhest);', 'const k = 0.05;'],
  ['камера-в-холме', 'syuzhet-mira.mjs', 'if (need > 0) up', 'if (need > 99) up'],
  ['ветер-двигает-корень', 'poverhnosti.mjs', 'const k = amplitude * h * h / Math.max(stiffness, .1);', 'const k = amplitude / Math.max(stiffness, .1);'],
  ['вода-не-течёт', 'stihii.mjs', "if (y > 0 && get(x, y - 1, z) === 0 && y - 1 > ground(x, z)) dest = [x, y - 1, z];\n    else for", "if (false) dest = null;\n    else for"],
  ['вода-не-гасит', 'stihii.mjs', 'if (age > 12 || wet)', 'if (age > 12)'],
  ['лава-не-стынет', 'stihii.mjs', "if (wet || age > 60) { put(x, y, z, MAT.obsidian); continue; }", ''],
  ['жадный-не-сливает', 'voksel.mjs', 'while (i + w < d[u] && mask[i + w + j * d[u]] === m) w++;', ''],
  ['вода-побеждает-всегда', 'voksel.mjs', 'return best || (liquid >= 4 ? lb : 0);', 'return lb || best;'],
  ['история-без-предела', 'voksel.mjs', 'if (undo.length > MAX) undo.shift();', ''],
  ['мост-мгновенный', 'mekhanizmy.mjs', 'Math.max(-dt * .42, Math.min(dt * .42, goal - actual))', '(goal - actual)'],
  ['колесо-скользит', 'mekhanizmy.mjs', 'koleso: -d / wheelR', 'koleso: -d'],
  ['храм-за-спиной-рисуется', 'kamera-i-skorost.mjs', "if (behind === 8) return { skip: true };", ''],
  ['два-моря', 'kamera-i-skorost.mjs', '.map(p => Math.hypot(p[0], p[2]))) > 149', '.map(p => Math.hypot(p[0], p[2]))) > 0'],
  ['обман-качество-константа', 'kamera-i-skorost.mjs', 'export function kachestvo(scale, ema) {', 'export function kachestvo(scale, ema) { return 1;'],
  ['шов-острова', 'relef.mjs', 'const k = 1 / Math.pow(Math.max(5, d), 5);', 'const k = d < 30 ? 1 : 0;'],
];
if (spawnSync(process.execPath, [TEST]).status !== 0) throw new Error('сначала почини test-atlas.mjs: целый код не проходит');
let missed = 0;
for (const [name, file, from, to] of MUTATIONS) {
  const copy = mkdtempSync(path.join(tmpdir(), 'atlas-')); cpSync(path.join(ROOT, 'atlas-lithium'), path.join(copy, 'atlas-lithium'), { recursive: true });
  const f = path.join(copy, 'atlas-lithium', file), src = readFileSync(f, 'utf8');
  if (!src.includes(from)) { console.log('FAIL мутация не применилась (текст не найден): ' + name); missed++; rmSync(copy, { recursive: true }); continue; }
  writeFileSync(f, src.replace(from, to));
  const r = spawnSync(process.execPath, [TEST, copy], { encoding: 'utf8', timeout: 300000 });
  if (r.status === 0) { console.log('FAIL тест НЕ заметил порчу: ' + name); missed++; } else console.log('PASS поймана порча: ' + name + ' → ' + ((r.stdout.match(/^FAIL .*/m) || [''])[0]).slice(5, 80));
  rmSync(copy, { recursive: true });
}
console.log(missed ? `ИТОГ: FAIL (${missed})` : 'ИТОГ: PASS'); process.exit(missed ? 1 : 0);

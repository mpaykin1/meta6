// Инвентарь игры СКРИПТОМ из исходника (правило ПЕРЕЧЕНЬ ОБЪЕКТОВ): node inventar.mjs > ../../../docs/INVENTORY_atlas-lithium.md
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { extract } from '../perenos/izvlech.mjs';
const src = readFileSync(path.join(import.meta.dirname, 'istochnik/atlas-lithium.html'), 'utf8');
const items = extract(src, []), by = k => items.filter(i => i.kind === k).map(i => i.name);
const buttons = [...src.matchAll(/<button title="([^"]+)"[^>]*>([^<]+)<\/button>/g)].map(m => `${m[2]} ${m[1]}`);
const districts = [...src.matchAll(/^function (create\w+)\(/gm)].map(m => m[1]).filter(n => n !== 'createLivingSurfaceTexture');
const events = [...src.slice(src.indexOf('const STORY_EVENTS=[')).split('];')[0].matchAll(/\{id:'([^']+)',rayon:'([^']+)',vid:'([^']+)'/g)].map(m => `${m[1]} (${m[2]}, ${m[3]})`);
const views = Object.keys(JSON.parse(src.match(/atlasViews=Object\.freeze\((\{[^}]+\})\)/)[1].replace(/(\w+):/g, '"$1":')));
const fsMats = new Set([...src.matchAll(/mat==(\d+)/g)].map(m => +m[1])), windMats = new Set([...src.matchAll(/material==(\d+)/g)].map(m => +m[1])), modes = new Set([...src.matchAll(/mode==(\d+)/g)].map(m => +m[1]));
const particleKinds = new Set([...src.matchAll(/kind==(\d+)\./g)].map(m => +m[1]));
const sec = (t, a) => `\n## ${t} — ${a.length}\n${a.map(x => '- ' + x).join('\n')}\n`;
console.log(`# ИНВЕНТАРЬ: Atlas × Lithium 15\nДата: ${new Date().toISOString().slice(0, 10)} · источник: rules/primery-koda/atlas-lithium/istochnik/atlas-lithium.html (${Buffer.byteLength(src)} байт) · список вытащен скриптом inventar.mjs, не по памяти.\n`
  + `\n| Категория | Число |\n|---|---|\n| районы-строители | ${districts.length} |\n| готовые ракурсы (atlasViews) | ${views.length} |\n| события презентации | ${events.length} |\n| кнопки | ${buttons.length} |\n| материалы мира (шейдер world) | ${fsMats.size} |\n| материалы живых масс (шейдер wind) | ${windMats.size} |\n| режимы движения живых масс | ${modes.size} |\n| виды частиц | ${particleKinds.size} |\n| функции | ${by('функция').length} |\n| таблицы | ${by('таблица').length} |\n| **всего пунктов сверки** | **${items.length}** |\n`
  + sec('Районы', districts) + sec('Ракурсы', views) + sec('События презентации', events) + sec('Кнопки', buttons)
  + sec('Материалы world', [...fsMats].sort((a, b) => a - b).map(String)) + sec('Материалы живых масс', [...windMats].sort((a, b) => a - b).map(String)) + sec('Режимы движения', [...modes].sort((a, b) => a - b).map(String)) + sec('Виды частиц', [...particleKinds].sort((a, b) => a - b).map(String))
  + sec('Функции', by('функция')) + sec('Таблицы', by('таблица')));

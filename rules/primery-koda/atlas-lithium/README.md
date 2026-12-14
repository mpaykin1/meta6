# Atlas × Lithium — код для игр по мотивам

Правила: [ATLAS × LITHIUM — живой мир из кода](../../01-stil-i-grafika/ATLAS_LITHIUM_MIR.md) · [СЮЖЕТ БЕЗ СЛОВ](../../04-syuzhet-i-scenarii/SYUZHET_BEZ_SLOV.md) · инвентарь: [docs/INVENTORY_atlas-lithium.md](../../../docs/INVENTORY_atlas-lithium.md).

| Файл | Что даёт |
|---|---|
| [istochnik/atlas-lithium.html](istochnik/atlas-lithium.html) | игра целиком (v15): оптимизация, случайная презентация, исправленное море |
| [syuzhet-mira.mjs](syuzhet-mira.mjs) | движок сюжета: дуга, выбор событий с памятью, ракурсы, затемнение, инерция, режиссёр, 4 темы |
| [sobytiya-atlas.mjs](sobytiya-atlas.mjs) | 41 событие мира — пример таблицы для своей игры |
| [poverhnosti.mjs](poverhnosti.mjs) | атлас каустик, вода/пена/круги/свечение, один ветер на весь мир (JS + GLSL) |
| [geometriya.mjs](geometriya.mjs) | строители мира без моделей: трубы, валуны, кристаллы, травинки, эллипсоиды, блоки, порталы, кольца |
| [relef.mjs](relef.mjs) | рельеф одной функцией: острова, река, неровный край, бездна, дальние земли, прилив, ледник, дюны |
| [voksel.mjs](voksel.mjs) | разрушаемый храм: сетка, грязные кирпичи, LOD, жадный меш, свет, отмена, сохранение, падающие тела |
| [stihii.mjs](stihii.mjs) | вода, огонь, рост на пепле, обломки, лава + лёд/вода, кисти |
| [mekhanizmy.mjs](mekhanizmy.mjs) | мост, канатка, шлюз, поезд-восьмёрка, киты, крабы, олени, страж, дирижабль, опоры |
| [kamera-i-skorost.mjs](kamera-i-skorost.mjs) | облёт, камера вокруг цели, адаптивное качество, рамка экрана, стриминг, трава по расстоянию, звук комнаты |
| [test-atlas.mjs](test-atlas.mjs) · [mutate-atlas.mjs](mutate-atlas.mjs) | 112 проверок поведения · 21 порча (2 — «обман»), каждая ловится |
| [karta-atlas.json](karta-atlas.json) | карта переноса: 161 пункт игры → правило → код; `node ../perenos/sverka.mjs karta-atlas.json` |
| [inventar.mjs](inventar.mjs) | инвентарь из исходника скриптом |

Движок в игре — тот же текст, что `syuzhet-mira.mjs` (вставлен без `export`). Изменили модуль → пересобрали игру → тест «таблица модуля совпадает с таблицей в игре» и сверка покажут расхождение.

// ДВИЖОК СЮЖЕТА МИРА — рассказ без слов из событий мира + случайная презентация, каждый раз разная.
// Правило: ../../04-syuzhet-i-scenarii/SYUZHET_BEZ_SLOV.md. Источник: Atlas × Lithium 14 (istochnik/atlas-lithium.html).
// Модуль без DOM и без глобальных переменных: годится для любой темы (лес, космос, море, город).
// В игре Atlas этот же текст вставлен внутрь <script> (без слов export) — один код на игру и на правила.

// Случайность с зерном: одно зерно = одна и та же презентация (для повтора и тестов), новое зерно = новая.
export function sluchaynost(seed) {
  let s = seed >>> 0 || 1;
  return () => { s = (s + 0x6D2B79F5) >>> 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

// Дуга повествования: настроения по порядку. Каждая презентация идёт по ней, события подбираются под настроение.
// тихо → нарастание → пик → отголосок → … → развязка. Пик — событие с действием (плотина, огонь, лава, кит).
export const ARKA = ['тихо', 'нарастание', 'нарастание', 'пик', 'отголосок', 'нарастание', 'пик', 'развязка'];

// Сколько настроение держит кадр (секунды): тихое — дольше, пик — столько, чтобы событие успело случиться.
export const DERZHAT = { 'тихо': [8, 10], 'нарастание': [6.5, 8.5], 'пик': [8, 11], 'отголосок': [6, 7.5], 'развязка': [9, 12] };

// Вес события: недавно показанное почти не выпадает (память последних презентаций), без повторов подряд.
export function ves(e, pamyat, prev) {
  if (prev && (e.id === prev.id)) return 0;
  let w = e.ves ?? 1;
  const k = pamyat.indexOf(e.id); if (k >= 0) w *= 0.04 + 0.96 * ((pamyat.length - 1 - k) / Math.max(1, pamyat.length)); // память: старые → новые; чем свежее, тем реже
  if (prev && e.rayon === prev.rayon) w *= 0.15;   // соседние кадры — из разных районов
  if (prev && e.vid === prev.vid) w *= 0.35;       // и разного вида (вода → огонь → механизм → существа)
  return w;
}

export function vybrat(spisok, rnd, vesF) {
  let sum = 0; const w = spisok.map(e => { const x = Math.max(0, vesF(e)); sum += x; return x; });
  if (sum <= 0) return null; let r = rnd() * sum;
  for (let i = 0; i < spisok.length; i++) { r -= w[i]; if (r <= 0 && w[i] > 0) return spisok[i]; }
  return spisok[spisok.length - 1];
}

// Собрать презентацию: список кадров по дуге. Каждый кадр получает свой случайный ракурс (облёт, наклон, дистанция,
// дрейф), поэтому даже повторное событие выглядит по-другому. pamyat — id последних показанных событий (старые → новые).
export function sobratPrezentaciyu(sobytiya, { rnd, arka = ARKA, pamyat = [], prevId = null } = {}) {
  const kadry = []; let prev = sobytiya.find(e => e.id === prevId) || null; const used = new Set();
  for (const nastr of arka) {
    let kand = sobytiya.filter(e => e.nastr.includes(nastr) && !used.has(e.id));
    if (!kand.length) kand = sobytiya.filter(e => !used.has(e.id));
    const e = vybrat(kand, rnd, x => ves(x, pamyat, prev)) || kand[0]; if (!e) break;
    used.add(e.id);
    const [a, b] = DERZHAT[nastr] || [7, 9];
    kadry.push({
      id: e.id, nastr, derzhat: a + (b - a) * rnd(),
      orbita: (rnd() - 0.5) * (e.orbita ?? 0.7),        // поворот вокруг цели, рад (автор задал безопасный разброс)
      naklon: (rnd() - 0.5) * (e.naklon ?? 5),          // выше/ниже
      dist: 0.82 + rnd() * 0.24,                        // ближе/дальше: не дальше авторского кадра +6%, чтобы между камерой и целью не встало препятствие
      dreyf: (rnd() < 0.5 ? -1 : 1) * (0.015 + rnd() * 0.03), // медленный облёт во время кадра, рад/с
      naezd: (rnd() - 0.5) * 0.16,                      // наезд или отъезд камеры за время кадра
      deystvie: e.deystvie || null,
    });
    prev = e;
  }
  return kadry;
}

// Новая память после показа: добавить показанные, держать не больше razmer последних.
export function obnovitPamyat(pamyat, kadry, razmer = 18) { return [...pamyat.filter(id => !kadry.some(k => k.id === id)), ...kadry.map(k => k.id)].slice(-razmer); }

const sm = x => { x = Math.max(0, Math.min(1, x)); return x * x * (3 - 2 * x); };
// Ракурс внутри кадра в момент t (0…derzhat): дрейф по орбите и мягкий наезд, без рывков (плавный старт и финиш).
export function rakurs(kadr, t) {
  const u = sm(t / kadr.derzhat);
  return { orbita: kadr.orbita + kadr.dreyf * t, naklon: kadr.naklon, dist: kadr.dist * (1 + kadr.naezd * (u - 0.5)) };
}

// Камера над землёй: точки на луче камера→цель не ниже рельефа + zapas; если ниже — камера поднимается.
// visota(x, z) — высота мира. Возвращает новую позицию камеры (массив не меняет).
export function nadZemley(E, T, visota, zapas = 0.6) {
  let up = 0; for (const f of [0, 0.25, 0.5, 0.75]) { const x = E[0] + (T[0] - E[0]) * f, y = E[1] + (T[1] - E[1]) * f, z = E[2] + (T[2] - E[2]) * f; const need = visota(x, z) + zapas - y; if (need > 0) up = Math.max(up, need / (1 - f)); }
  return up ? [E[0], E[1] + up, E[2]] : E.slice();
}

// Переход между кадрами: близко — камера летит сама (инерция), далеко — затемнение-«вдох» через дымку.
export function perehod(a, b, porog = 45) { return Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]) > porog ? 'zatemnenie' : 'polet'; }

// Затемнение по времени кадра: последние 0.55 с темнеет, первые 0.7 с светлеет (только при переходе «zatemnenie»).
export function zatemnenie(t, derzhat, vhod, vyhod) {
  let v = 0; if (vhod) v = Math.max(v, 1 - sm(t / 0.7)); if (vyhod) v = Math.max(v, sm((t - (derzhat - 0.55)) / 0.55)); return v;
}

// Инерционная камера: тянется к цели экспоненциально, одинаково на 30 и 120 кадрах в секунду.
export function inerciya(tek, cel, dt, zhest = 1.7) { const k = 1 - Math.exp(-dt * zhest); return tek.map((v, i) => v + (cel[i] - v) * k); }

// Режиссёр: держит текущую презентацию и бесконечно собирает следующую, каждый раз новую.
// sobytiya — таблица событий игры; pamyat — массив (можно сохранить в localStorage). Палец игрока главнее: pauza().
export function sozdatRezhissera(sobytiya, { seed = 1, pamyat = [] } = {}) {
  const rnd = sluchaynost(seed);
  const R = { pamyat: pamyat.slice(), kadry: [], i: 0, t: 0, krug: 0, vhod: false, vyhodPrev: false, aktiven: true, pervyy: false, sygrano: [] };
  // следующая презентация собирается заранее и дописывается в очередь: у последнего кадра всегда есть «следующий»
  const dobavit = () => { const k = sobratPrezentaciyu(sobytiya, { rnd, pamyat: R.pamyat, prevId: R.kadry.length ? R.kadry[R.kadry.length - 1].id : null }); R.pamyat = obnovitPamyat(R.pamyat, k); R.kadry.push(...k); R.krug++; };
  dobavit();
  R.sobytie = k => sobytiya.find(e => e.id === (k || R.kadry[R.i]).id);
  // tick(dt, nuzhnoZatemnenie(kadr, sled)) → { kadr, sobytie, t, novyyKadr, zatemn }
  R.tick = (dt, nuzhnoZatemnenie = () => false) => {
    if (!R.aktiven) return null;
    let novyy = false;
    if (!R.pervyy) { R.pervyy = true; novyy = true; }
    else { R.t += dt; if (R.t >= R.kadry[R.i].derzhat) { R.t = 0; R.i++; novyy = true; } }
    if (R.i >= R.kadry.length - 2) dobavit();
    const k = R.kadry[R.i], sled = R.kadry[R.i + 1];
    if (novyy) { R.vhod = R.vyhodPrev; R.sygrano.push(k.id); }
    const vyhod = nuzhnoZatemnenie(k, sled); R.vyhodPrev = vyhod;
    return { kadr: k, sobytie: R.sobytie(k), t: R.t, novyyKadr: novyy, zatemn: zatemnenie(R.t, k.derzhat, R.vhod, vyhod) };
  };
  R.pauza = () => { R.aktiven = false; };
  R.start = () => { R.aktiven = true; R.kadry = R.kadry.slice(R.i + 1); R.i = 0; R.t = 0; R.pervyy = false; R.vhod = R.vyhodPrev = false; if (R.kadry.length < 2) dobavit(); };
  return R;
}

// Тема → события. Одна дуга, один способ рассказа; меняется только словарь: что в этой теме «вода», «огонь», «механизм».
// vid: вода | огонь | механизм | существа | рост | свет | камень | обзор. nastr: в каких местах дуги событие уместно.
export const TEMY = {
  'атлас': ['плотина открылась', 'лес загорелся и вырос снова', 'лава встретила лёд', 'мост поднялся', 'кит выпрыгнул', 'песок засыпал ворота', 'прилив открыл дорогу', 'шлюз поднял лодку', 'цветы раскрылись волной', 'стадо прошло мимо стража'],
  'космос': ['шлюз станции открылся', 'солнечная вспышка сожгла панели', 'метеор ударил в лёд кометы', 'стыковочный мост выдвинулся', 'космический кит прошёл сквозь кольца', 'пыль бури засыпала купол', 'приливная сила открыла кратер', 'лифт поднял капсулу', 'кристаллы раскрылись в тени', 'рой дронов прошёл мимо статуи'],
  'подводный мир': ['течение прорвало запруду', 'подводный вулкан осветил риф', 'горячий источник растопил лёд', 'разводной мост затонувшего города', 'кит прошёл над дворцом', 'ил засыпал арку', 'отлив открыл дорогу к руинам', 'пузырь воздуха поднял батискаф', 'кораллы раскрылись ночью', 'косяк рыб обогнул стража'],
  'зимний город': ['лёд на реке треснул', 'пожар в депо', 'пар котельной встретил мороз', 'разводной мост', 'поезд вылетел с виадука', 'метель засыпала ворота', 'оттепель открыла старую мостовую', 'фуникулёр поднял вагон', 'окна загорелись волной', 'толпа прошла мимо памятника'],
};

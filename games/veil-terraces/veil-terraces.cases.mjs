// Поломки Veil Terraces, найденные QAping Lens 29.12.2026 и нашим ботом. Запуск: cases.mjs index.html --cases veil-terraces.cases.mjs
const pos = p => p.evaluate(() => { const s = window.__metaGamesState(); return { x: s.x, y: s.y, z: s.z }; });
const key = (p, k, d) => p.evaluate(([k, d]) => dispatchEvent(new KeyboardEvent(d ? 'keydown' : 'keyup', { key: k, bubbles: true })), [k, d]);
const small = { viewport: { width: 480, height: 270 }, isMobile: false, hasTouch: false };
// Идёт вперёд, у стены прыгает и обходит, пока не провалится. Возвращает, где упал и где появился.
async function fall(page, pass, api) {
  const K = ['w', 'd', 's', 'a']; let k = 0, still = 0, old = await pos(page), low = null, far = 0; await key(page, 'w', 1);
  for (let t = 0; t < 200; t += .25) { await pass(250, 24); const s = await pos(page);
    if (low ? s.y > -4 : false) return { edge: far, back: s, key: K[k % 4] };
    if (s.y < -6) low = s; else if (!low) far = s;
    if (Math.hypot(s.x - old.x, s.z - old.z) < .15 && !low) still++; else still = 0; old = s;
    if (still > 2) { await key(page, ' ', 1); await key(page, ' ', 0); if (still > 5) { await key(page, K[k % 4], 0); await key(page, K[++k % 4], 1); still = 0; } } }
  return null;
}
const falls = async (page, pass, sec) => { let n = 0, low = false; for (let t = 0; t < sec; t += .1) { await pass(100, 30); const s = await pos(page); if (s.y < -6 && !low) { low = true; n++; } if (s.y > -4) low = false; } return n; };
export default [
  { id: 'controls-before-need', title: 'Управление видно на экране, меню открывать не надо', from: 'QAping Lens', device: { viewport: { width: 1280, height: 720 }, isMobile: false, hasTouch: false }, clock: true,
    async run(page, { reach, expect }) {
      await reach('игра началась', () => page.evaluate(() => typeof window.__metaGamesState === 'function'));
      await expect('видны клавиши движения, прыжка и поворот мышью', null, () => page.evaluate(() => { const v = [...document.querySelectorAll('[aria-label],p')].filter(e => e.checkVisibility({ opacityProperty: true })).map(e => (e.getAttribute('aria-label') || '') + e.textContent).join(' '); return /W A S D|WASD/.test(v) && /Space/.test(v) && /mouse/.test(v) || 'на экране: ' + v.trim().slice(0, 90); }), 3000);
      await key(page, 'w', 1); await key(page, 'w', 0); await key(page, ' ', 1); await key(page, ' ', 0);
      await expect('выученное погасло, поворот мышью ещё виден', null, () => page.evaluate(() => ['kMove', 'kJump'].every(i => !document.getElementById(i).checkVisibility({ opacityProperty: true }) || +getComputedStyle(document.getElementById(i)).opacity < .05) && document.getElementById('kLook').checkVisibility({ opacityProperty: true })), 4000);
    } },
  { id: 'respawn-safe', title: 'После падения можно стоять 6 секунд', from: 'QAping Lens', device: small, clock: true,
    async run(page, { reach, expect, pass }) { let f, n;
      await reach('герой упал и появился снова', async () => { f = await fall(page, pass); if (f) await key(page, f.key, 0); return !!f; }, 1);
      await expect('ни одного нового падения', async () => { n = await falls(page, pass, 6); }, async () => n === 0 || 'новых падений: ' + n, 100);
    } },
  { id: 'respawn-walk', title: 'Упал и держит «вперёд» — не падает по кругу', from: 'наш бот: герой появлялся на краю дыры', device: small, clock: true,
    async run(page, { reach, expect, pass }) { let f, n;
      await reach('герой упал и появился снова', async () => { f = await fall(page, pass); return !!f; }, 1);
      // Круг начинается не с первой дыры: идём дальше 40 секунд и ищем самые частые 6 секунд.
      await expect('за любые 6 секунд не больше двух падений', async () => { const T = []; let low = false; for (let t = 0; t < 40; t += .1) { await pass(100, 24); const s = await pos(page); if (s.y < -6 && !low) { low = true; T.push(t); } if (s.y > -4) low = false; } n = Math.max(0, ...T.map(a => T.filter(b => b >= a && b < a + 6).length)); }, async () => n <= 2 || 'падений за 6 секунд: ' + n, 100);
    } },
  { id: 'no-pop-up', title: 'Упавший не выныривает сквозь землю с другой стороны дыры', from: 'наш бот', device: small, clock: true,
    async run(page, { reach, expect, pass }) { let f;
      await reach('герой упал и появился снова', async () => { f = await fall(page, pass); return !!f; }, 1);
      await expect('появился у старта, а не за дырой', null, async () => Math.hypot(f.back.x, f.back.z) < 25 || `появился в ${Math.round(Math.hypot(f.back.x, f.back.z))} шагах от старта, у дыры`, 100);
    } },
];

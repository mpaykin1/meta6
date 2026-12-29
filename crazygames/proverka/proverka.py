#!/usr/bin/env python3
"""Проверка любой браузерной игры по открытым требованиям CrazyGames (Basic Launch). Бесплатно, без аккаунта.
  python3 proverka.py ПАПКА_С_ИГРОЙ [--out ПАПКА_СНИМКОВ]
Требования: docs.crazygames.com/requirements/technical и /gameplay (сверено 29.12.2026).
Код выхода 0 — всё обязательное прошло. Снимки смотреть глазами: робот не судит о красоте и скуке."""
import argparse, asyncio, http.server, json, pathlib, re, threading, time
from playwright.async_api import async_playwright

SIZES = [("desktop", 907, 510), ("desktop", 1216, 684), ("desktop", 821, 462), ("desktop", 1920, 1080),
         ("phone", 800, 450), ("phone", 390, 844), ("tablet", 1080, 607)]
ARGS = ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"]
MB = 1024 * 1024
# учебная копия SDK CrazyGames: игра думает, что она на их сайте, а мы пишем, что она вызвала
SDK = """(()=>{const log=n=>(...a)=>{__cg.msg.push(n)};const st={};
const game=new Proxy({settings:{muteAudio:false,disableChat:false},addSettingsChangeListener(){},isInstantMultiplayer:false},{get:(t,k)=>k in t?t[k]:log(String(k))});
const user={isUserAccountAvailable:false,getUser:async()=>null,addAuthListener(){},systemInfo:{countryCode:'US',locale:'en-US',device:{type:'desktop'},os:{name:'Windows'},browser:{name:'Chrome'}}};
const ad=new Proxy({},{get:(t,k)=>(ty,cb)=>{__cg.msg.push('AD '+String(k));cb?.adError?.({code:'other'});return Promise.resolve(false)}});
const data={getItem:k=>st[k]??null,setItem:(k,v)=>{st[k]=String(v);__cg.msg.includes('save')||__cg.msg.push('save')},removeItem:k=>{delete st[k]},clear(){}};
window.CrazyGames={SDK:{init:async()=>{__cg.msg.push('init')},environment:'crazygames',game,user,ad,data,banner:new Proxy({},{get:()=>async()=>{}})}}})()"""
# надписи, которые мелькнули и погасли, тоже считаются; <script>, <style> и кнопка выбора языка — нет
INIT = """window.__cg={msg:[],ru:new Set()};new MutationObserver(L=>{for(const m of L){const n=m.target.nodeType==3?m.target.parentElement:m.target;const t=n?.textContent||'';
 if(n?.closest&&!n.closest('script,style,#lang,[data-lang]')&&n.children.length<3&&/[а-яё]{3}/i.test(t))__cg.ru.add(t.trim().slice(0,60))}}).observe(document,{subtree:true,childList:true,characterData:true})"""
LOOK = """()=>{const small=[],out=[],W=innerWidth,H=innerHeight;let ru=[];
 for(const e of document.querySelectorAll('body *')){if(!e.checkVisibility({opacityProperty:true,visibilityProperty:true}))continue;
  const own=[...e.childNodes].filter(n=>n.nodeType==3&&n.data.trim()).map(n=>n.data.trim()).join(' ');const r=e.getBoundingClientRect();if(!r.width||!r.height)continue;
  if(/^(SCRIPT|STYLE)$/.test(e.tagName))continue;
  if(own){const f=parseFloat(getComputedStyle(e).fontSize);if(f<11)small.push(own.slice(0,30)+' '+f+'px');if(/[а-яё]/i.test(own))ru.push(own.slice(0,60))}
  if((own||e.tagName=='BUTTON')&&(r.left<-1||r.top<-1||r.right>W+1||r.bottom>H+1))out.push((e.id||own.slice(0,20))+' '+[r.left,r.top,r.right,r.bottom].map(Math.round))}
 return{small,out,ru,scroll:document.documentElement.scrollHeight>H+1||document.documentElement.scrollWidth>W+1,canvas:document.querySelectorAll('canvas').length,select:getComputedStyle(document.body).userSelect}}"""


async def main(root, out):
    out.mkdir(parents=True, exist_ok=True)
    rows = []
    def note(ok, name, fact="", must=True): rows.append({"ok": bool(ok), "must": must, "name": name, "fact": str(fact)[:400]})
    files = [f for f in root.rglob("*") if f.is_file()]
    size = sum(f.stat().st_size for f in files)
    note((root / "index.html").exists(), "index.html в корне")
    note(size <= 50 * MB, "размер ≤ 50 МБ", f"{size / MB:.1f} МБ")
    note(size <= 20 * MB, "размер ≤ 20 МБ (главная страница на телефоне)", f"{size / MB:.1f} МБ", must=False)
    note(len(files) <= 1500, "файлов ≤ 1500", len(files))
    html = (root / "index.html").read_text("utf8", "ignore")
    note(not re.findall(r'(?:src|href)=["\']/(?!/)', html), "только относительные пути")

    class Quiet(http.server.SimpleHTTPRequestHandler):
        def __init__(s, *a, **k): super().__init__(*a, directory=str(root), **k)
        def log_message(s, *a): pass
    srv = http.server.ThreadingHTTPServer(("127.0.0.1", 0), Quiet)
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    url = f"http://127.0.0.1:{srv.server_port}/index.html"
    open_url = url + "?platform_id=crazy_games"   # так Playgama Bridge включает режим CrazyGames
    async with async_playwright() as p:
        b = await p.chromium.launch(args=ARGS)
        small, over, ru, errs, ext, scroll, msgs, select, frozen, loads, soft = [], [], set(), [], set(), [], [], set(), [], [], []
        for kind, w, ht in SIZES:
            touch = kind != "desktop"
            c = await b.new_context(viewport={"width": w, "height": ht}, locale="en-US", has_touch=touch, is_mobile=touch, device_scale_factor=1)
            g = await c.new_page(); tag = f"{kind} {w}x{ht}"
            g.on("pageerror", lambda x, t=tag: (errs if str(x) not in ("undefined", "") else soft).append(f"{t}: {str(x)[:160]}"))
            g.on("requestfailed", lambda r, t=tag: r.url.startswith(url[:22]) and errs.append(f"{t}: не загрузился {r.url[-60:]}"))
            g.on("request", lambda r: r.url.startswith("http") and not r.url.startswith(url[:22]) and "sdk.crazygames.com" not in r.url and ext.add(r.url[:90]))
            await g.add_init_script(INIT)
            t = time.time(); await c.route("**/sdk.crazygames.com/**", lambda r: r.fulfill(body=SDK, content_type="text/javascript")); await g.goto(open_url, wait_until="load"); loads.append(time.time() - t)
            await asyncio.sleep(5)
            for i in range(3):
                x, y = w / 2, ht * .4
                await (g.touchscreen.tap(x, y) if touch else g.mouse.click(x, y)); await asyncio.sleep(1.2)
            a = await g.screenshot(path=str(out / f"{kind}-{w}x{ht}.png")); await asyncio.sleep(1.2)
            if a == await g.screenshot(): frozen.append(tag)
            v = await g.evaluate(LOOK); ru |= {x for x in v["ru"] if re.search("[а-яё]{3}", x, re.I)} | set(await g.evaluate("[...__cg.ru]")); select.add(v["select"])
            if (w, ht) == (800, 450): small = v["small"]
            over += [f"{tag}: {x}" for x in v["out"]]; v["scroll"] and scroll.append(tag)
            msgs.append(await g.evaluate("__cg.msg")); await c.close()
        await b.close()
    srv.shutdown()
    note(max(loads) <= 20, "загрузка ≤ 20 с", f"{max(loads):.1f} с")
    note(not errs, "нет ошибок", errs[:4])
    note(not soft, "нет пустых отказов (Bridge так отвечает гостю без аккаунта)", len(soft), must=False)
    note(not frozen, "картинка живая, не застыла", frozen)
    note(not ru, "по умолчанию английский, без русских строк", sorted(ru)[:6])
    note(not small, "текст ≥ 11 px на 800×450", small[:6])
    note(not over, "ничего не вылезает за экран", over[:5])
    note(not scroll, "страница не прокручивается", scroll)
    called = {x for m in msgs for x in m}
    note(all("gameplayStart" in m for m in msgs), "сигнал Gameplay start", sorted(called))
    note(not any(x.startswith("AD") for x in called), "нет рекламы (на Basic Launch запрещена)", sorted(called))
    note("save" in called, "сохранение через SDK", must=False)
    note(select == {"none"}, "user-select: none у body", select)
    note(not ext, "наружу не ходит", sorted(ext)[:4], must=False)
    bad = [r for r in rows if not r["ok"] and r["must"]]
    for r in rows: print("✅" if r["ok"] else "❌" if r["must"] else "⚠️", r["name"], "" if r["fact"] in ("", "[]", "set()") else "— " + r["fact"])
    print(f"ИТОГ: {len(rows) - sum(not r['ok'] for r in rows)} из {len(rows)}, обязательных не прошло: {len(bad)}")
    (out / "otchet.json").write_text(json.dumps(rows, ensure_ascii=False, indent=1), "utf8")
    return 1 if bad else 0

if __name__ == "__main__":
    a = argparse.ArgumentParser(); a.add_argument("root", type=pathlib.Path); a.add_argument("--out", type=pathlib.Path, default=pathlib.Path("snimki"))
    a = a.parse_args(); raise SystemExit(asyncio.run(main(a.root.resolve(), a.out)))

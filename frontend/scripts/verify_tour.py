"""Every page on the team page opens, and the page itself holds up. Usage: verify_tour.py <axe.min.js>"""
import json, os, re, sys
from playwright.sync_api import sync_playwright

B = "http://127.0.0.1:3210"
AXE = open(sys.argv[1], encoding="utf-8").read()
ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..")
d = json.load(open(os.path.join(ROOT, "app", "prototip", "pages.json"), encoding="utf-8"))
paths = list(dict.fromkeys([t["path"] for t in d["tour"]] + [p["path"] for g in d["groups"] for p in g["items"]]))
ok = bad = 0
def t(n, c, note=""):
    global ok, bad
    if c: ok += 1
    else: bad += 1; print("FAIL", n, note)
name = lambda p: re.sub(r"-+$", "", re.sub(r"-+", "-", re.sub(r"[^a-zA-Z0-9]+", "-", p.lstrip("/")))) + ".jpg"

with sync_playwright() as pw:
    b = pw.chromium.launch(channel="msedge")
    for w, h in [(1920, 1080), (1366, 768), (820, 1100), (390, 844)]:
        c = b.new_context(viewport={"width": w, "height": h}); g = c.new_page(); errs = []; g.on("pageerror", lambda e: errs.append(str(e)[:160]))
        r = g.goto(B + "/prototip", wait_until="domcontentloaded", timeout=120000); g.wait_for_timeout(1000)
        t(f"200 {w}", r.status == 200, r.status)
        t(f"no overflow {w}", g.evaluate("document.documentElement.scrollWidth <= innerWidth"))
        t(f"one h1 {w}", g.locator("main h1").count() == 1)
        g.evaluate(AXE); v = g.evaluate("axe.run(document.querySelector('main'),{rules:{'color-contrast':{enabled:false}}}).then(r=>r.violations.map(x=>x.id+' '+x.nodes.length))"); t(f"axe {w}", not v, v)
        t(f"no errors {w}", not errs, errs)
        c.close()
    c = b.new_context(viewport={"width": 1920, "height": 1080}); g = c.new_page()
    t("the root leads here", g.goto(B + "/", wait_until="domcontentloaded").url.endswith("/prototip"), g.url)
    t("every thumbnail exists", all(os.path.exists(os.path.join(ROOT, "public", "prototip", name(p))) for p in paths), [p for p in paths if not os.path.exists(os.path.join(ROOT, "public", "prototip", name(p)))][:5])
    bad_img = g.evaluate("(async()=>{const s=[...document.images].map(i=>i.getAttribute('src')).filter(x=>x&&x.startsWith('/prototip/'));const r=await Promise.all(s.map(u=>fetch(u).then(x=>[u,x.status])));return r.filter(x=>x[1]!==200)})()"); t("every thumbnail loads", not bad_img, bad_img[:4])
    errs = []; g.on("pageerror", lambda e: errs.append(str(e)[:160]))
    for p in paths:
        errs.clear()
        r = g.goto(B + p, wait_until="domcontentloaded", timeout=120000); g.wait_for_timeout(500)
        t(f"opens {p}", r.status == 200, r.status)
        t(f"no error page {p}", g.locator("text=Application error").count() == 0 and "404" not in g.title())
        t(f"no script errors {p}", not errs, errs)
    g.goto(B + "/calendar", wait_until="domcontentloaded"); g.wait_for_timeout(800)
    t("the way back is on the page", g.locator(".rb a", has_text="All pages").count() == 1)
    g.locator(".rb a", has_text="All pages").click(); g.wait_for_timeout(1200); t("and it works", "/prototip" in g.url, g.url)
    c.close(); b.close()
print(f"{ok} of {ok + bad} passed")
sys.exit(1 if bad else 0)

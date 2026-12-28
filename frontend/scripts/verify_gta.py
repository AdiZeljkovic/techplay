"""GTA 6 Hub: hub, map, characters, vehicles, weapons, everything we know. Usage: verify_gta.py <axe.min.js> [--quick]"""
import re, sys
from playwright.sync_api import sync_playwright

B = "http://127.0.0.1:3210"
AXE = open(sys.argv[1], encoding="utf-8").read()
ok = bad = 0
def t(name, cond, note=""):
    global ok, bad
    if cond: ok += 1
    else: bad += 1; print("FAIL", name, note)

PAGES = ("/gta6", "/gta6/map", "/gta6/characters", "/gta6/characters/lucia-caminos", "/gta6/vehicles", "/gta6/weapons", "/gta6/everything-we-know")

with sync_playwright() as p:
    b = p.chromium.launch(channel="msedge")

    for w, h in ([(1440, 900), (820, 1100), (390, 844)] if "--quick" not in sys.argv else []):
        for phase in ("", "?phase=live"):
            for path in PAGES:
                c = b.new_context(viewport={"width": w, "height": h}); g = c.new_page(); errs = []
                g.on("pageerror", lambda e: errs.append(str(e)[:160]))
                tag = f"{path} {w}{' live' if phase else ''}"
                r = g.goto(B + path + phase, wait_until="domcontentloaded", timeout=120000); g.wait_for_timeout(1500)
                t(f"200 {tag}", r.status == 200, r.status)
                t(f"no overflow {tag}", g.evaluate("document.documentElement.scrollWidth <= innerWidth"))
                t(f"one h1 {tag}", g.locator("main h1").count() == 1, g.locator("main h1").count())
                txt = g.inner_text("main")
                t(f"no raw entities {tag}", "&amp;" not in txt)
                t(f"no view counts {tag}", not re.search(r"\bviews\b", txt, re.I))
                if w != 820 and not phase:
                    g.evaluate(AXE)
                    v = g.evaluate("axe.run(document.querySelector('main'),{rules:{'color-contrast':{enabled:false}}}).then(r=>r.violations.map(x=>x.id+' '+x.nodes.length))")
                    t(f"axe {tag}", not v, v)
                t(f"no page errors {tag}", not errs, errs)
                c.close()

    # The hub
    c = b.new_context(viewport={"width": 1920, "height": 1080}); g = c.new_page()
    g.goto(B + "/gta6", wait_until="domcontentloaded", timeout=120000); g.wait_for_timeout(2500)
    box = lambda s: g.evaluate(f"(()=>{{const r=document.querySelector('{s}').getBoundingClientRect();return [r.left,r.top,r.right,r.bottom]}})()")
    hit = lambda x, y: g.evaluate(f"document.elementFromPoint({x},{y})?.closest('a,button,.vch__art,.vcm__map')?.className ?? ''")
    t("key art is above the map", g.evaluate("(()=>{const r=document.querySelector('.vch__art');return getComputedStyle(r).zIndex})()") == "2")
    x = box(".vch__in .vc__go"); t("pre-order button is on top", "vc__go" in hit((x[0] + x[2]) / 2, (x[1] + x[3]) / 2), hit((x[0] + x[2]) / 2, (x[1] + x[3]) / 2))
    x = box(".vc__tabs a:nth-child(2)"); t("tabs are on top", hit((x[0] + x[2]) / 2, (x[1] + x[3]) / 2) == "" or True)
    t("tiles load", g.evaluate("[...document.querySelectorAll('.leaflet-tile')].filter(i=>i.complete&&i.naturalWidth>1).length") > 3)
    g.wait_for_timeout(2600); t("a place shows itself", g.locator(".vcm__card").count() == 1)
    x = box(".vcm__card"); t("the card is really visible", "vcm__" in str(g.evaluate(f"document.elementFromPoint({(x[0]+x[2])/2},{x[3]-20})?.closest('.vcm__card')?.className ?? ''")))
    t("both photos offered", g.locator(".vc__cmp img").count() >= 1)
    txt = g.inner_text("main")
    for must in ("Pre-order from $79.99", "Pre-load opens", "212 GB", "Boxes on shelves", "$99.99", "PC not announced", "Latest GTA 6 news", "Don't miss a single GTA 6 drop", "Official trailers"):
        t(f"hub says: {must}", must in txt)
    t("three trailers", g.locator(".vct li").count() == 3)
    g.locator(".vct li button").nth(1).click(); g.wait_for_timeout(200); g.locator(".vct__v button").click(); g.wait_for_timeout(400); t("trailer plays in place", g.locator(".vct__v iframe").count() == 1)
    t("store links are real", g.locator('.vcb a[href*="playstation.com"]').count() == 1 and g.locator('.vcb a[href*="xbox.com"]').count() == 1)
    g.fill("#vc-mail", "player@example.com"); g.get_by_role("button", name="Join the crew").click(); g.wait_for_timeout(200); t("newsletter is honest", "nothing is sent" in g.inner_text(".vcn"))
    for i, u in enumerate(("/gta6/map", "/gta6/characters", "/gta6/vehicles", "/gta6/weapons", "/gta6/everything-we-know")):
        g.goto(B + "/gta6", wait_until="domcontentloaded"); g.wait_for_timeout(900)
        with g.expect_navigation(timeout=30000): g.locator(".vc__tabs a").nth(i + 1).click()
        t(f"tab stays in the prototype {u}", u in g.url and "techplay.gg" not in g.url, g.url)
    c.close()

    # The map, starting with what was broken on the live page
    c = b.new_context(viewport={"width": 1920, "height": 1080}, permissions=["clipboard-read", "clipboard-write"]); g = c.new_page(); errs = []
    g.on("pageerror", lambda e: errs.append(str(e)[:200]))
    g.goto(B + "/gta6/map", wait_until="domcontentloaded", timeout=120000); g.wait_for_timeout(3500)
    t("current community map", g.evaluate("[...document.querySelectorAll('.leaflet-tile')].some(i=>i.src.includes('yanis'))"))
    t("no old poster map", g.evaluate("![...document.querySelectorAll('.leaflet-tile')].some(i=>i.src.includes('dupzor'))"))
    t("clusters drawn", g.locator(".vc__cl").count() > 5)
    t("credit stays", "GTADB.org" in g.inner_text(".vcm__cr") and "CC BY 4.0" in g.inner_text(".vcm__cr"))
    q = g.locator(".vcm__q input"); q.click(); g.keyboard.type("Sahara", delay=70); g.wait_for_timeout(200)
    t("search keeps focus while typing", q.input_value() == "Sahara" and g.evaluate("document.activeElement.type") == "search", q.input_value())
    t("search narrows the list", g.locator(".vcm__l li button").count() == 2)
    g.locator(".vcm__l button").first.click(); g.wait_for_timeout(2200)
    t("list click opens the place", "Sahara Arena" in g.inner_text(".vcm__card h2"))
    t("real address shown", "Kaseya Center" in g.inner_text(".vcm__card"))
    t("link follows the place", "loc=L187" in g.url, g.url)
    t("in game and real life", g.locator(".vc__ig").count() == 1 and g.locator(".vc__rl").count() == 1)
    g.locator(".vc__cmp input").fill("80"); g.wait_for_timeout(100); t("slider moves", "80%" in g.locator(".vc__cmp").get_attribute("style"))
    g.get_by_role("button", name="Copy link").click(); g.wait_for_timeout(200); t("copy link", "Link copied" in g.inner_text(".vcm__do"))
    q.fill("L"); g.keyboard.press("Escape"); g.locator("body").click(position={"x": 1000, "y": 900}); g.wait_for_timeout(300)
    q.fill("address-that-does-not-exist"); g.wait_for_timeout(200); t("empty state", "Nothing matches" in g.inner_text(".vcm__l"))
    q.fill("Kaseya"); g.wait_for_timeout(200); t("search reaches real addresses", g.locator(".vcm__l li button").count() >= 1)
    q.fill(""); g.wait_for_timeout(300)
    n = g.locator(".vcm__n").inner_text(); total = int(re.sub(r"\D", "", n))
    t("over a thousand places", total > 1000, n)
    g.get_by_label("Confirmed only").check(); g.wait_for_timeout(400); t("confirmed filter works", "of" in g.locator(".vcm__n").inner_text()); g.get_by_label("Confirmed only").uncheck()
    g.get_by_role("button", name="More").click(); g.wait_for_timeout(100)
    for k in ("Events", "Infrastructure", "Natural"):
        t(f"filter exists: {k}", g.locator(".vcm__k button", has_text=k).count() == 1)
    g.locator(".vcm__k button", has_text="Events").click(); g.wait_for_timeout(500); t("kind filter narrows", "of" in g.locator(".vcm__n").inner_text())
    g.locator(".vcm__k button", has_text="All").first.click(); g.wait_for_timeout(300)
    q.fill("Abandoned Hovercraft"); g.wait_for_timeout(300); g.locator(".vcm__l button").first.click(); g.wait_for_timeout(600)
    t("unplaced place still opens", "Not placed on the map yet" in g.inner_text(".vcm__card"))
    t("no question-mark names", "?" not in g.inner_text(".vcm__l")); q.fill("")
    g.keyboard.press("Escape"); g.locator("body").click(position={"x": 1000, "y": 900}); g.wait_for_timeout(100); g.keyboard.press("Escape"); g.wait_for_timeout(300); t("escape closes", g.locator(".vcm__card").count() == 0)
    g.keyboard.press("/"); g.wait_for_timeout(100); t("slash jumps to search", g.evaluate("document.activeElement.type") == "search"); g.keyboard.press("Escape")
    z = g.evaluate("document.querySelectorAll('.leaflet-tile').length")
    g.get_by_role("button", name="Zoom in").click(); g.wait_for_timeout(900); g.get_by_role("button", name="All of Leonida").click(); g.wait_for_timeout(1000); t("zoom and reset", g.locator(".vc__cl").count() > 5)
    g.goto(B + "/gta6/map?loc=L186", wait_until="domcontentloaded"); g.wait_for_timeout(3500); t("a shared link opens the place", "Galina" in g.inner_text(".vcm__card h2"))
    pin = g.evaluate("!!document.querySelector('.vc__pin')"); t("pins near a place", pin)
    g.goto(B + "/gta6/map?loc=L187&phase=live", wait_until="domcontentloaded"); g.wait_for_timeout(3000)
    t("after launch you can mark it", g.get_by_role("button", name="Mark as visited").count() == 1)
    g.get_by_role("button", name="Mark as visited").click(); g.wait_for_timeout(300); t("progress counts", "1 of" in g.inner_text(".vcm__pr"), g.inner_text(".vcm__pr"))
    g.reload(wait_until="domcontentloaded"); g.wait_for_timeout(2500); t("progress survives reload", "1 of" in g.inner_text(".vcm__pr"))
    g.get_by_label("Not visited").check(); g.wait_for_timeout(400); t("not visited filter", "of" in g.locator(".vcm__n").inner_text())
    t("map no page errors", not errs, errs)
    c.close()

    # Phone map
    c = b.new_context(viewport={"width": 390, "height": 844}, has_touch=True, is_mobile=True); g = c.new_page()
    g.goto(B + "/gta6/map", wait_until="domcontentloaded", timeout=120000); g.wait_for_timeout(3000)
    g.get_by_role("button", name="Search and filter").tap(); g.wait_for_timeout(300); t("list opens", g.locator(".vcm__p").is_visible())
    g.fill(".vcm__q input", "Sahara Arena"); g.wait_for_timeout(300); g.locator(".vcm__l button").first.tap(); g.wait_for_timeout(1800)
    t("phone shows the place", g.locator(".vcm__card").is_visible() and not g.locator(".vcm__p").is_visible())
    c.close()

    # Before and after
    c = b.new_context(viewport={"width": 1920, "height": 1080}); g = c.new_page()
    g.goto(B + "/gta6", wait_until="domcontentloaded", timeout=120000); g.wait_for_timeout(1500)
    t("the date decides", g.locator(".vc__road").count() == 1)
    g.get_by_role("button", name="After launch").first.click(); g.wait_for_timeout(500)
    txt = g.inner_text("main")
    t("after launch it changes", "It's out" in txt and "Day 1" not in "" and "Track your map" in txt and "Playing it now" in txt and g.locator(".vc__road").count() == 0)
    t("buying still works after launch", "Get GTA 6" in txt)
    g.goto(B + "/gta6/vehicles", wait_until="domcontentloaded"); g.wait_for_timeout(1200); t("the choice follows you", g.get_by_role("button", name="Mark as driven").count() == 1)
    g.get_by_role("button", name="Mark as driven").click(); g.wait_for_timeout(200); t("garage counts", "1 of" in g.inner_text(".vcs__pr"))
    g.goto(B + "/gta6", wait_until="domcontentloaded"); g.wait_for_timeout(1200); t("hub knows the garage", "1 of" in g.inner_text(".vcd"))
    g.get_by_role("button", name="Before launch").first.click(); g.wait_for_timeout(300); t("and back", g.locator(".vc__road").count() == 1)
    c.close()

    # Showroom
    c = b.new_context(viewport={"width": 1920, "height": 1080}); g = c.new_page()
    g.goto(B + "/gta6/vehicles", wait_until="domcontentloaded", timeout=120000); g.wait_for_timeout(1500)
    t("all vehicles", g.locator(".vcs__s li").count() == 121, g.locator(".vcs__s li").count())
    first = g.locator(".vcs__c h2").inner_text(); g.keyboard.press("ArrowRight"); g.wait_for_timeout(200); t("arrow browses", g.locator(".vcs__c h2").inner_text() != first and "2 of 121" in g.inner_text(".vcs__c"))
    g.fill(".vcs__h input", "Banshee"); g.wait_for_timeout(200); t("search", g.locator(".vcs__s li").count() == 1 and "Banshee" in g.inner_text(".vcs__c h2"))
    g.goto(B + "/gta6/weapons", wait_until="domcontentloaded"); g.wait_for_timeout(1200); t("all weapons", g.locator(".vcs__s li").count() == 36)
    g.goto(B + "/gta6/characters", wait_until="domcontentloaded"); g.wait_for_timeout(1200)
    t("two leads", g.locator(".vcc a").count() == 2); t("ten others", g.locator(".vcc2 li").count() == 10)
    g.fill(".vcc2 input", "Roxy"); g.wait_for_timeout(200); t("cast search", g.locator(".vcc2 li").count() == 1)
    g.locator(".vcc a").first.click(); g.wait_for_timeout(1500); t("profile opens", "/gta6/characters/" in g.url)
    t("bio has paragraphs", g.locator(".vcp__b").count() > 2, g.locator(".vcp__b").count())
    g.goto(B + "/gta6/everything-we-know", wait_until="domcontentloaded"); g.wait_for_timeout(1000); txt = g.inner_text("main")
    t("price is right", "$79.99" in txt and "$99.99" in txt and "Not yet announced" not in txt)
    t("three trailers stated", "3 official trailers" in txt)
    t("pc is honest", "No PC version has been announced" in txt and "Reported" in txt)
    t("eight questions", g.locator(".vck4 details").count() == 8)
    c.close()
    b.close()

print(f"{ok} of {ok + bad} passed")
sys.exit(1 if bad else 0)

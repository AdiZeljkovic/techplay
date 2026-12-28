"""GW2 Advisor, round one. Usage: verify_gw2.py <axe.min.js>"""
import json, re, sys, urllib.parse
from playwright.sync_api import sync_playwright

B = "http://127.0.0.1:3210"
AXE = open(sys.argv[1], encoding="utf-8").read()
ok = bad = 0
def t(name, cond, note=""):
    global ok, bad
    if cond: ok += 1
    else: bad += 1; print("FAIL", name, note)

PAGES = ("/gw2", "/gw2/next", "/gw2/hero", "/gw2/ascended", "/gw2/achievements", "/gw2/fractals", "/gw2/content", "/gw2/legendary", "/gw2/story", "/gw2/account", "/gw2/database", "/gw2/database/crafting/46762-zojja-s-claymore", "/gw2/database/masteries", "/gw2/guides", "/gw2/level-80/what-next", "/gw2/whats-new", "/gw2/masteries", "/gw2/planner?item=46762", "/gw2/database/insights", "/gw2/database/insights/1043-auric-basin")
KEY = "FAKE-TEST-KEY-0000"

# What ArenaNet would answer for a read-only key. Shapes from the live tool's reader; the values are test data.
FIX = {
    "tokeninfo": {"id": "x", "name": "t", "permissions": ["account", "progression", "unlocks", "characters", "builds", "inventories", "wallet", "tradingpost"]},
    "account": {"name": "Tester.1234", "fractal_level": 51, "daily_ap": 100, "monthly_ap": 20, "access": ["GuildWars2", "PathOfFire"]},
    "characters": [{"name": "Test Hero", "profession": "Ranger", "race": "Sylvari", "level": 80, "crafting": [{"discipline": "Leatherworker", "rating": 500, "active": True}], "equipment": [{"id": 46762, "slot": "WeaponA1", "infusions": [49424]}, {"id": 46762, "slot": "Helm", "infusions": [49424]}], "bags": []}],
    "characters/Test Hero/quests": [15, 16, 17],
    "account/raids": ["vale_guardian"], "account/worldbosses": ["the_shatterer"], "account/dungeons": ["ac_story"], "account/dailycrafting": [], "account/mapchests": [],
    "account/wallet": [{"id": 7, "value": 321}], "account/materials": [{"id": 19700, "count": 9}], "account/bank": [None, {"id": 19700, "count": 1}], "account/inventory": [],
    "account/legendaryarmory": [{"id": 30684, "count": 1}], "account/titles": [], "account/skins": [1, 2], "account/minis": [1], "account/outfits": [],
    "commerce/delivery": {"coins": 12345, "items": []}, "commerce/transactions/current/buys": [], "commerce/transactions/current/sells": [],
    "account/wizardsvault/daily": {"meta_progress_current": 1, "meta_progress_complete": 4, "objectives": [{"id": 1, "title": "Test daily", "track": "PvE", "acclaim": 10, "progress_current": 1, "progress_complete": 1, "claimed": False}, {"id": 2, "title": "Open daily", "track": "PvE", "acclaim": 10, "progress_current": 0, "progress_complete": 3, "claimed": False}]},
    "account/wizardsvault/weekly": {"meta_progress_current": 2, "meta_progress_complete": 5, "objectives": []},
    "account/mastery/points": {"totals": [{"region": "Heart of Thorns", "spent": 10, "earned": 13}], "unlocked": []},
    "account/masteries": [],
    "account/achievements": [{"id": 900, "current": 4, "max": 5, "done": False, "bits": [0, 1, 2, 3]}, {"id": 901, "current": 9, "max": 10, "done": False}],
    "account/mounts/types": ["raptor"],
}
ACH = [{"id": 900, "name": "Test Achievement", "requirement": "Do it.", "flags": ["Permanent"], "bits": [{"type": "Text", "text": f"Step {i}"} for i in range(5)], "tiers": [{"points": 5}], "rewards": []}, {"id": 901, "name": "Ignored One", "flags": ["IgnoreNearlyComplete"], "tiers": [], "rewards": []}]

def fake(route):
    u = route.request.url
    path = urllib.parse.unquote(re.sub(r"^https://api\.guildwars2\.com/v2/", "", u).split("?")[0])
    if "access_token" not in u: return route.continue_()
    if KEY not in u: return route.fulfill(status=401, json={"text": "invalid key"}, headers={"Access-Control-Allow-Origin": "*"})
    body = ACH if path == "achievements" else FIX.get(path)
    if body is None: return route.fulfill(status=404, json={"text": "no"}, headers={"Access-Control-Allow-Origin": "*"})
    route.fulfill(status=200, json=body, headers={"Access-Control-Allow-Origin": "*"})

with sync_playwright() as p:
    b = p.chromium.launch(channel="msedge")

    for w, h in [(1920, 1080), (1366, 768), (820, 1100), (390, 844)]:
        for who in ("", "?as=member"):
            for path in PAGES:
                c = b.new_context(viewport={"width": w, "height": h}); g = c.new_page(); errs = []
                g.on("pageerror", lambda e: errs.append(str(e)[:160]))
                tag = f"{path} {w}{' member' if who else ''}"
                r = g.goto(B + path + ((("&" if "?" in path else "?") + who[1:]) if who else ""), wait_until="domcontentloaded", timeout=120000); g.wait_for_timeout(1300)
                t(f"200 {tag}", r.status == 200, r.status)
                t(f"no overflow {tag}", g.evaluate("document.documentElement.scrollWidth <= innerWidth"))
                t(f"nothing cut off {tag}", g.evaluate("[...document.querySelectorAll('main .tyr__sl, main .tyr__sheet, main .tyr__who2')].every(e=>{const r=e.getBoundingClientRect();return r.left>=-1&&r.right<=innerWidth+1})"))
                t(f"one h1 {tag}", g.locator("main h1").count() == 1, g.locator("main h1").count())
                txt = g.inner_text("main")
                t(f"no view counts {tag}", not re.search(r"\bviews\b", txt, re.I))
                t(f"no total score {tag}", not re.search(r"\b\d+\s*/\s*100\b|completion score", txt, re.I))
                if w in (1920, 390) and not who:
                    g.evaluate(AXE)
                    v = g.evaluate("axe.run(document.querySelector('main'),{rules:{'color-contrast':{enabled:false}}}).then(r=>r.violations.map(x=>x.id+' '+x.nodes.length))")
                    t(f"axe {tag}", not v, v)
                t(f"no page errors {tag}", not errs, errs)
                c.close()

    # Tonight
    c = b.new_context(viewport={"width": 1920, "height": 1080}, permissions=["clipboard-read", "clipboard-write"]); g = c.new_page()
    g.goto(B + "/gw2", wait_until="domcontentloaded", timeout=120000); g.wait_for_timeout(3500)
    tiles = "[...document.querySelectorAll('.leaflet-tile')].filter(i=>i.complete&&i.naturalWidth>1&&i.getBoundingClientRect().width>100).length"
    t("the map draws", g.evaluate(tiles) > 6, g.evaluate(tiles))
    t("art credit", "Map © ArenaNet" in g.inner_text(".tyr__st"))
    t("sample is said out loud", "Sample account" in g.inner_text(".tyr__who") and "sample account" in g.inner_text(".tyr__note"))
    t("confidence on every step", all(re.search("Confirmed|Very likely|Worth doing|Worth a look", x) for x in g.locator(".tyr__plan small").all_inner_texts()))
    n60 = g.locator(".tyr__pin").count(); t("a route", n60 >= 5, n60)
    for i, m in ((1, 30), (2, 60), (3, 120)):
        g.keyboard.press(str(i)); g.wait_for_timeout(350)
        planned = int(re.search(r"(\d+) minutes planned", g.inner_text(".tyr__cta")).group(1))
        t(f"{m} min plan fits", 0 < planned <= m, planned)
        t(f"at most six steps at {m}", g.locator(".tyr__plan > li").count() <= 6)
    g.keyboard.press("1"); g.wait_for_timeout(300); n30 = g.locator(".tyr__pin").count(); t("less time, shorter route", n30 < n60, (n30, n60))
    t("quick only at 30 minutes", "Close on" not in g.inner_text(".tyr__plan"))
    g.keyboard.press("4"); g.wait_for_timeout(300); t("long session has no clock", "No clock" in g.inner_text(".tyr__cta"))
    g.keyboard.press("2"); g.wait_for_timeout(300)
    g.get_by_role("button", name="Masteries", exact=True).click(); g.wait_for_timeout(300)
    t("not tonight removes it", g.locator(".tyr__pin").count() == 0 and "mastery insights" not in g.inner_text(".tyr__plan").lower())
    g.get_by_role("button", name="Masteries", exact=True).click(); g.wait_for_timeout(300)
    g.locator(".tyr__plan > li > button").nth(1).click(); g.wait_for_timeout(150); t("a step explains itself", g.locator(".tyr__more").count() == 1)
    g.mouse.click(900, 700); g.keyboard.press("Enter"); g.wait_for_timeout(500)
    t("set off", g.locator(".tyr__now").count() == 1)
    g.keyboard.press("Enter"); g.wait_for_timeout(2600)
    t("walking keeps the map", g.evaluate(tiles) > 6, g.evaluate(tiles))
    code = g.locator(".tyr__wp button").inner_text().split("\n")[-1].strip()
    t("waypoint code", re.search(r"\[&[A-Za-z0-9+/=]+\]", code) is not None, code)
    g.keyboard.press("c"); g.wait_for_timeout(200)
    t("code is copied", re.match(r"\[&", g.evaluate("navigator.clipboard.readText()")) is not None)
    t("stop is on the map", g.locator(".tyr__pin.is-on").count() == 1)
    first = g.inner_text(".tyr__pos"); g.keyboard.press("x"); g.wait_for_timeout(1400); t("skip moves on", g.inner_text(".tyr__pos") != first)
    g.keyboard.press("Enter"); g.wait_for_timeout(1400)
    t("done turns red", g.locator(".tyr__pin.is-done").count() >= 1)
    g.reload(wait_until="domcontentloaded"); g.wait_for_timeout(3000); t("progress survives a reload", g.locator(".tyr__pin.is-done").count() >= 1)
    g.keyboard.press("Enter"); g.wait_for_timeout(400)
    for _ in range(30):
        if g.locator(".tyr__now h1", has_text="That is the evening").count(): break
        g.keyboard.press("Enter"); g.wait_for_timeout(120)
    t("the evening ends", "That is the evening" in g.inner_text(".tyr__log"))
    t("rewards summed", g.locator(".tyr__log .tyr__sum li").count() >= 1)
    t("gold is not invented", "Gold is not counted" in g.inner_text(".tyr__log"))
    g.get_by_role("button", name="Plan another evening").click(); g.wait_for_timeout(300); t("plan again", g.locator(".tyr__plan").count() == 1)
    t("season from the game", "Season ends" in g.inner_text(".tyr__sec >> nth=0") or "ends" in g.inner_text(".tyr__sub"))
    t("vault shelf", g.locator(".tyr__vault li").count() >= 1)
    t("priorities", g.locator(".tyr__pr li").count() >= 1)
    t("what resets", "Daily in" in g.inner_text(".tyr__rs") and g.locator(".tyr__rs li").count() == 5)
    g.goto(B + "/gw2/hero", wait_until="domcontentloaded"); g.wait_for_timeout(800); t("the Hero tab reaches all nine pages", g.locator(".tyr__sub3 a").count() == 9)
    c.close()

    # What next
    c = b.new_context(viewport={"width": 1920, "height": 1080}); g = c.new_page()
    g.goto(B + "/gw2/next", wait_until="domcontentloaded", timeout=120000); g.wait_for_timeout(1500)
    t("three and three", g.locator(".tyr__qs").first.locator("li").count() == 3 and g.locator(".tyr__qs").nth(1).locator("li").count() == 3)
    a = g.locator(".tyr__q h3").inner_text(); g.keyboard.press("ArrowDown"); g.wait_for_timeout(150); t("arrows move", g.locator(".tyr__q h3").inner_text() != a)
    before = g.locator(".tyr__qs b").all_inner_texts()
    g.get_by_role("button", name="Get further in fractals").click(); g.wait_for_timeout(250)
    after = g.locator(".tyr__qs b").all_inner_texts(); t("a goal changes the advice", before != after and "Agony" in " ".join(after), after)
    g.locator(".tyr__qs button", has_text="Agony").first.click(); g.wait_for_timeout(150); t("blockers are drawn", g.locator(".tyr__q .tyr__blk").count() >= 1)
    t("how sure it is", "How sure" in g.inner_text(".tyr__q"))
    g.goto(B + "/gw2", wait_until="domcontentloaded"); g.wait_for_timeout(1500); t("tonight follows the goal", "agony" in g.inner_text(".tyr__plan").lower() or "agony" in g.inner_text(".tyr__ex").lower())
    c.close()

    # Your own key
    c = b.new_context(viewport={"width": 1920, "height": 1080}); g = c.new_page(); sent = []
    g.on("request", lambda r: sent.append(r.url) if KEY in r.url or KEY in str(r.post_data) or KEY in json.dumps(r.headers) else None)
    g.route("https://api.guildwars2.com/**", fake)
    g.goto(B + "/gw2", wait_until="domcontentloaded", timeout=120000); g.wait_for_timeout(1500)
    g.locator(".tyr__who").click(); g.wait_for_timeout(200)
    g.get_by_label("API key").fill("WRONG"); g.get_by_role("button", name="Read my account").click(); g.wait_for_timeout(800)
    t("a bad key says so", "did not accept" in g.inner_text(".tyr__dlg"))
    FULL = FIX["tokeninfo"]["permissions"]; FIX["tokeninfo"]["permissions"] = ["account"]
    g.get_by_label("API key").fill(KEY); g.get_by_role("button", name="Read my account").click(); g.wait_for_timeout(800)
    t("missing permissions are named", "progression" in g.inner_text(".tyr__dlg"))
    FIX["tokeninfo"]["permissions"] = FULL
    g.get_by_label("API key").fill(KEY); g.get_by_role("button", name="Read my account").click()
    try: g.wait_for_function("document.querySelector('.tyr__who b').textContent.includes('Tester')", timeout=45000)
    except Exception: print("KEY READ", g.inner_text(".tyr__dlg")[-200:])
    g.wait_for_timeout(300)
    t("reads the account", "Tester.1234" in g.inner_text(".tyr__who"), g.inner_text(".tyr__who"))
    t("sample note goes away", g.locator(".tyr__note").count() == 0)
    txt = g.inner_text(".tyr__plan")
    t("unclaimed acclaim found", "Collect 10 Astral Acclaim" in txt, txt[:200])
    t("route from the real unlock list", g.locator(".tyr__pin").count() >= 1)
    g.goto(B + "/gw2/next", wait_until="domcontentloaded"); g.wait_for_function("document.querySelector('.tyr__who b').textContent.includes('Tester')", timeout=45000); g.wait_for_timeout(400)
    q = " ".join(g.locator(".tyr__qs b").all_inner_texts())
    t("the game's own flags are obeyed", "Ignored One" not in q, q)
    t("key lasts for the tab", "Tester.1234" in g.inner_text(".tyr__who"))
    g.goto(B + "/gw2/hero", wait_until="domcontentloaded"); g.wait_for_function("document.querySelector('.tyr__who b').textContent.includes('Tester')", timeout=45000); g.wait_for_timeout(400)
    t("your character", "Test Hero" in g.inner_text("main h1"), g.inner_text("main h1"))
    t("agony summed from worn infusions", "2 / 150" in g.inner_text(".tyr__sheet"), g.inner_text(".tyr__sheet"))
    t("empty slots are said", g.locator(".tyr__sl.is-empty").count() == 11, g.locator(".tyr__sl.is-empty").count())
    g.goto(B + "/gw2/fractals", wait_until="domcontentloaded"); g.wait_for_function("document.querySelector('.tyr__who b').textContent.includes('Tester')", timeout=45000); g.wait_for_timeout(400)
    t("fractal level from the account", "Fractal level 51, Tier 3" in g.inner_text("main h1"))
    t("wallet from the account", "321" in g.inner_text(".tyr__wal"))
    g.goto(B + "/gw2/content", wait_until="domcontentloaded"); g.wait_for_function("document.querySelector('.tyr__who b').textContent.includes('Tester')", timeout=45000); g.wait_for_timeout(400); t("raids from the account", "1 of" in g.inner_text("main h1"))
    g.goto(B + "/gw2/legendary", wait_until="domcontentloaded"); g.wait_for_function("document.querySelector('.tyr__who b').textContent.includes('Tester')", timeout=45000); g.wait_for_timeout(400); t("armory from the account", g.locator(".tyr__lg .is-held").count() == 1)
    g.goto(B + "/gw2/ascended", wait_until="domcontentloaded"); g.wait_for_function("document.querySelector('.tyr__who b').textContent.includes('Tester')", timeout=45000); g.wait_for_timeout(400)
    t("weight comes from the profession", "medium armour" in g.inner_text(".tyr__hd"), g.inner_text(".tyr__hd"))
    t("the crafter is found", "Test Hero can craft them now" in g.inner_text(".tyr__way"))
    g.goto(B + "/gw2/story", wait_until="domcontentloaded"); g.wait_for_function("document.querySelector('.tyr__who b').textContent.includes('Tester')", timeout=45000); g.wait_for_timeout(400); t("story from the character", "Story detected on Test Hero" in g.inner_text("main h1"), g.inner_text("main h1"))
    g.goto(B + "/gw2/account", wait_until="domcontentloaded"); g.wait_for_function("document.querySelector('.tyr__who b').textContent.includes('Tester')", timeout=45000); g.wait_for_timeout(400)
    t("ownership: path of fire brings heart of thorns", g.locator(".tyr__own li.is-yes", has_text="Heart of Thorns").count() >= 1)
    t("unknown stays unknown", g.locator(".tyr__own li.is-q", has_text="Visions of Eternity").count() == 1)
    t("trading post from the account", "1g 23s" in g.inner_text("main"))
    t("permissions are listed", "Shared" in g.inner_text(".tyr__sec >> nth=0"))
    g.goto(B + "/gw2/masteries", wait_until="domcontentloaded"); g.wait_for_function("document.querySelector('.tyr__who b').textContent.includes('Tester')", timeout=45000); g.wait_for_timeout(400)
    g.locator(".tyr__regs button", has_text="Heart of Thorns").click(); g.wait_for_timeout(200)
    t("unspent points from the account", g.locator(".tyr__facts li").first.inner_text().startswith("3"), g.locator(".tyr__facts li").first.inner_text())
    g.goto(B + "/gw2/planner?item=46762", wait_until="domcontentloaded"); g.wait_for_function("document.querySelector('.tyr__who b').textContent.includes('Tester')", timeout=45000); g.wait_for_timeout(2500)
    t("the planner counts the account's stock", "counted once" in g.inner_text(".tyr__facts") and "Bank, material storage" in g.inner_text("main"), g.inner_text(".tyr__facts"))
    g.goto(B + "/gw2/database/insights/1043-auric-basin", wait_until="domcontentloaded"); g.wait_for_function("document.querySelector('.tyr__who b').textContent.includes('Tester')", timeout=45000); g.wait_for_timeout(800)
    t("insights left for you, from the unlock list", "8 left for you" in g.inner_text(".ins__got"), g.inner_text("main")[:300])
    t("key never leaves for anyone but ArenaNet", sent and all(u.startswith("https://api.guildwars2.com/v2/") for u in sent), [u for u in sent if "guildwars2" not in u][:3])
    t("key is not kept for later", KEY not in g.evaluate("JSON.stringify(localStorage)"))
    g.locator(".tyr__who").click(); g.wait_for_timeout(200); g.locator(".tyr__dlg").get_by_role("button", name="Go back to the sample").click(); g.wait_for_timeout(400)
    t("leaving forgets the key", KEY not in g.evaluate("JSON.stringify(sessionStorage)") and "Sample account" in g.inner_text(".tyr__who"))
    c.close()

    # A key that shares little still works, and says what is missing
    c = b.new_context(viewport={"width": 1920, "height": 1080}); g = c.new_page()
    g.route("https://api.guildwars2.com/**", fake)
    FIX["tokeninfo"]["permissions"] = ["account", "progression", "unlocks"]
    g.goto(B + "/gw2", wait_until="domcontentloaded", timeout=120000); g.wait_for_timeout(1200)
    g.locator(".tyr__who").click(); g.get_by_label("API key").fill(KEY); g.get_by_role("button", name="Read my account").click()
    g.wait_for_function("document.querySelector('.tyr__who b').textContent.includes('Tester')", timeout=45000)
    g.goto(B + "/gw2/hero", wait_until="domcontentloaded"); g.wait_for_function("document.querySelector('.tyr__who b').textContent.includes('Tester')", timeout=45000); g.wait_for_timeout(300); t("no characters says why", "characters and builds" in g.inner_text("main"), g.inner_text("main")[:200])
    g.goto(B + "/gw2/account", wait_until="domcontentloaded"); g.wait_for_function("document.querySelector('.tyr__who b').textContent.includes('Tester')", timeout=45000); g.wait_for_timeout(300); t("no trading post says why", "tradingpost permission" in g.inner_text("main"))
    FIX["tokeninfo"]["permissions"] = FULL
    c.close()

    # The Hero pages on the sample
    c = b.new_context(viewport={"width": 1920, "height": 1080}); g = c.new_page()
    g.goto(B + "/gw2/hero", wait_until="domcontentloaded", timeout=120000); g.wait_for_timeout(1500)
    t("twelve slots", g.locator(".tyr__sl").count() == 12)
    t("gaps are marked", g.locator(".tyr__sl.is-gap").count() == 4, g.locator(".tyr__sl.is-gap").count())
    g.locator(".tyr__sl button").first.hover(); g.wait_for_timeout(150); t("hover names the piece", "below ascended" in g.inner_text(".tyr__it"))
    g.keyboard.press("Escape"); g.mouse.move(5, 5); g.wait_for_timeout(100)
    g.get_by_label("Advice is about").select_option("Sample Ranger"); g.wait_for_timeout(300)
    t("choosing a character changes the page", "Sample Ranger" in g.inner_text("main h1"))
    g.goto(B + "/gw2/next", wait_until="domcontentloaded"); g.wait_for_timeout(1000); t("the advice follows the character", "Sample Ranger" in g.inner_text(".tyr__ql"), g.inner_text(".tyr__ql")[:300])
    g.goto(B + "/gw2/hero", wait_until="domcontentloaded"); g.wait_for_timeout(800); g.get_by_label("Advice is about").select_option(""); g.wait_for_timeout(200)
    g.mouse.click(900, 900); g.keyboard.press("e"); g.wait_for_timeout(1500); t("E turns the page", "/gw2/ascended" in g.url, g.url)
    g.wait_for_selector(".tyr__mg li", timeout=30000)
    t("six pieces", g.locator(".tyr__stand > li").count() == 6)
    t("done and to craft", g.locator(".tyr__stand .is-done").count() == 3 and g.locator(".tyr__stand .is-craft").count() == 3)
    a = g.inner_text(".tyr__coin dd >> nth=0"); t("a real bill", re.search(r"\d+g", a) is not None, a)
    t("bidding is cheaper", g.inner_text(".tyr__coin dd >> nth=1") != a)
    g.get_by_label("Stats").select_option("Viper"); g.wait_for_timeout(2500); t("stats change the bill", g.locator(".tyr__stand .is-craft small").count() == 3 and "Viper" in g.inner_text(".tyr__hd"))
    g.locator(".tyr__stand .is-craft button").first.click(); g.wait_for_timeout(150); t("a piece opens its recipe and its plan", g.locator(".tyr__pd a[href^='/gw2/database/crafting/']").count() == 1 and g.locator(".tyr__pd a[href^='/gw2/planner?item=']").count() == 1)
    t("the way there", g.locator(".tyr__way > li").count() >= 3)
    g.get_by_role("button", name="Pin this goal").click(); g.wait_for_timeout(100); t("pin", g.evaluate("localStorage.getItem('techplay.gw2.goal')") == "first-ascended-set"); g.evaluate("localStorage.removeItem('techplay.gw2.goal')")
    g.goto(B + "/gw2/achievements", wait_until="domcontentloaded"); g.wait_for_timeout(2500)
    t("points", re.search(r"[\d,]+ achievement points", g.inner_text("main h1")) is not None)
    t("nineteen groups or so", g.locator(".tyr__gr").count() >= 15, g.locator(".tyr__gr").count())
    t("no raw colour tags", "<c=" not in g.inner_text("main"))
    g.locator(".tyr__gr summary").first.click(); g.wait_for_timeout(150); t("a group opens", g.locator(".tyr__gr[open] ul li").count() >= 1)
    t("titles", g.locator(".tyr__pr li").count() >= 1)
    g.goto(B + "/gw2/fractals", wait_until="domcontentloaded"); g.wait_for_timeout(2500)
    t("a hundred scales", g.locator(".tyr__sc i").count() == 100 and g.locator(".tyr__sc .is-here").count() == 1)
    t("today's list from the game", g.locator(".tyr__day").first.locator("li b").count() >= 3)
    t("recommended scales on the line", g.locator(".tyr__sc .is-rec").count() >= 1)
    t("every level 80", g.locator(".tyr__arl li").count() == 2)
    t("attunement", g.locator(".tyr__att li").count() == 4)
    g.goto(B + "/gw2/content", wait_until="domcontentloaded"); g.wait_for_timeout(1500)
    t("all wings", g.locator(".tyr__wings > li").count() >= 8)
    t("a full wing shows", g.locator(".tyr__wings > li.is-full").count() == 1)
    t("names start with a capital", "the Shatterer" not in g.inner_text("main"))
    t("no readiness claim", not re.search(r"\bready\b", g.inner_text("main"), re.I))
    g.goto(B + "/gw2/legendary", wait_until="domcontentloaded"); g.wait_for_timeout(1500)
    t("all legendaries", g.locator(".tyr__lg button").count() == 206)
    t("weapons first", "Weapons" in g.locator(".tyr__hall h2").first.inner_text())
    t("the source is credited", "gw2efficiency" in g.inner_text(".tyr__lp"))
    g.locator(".tyr__lg button").first.click(); g.wait_for_timeout(200); t("a pick opens", g.locator(".tyr__lpi").count() == 1)
    g.get_by_role("button", name=re.compile("^Back items")).click(); g.wait_for_timeout(150); t("types filter", g.locator(".tyr__lg button").count() == 4)
    g.goto(B + "/gw2/story", wait_until="domcontentloaded"); g.wait_for_timeout(1500)
    t("seasons", g.locator(".tyr__road2 > li").count() >= 10)
    t("my story has no denominator", "steps seen" in g.locator(".tyr__road2 > li").first.inner_text())
    t("no 0 of 0", "0 / 0" not in g.inner_text(".tyr__next"))
    g.get_by_label("Character").select_option("Sample Alt"); g.wait_for_timeout(600); t("unknown is not empty", "not the same as it being empty" in g.inner_text(".tyr__next"))
    g.evaluate("localStorage.removeItem('techplay.gw2.main')")
    g.goto(B + "/gw2/account", wait_until="domcontentloaded"); g.wait_for_timeout(1500)
    t("twelve products", g.locator(".tyr__own > li").count() == 12)
    t("visions is unknown", g.locator(".tyr__own li.is-q", has_text="Visions of Eternity").count() == 1)
    t("no undercut claim", "We do not say whether you have been undercut" in g.inner_text("main"))
    c.close()

    # Database, guides, changes
    c = b.new_context(viewport={"width": 1920, "height": 1080}); g = c.new_page()
    g.goto(B + "/gw2/database", wait_until="domcontentloaded", timeout=120000); g.wait_for_timeout(1500)
    t("all reviewed items", "1,990" in g.inner_text(".tyr__db"), g.inner_text(".tyr__fine"))
    t("the first page is not a wall of infusions", "Agony Infusion" not in g.locator(".tyr__items b").first.inner_text())
    g.get_by_label("Find a recipe").fill("zojja's claymore"); g.wait_for_timeout(200); t("search", g.locator(".tyr__items li").count() == 1)
    g.get_by_label("Find a recipe").fill("qqqq"); g.wait_for_timeout(200); t("no match says so", "No item" in g.inner_text(".tyr__db"))
    g.get_by_label("Find a recipe").fill(""); g.get_by_label("Rarity").select_option("Legendary"); g.wait_for_timeout(200); t("rarity filter", g.locator(".tyr__items small").first.inner_text().startswith("Legendary"))
    g.goto(B + "/gw2/database/crafting/46762-zojja-s-claymore", wait_until="domcontentloaded"); g.wait_for_timeout(1500)
    t("the name wears its rarity", g.evaluate("getComputedStyle(document.querySelector('.tyr__ri h1 span')).color") == "rgb(251, 62, 141)")
    n = g.locator(".tyr__tree li").count(); g.locator(".tyr__tree button[aria-expanded='false']").first.click(); g.wait_for_timeout(200); t("the tree opens", g.locator(".tyr__tree li").count() > n)
    t("raw materials", g.locator(".tyr__mats li").count() >= 5)
    t("both prices", "Buy now" in g.inner_text(".tyr__coin") and "Place orders" in g.inner_text(".tyr__coin"))
    t("unknown recipe is a 404", g.goto(B + "/gw2/database/crafting/999999999-nope", wait_until="domcontentloaded").status == 404)
    g.goto(B + "/gw2/database/masteries", wait_until="domcontentloaded"); g.wait_for_timeout(1500)
    t("eight regions", g.locator(".tyr__regs button").count() == 8)
    a = g.locator(".tyr__trh h2").first.inner_text(); g.get_by_role("button", name="Path of Fire").click(); g.wait_for_timeout(200); t("regions switch", g.locator(".tyr__trh h2").first.inner_text() != a)
    t("tier icons", g.evaluate("[...document.querySelectorAll('.tyr__rungs img')].length") >= 4)
    g.goto(B + "/gw2/guides", wait_until="domcontentloaded"); g.wait_for_timeout(1200)
    t("all guides", g.locator(".tyr__road a").count() + g.locator(".tyr__mts a").count() == 17, g.locator(".tyr__road a").count())
    g.goto(B + "/gw2/mounts/skyscale", wait_until="domcontentloaded"); g.wait_for_timeout(1000); t("a mount guide opens", "Skyscale" in g.inner_text("main h1"))
    t("unknown guide is a 404", g.goto(B + "/gw2/mounts/nothing", wait_until="domcontentloaded").status == 404)
    g.goto(B + "/gw2/whats-new", wait_until="domcontentloaded"); g.wait_for_timeout(1200)
    t("all changes", "45 of 45" in g.inner_text(".tyr__ch"))
    g.get_by_label("I last played in").select_option("2026"); g.wait_for_timeout(200)
    t("what happened since", 0 < g.locator(".tyr__mo li").count() < 45)
    t("sources stay", g.locator(".tyr__mo a").count() >= 1)
    g.get_by_label("Kind of change").select_option("cosmetics"); g.get_by_label("Applies to").select_option("Heart of Thorns"); g.wait_for_timeout(200)
    c.close()
    # Group 6: the insight atlas, the masteries tracker, the planner, and the live addresses that fold into existing screens
    c = b.new_context(viewport={"width": 1440, "height": 900}); c.grant_permissions(["clipboard-read", "clipboard-write"]); g = c.new_page(); errs = []
    g.on("pageerror", lambda e: errs.append(str(e)[:160]))
    import urllib.request
    live = json.loads(urllib.request.urlopen(urllib.request.Request("https://api-beta.techplay.gg/api/v1/gw2/public/insights", headers={"Accept": "application/json", "User-Agent": "techplay-redesign-prototype/1.0"}), timeout=20).read())
    regs = live.get("data", live)
    g.goto(B + "/gw2/database/insights", wait_until="load", timeout=120000); g.wait_for_timeout(2500)
    t("every expansion from the live index", g.locator(".ins__x button").count() == len(regs), g.locator(".ins__x button").count())
    t("the first expansion's maps, each with its count", g.locator(".ins__l li").count() == len(regs[0]["maps"]) and str(regs[0]["maps"][0]["total"]) in g.locator(".ins__l li").first.inner_text())
    t("the total is the live one", f"{sum(r['total'] for r in regs)} insights" in g.inner_text(".tyr__pos"))
    t("maps are pinned on ArenaNet's map", g.locator(".tyr__pin").count() >= 1)
    g.keyboard.press("e"); g.wait_for_timeout(800)
    t("E moves to the next expansion", g.locator(".ins__x button[aria-pressed='true']").inner_text() == regs[1]["label"] and "?x=" in g.url, g.url)
    g.keyboard.press("Enter"); g.wait_for_timeout(2500)
    first = regs[1]["maps"][0]
    t("Enter opens the map at its live address", f"/gw2/database/insights/{first['id']}-{first['slug']}" in g.url, g.url)
    t("every insight has its number and waypoint", g.locator(".ins__sp li").count() == first["total"] and g.locator(".ins__code").count() >= 1)
    t("the map's insights are pinned", g.locator(".tyr__pin").count() == first["total"])
    g.keyboard.press("ArrowDown"); g.wait_for_timeout(300); g.keyboard.press("c"); g.wait_for_timeout(300)
    t("C copies the waypoint's chat code", g.evaluate("navigator.clipboard.readText()").startswith("[&") and "Copied" in g.inner_text(".ins__sp"))
    g.keyboard.press("Escape"); g.wait_for_timeout(600)
    t("Esc goes back to the maps", g.locator(".ins__x").count() == 1 and "/insights?x=" in g.url, g.url)
    t("an unknown map is a 404", g.goto(B + "/gw2/database/insights/999999-nowhere", wait_until="domcontentloaded").status == 404)
    g.goto(B + "/gw2/database", wait_until="domcontentloaded"); t("the database door opens the atlas", g.locator(".tyr__doors a[href='/gw2/database/insights']").count() == 1)
    g.goto(B + "/gw2/masteries", wait_until="load"); g.wait_for_timeout(1500)
    t("masteries is a Hero tab", g.locator(".tyr__sub3 a[aria-current='page']").inner_text() == "Masteries")
    t("every region with its share spent", g.locator(".tyr__regs button").count() == 8 and "%" in g.inner_text(".cmb__pct"))
    t("what the points buy, cheapest first", g.locator(".cmb__buy li").count() >= 1)
    t("easy wins are listed", g.locator(".cmb__win .tyr__cl > li").count() >= 1)
    g.goto(B + "/gw2/planner", wait_until="load"); g.wait_for_timeout(1500)
    g.locator(".pln__find input").fill("zojja's clay"); g.wait_for_timeout(300)
    t("the planner finds an item", g.locator(".pln__hits button").count() >= 1)
    g.locator(".pln__hits button").first.click(); g.wait_for_timeout(3000)
    t("a plan opens at its own address", "/gw2/planner?item=" in g.url and g.locator(".pln__l li").count() >= 3, g.url)
    before = g.locator(".tyr__facts li").first.inner_text()
    g.get_by_role("button", name="One more").click(); g.wait_for_timeout(300)
    t("two cost more than one", g.locator(".tyr__facts li").first.inner_text() != before and "n=2" in g.url, (before, g.url))
    t("the sample's stock is counted once", "already yours" in g.inner_text(".tyr__facts"))
    for frm, to in (("/gw2/tonight", "/gw2"), ("/gw2/database/crafting", "/gw2/database"), ("/messages?as=member", "/social?as=member"), ("/friends", "/social")):
        g.goto(B + frm, wait_until="domcontentloaded"); t(f"{frm} opens {to}", g.url.endswith(to), g.url)
    t("no script errors in group 6", not errs, errs[:2])
    c.close()
    b.close()

print(f"{ok} of {ok + bad} passed")
sys.exit(1 if bad else 0)

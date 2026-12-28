"""Open every page of the prototype whole and report its state. The check that fits the new design.
   python sweep_pages.py <out dir> <width> [only-substring] [--resume]
   Pages come from app/prototip/pages.json plus the list EXTRA below. For each: HTTP status, script errors, broken pictures,
   sideways scroll, height, and a full-page PNG in <out dir>; all of it in <out dir>/report.json, saved after every page.
   Paced for the API's rate limit (about 5 s a page). One run stops after BUDGET seconds; run again with --resume to go on.
   Needs the site running on 127.0.0.1:3210 and Python with playwright (its Chromium)."""
import glob, io, json, os, re, sys, time
from playwright.sync_api import sync_playwright

B = "http://127.0.0.1:3210"
W = r"E:\Projekti\Redizajn\web"
OUT, WIDTH = sys.argv[1], int(sys.argv[2])
REST = [a for a in sys.argv[3:] if not a.startswith("--")]
ONLY = REST[0] if REST else ""
RESUME = "--resume" in sys.argv          # go on where an earlier run stopped (the report is saved after every page)
BUDGET = 500                              # seconds one run may take; the next run with --resume goes on
EXE = glob.glob(r"C:\Users\adize\AppData\Local\ms-playwright\chromium-*\chrome-win*\chrome.exe")[-1]
OLD = re.compile(r"^/(a|b|c|v4|type|premiere-v1)(\?|$)")

j = json.loads(io.open(W + r"\app\prototip\pages.json", encoding="utf-8").read().lstrip("\ufeff"))
urls = []
for g in j["groups"]:
    for i in g["items"]:
        if not OLD.match(i["path"]) and i["path"] not in urls:
            urls.append(i["path"])
EXTRA = ["/prototip", "/premiere?as=member", "/latest?as=member", "/games?as=member", "/calendar?as=member", "/studios?as=member", "/cart?as=member",
         "/shop?as=member", "/login", "/register", "/forgot-password", "/reset-password", "/verify-email", "/giveaways", "/reader-reviews",
         "/reader-reviews?game=elden-ring", "/lists", "/lists/tag/rpg", "/gw2/tonight", "/gw2/planner", "/gw2/masteries", "/gw2/database/insights",
         "/gw2/database/crafting", "/games/genre/role-playing-rpg", "/games/cyberpunk-2077", "/studios/nintendo", "/hub/news/pc", "/hub/reviews?page=2",
         "/profile/adi", "/profile/adi?as=member&tab=taste", "/backlog-advisor?as=member", "/newsletter/verify?token=abc", "/shop/checkout",
         "/article/assassins-creed-black-flag-resynced-review?k=reviews&as=member", "/author/adi?type=reviews", "/gta6/characters/lucia-caminos",
         "/help/account-security", "/this-page-does-not-exist"]
for u in EXTRA:
    if u not in urls:
        urls.append(u)
if WIDTH < 700:
    KEY = ("/premiere", "/latest", "/hub/news", "/article/assassins", "/author/adi", "/games", "/calendar", "/studios", "/profile/adi?as=member", "/shop", "/cart",
           "/about", "/contact", "/support", "/help", "/lists", "/backlog", "/gta6", "/gw2", "/login", "/giveaways", "/reader-reviews", "/marketing", "/privacy")
    urls = [u for u in urls if any(u == k or u.startswith(k + "?") or u.startswith(k + "/") or (k.endswith("assassins") and u.startswith(k)) for k in KEY)]
    seen, keep = set(), []
    for u in urls:
        fam = u.split("?")[0].split("/")[1] + ("/" if u.count("/") > 1 else "") + ("?m" if "as=member" in u else "")
        if fam not in seen or u in ("/games/the-witcher-3-wild-hunt", "/studios/capcom", "/profile/adi?as=member&tab=library", "/profile/adi?as=member&tab=timeline", "/shop/sample-desk-mat"):
            seen.add(fam); keep.append(u)
    urls = keep
if ONLY:
    urls = [u for u in urls if ONLY in u]
os.makedirs(OUT, exist_ok=True)
rep = {}
rp = os.path.join(OUT, "report.json")
if os.path.exists(rp) and (ONLY or RESUME):
    rep = json.load(io.open(rp, encoding="utf-8"))
T0 = time.time()
left = 0
name = lambda u: re.sub(r"[^a-zA-Z0-9]+", "-", u).strip("-")[:110] or "root"
print("pages:", len(urls), "width", WIDTH, flush=True)
with sync_playwright() as p:
    b = p.chromium.launch(executable_path=EXE)
    cx = b.new_context(viewport={"width": WIDTH, "height": 900}, reduced_motion="reduce", device_scale_factor=1)
    for n, u in enumerate(urls):
        if RESUME and u in rep and rep[u]["status"] != -1:
            continue
        if time.time() - T0 > BUDGET:
            left += 1; continue
        g = cx.new_page()
        errs = []
        g.on("pageerror", lambda e, errs=errs: errs.append(str(e)[:160]))
        t0 = time.time()
        try:
            r = g.goto(B + u, wait_until="load", timeout=90000)
            st = r.status if r else 0
            g.wait_for_timeout(900)
            h = g.evaluate("document.documentElement.scrollHeight")
            y = 0
            while y < h:
                g.evaluate("y => window.scrollTo(0, y)", y); g.wait_for_timeout(110); y += 700
                h = min(g.evaluate("document.documentElement.scrollHeight"), 60000)
            g.evaluate("window.scrollTo(0, 0)"); g.wait_for_timeout(700)
            info = g.evaluate("""() => { const c = new Set(); document.querySelectorAll('[class]').forEach(e => String(e.getAttribute('class')).split(/\\s+/).forEach(x => x && c.add(x)));
                const im = [...document.images].filter(i => i.complete && i.naturalWidth === 0 && i.getAttribute('src')).length;
                return { classes: [...c], broken: im, side: document.documentElement.scrollWidth - innerWidth, h: document.documentElement.scrollHeight, ids: [...document.querySelectorAll('[id]')].map(e => e.id) } }""")
            g.screenshot(path=os.path.join(OUT, name(u) + ".png"), full_page=True)
            rep[u] = {"status": st, "errors": errs, "broken": info["broken"], "side": info["side"], "h": info["h"], "classes": info["classes"], "ids": info["ids"], "file": name(u) + ".png"}
            print("%3d %-78s %s side %d broken %d err %d h %d  %.1fs" % (n + 1, u[:78], st, info["side"], info["broken"], len(errs), info["h"], time.time() - t0), flush=True)
        except Exception as e:
            rep[u] = {"status": -1, "errors": [str(e)[:200]], "broken": 0, "side": 0, "h": 0, "classes": [], "ids": [], "file": ""}
            print("%3d %-78s FAILED %s" % (n + 1, u[:78], str(e)[:120]), flush=True)
        g.close()
        json.dump(rep, io.open(rp, "w", encoding="utf-8"))
        time.sleep(1.3)
    b.close()
json.dump(rep, io.open(rp, "w", encoding="utf-8"))
print("LEFT FOR THE NEXT RUN:", left)
bad = [u for u, v in rep.items() if v["status"] not in (200, 404) or v["errors"] or v["broken"] or v["side"] > 0]
print("done. pages", len(rep), "| not clean:", len(bad))
for u in bad:
    v = rep[u]; print("  ", u, v["status"], "side", v["side"], "broken", v["broken"], v["errors"][:2])

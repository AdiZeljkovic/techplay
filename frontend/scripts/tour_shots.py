"""Thumbnails for the team page, taken from the running prototype. Usage: tour_shots.py"""
import json, os, re
from playwright.sync_api import sync_playwright

B = "http://127.0.0.1:3210"
ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..")
OUT = os.path.join(ROOT, "public", "prototip")
os.makedirs(OUT, exist_ok=True)
d = json.load(open(os.path.join(ROOT, "app", "prototip", "pages.json"), encoding="utf-8"))
paths = list(dict.fromkeys([t["path"] for t in d["tour"]] + [p["path"] for g in d["groups"] for p in g["items"]]))
name = lambda p: re.sub(r"-+$", "", re.sub(r"-+", "-", re.sub(r"[^a-zA-Z0-9]+", "-", p.lstrip("/")))) + ".jpg"

with sync_playwright() as pw:
    try:
        b = pw.chromium.launch(channel="msedge")
    except Exception:  # no Edge for Playwright on this machine: use Playwright's own Chromium
        import glob
        exe = glob.glob(os.path.expandvars(r"%LOCALAPPDATA%\ms-playwright\chromium-*\chrome-win*\chrome.exe"))
        b = pw.chromium.launch(executable_path=exe[-1]) if exe else pw.chromium.launch()
    c = b.new_context(viewport={"width": 1600, "height": 900}, device_scale_factor=.3)
    g = c.new_page()
    ONLY_NEW = True  # existing thumbnails are kept; delete one to retake it
    for p in paths:
        if ONLY_NEW and os.path.exists(os.path.join(OUT, name(p))): continue
        g.goto(B + p, wait_until="domcontentloaded", timeout=120000)
        try: g.wait_for_load_state("networkidle", timeout=6000)
        except Exception: pass
        g.wait_for_timeout(1400)
        g.add_style_tag(content=".rb{display:none!important}")
        g.screenshot(path=os.path.join(OUT, name(p)), type="jpeg", quality=74)
        print("ok", p)
    b.close()
print(len(paths), "pages")

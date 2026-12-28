"""Finishes the head pictures of the company pages (heads.py renders them) and saves them for the site:
the desk is brought down to the site's own dark, the left half (where the page's title stands) falls off into it, and the
corners close a little. python -I heads_out.py <dir with f1_<name>.png> [<sheet.jpg>]"""
import os, sys
import numpy as np
from PIL import Image

SRC = sys.argv[1]
OUT = os.path.join(os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))), "public", "about")
GROUND = np.array([8, 7, 12], "float32") / 255      # the hero band's own colour (pages.css)
done = []
for n in ("contact", "ads", "rating", "roadmap", "support"):
    f = os.path.join(SRC, "f1_%s.png" % n)
    if not os.path.exists(f): continue
    a = np.asarray(Image.open(f).convert("RGB")).astype("float32") / 255
    h, w = a.shape[:2]; yy, xx = np.mgrid[0:h, 0:w]; x = xx / (w - 1); y = yy / (h - 1)
    # the desk's grey sheen down, the objects' lights kept: a curve that is steep only near black
    a = np.where(a < 0.32, 0.32 * (a / 0.32) ** 1.55, a)
    a = a * np.array([0.965, 0.955, 1.0], "float32")
    # the left falls off into the ground: nothing of the picture at the far left, all of it from just left of the objects
    t = np.clip((x - 0.05) / (0.50 - 0.05), 0, 1); t = t * t * (3 - 2 * t)
    v = 1 - 0.42 * np.clip((np.hypot((x - 0.74) / 0.62, (y - 0.5) / 0.9) - 0.55) / 0.45, 0, 1) ** 1.6
    a = GROUND + (a * v[..., None] - GROUND) * t[..., None]
    im = Image.fromarray((np.clip(a, 0, 1) * 255 + .5).astype("uint8"))
    im.save(os.path.join(OUT, "p-%s.webp" % n), quality=88, method=6); done.append(im)
    print(n, im.size, os.path.getsize(os.path.join(OUT, "p-%s.webp" % n)) // 1024, "KB")
if len(sys.argv) > 2 and done:
    W = 1200; ims = [i.resize((W, round(i.height * W / i.width)), Image.LANCZOS) for i in done]
    s = Image.new("RGB", (W, sum(i.height for i in ims) + 8 * (len(ims) - 1)), (90, 90, 90)); yy = 0
    for i in ims: s.paste(i, (0, yy)); yy += i.height + 8
    s.save(sys.argv[2], quality=90)

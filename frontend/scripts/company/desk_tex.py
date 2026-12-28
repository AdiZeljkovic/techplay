"""Draws the printed surfaces of the four pictures in "What we cover" on the About page (desk.py renders them):
the front page of a newspaper (News), a game case's cover and the red score disc (Reviews), a map with a route and a compass
dial (Guides). The stories, their pictures and the score are the site's own, downloaded from the feed into <src> with meta.json.
python -I desk_tex.py <src dir>"""
import json, math, os, sys
import numpy as np
from PIL import Image, ImageDraw, ImageFilter, ImageFont

SRC = sys.argv[1]
HERE = os.path.dirname(os.path.abspath(__file__))
WEB = os.path.dirname(os.path.dirname(HERE))
OUT = os.path.join(HERE, "tex"); os.makedirs(OUT, exist_ok=True)
BRAND = os.path.join(WEB, "public", "brand")
RED, INK, PAPER = (220, 20, 60), (22, 20, 28), (236, 232, 224)
F = lambda name, size: ImageFont.truetype(os.path.join(r"C:\Windows\Fonts", name), size)
META = json.load(open(os.path.join(SRC, "meta.json"), encoding="utf-8"))
MARK = json.load(open(os.path.join(HERE, "mark.json"), encoding="utf-8"))

def cover(im, w, h, fx=0.5, fy=0.5):
    """scale and crop to fill w x h, keeping the point (fx, fy) of the picture in view"""
    k = max(w / im.width, h / im.height); im = im.resize((round(im.width * k), round(im.height * k)), Image.LANCZOS)
    x = min(max(0, round(im.width * fx - w / 2)), im.width - w); y = min(max(0, round(im.height * fy - h / 2)), im.height - h)
    return im.crop((x, y, x + w, y + h))

def pic(key): return Image.open(os.path.join(SRC, META[key]["file"])).convert("RGB")

def logo(name, width):
    l = Image.open(os.path.join(BRAND, name)).convert("RGBA")
    return l.resize((width, round(l.height * width / l.width)), Image.LANCZOS)

def mark(d, cx, cy, width, fill):
    k = width / MARK["w"]
    for s in MARK["shapes"]: d.polygon([(cx + (x - MARK["w"] / 2) * k, cy + (y - MARK["h"] / 2) * k) for x, y in s], fill=fill)

def spaced(d, xy, text, font, fill, gap, anchor="l"):
    """letters set with air between them; anchor l, m or r on the x given"""
    w = sum(d.textlength(c, font=font) for c in text) + gap * (len(text) - 1)
    x = xy[0] - (w if anchor == "r" else w / 2 if anchor == "m" else 0)
    for c in text: d.text((x, xy[1]), c, font=font, fill=fill); x += d.textlength(c, font=font) + gap

def wrap(d, text, font, width):
    lines, cur = [], ""
    for w in text.split():
        t = (cur + " " + w).strip()
        if d.textlength(t, font=font) <= width or not cur: cur = t
        else: lines.append(cur); cur = w
    return lines + [cur]

def body(d, x, y, w, h, seed, lh=27):
    """lines of body text as grey strokes: at the size the paper is seen, text is only its texture"""
    rng = np.random.default_rng(seed); yy = y; par = 0
    while yy + 12 <= y + h:
        last = rng.random() < 0.16 and par > 2
        ln = w * (rng.uniform(0.35, 0.7) if last else rng.uniform(0.93, 1.0)); x0 = x + (34 if par == 0 else 0)
        d.rectangle((x0, yy, x + ln, yy + 9), fill=(124, 120, 118))
        par = 0 if last else par + 1; yy += lh + (10 if last else 0)

# ---------------- News: the upper half of a front page, as a folded paper shows it ----------------
def news():
    W, H, M = 2000, 1400, 84
    im = Image.new("RGB", (W, H), PAPER); d = ImageDraw.Draw(im)
    small = F("seguisb.ttf", 25)
    spaced(d, (M, 62), "SARAJEVO", small, INK, 5)
    spaced(d, (W / 2, 62), "SUNDAY, 27 DECEMBER 2026", small, INK, 5, "m")
    spaced(d, (W - M, 62), "TECHPLAY.GG", small, INK, 5, "r")
    d.rectangle((M, 112, W - M, 114), fill=INK)
    lg = logo("logo-dark.png", 800); im.paste(lg, ((W - lg.width) // 2, 140), lg)
    d.rectangle((M, 300, W - M, 305), fill=INK); d.rectangle((M, 312, W - M, 313), fill=INK)
    # the lead story, left
    LX, LW = M, 1170
    spaced(d, (LX, 348), "NEWS", F("seguibl.ttf", 28), RED, 6)
    t = META["news0"]["title"].rstrip("!"); y = 396
    for size in (92, 86, 80, 74, 68, 62):            # the whole headline, in three lines at most
        hf = F("georgiab.ttf", size)
        if len(wrap(d, t, hf, LW)) <= 3: break
    for ln in wrap(d, t, hf, LW)[:3]: d.text((LX, y), ln, font=hf, fill=INK); y += round(size * 1.15)
    y += 26; ph = H - 64 - y
    im.paste(cover(pic("news0"), LW, ph, 0.5, 0.42), (LX, y))
    # the column rule and the second story, right
    d.rectangle((LX + LW + 36, 340, LX + LW + 37, H - 64), fill=(120, 116, 112))
    RX = LX + LW + 74; RW = W - M - RX
    im.paste(cover(pic("news1"), RW, round(RW * 0.58), 0.5, 0.4), (RX, 348)); y = 348 + round(RW * 0.58) + 26
    sf = F("georgiab.ttf", 47)
    for ln in wrap(d, META["news1"]["title"].rstrip("!"), sf, RW)[:4]: d.text((RX, y), ln, font=sf, fill=INK); y += 56
    body(d, RX, y + 22, RW, H - 64 - (y + 22) - 150, 3)
    d.rectangle((RX, H - 64 - 124, W - M, H - 64 - 123), fill=(120, 116, 112))
    spaced(d, (RX, H - 64 - 104), "ALSO TODAY", F("seguibl.ttf", 22), RED, 5)
    tf = F("georgiab.ttf", 31); y = H - 64 - 68
    for ln in wrap(d, META["news3"]["title"].rstrip("!"), tf, RW)[:2]: d.text((RX, y), ln, font=tf, fill=INK); y += 38
    # paper: a little warmth and grain
    g = np.random.default_rng(5).normal(0, 3.2, (H, W, 1)); a = np.clip(np.asarray(im).astype(float) + g, 0, 255).astype("uint8")
    Image.fromarray(a).save(os.path.join(OUT, "desk-news.png"))

# ---------------- Reviews: the cover in the case, and the score as the site draws it (white number on a red disc) ----------------
def review():
    W, H = 1000, 1280
    im = cover(pic("review"), W, H, 0.66, 0.5).convert("RGBA")
    # a dark strip at the head with the logo, a dark fade at the foot for the title
    top = Image.new("RGBA", (W, 118), (16, 14, 23, 255)); im.alpha_composite(top, (0, 0))
    lg = logo("logo.png", 330); im.alpha_composite(lg, ((W - lg.width) // 2, (118 - lg.height) // 2))
    fade = Image.new("L", (1, H), 0)
    for y in range(H): fade.putpixel((0, y), round(235 * max(0.0, (y - (H - 430)) / 430) ** 1.35))
    im = Image.composite(Image.new("RGBA", (W, H), (10, 8, 14, 255)), im, fade.resize((W, H)))
    d = ImageDraw.Draw(im)
    name = META["review"]["title"].split(" - ")[0].split(" \u2013 ")[0]
    tf = F("seguibl.ttf", 66); n = len(wrap(d, name, tf, 470)[:2]); top = H - 76 - 76 * n
    spaced(d, (64, top - 78), "REVIEW", F("seguibl.ttf", 30), (255, 255, 255), 9)
    d.rectangle((64, top - 30, 64 + 92, top - 25), fill=RED)
    lines = wrap(d, name, tf, 470)[:2]; y = H - 76 - 76 * len(lines)         # kept to the left: the score disc lies on the right
    for ln in lines: d.text((64, y), ln, font=tf, fill=(255, 255, 255)); y += 76
    im.convert("RGB").save(os.path.join(OUT, "desk-case.png"))
    # the second case under it: the house's own plain cover
    b = Image.new("RGB", (W, H), (20, 18, 27)); d = ImageDraw.Draw(b); mark(d, W / 2, H / 2 - 20, 430, RED)
    b.save(os.path.join(OUT, "desk-case2.png"))
    # the score disc
    S = 720; s = Image.new("RGB", (S, S), RED); d = ImageDraw.Draw(s)
    d.ellipse((26, 26, S - 26, S - 26), outline=(255, 108, 128), width=5)
    f = F("seguibl.ttf", 316); t = "%.1f" % float(META["review"]["score"]); bb = d.textbbox((0, 0), t, font=f)
    d.text(((S - (bb[2] - bb[0])) / 2 - bb[0], (S - (bb[3] - bb[1])) / 2 - bb[1] - 6), t, font=f, fill=(255, 255, 255))
    s.save(os.path.join(OUT, "desk-score.png"))

# ---------------- Guides: a contour map with a walked route, and a compass dial ----------------
def smooth(pts, n=28):
    """a curve through the points (Catmull-Rom)"""
    p = [pts[0]] + list(pts) + [pts[-1]]; out = []
    for i in range(1, len(p) - 2):
        for k in range(n):
            t = k / n; a, b, c, e = p[i - 1], p[i], p[i + 1], p[i + 2]
            out.append(tuple(0.5 * ((2 * b[j]) + (-a[j] + c[j]) * t + (2 * a[j] - 5 * b[j] + 4 * c[j] - e[j]) * t * t + (-a[j] + 3 * b[j] - 3 * c[j] + e[j]) * t ** 3) for j in (0, 1)))
    return out + [pts[-1]]

def guide():
    W, H = 2200, 1500
    rng = np.random.default_rng(11); yy, xx = np.mgrid[0:H, 0:W].astype("float32"); hf = np.zeros((H, W), "float32")
    for _ in range(19):
        cx, cy, s, a = rng.uniform(0, W), rng.uniform(0, H), rng.uniform(170, 470), rng.uniform(0.5, 1.25)
        hf += a * np.exp(-((xx - cx) ** 2 + (yy - cy) ** 2) / (2 * s * s))
    hf = (hf - hf.min()) / (hf.max() - hf.min())
    low, high, water = np.array([236, 230, 214.0]), np.array([210, 196, 166.0]), np.array([190, 206, 212.0])
    t = np.clip((hf - 0.24) / 0.76, 0, 1)[..., None]; img = low * (1 - t) + high * t
    img = np.where((hf < 0.24)[..., None], water, img)
    # contour lines: where the band changes between neighbours; every fourth is heavier
    band = np.floor(hf / 0.05).astype("int32")
    edge = np.zeros((H, W), bool); edge[:, 1:] |= band[:, 1:] != band[:, :-1]; edge[1:, :] |= band[1:, :] != band[:-1, :]
    heavy = np.zeros((H, W), bool); b4 = band // 4
    heavy[:, 1:] |= b4[:, 1:] != b4[:, :-1]; heavy[1:, :] |= b4[1:, :] != b4[:-1, :]
    m = np.asarray(Image.fromarray((edge * 255).astype("uint8")).filter(ImageFilter.MaxFilter(3)).filter(ImageFilter.GaussianBlur(0.8))).astype("float32") / 255
    mh = np.asarray(Image.fromarray((heavy * 255).astype("uint8")).filter(ImageFilter.MaxFilter(5)).filter(ImageFilter.GaussianBlur(0.9))).astype("float32") / 255
    line = np.array([142, 120, 90.0]); wl = np.array([120, 150, 166.0])
    lc = np.where((hf < 0.24)[..., None], wl, line)
    img = img * (1 - 0.55 * m[..., None]) + lc * 0.55 * m[..., None]; img = img * (1 - 0.6 * mh[..., None]) + lc * 0.6 * mh[..., None]
    im = Image.fromarray(np.clip(img, 0, 255).astype("uint8")).convert("RGBA")
    ov = Image.new("RGBA", (W, H), (0, 0, 0, 0)); d = ImageDraw.Draw(ov)
    for x in range(0, W, 275): d.line((x, 0, x, H), fill=(60, 50, 40, 30), width=2)
    for y in range(0, H, 250): d.line((0, y, W, y), fill=(60, 50, 40, 30), width=2)
    # the route: start, three numbered stops, the goal
    P = [(0.150, 0.730), (0.335, 0.455), (0.520, 0.640), (0.705, 0.340), (0.868, 0.560)]
    px = [(x * W, y * H) for x, y in P]; c = smooth(px)
    # dashes along the curve
    dash, gap, acc, on = 44.0, 26.0, 0.0, True; seg = [c[0]]
    for a, b in zip(c, c[1:]):
        L = math.dist(a, b); pos = 0.0
        while pos < L:
            lim = dash if on else gap; step = min(L - pos, lim - acc); pos += step; acc += step
            q = (a[0] + (b[0] - a[0]) * pos / L, a[1] + (b[1] - a[1]) * pos / L)
            if on: seg.append(q)
            if acc >= lim - 1e-6:
                if on and len(seg) > 1: d.line(seg, fill=RED + (255,), width=13, joint="curve")
                on = not on; acc = 0.0; seg = [q]
    if on and len(seg) > 1: d.line(seg, fill=RED + (255,), width=13, joint="curve")
    nf, lf = F("seguibl.ttf", 54), F("seguibl.ttf", 27)
    x, y = px[0]; d.ellipse((x - 30, y - 30, x + 30, y + 30), fill=(255, 255, 255, 255), outline=RED + (255,), width=10)
    spaced(d, (x + 52, y + 4), "START", lf, INK + (255,), 5)
    for i, (x, y) in enumerate(px[1:4], 1):
        d.ellipse((x - 50, y - 50, x + 50, y + 50), fill=RED + (255,), outline=(255, 255, 255, 255), width=7)
        t = str(i); bb = d.textbbox((0, 0), t, font=nf); d.text((x - (bb[2] - bb[0]) / 2 - bb[0], y - (bb[3] - bb[1]) / 2 - bb[1]), t, font=nf, fill=(255, 255, 255, 255))
    x, y = px[4]; r = 46
    d.ellipse((x - 70, y - 70, x + 70, y + 70), fill=(255, 255, 255, 255), outline=INK + (255,), width=5)
    d.line((x - r * .62, y - r * .62, x + r * .62, y + r * .62), fill=RED + (255,), width=17); d.line((x - r * .62, y + r * .62, x + r * .62, y - r * .62), fill=RED + (255,), width=17)
    spaced(d, (x, y + 88), "BOSS", lf, INK + (255,), 5, "m")
    # the title block
    d.rectangle((70, 70, 70 + 640, 70 + 206), fill=(244, 240, 230, 255), outline=INK + (255,), width=4)
    lg = logo("logo-dark.png", 340); ov.alpha_composite(lg, (104, 100))
    spaced(d, (106, 180), "WALKTHROUGH MAP", F("seguibl.ttf", 30), INK + (255,), 6)
    spaced(d, (106, 226), "GUIDES", F("seguibl.ttf", 22), RED + (255,), 6)
    d.rectangle((14, 14, W - 15, H - 15), outline=INK + (255,), width=4)
    im.alpha_composite(ov)
    g = np.random.default_rng(2).normal(0, 2.6, (H, W, 1)); a = np.clip(np.asarray(im.convert("RGB")).astype(float) + g, 0, 255).astype("uint8")
    Image.fromarray(a).save(os.path.join(OUT, "desk-map.png"))
    json.dump({"start": P[0], "stops": P[1:4], "goal": P[4]}, open(os.path.join(OUT, "desk-map.json"), "w"))
    # the compass dial
    S = 640; s = Image.new("RGB", (S, S), (238, 234, 226)); d = ImageDraw.Draw(s); c0 = S / 2
    d.ellipse((34, 34, S - 34, S - 34), outline=INK, width=5)
    for k in range(72):
        a = math.radians(k * 5); r0 = 262 if k % 18 == 0 else 270 if k % 6 == 0 else 277
        d.line((c0 + r0 * math.sin(a), c0 - r0 * math.cos(a), c0 + 286 * math.sin(a), c0 - 286 * math.cos(a)), fill=INK, width=6 if k % 18 == 0 else 3)
    cf = F("georgiab.ttf", 70)
    for ch, a, col in (("N", 0, RED), ("E", 90, INK), ("S", 180, INK), ("W", 270, INK)):
        r0 = 206; bb = d.textbbox((0, 0), ch, font=cf); x = c0 + r0 * math.sin(math.radians(a)); y = c0 - r0 * math.cos(math.radians(a))
        d.text((x - (bb[2] - bb[0]) / 2 - bb[0], y - (bb[3] - bb[1]) / 2 - bb[1]), ch, font=cf, fill=col)
    an = math.radians(-34); dx, dy = math.sin(an), -math.cos(an); nx, ny = -dy, dx; L, B = 176, 30
    d.polygon([(c0 + dx * L, c0 + dy * L), (c0 + nx * B, c0 + ny * B), (c0 - nx * B, c0 - ny * B)], fill=RED)
    d.polygon([(c0 - dx * L, c0 - dy * L), (c0 + nx * B, c0 + ny * B), (c0 - nx * B, c0 - ny * B)], fill=(46, 44, 54))
    d.ellipse((c0 - 20, c0 - 20, c0 + 20, c0 + 20), fill=(214, 208, 196), outline=INK, width=4)
    s.save(os.path.join(OUT, "desk-dial.png"))

news(); review(); guide()
for n in ("desk-news", "desk-case", "desk-case2", "desk-score", "desk-map", "desk-dial"):
    print(n, Image.open(os.path.join(OUT, n + ".png")).size)

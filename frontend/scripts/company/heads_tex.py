"""Draws the printed surfaces of the pictures at the head of the company pages (heads.py renders them):
contact   three desk cards, an envelope, a seal
ads       a page with its ad slots, the plates of the four units, a phone screen
rating    a ruler from 1 to 10 and the faces of the score discs
roadmap   the 2026 plan as a wall planner (the quarters, their themes and features are the live roadmap's)
support   three supporter cards (names and colours are the live tiers') and the badge
python -I heads_tex.py"""
import json, os
import numpy as np
from PIL import Image, ImageDraw, ImageFont

HERE = os.path.dirname(os.path.abspath(__file__))
WEB = os.path.dirname(os.path.dirname(HERE))
OUT = os.path.join(HERE, "tex"); os.makedirs(OUT, exist_ok=True)
BRAND = os.path.join(WEB, "public", "brand")
RED, HOT, INK, PAPER, WHITE, SOFT = (208, 18, 47), (255, 59, 71), (20, 18, 26), (236, 232, 224), (255, 255, 255), (176, 172, 188)
F = lambda name, size: ImageFont.truetype(os.path.join(r"C:\Windows\Fonts", name), size)
BOLD, REG, MONO = "segoeuib.ttf", "segoeui.ttf", "consolab.ttf"
MARK = json.load(open(os.path.join(HERE, "mark.json"), encoding="utf-8"))

def logo(name, width):
    l = Image.open(os.path.join(BRAND, name)).convert("RGBA")
    return l.resize((width, round(l.height * width / l.width)), Image.LANCZOS)

def mark(d, cx, cy, width, fill):
    k = width / MARK["w"]
    for s in MARK["shapes"]: d.polygon([(cx + (x - MARK["w"] / 2) * k, cy + (y - MARK["h"] / 2) * k) for x, y in s], fill=fill)

def spaced(d, xy, text, font, fill, gap, anchor="l"):
    w = sum(d.textlength(c, font=font) for c in text) + gap * (len(text) - 1)
    x = xy[0] - (w if anchor == "r" else w / 2 if anchor == "m" else 0)
    for c in text: d.text((x, xy[1]), c, font=font, fill=fill); x += d.textlength(c, font=font) + gap

def save(im, name): im.save(os.path.join(OUT, name)); print(name, im.size)

# ---------------- cards: a desk's card (Contact) and a supporter's card (Support) ----------------
def card(name, label, big, small, band=None):
    W, H = 1200, 760
    im = Image.new("RGBA", (W, H), INK + (255,)); d = ImageDraw.Draw(im)
    if band: d.rectangle((0, 0, W, 26), fill=band)
    # the label sits in the top strip, the part of a card that still shows when another lies over it
    spaced(d, (84, 92), label, F(MONO, 44), HOT if not band else band, 11)
    lg = logo("logo.png", 300); im.alpha_composite(lg, (W - 84 - lg.width, 86))
    d.rectangle((84, 196, W - 84, 198), fill=(58, 54, 70))
    size = 92
    while d.textlength(big, font=F(BOLD, size)) > W - 168: size -= 4
    d.text((84, 392), big, font=F(BOLD, size), fill=WHITE, anchor="ls")
    d.text((84, 470), small, font=F(REG, 44), fill=SOFT, anchor="ls")
    mark(d, W - 84 - 62, H - 84 - 40, 124, RED)
    save(im.convert("RGB"), name)

def contact():
    card("h-card-ed.png", "EDITORIAL", "redakcija@techplay.gg", "News tips, review requests, corrections")
    card("h-card-pa.png", "PARTNERSHIPS", "marketing@techplay.gg", "Advertising, sponsorships, giveaways")
    card("h-card-su.png", "SUPPORT", "support@techplay.gg", "Account problems, anything broken")
    # the envelope's back: the flap as two folds meeting under the seal, and the side folds
    W, H = 2300, 1540
    im = Image.new("RGB", (W, H), PAPER); d = ImageDraw.Draw(im)
    tip = (W // 2, int(H * .56))
    d.polygon([(0, 0), (W, 0), tip], fill=(229, 224, 215))
    for a, b in (((0, 0), tip), ((W, 0), tip)): d.line((a, b), fill=(186, 180, 170), width=5)
    for a in ((0, H), (W, H)): d.line((a, (W // 2, int(H * .47))), fill=(205, 199, 190), width=4)
    save(im, "h-env.png")
    # the seal and the badge: the mark in white on red
    S = 720
    im = Image.new("RGB", (S, S), RED); d = ImageDraw.Draw(im); mark(d, S / 2, S / 2, 400, WHITE)
    save(im, "h-seal.png")

def support():
    card("h-tier.png", "SUPPORTER", "TechPlay Supporter", "Independent gaming journalism")
    # one badge per tier, in the tier's own colour (the live tiers: Fan, Super Fan, Legend)
    for i, c in enumerate(((59, 130, 246), (139, 92, 246), (245, 158, 11))):
        S = 720; im = Image.new("RGB", (S, S), c); d = ImageDraw.Draw(im); mark(d, S / 2, S / 2, 390, WHITE)
        save(im, "h-badge-%d.png" % (i + 1))

# ---------------- ads: where the units sit ----------------
def ads():
    # the page under the plates: a dark page of grey strokes, with an empty slot under each unit
    W, H = 2000, 1560
    im = Image.new("RGB", (W, H), (30, 28, 38)); d = ImageDraw.Draw(im); rng = np.random.default_rng(4)
    d.rectangle((0, 0, W, 96), fill=(22, 20, 28)); lg = logo("logo.png", 250); im.paste(lg, (70, (96 - lg.height) // 2), lg)
    for i in range(5): d.rounded_rectangle((W - 760 + i * 132, 40, W - 760 + i * 132 + 92, 56), 8, fill=(74, 70, 88))
    col = (62, 58, 76)
    def lines(x, y, w, n, lh=34):
        for k in range(n): d.rounded_rectangle((x, y + k * lh, x + w * (rng.uniform(.5, .8) if k == n - 1 else rng.uniform(.9, 1)), y + k * lh + 13), 6, fill=col)
    d.rounded_rectangle((70, 660, 1290, 1030), 18, fill=(44, 41, 55)); lines(70, 1070, 1220, 3)
    lines(70, 1380, 1220, 4)
    d.rounded_rectangle((1380, 1170, 1930, 1340), 18, fill=(44, 41, 55)); lines(1380, 1380, 550, 4)
    save(im, "h-page.png")
    def plate(name, w, h, title, dim, bg, ink, fs):
        im = Image.new("RGB", (w, h), bg); d = ImageDraw.Draw(im)
        d.rounded_rectangle((10, 10, w - 10, h - 10), 16, outline=ink + (), width=3) if h > 600 else None
        f1, f2 = F(BOLD, fs), F(MONO, int(fs * .62))
        if h > 600:
            mark(d, w / 2, h * .26, h * .2, RED if bg != RED else WHITE)
            d.text((w / 2, h * .56), title, font=f1, fill=ink, anchor="mm"); d.text((w / 2, h * .76), dim, font=f2, fill=ink, anchor="mm")
        else:
            mark(d, h * .62, h / 2, h * .5, RED if bg != RED else WHITE)
            d.text((h * 1.15, h / 2), title, font=f1, fill=ink, anchor="lm"); d.text((w - h * .4, h / 2), dim, font=f2, fill=ink, anchor="rm")
        save(im, name)
    plate("h-ad-bb.png", 1940, 500, "BILLBOARD", "970 \u00d7 250", RED, WHITE, 122)
    plate("h-ad-lb.png", 1456, 180, "LEADERBOARD", "728 \u00d7 90", (240, 238, 233), INK, 76)
    plate("h-ad-mr.png", 900, 750, "RECTANGLE", "300 \u00d7 250", (240, 238, 233), INK, 104)
    plate("h-ad-ms.png", 1280, 200, "MOBILE STICKY", "320 \u00d7 50", (240, 238, 233), INK, 80)
    # the phone's screen: a page of strokes, the sticky unit's place left empty at its foot
    W, H = 760, 1560
    im = Image.new("RGB", (W, H), (30, 28, 38)); d = ImageDraw.Draw(im)
    d.rectangle((0, 0, W, 130), fill=(22, 20, 28)); lg = logo("logo.png", 260); im.paste(lg, (50, (130 - lg.height) // 2), lg)
    d.rounded_rectangle((50, 190, W - 50, 600), 22, fill=(44, 41, 55))
    for k in range(4): d.rounded_rectangle((50, 660 + k * 52, 50 + (W - 100) * (rng.uniform(.5, .8) if k == 3 else rng.uniform(.9, 1)), 660 + k * 52 + 20), 9, fill=col)
    d.rounded_rectangle((50, 920, W - 50, 1210), 22, fill=(44, 41, 55))
    for k in range(2): d.rounded_rectangle((50, 1260 + k * 52, 50 + (W - 100) * rng.uniform(.6, 1), 1260 + k * 52 + 20), 9, fill=col)
    save(im, "h-phone.png")

# ---------------- rating: the scale as the ruler it is ----------------
def rating():
    W, H = 3300, 440
    im = Image.new("RGB", (W, H), (24, 22, 30)); d = ImageDraw.Draw(im)
    x0, step = 250, 300
    for i in range(10):
        x = x0 + i * step
        d.rectangle((x - 4, 0, x + 4, 120), fill=WHITE)
        d.text((x, 262), str(i + 1), font=F(BOLD, 150), fill=WHITE, anchor="mm")
        if i < 9:
            for k in range(1, 10): d.rectangle((x + k * step / 10 - 2, 0, x + k * step / 10 + 2, 78 if k == 5 else 48), fill=(150, 146, 162))
    mark(d, 96, H / 2, 96, RED)
    save(im, "h-ruler.png")
    for n in ("10", "8", "6"):
        S = 720; im = Image.new("RGB", (S, S), RED); d = ImageDraw.Draw(im)
        d.text((S / 2, S / 2 - 14), n, font=F(BOLD, 400 if len(n) == 1 else 350), fill=WHITE, anchor="mm")
        save(im, "h-score-%s.png" % n)

# ---------------- roadmap: the year on one sheet ----------------
PLAN = [("Q1", "JAN \u2013 MAR", "Foundation", [("Backlog & Collection Tracker", 1), ("Custom User Lists", 0), ("User Reviews 2.0", 0)]),
        ("Q2", "APR \u2013 JUN", "Engagement & Rewards", [("Bounty System", 0), ("Loyalty Store", 0)]),
        ("Q3", "JUL \u2013 SEP", "Tools & Commerce", [("RIG Builder", 0), ("Professor Buffy", 0)]),
        ("Q4", "OCT \u2013 DEC", "Awards & Mobile", [("Community Awards", 0), ("Mobile App", 0)])]
def roadmap():
    W, H = 3200, 1640
    im = Image.new("RGB", (W, H), PAPER); d = ImageDraw.Draw(im)
    lg = logo("logo-dark.png", 430); im.paste(lg, (110, 104), lg)
    d.text((W - 110, 142), "ROADMAP 2026", font=F(BOLD, 96), fill=INK, anchor="rm")
    d.rectangle((110, 232, W - 110, 238), fill=INK)
    cw = (W - 220) / 4
    for i, (q, months, theme, feats) in enumerate(PLAN):
        x = 110 + i * cw
        if i: d.rectangle((x - 2, 290, x + 1, H - 110), fill=(196, 190, 180))
        d.text((x + 46, 372), q, font=F(BOLD, 170), fill=RED if i == 0 else INK, anchor="ls" if False else "lm")
        spaced(d, (x + 300, 330), months, F(MONO, 40), (96, 92, 100), 6)
        d.text((x + 300, 400), theme, font=F(BOLD, 44), fill=INK, anchor="lm")
        d.rectangle((x + 46, 490, x + cw - 46, 493), fill=(196, 190, 180))
        y = 560
        for name, on in feats:
            d.rounded_rectangle((x + 46, y, x + cw - 46, y + 250), 22, fill=(246, 243, 237), outline=(204, 198, 188), width=3)
            d.ellipse((x + 82, y + 44, x + 118, y + 80), fill=RED if on else None, outline=RED if on else (150, 146, 150), width=5)
            spaced(d, (x + 140, y + 44), "IN PROGRESS" if on else "PLANNED", F(MONO, 30), RED if on else (110, 106, 114), 5)
            words, line, yy = name.split(), "", y + 118
            for w_ in words:
                t = (line + " " + w_).strip()
                if d.textlength(t, font=F(BOLD, 50)) > cw - 170 and line: d.text((x + 82, yy), line, font=F(BOLD, 50), fill=INK); line, yy = w_, yy + 60
                else: line = t
            d.text((x + 82, yy), line, font=F(BOLD, 50), fill=INK)
            y += 290
    save(im, "h-plan.png")

for f in (contact, support, ads, rating, roadmap): f()

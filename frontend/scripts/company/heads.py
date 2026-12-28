"""The picture at the head of each company page, all on the About page's dark desk and under its light (desk.py's):
contact   an envelope with a red seal, the three desks' cards, a pen
ads       a page with its ad units as plates in their slots, and a phone with the sticky unit
rating    the scale as a ruler from 1 to 10, the red score discs on it and beside it
roadmap   the year's plan on one sheet, a pin on what is being built, a pencil
support   a supporter's card and the three tiers' badges
The objects stand on the right; the left half of the frame is empty desk for the page's title. heads_out.py darkens that half and saves the pictures. Printed surfaces: heads_tex.py.
blender -b --factory-startup --python heads.py -- <out.png> <contact|ads|rating|roadmap|support> [test]"""
import pathlib, sys
SRC = (pathlib.Path(__file__).parent / "desk.py").read_text(encoding="utf-8").split("# ---------------- News ----------------")[0]
exec(SRC, globals())   # the helpers, the render settings and desk()

W, H = (1200, 450) if TEST else (2400, 900)
S.render.resolution_x, S.render.resolution_y = W, H

def wide(aim=(-1.5, 0.0, 0.1), el=50, dist=10.5, lens=60):
    camera(aim, 0, el, dist, lens=lens, fstop=6.3)

def ball(name, r, loc, m, parent=None):
    bpy.ops.mesh.primitive_uv_sphere_add(radius=r, location=loc, segments=48, ring_count=24); o = bpy.context.object; o.name = name
    o.data.materials.append(m); o.parent = parent
    for p in o.data.polygons: p.use_smooth = True
    return o

def card(name, file, loc, rz, w=1.2, d=0.76):
    g = group(name, loc, (0, 0, rz))
    box(name + "-b", (w, d, 0.012), (0, 0, 0), mat(name + "-e", "#14121A", 0.4), bevel=0.004, parent=g)
    sheet(name + "-f", w - 0.004, d - 0.004, printed(name + "-p", file, 0.42, coat=0.25), parent=g, loc=(0, 0, 0.0066))
    return g

def badge(name, file, r, loc, rim):
    g = group(name, loc)
    cyl(name + "-b", r, 0.05, (0, 0, 0.025), rim, bevel=0.012, parent=g)
    disc(name + "-f", r * 0.9, printed(name + "-p", file, 0.2, coat=0.9), (0, 0, 0.0512), parent=g)
    torus(name + "-r", r * 0.93, r * 0.055, (0, 0, 0.05), rim, parent=g)
    return g

# ---------------- Contact ----------------
def contact():
    env = group("env", (-0.32, 0.34, 0), (0, 0, 7))
    box("env-b", (2.0, 1.34, 0.02), (0, 0, 0.01), mat("env", "#E2DDD2", 0.8), bevel=0.006, parent=env)
    sheet("env-f", 1.99, 1.33, printed("env-p", "h-env.png", 0.8), parent=env, loc=(0, 0, 0.0206))
    enamel = mat("enamel", RED, 0.22, coat=0.9)
    cyl("seal", 0.17, 0.036, (0, -0.08, 0.039), enamel, bevel=0.012, parent=env)
    disc("seal-f", 0.153, printed("seal-p", "h-seal.png", 0.22, coat=0.9), (0, -0.08, 0.0575), parent=env)
    # the three cards as steps, so each one's label stays in view
    for k, f in enumerate(("h-card-ed.png", "h-card-pa.png", "h-card-su.png")):
        card("card%d" % k, f, (0.02 + k * 0.33, -0.08 - k * 0.24, 0.03 + k * 0.015), -5 + k * 1.5)
    pen = group("pen", (-0.84, -0.70, 0.044), (0, 0, 15))
    black = mat("pen", "#0E0D12", 0.25, coat=0.6); steel = mat("steel", "#C9CCD2", 0.25, metal=1.0)
    cyl("pen-b", 0.042, 1.1, (0, 0, 0), black, rot=(0, 90, 0), parent=pen, verts=48)
    cyl("pen-r", 0.0436, 0.05, (0.36, 0, 0), mat("pen-red", RED, 0.3, coat=0.6), rot=(0, 90, 0), parent=pen, verts=48)
    cyl("pen-t", 0.042, 0.16, (-0.63, 0, 0), steel, rot=(0, -90, 0), parent=pen, verts=48, r2=0.008)
    box("pen-c", (0.42, 0.016, 0.01), (0.30, 0, 0.047), steel, bevel=0.003, parent=pen)
    wide()

# ---------------- Advertise ----------------
def ads():
    g = group("page", (-0.27, 0.08, 0), (0, 0, -7))
    PW, PD, K = 1.95, 1.521, 1.95 / 2000
    box("page-b", (PW, PD, 0.016), (0, 0, 0.008), mat("pg", "#1E1C26", 0.5), bevel=0.004, parent=g)
    sheet("page-f", PW - 0.01, PD - 0.01, printed("page-p", "h-page.png", 0.5), parent=g, loc=(0, 0, 0.0166))
    white = mat("plate", "#ECEAE4", 0.35, coat=0.3); red = mat("plate-red", RED, 0.3, coat=0.5)
    def plate(name, file, w, d, px, py, base, parent, z=0.0166):
        x, y = (px - 1000) * K, (780 - py) * K
        box(name, (w, d, 0.03), (x, y, z + 0.015), base, bevel=0.006, parent=parent)
        sheet(name + "-f", w - 0.014, d - 0.014, printed(name + "-p", file, 0.35, coat=0.3), parent=parent, loc=(x, y, z + 0.0306))
    U = 1.8 / 970   # one pixel of an ad unit, in scene units
    plate("bb", "h-ad-bb.png", 970 * U, 250 * U, 1000, 378, red, g)
    plate("lb", "h-ad-lb.png", 728 * U, 90 * U, 680, 1270, white, g)
    plate("mr", "h-ad-mr.png", 300 * U, 250 * U, 1655, 900, white, g)
    ph = group("phone", (1.04, -0.36, 0), (0, 0, 9))
    box("ph-b", (0.5, 1.03, 0.036), (0, 0, 0.018), mat("ph", "#0B0A0F", 0.22, coat=0.6), bevel=0.016, parent=ph)
    sheet("ph-f", 0.45, 0.924, printed("ph-p", "h-phone.png", 0.3, coat=0.4, glow=0.0), parent=ph, loc=(0, 0, 0.0366))
    w = 0.43; d = w * 50 / 320
    box("ms", (w, d, 0.016), (0, -0.462 + d / 2 + 0.012, 0.045), white, bevel=0.004, parent=ph)
    sheet("ms-f", w - 0.008, d - 0.008, printed("ms-p", "h-ad-ms.png", 0.35, coat=0.3), parent=ph, loc=(0, -0.462 + d / 2 + 0.012, 0.0534))
    wide()

# ---------------- Rating system ----------------
def rating():
    r = group("ruler", (-0.05, 0.12, 0), (0, 0, -10))
    RW, RD = 2.55, 0.34
    box("ruler-b", (RW, RD, 0.03), (0, 0, 0.015), mat("ruler", "#18161E", 0.3, metal=0.5), bevel=0.006, parent=r)
    sheet("ruler-f", RW - 0.01, RD - 0.01, printed("ruler-p", "h-ruler.png", 0.32, coat=0.25), parent=r, loc=(0, 0, 0.0306))
    enamel = mat("enamel", RED, 0.2, coat=0.9)
    def score(n, rad, loc, parent=None):
        cyl("s" + n, rad, 0.06, (loc[0], loc[1], loc[2] + 0.03), enamel, bevel=0.014, parent=parent)
        disc("s" + n + "-f", rad * 0.935, printed("s" + n + "-p", "h-score-%s.png" % n, 0.2, coat=0.9), (loc[0], loc[1], loc[2] + 0.0606), parent=parent)
    score("10", 0.37, ((2950 / 3300 - 0.5) * (RW - 0.01), 0.02, 0.03), parent=r)
    score("8", 0.27, (0.02, -0.66, 0))
    score("6", 0.21, (-0.66, -0.50, 0))
    wide()

# ---------------- Roadmap ----------------
def roadmap():
    PW, PD = 2.6, 2.6 * 1640 / 3200
    p = group("plan", (0.02, 0.06, 0), (0, 0, -5))
    zf = lambda x, y: 0.5 * max(0.0, x / PW + y / PD - 0.66) ** 2
    sheet("plan", PW, PD, printed("plan-p", "h-plan.png", 0.86), nx=48, ny=28, zf=zf, thick=0.004, parent=p, loc=(0, 0, 0.004))
    # a pin on the corner of the one feature that is in progress
    px, py = (780 / 3200 - 0.5) * PW, (0.5 - 585 / 1640) * PD
    steel = mat("steel", "#C9CCD2", 0.25, metal=1.0)
    pin = group("pin", (px, py, 0.004), (10, 14, 0)); pin.parent = p
    cyl("pin-n", 0.006, 0.13, (0, 0, 0.06), steel, parent=pin, verts=16)
    ball("pin-h", 0.056, (0, 0, 0.15), mat("pin", RED, 0.25, coat=0.8), parent=pin)
    pc = group("pencil", (0.62, -0.72, 0.04), (0, 0, 24))
    cyl("pc-b", 0.04, 1.15, (0, 0, 0), mat("pc", RED, 0.4, coat=0.3), rot=(0, 90, 0), parent=pc, verts=6)
    cyl("pc-w", 0.04, 0.13, (-0.64, 0, 0), mat("wood", "#D9B88F", 0.7), rot=(0, -90, 0), parent=pc, verts=24, r2=0.012)
    cyl("pc-g", 0.012, 0.04, (-0.72, 0, 0), mat("graphite", "#1B1B1F", 0.4), rot=(0, -90, 0), parent=pc, verts=16, r2=0.002)
    cyl("pc-m", 0.041, 0.07, (0.60, 0, 0), mat("ferrule", "#C9CCD2", 0.3, metal=1.0), rot=(0, 90, 0), parent=pc, verts=24)
    wide()

# ---------------- Support ----------------
def support():
    card("tier", "h-tier.png", (-0.12, 0.2, 0.008), -9, w=1.75, d=1.108)
    brass = mat("brass", "#C9A45C", 0.28, metal=1.0)
    badge("b1", "h-badge-1.png", 0.24, (-0.5, -0.66, 0), brass)
    badge("b2", "h-badge-2.png", 0.29, (0.17, -0.74, 0), brass)
    badge("b3", "h-badge-3.png", 0.34, (0.94, -0.62, 0), brass)
    wide()

desk()
{"contact": contact, "ads": ads, "rating": rating, "roadmap": roadmap, "support": support}[SHOT]()
bpy.ops.render.render(write_still=True)
print("RENDERED", SHOT, OUT)

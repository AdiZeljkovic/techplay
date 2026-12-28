"""The four pictures of "What we cover" on the About page, one per desk, all on the same dark desk under the same light:
news     a folded newspaper with the site's own front page, and a red pencil
reviews  a game in its case with the red score disc on it, a second case under it
hardware a graphics card with three fans, two memory sticks beside it
guides   a folded map with a walked route and a pin at its start, and a compass
Printed surfaces come from desk_tex.py. Runs inside Blender:
blender -b --factory-startup --python desk.py -- <out.png> <news|reviews|hardware|guides> [test]"""
import bpy, bmesh, json, math, pathlib, sys
from mathutils import Vector

OUT, SHOT = sys.argv[sys.argv.index("--") + 1:][:2]
HERE = pathlib.Path(__file__).parent
TEX = HERE / "tex"
S = bpy.context.scene
for o in list(bpy.data.objects): bpy.data.objects.remove(o)
R = math.radians
TEST = "test" in sys.argv

S.render.engine = "CYCLES"
pr = bpy.context.preferences.addons["cycles"].preferences; pr.compute_device_type = "OPTIX"; pr.get_devices()
for d in pr.devices: d.use = d.type == "OPTIX"
S.cycles.device = "GPU"; S.cycles.samples = 40 if TEST else 360; S.cycles.use_denoising = True
S.cycles.max_bounces = 8; S.cycles.glossy_bounces = 6; S.cycles.transmission_bounces = 8
S.view_settings.view_transform = "Standard"; S.view_settings.look = "None"
S.render.image_settings.file_format = "PNG"; S.render.image_settings.color_depth = "16"; S.render.filepath = OUT
W, H = (900, 555) if TEST else (1800, 1110)
S.render.resolution_x, S.render.resolution_y, S.render.resolution_percentage = W, H, 100

def lin(hexs):
    c = [int(hexs[i:i + 2], 16) / 255 for i in (1, 3, 5)]
    return [v / 12.92 if v <= 0.04045 else ((v + 0.055) / 1.055) ** 2.4 for v in c] + [1]

def mat(name, base, rough, metal=0.0, coat=0.0, spec=0.5, glow=0.0):
    m = bpy.data.materials.new(name); m.use_nodes = True; b = m.node_tree.nodes["Principled BSDF"]
    col = base if len(base) == 4 else lin(base)
    b.inputs["Base Color"].default_value = col; b.inputs["Roughness"].default_value = rough; b.inputs["Metallic"].default_value = metal
    for k, v in (("Coat Weight", coat), ("Coat Roughness", 0.06), ("Specular IOR Level", spec)):
        if k in b.inputs: b.inputs[k].default_value = v
    if glow:
        b.inputs["Emission Color"].default_value = col; b.inputs["Emission Strength"].default_value = glow
    return m

def printed(name, file, rough=0.7, coat=0.0, under=None, glow=0.0):
    """a printed surface; with `under`, the picture's own transparency lets that colour show through (a logo on plastic)"""
    m = mat(name, "#FFFFFF", rough, coat=coat); nt = m.node_tree; b = nt.nodes["Principled BSDF"]
    t = nt.nodes.new("ShaderNodeTexImage"); t.image = bpy.data.images.load(str(TEX / file) if (TEX / file).exists() else file); t.extension = "EXTEND"
    if under is None: nt.links.new(t.outputs["Color"], b.inputs["Base Color"])
    else:
        mix = nt.nodes.new("ShaderNodeMixRGB"); mix.inputs[1].default_value = lin(under)
        nt.links.new(t.outputs["Alpha"], mix.inputs[0]); nt.links.new(t.outputs["Color"], mix.inputs[2]); nt.links.new(mix.outputs[0], b.inputs["Base Color"])
        if glow:
            em = nt.nodes.new("ShaderNodeMath"); em.operation = "MULTIPLY"; em.inputs[1].default_value = glow
            nt.links.new(t.outputs["Alpha"], em.inputs[0]); nt.links.new(t.outputs["Color"], b.inputs["Emission Color"]); nt.links.new(em.outputs[0], b.inputs["Emission Strength"])
    return m

def add(o): S.collection.objects.link(o); return o

def finish(o, bevel=0.0, seg=3):
    for p in o.data.polygons: p.use_smooth = True
    if bevel:
        bv = o.modifiers.new("bevel", "BEVEL"); bv.width = bevel; bv.segments = seg; bv.limit_method = "ANGLE"; bv.angle_limit = R(40)
    o.modifiers.new("wn", "WEIGHTED_NORMAL").keep_sharp = True
    return o

def group(name, loc=(0, 0, 0), rot=(0, 0, 0)):
    e = add(bpy.data.objects.new(name, None)); e.location = loc; e.rotation_euler = tuple(R(a) for a in rot); return e

def box(name, size, loc, m, bevel=0.0, rot=(0, 0, 0), parent=None, done=True):
    bpy.ops.mesh.primitive_cube_add(size=1, location=loc, rotation=tuple(R(a) for a in rot)); o = bpy.context.object; o.name = name
    o.scale = size; bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    o.data.materials.append(m); o.parent = parent
    return finish(o, bevel) if done else o

def cyl(name, r, h, loc, m, bevel=0.0, verts=96, rot=(0, 0, 0), parent=None, r2=None):
    if r2 is None: bpy.ops.mesh.primitive_cylinder_add(vertices=verts, radius=r, depth=h, location=loc, rotation=tuple(R(a) for a in rot))
    else: bpy.ops.mesh.primitive_cone_add(vertices=verts, radius1=r, radius2=r2, depth=h, location=loc, rotation=tuple(R(a) for a in rot))
    o = bpy.context.object; o.name = name; o.data.materials.append(m); o.parent = parent
    return finish(o, bevel)

def torus(name, major, minor, loc, m, parent=None, rot=(0, 0, 0)):
    bpy.ops.mesh.primitive_torus_add(major_radius=major, minor_radius=minor, major_segments=128, minor_segments=20, location=loc, rotation=tuple(R(a) for a in rot))
    o = bpy.context.object; o.name = name; o.data.materials.append(m); o.parent = parent
    for p in o.data.polygons: p.use_smooth = True
    return o

def sheet(name, w, d, m, nx=2, ny=2, zf=None, thick=0.0, parent=None, loc=(0, 0, 0), rot=(0, 0, 0)):
    """a sheet in the ground plane with its picture upright as seen from the front; zf(x, y) lifts it"""
    bm = bmesh.new(); uvl = bm.loops.layers.uv.new("uv")
    P = lambda i, j: ((i / nx - .5) * w, (j / ny - .5) * d)
    vs = [[bm.verts.new((*P(i, j), zf(*P(i, j)) if zf else 0.0)) for i in range(nx + 1)] for j in range(ny + 1)]
    for j in range(ny):
        for i in range(nx):
            f = bm.faces.new((vs[j][i], vs[j][i + 1], vs[j + 1][i + 1], vs[j + 1][i]))
            for l, (a, b) in zip(f.loops, ((i, j), (i + 1, j), (i + 1, j + 1), (i, j + 1))): l[uvl].uv = (a / nx, b / ny)
    me = bpy.data.meshes.new(name); bm.to_mesh(me); bm.free()
    for p in me.polygons: p.use_smooth = True
    o = add(bpy.data.objects.new(name, me)); o.data.materials.append(m); o.location = loc; o.rotation_euler = tuple(R(a) for a in rot); o.parent = parent
    if thick:
        sd = o.modifiers.new("thick", "SOLIDIFY"); sd.thickness = thick; sd.offset = -1
    return o

def disc(name, r, m, loc, n=96, parent=None, rot=(0, 0, 0)):
    """a round label with its picture laid flat over it"""
    bm = bmesh.new(); uvl = bm.loops.layers.uv.new("uv"); c = bm.verts.new((0, 0, 0))
    ring = [bm.verts.new((r * math.cos(2 * math.pi * k / n), r * math.sin(2 * math.pi * k / n), 0)) for k in range(n)]
    for k in range(n):
        f = bm.faces.new((c, ring[k], ring[(k + 1) % n]))
        for l in f.loops: l[uvl].uv = (l.vert.co.x / (2 * r) + .5, l.vert.co.y / (2 * r) + .5)
    me = bpy.data.meshes.new(name); bm.to_mesh(me); bm.free()
    o = add(bpy.data.objects.new(name, me)); o.data.materials.append(m); o.location = loc; o.rotation_euler = tuple(R(a) for a in rot); o.parent = parent
    return o

def light(name, loc, aim, size, power, color=(1, 1, 1), spread=None, glossy=True):
    d = bpy.data.lights.new(name, "AREA"); d.shape = "RECTANGLE"; d.size, d.size_y = size; d.energy = power; d.color = color
    if spread: d.spread = R(spread)
    o = add(bpy.data.objects.new(name, d)); o.location = loc; o.visible_glossy = glossy
    o.rotation_euler = (Vector(aim) - Vector(loc)).to_track_quat("-Z", "Y").to_euler()
    return o

def camera(aim, az, el, dist, lens=72, fstop=2.0):
    cam = bpy.data.cameras.new("cam"); co = add(bpy.data.objects.new("cam", cam)); S.camera = co; cam.lens = lens
    co.location = Vector(aim) + dist * Vector((-math.sin(R(az)) * math.cos(R(el)), -math.cos(R(az)) * math.cos(R(el)), math.sin(R(el))))
    co.rotation_euler = (Vector(aim) - co.location).to_track_quat("-Z", "Y").to_euler()
    cam.dof.use_dof = True; cam.dof.aperture_fstop = fstop; cam.dof.focus_distance = dist

# ---- the desk: one dark surface with a fine grain, and the same three lights for every picture ----
def desk():
    bpy.ops.mesh.primitive_plane_add(size=90, location=(0, 0, 0)); o = bpy.context.object
    m = mat("desk", (0.0072, 0.0066, 0.009, 1), 0.46); nt = m.node_tree; b = nt.nodes["Principled BSDF"]
    tc = nt.nodes.new("ShaderNodeTexCoord"); n = nt.nodes.new("ShaderNodeTexNoise"); n.inputs["Scale"].default_value = 150; n.inputs["Detail"].default_value = 9
    bp = nt.nodes.new("ShaderNodeBump"); bp.inputs["Strength"].default_value = 0.06; bp.inputs["Distance"].default_value = 0.01
    nt.links.new(tc.outputs["Object"], n.inputs["Vector"]); nt.links.new(n.outputs["Fac"], bp.inputs["Height"]); nt.links.new(bp.outputs["Normal"], b.inputs["Normal"])
    o.data.materials.append(m)
    S.world = bpy.data.worlds.new("w"); S.world.use_nodes = True
    S.world.node_tree.nodes["Background"].inputs[0].default_value = (0.004, 0.0035, 0.006, 1)
    aim = (0, 0, 0.1)
    light("key", (-5.2, 3.4, 7.6), aim, (4.6, 4.6), 250, (1.0, 0.97, 0.94), spread=95)
    light("rim", (5.6, 6.4, 2.6), aim, (8.0, 1.0), 85, (1.0, 0.92, 0.9), spread=90)
    light("fill", (3.6, -7.5, 5.0), aim, (6.0, 6.0), 34, glossy=False)

RED = "#D0122F"

# ---------------- News ----------------
def news():
    paper = mat("paper", "#D6D1C6", 0.86)
    under = group("under", (0.34, 0.27, 0), (0, 0, 5.5))
    box("pages2", (2.86, 2.0, 0.046), (0, 0, 0.023), paper, bevel=0.016, parent=under)
    top = group("top", (-0.06, -0.04, 0.047), (0, 0, -7))
    box("pages", (2.86, 2.0, 0.05), (0, 0, 0.025), paper, bevel=0.018, parent=top)
    def lift(x, y):
        t = min(1.0, max(0.0, (x / 1.43 + y / 1.0 - 1.18) / 0.82))
        return 0.006 * math.sin(x * 2.3 + 0.5) * math.cos(y * 1.9) + 0.17 * t * t
    sheet("front", 2.86, 2.0, printed("front", "desk-news.png", 0.84), nx=72, ny=50, zf=lift, thick=0.004, parent=top, loc=(0, 0, 0.056))
    # a red pencil across the lower right of the page
    pz = 0.047 + 0.058 + 0.041
    pen = group("pencil", (0.92, -0.74, pz), (0, 0, 24))
    lac = mat("lacquer", RED, 0.28, coat=0.6)
    cyl("shaft", 0.042, 1.24, (0, 0, 0), lac, verts=6, rot=(0, 90, 0), parent=pen)
    cyl("wood", 0.042, 0.13, (0.685, 0, 0), mat("wood", "#C8A878", 0.7), verts=32, rot=(0, 90, 0), parent=pen, r2=0.013)
    cyl("lead", 0.013, 0.04, (0.770, 0, 0), mat("lead", "#1B1A1F", 0.4), verts=24, rot=(0, 90, 0), parent=pen, r2=0.001)
    cyl("ferrule", 0.045, 0.1, (-0.67, 0, 0), mat("ferrule", "#B9B9C2", 0.3, metal=1.0), verts=48, rot=(0, 90, 0), parent=pen)
    cyl("rubber", 0.042, 0.09, (-0.765, 0, 0), mat("rubber", "#1E1C24", 0.8), verts=48, rot=(0, 90, 0), parent=pen, bevel=0.01)
    camera((0.06, 0.05, 0.1), -4, 56, 6.5)

# ---------------- Reviews ----------------
def reviews():
    plastic = mat("case", "#100F15", 0.2, coat=0.7)
    CW, CD, CH = 1.44, 1.98, 0.15; IW, ID = 1.34, 1.715
    under = group("under", (0.62, 0.13, 0), (0, 0, 13))
    box("case2", (CW, CD, CH), (0, 0, CH / 2), plastic, bevel=0.03, parent=under)
    sheet("cover2", IW, ID, printed("cover2", "desk-case2.png", 0.22, coat=1.0), parent=under, loc=(0.02, 0, CH + 0.0012))
    # the top case leans: its left edge on the desk, its body on the case under it
    tilt = 10.4
    top = group("top", (-0.30, -0.06, 0.212), (0, -tilt, -6))
    box("case", (CW, CD, CH), (0, 0, 0), plastic, bevel=0.03, parent=top)
    sheet("cover", IW, ID, printed("cover", "desk-case.png", 0.34, coat=0.35), parent=top, loc=(0.02, 0, CH / 2 + 0.0012))
    # the score: the site's red disc with a white number, as an enamel disc lying on the case
    enamel = mat("enamel", RED, 0.2, coat=0.9)
    cyl("score", 0.33, 0.06, (0.41, -0.58, CH / 2 + 0.03), enamel, bevel=0.014, parent=top)
    disc("score-face", 0.308, printed("score-face", "desk-score.png", 0.2, coat=0.9), (0.41, -0.58, CH / 2 + 0.0606), parent=top)
    camera((0.1, 0.0, 0.14), 2, 55, 6.3)

# ---------------- Hardware ----------------
def fan(parent, x, z0, blade, hub, red):
    bm = bmesh.new(); N, seg = 9, 7
    for i in range(N):
        a = 2 * math.pi * i / N
        inner = [(0.17 * math.cos(a + 0.50 * t / seg), 0.17 * math.sin(a + 0.50 * t / seg), z0 + 0.105 - 0.085 * t / seg) for t in range(seg + 1)]
        outer = [(0.50 * math.cos(a + 0.62 + 0.52 * t / seg), 0.50 * math.sin(a + 0.62 + 0.52 * t / seg), z0 + 0.105 - 0.085 * t / seg) for t in range(seg + 1)]
        vi = [bm.verts.new(p) for p in inner]; vo = [bm.verts.new(p) for p in outer]
        for t in range(seg): bm.faces.new((vi[t], vi[t + 1], vo[t + 1], vo[t]))
    me = bpy.data.meshes.new("blades"); bm.to_mesh(me); bm.free()
    for p in me.polygons: p.use_smooth = True
    o = add(bpy.data.objects.new("blades", me)); o.data.materials.append(blade); o.location = (x, 0, 0); o.parent = parent
    sd = o.modifiers.new("thick", "SOLIDIFY"); sd.thickness = 0.012
    cyl("hub", 0.185, 0.13, (x, 0, z0 + 0.065), hub, bevel=0.012, parent=parent)
    cyl("cap", 0.12, 0.006, (x, 0, z0 + 0.133), red, parent=parent)

def hardware():
    g = group("card", (-0.12, 0.2, 0), (0, 0, 8))
    shroud = mat("shroud", "#0C0B10", 0.4, coat=0.2); blade = mat("blade", "#17161D", 0.28, coat=0.3)
    steel = mat("steel", "#9C9CA6", 0.32, metal=1.0); gun = mat("gun", "#4A4A55", 0.3, metal=1.0)
    red = mat("red", RED, 0.25, coat=0.6); gold = mat("gold", "#C79A2B", 0.3, metal=1.0)
    BW, BD, Z0, Z1 = 3.14, 1.38, 0.06, 0.50
    body = box("body", (BW, BD, Z1 - Z0), (0, 0, (Z0 + Z1) / 2), shroud, parent=g, done=False)
    XS = (-1.03, 0.0, 1.03)
    for i, x in enumerate(XS):
        c = cyl("cut%d" % i, 0.565, 0.34, (x, 0, Z1), shroud, parent=g); c.hide_render = True; c.hide_viewport = True
        b = body.modifiers.new("well%d" % i, "BOOLEAN"); b.operation = "DIFFERENCE"; b.object = c; b.solver = "EXACT"
    finish(body, 0.03)
    for x in XS:
        fan(g, x, Z1 - 0.17, blade, shroud, red)
        torus("bezel", 0.578, 0.013, (x, 0, Z1 + 0.002), gun, parent=g)
    # a thin lit line along the near edge, the bracket at the left end, the board and its gold contacts
    box("line", (BW - 0.3, 0.026, 0.012), (0, -BD / 2 + 0.06, Z1 + 0.004), mat("lit", RED, 0.3, glow=1.6), parent=g)
    box("bracket", (0.026, BD + 0.16, 0.56), (-BW / 2 - 0.02, 0, 0.28), steel, bevel=0.006, parent=g)
    board = mat("board", "#0A100D", 0.45)
    box("board", (BW - 0.08, BD + 0.04, 0.03), (0.02, 0, Z0 - 0.015), board, parent=g)
    box("tab", (1.5, 0.17, 0.03), (-0.42, -BD / 2 - 0.1, Z0 - 0.015), board, parent=g)
    box("pins", (1.42, 0.1, 0.008), (-0.42, -BD / 2 - 0.125, Z0 + 0.003), gold, parent=g)
    lg = str(HERE.parent.parent / "public" / "brand" / "logo.png")
    sheet("name", 0.98, 0.98 * 135 / 800, printed("name", lg, 0.4, under="#0C0B10", glow=1.5), parent=g, loc=(0.0, -BD / 2 - 0.0015, (Z0 + Z1) / 2 + 0.02), rot=(90, 0, 0))
    # two memory sticks in front of it
    for k, (px, py, rz) in enumerate(((1.12, -1.3, -11), (0.84, -1.7, -19))):
        s = group("stick%d" % k, (px, py, 0), (0, 0, rz))
        box("pcb", (1.36, 0.31, 0.02), (0, 0, 0.012), board, parent=s)
        box("spreader", (1.3, 0.235, 0.05), (0, 0.03, 0.046), mat("spreader%d" % k, "#15141B", 0.32, metal=0.6), bevel=0.01, parent=s)
        box("stripe", (1.3, 0.03, 0.052), (0, 0.105, 0.047), red, parent=s)
        box("contacts", (1.22, 0.04, 0.006), (0, -0.125, 0.024), gold, parent=s)
    camera((0.06, -0.46, 0.2), 3, 50, 7.5)

# ---------------- Guides ----------------
def guides():
    info = json.loads((TEX / "desk-map.json").read_text())
    MW, MD = 3.3, 2.25
    g = group("map", (0.06, 0.1, 0), (0, 0, 5))
    def fold(x, y):
        t = min(1.0, max(0.0, (-x / (MW / 2) + y / (MD / 2) - 1.2) / 0.8))
        return 0.004 + 0.05 * abs(math.sin(math.pi * 3 * (x / MW + 0.5))) ** 0.85 + 0.15 * t * t
    sheet("map", MW, MD, printed("map", "desk-map.png", 0.84), nx=120, ny=60, zf=fold, thick=0.004, parent=g)
    at = lambda uv: ((uv[0] - .5) * MW, (.5 - uv[1]) * MD)
    # a pin where the route starts
    x, y = at(info["start"]); z = fold(x, y)
    pin = group("pin", (x, y, z), (9, -11, 0)); pin.parent = g
    cyl("needle", 0.008, 0.3, (0, 0, 0.15), mat("needle", "#C4C4CC", 0.25, metal=1.0), verts=16, parent=pin)
    bpy.ops.mesh.primitive_uv_sphere_add(radius=0.075, segments=48, ring_count=24, location=(0, 0, 0.33)); h = bpy.context.object
    for p in h.data.polygons: p.use_smooth = True
    h.data.materials.append(mat("pinhead", RED, 0.16, coat=1.0)); h.parent = pin
    # the compass on the map's lower left
    cx, cy = 1.04, -0.9
    c = group("compass", (cx, cy, fold(cx, cy) + 0.004), (0, 0, -78)); c.parent = g
    brass = mat("brass", "#9A7430", 0.27, metal=1.0)
    cyl("body", 0.44, 0.1, (0, 0, 0.05), brass, bevel=0.018, parent=c)
    torus("rim", 0.405, 0.036, (0, 0, 0.1), brass, parent=c)
    disc("dial", 0.375, printed("dial", "desk-dial.png", 0.6), (0, 0, 0.1015), parent=c)
    glass = mat("glass", "#FFFFFF", 0.0); gb = glass.node_tree.nodes["Principled BSDF"]
    gb.inputs["Transmission Weight"].default_value = 1.0; gb.inputs["IOR"].default_value = 1.45
    cyl("glass", 0.378, 0.014, (0, 0, 0.126), glass, parent=c)
    torus("loop", 0.075, 0.016, (0, 0.5, 0.06), brass, parent=c)
    camera((0.02, -0.06, 0.08), -3, 54, 7.3)

desk()
{"news": news, "reviews": reviews, "hardware": hardware, "guides": guides}[SHOT]()
bpy.ops.render.render(write_still=True)
print("RENDERED", SHOT, OUT)

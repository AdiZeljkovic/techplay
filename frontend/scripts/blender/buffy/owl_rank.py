"""One rank, drawn with its Meshy owl. Same framing, camera and light for all twenty; the era's colour is the rim light,
as the voxel set carried it on the badge. Modes: still (one frame, large), bust (head and shoulders for 24 to 44 px), idle (a 32-frame loop at 16 fps: a slow sway and a breath), reveal (31 frames: the owl spins in,
lands on frame 17 with a flash of its era's colour, then settles; it rests on the last frame).
Usage: blender -b --factory-startup --python owl_rank.py -- <in.glb> <slug> <era_hex> <out_dir> <still|idle|reveal> [res]"""
import bpy, math, os, sys
from mathutils import Vector

a = sys.argv[sys.argv.index("--") + 1:]
SRC, SLUG, ERA, OUT, MODE = a[0], a[1], a[2], a[3], a[4]; RES = int(a[5]) if len(a) > 5 else (768 if MODE == "still" else 384 if MODE == "bust" else 280)
os.makedirs(OUT, exist_ok=True)
bpy.ops.wm.read_factory_settings(use_empty=True)
S = bpy.context.scene; C = bpy.context.collection
S.render.engine = "CYCLES"
pr = bpy.context.preferences.addons["cycles"].preferences; pr.compute_device_type = "OPTIX"; pr.get_devices()
for d in pr.devices: d.use = d.type == "OPTIX"
S.cycles.device = "GPU"; S.cycles.samples = 160 if MODE in ("still", "bust") else 48; S.cycles.use_denoising = True
S.render.film_transparent = True; S.render.resolution_x = S.render.resolution_y = RES
S.view_settings.view_transform = "Standard"
w = bpy.data.worlds.new("w"); S.world = w; w.use_nodes = True
w.node_tree.nodes["Background"].inputs["Color"].default_value = (.5, .48, .52, 1); w.node_tree.nodes["Background"].inputs["Strength"].default_value = .45

def lin(h):
    h = h.lstrip("#"); c = [int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)]
    return tuple(x / 12.92 if x <= .04045 else ((x + .055) / 1.055) ** 2.4 for x in c)
ERA_C = lin(ERA)

# ---- the owl, normalised: 2 units tall, feet on the floor at the origin, parented to one rig empty
bpy.ops.import_scene.gltf(filepath=SRC)
meshes = [o for o in S.objects if o.type == "MESH"]
lo, hi = Vector((1e9,) * 3), Vector((-1e9,) * 3)
for o in meshes:
    for c in o.bound_box:
        q = o.matrix_world @ Vector(c); lo = Vector(map(min, lo, q)); hi = Vector(map(max, hi, q))
k = 2.0 / (hi.z - lo.z); base = Vector(((lo.x + hi.x) / 2, (lo.y + hi.y) / 2, lo.z))
rig = bpy.data.objects.new("rig", None); C.objects.link(rig)
for o in [o for o in S.objects if o.parent is None and o is not rig and o.type in ("MESH", "EMPTY")]:
    o.parent = rig
rig.scale = (k, k, k); rig.location = -base * k
bpy.context.view_layer.update()
pivot = bpy.data.objects.new("pivot", None); C.objects.link(pivot); rig.parent = pivot
W = max(hi.x - lo.x, hi.y - lo.y) * k

# ---- light: warm key, cool fill, the era's colour from behind
def light(name, loc, energy, size, color):
    d = bpy.data.lights.new(name, "AREA"); d.energy = energy; d.size = size; d.color = color
    o = bpy.data.objects.new(name, d); C.objects.link(o); o.location = loc
    o.rotation_euler = (Vector((0, 0, 1.0)) - o.location).to_track_quat("-Z", "Y").to_euler(); return d
light("key", (-2.6, -4.2, 3.6), 900, 3.2, (1, .96, .9))
light("fill", (3.4, -3.0, 1.2), 260, 4.0, (.82, .88, 1))
rim = light("rim", (.6, 3.8, 2.8), 1500, 2.4, ERA_C)
rim2 = light("rim2", (-2.8, 2.6, 1.0), 600, 2.0, ERA_C)

# No floor: a shadow catcher also caught the soft light across the whole plane and showed as a dark square on light backgrounds.
# The site grounds each owl with its own drop shadow.

# ---- camera: a touch above and to the side, the whole owl with room for what it holds
cd = bpy.data.cameras.new("cam"); cd.lens = 80; cam = bpy.data.objects.new("cam", cd); C.objects.link(cam); S.camera = cam
span = max(2.0, W) * 1.08; D = span / (2 * math.tan(cd.angle / 2)) * 1.06
r = math.radians(14); cam.location = (math.sin(r) * D, -math.cos(r) * D, 1.25)
cam.rotation_euler = (Vector((0, 0, .98)) - cam.location).to_track_quat("-Z", "Y").to_euler()

S.render.fps = 16
if MODE == "still":
    S.render.filepath = os.path.join(OUT, f"{SLUG}.png"); bpy.ops.render.render(write_still=True)
elif MODE == "bust":
    # the small-size badge: head, shoulders and what the owl holds, straight on, so 24 to 44 px still reads as this rank
    cd.lens = 80; span = 1.42; D = span / (2 * math.tan(cd.angle / 2))
    r = math.radians(8); cam.location = (math.sin(r) * D, -math.cos(r) * D, 1.5)
    cam.rotation_euler = (Vector((0, 0, 1.38)) - cam.location).to_track_quat("-Z", "Y").to_euler()
    S.render.filepath = os.path.join(OUT, f"{SLUG}-bust.png"); bpy.ops.render.render(write_still=True)
elif MODE == "idle":
    N = 32; S.frame_start, S.frame_end = 1, N
    for f in range(1, N + 1):
        t = (f - 1) / N
        pivot.rotation_euler = (0, 0, math.radians(9) * math.sin(2 * math.pi * t)); pivot.keyframe_insert("rotation_euler", frame=f)
        s = 1 + .012 * math.sin(4 * math.pi * t); pivot.scale = (s, s, 1 + .02 * math.sin(4 * math.pi * t)); pivot.keyframe_insert("scale", frame=f)
    S.render.filepath = os.path.join(OUT, f"{SLUG}_"); bpy.ops.render.render(animation=True)
else:
    N, LAND = 31, 17; S.frame_start, S.frame_end = 1, N
    def ease(x): x = min(1, max(0, x)); c = 1.4; return 1 + (c + 1) * (x - 1) ** 3 + c * (x - 1) ** 2  # out-back: overshoots, then settles
    for f in range(1, N + 1):
        x = (f - 1) / (LAND - 1)
        if f <= LAND:
            e = ease(x); s = .15 + .85 * e
            pivot.rotation_euler = (0, 0, math.radians(-540) * (1 - min(1, x) ** .6)); pivot.location = (0, 0, -.6 * (1 - e))
        else:
            y = (f - LAND) / (N - LAND); s = 1 + .04 * math.sin(math.pi * y) * (1 - y)
            pivot.rotation_euler = (0, 0, math.radians(6) * math.sin(math.pi * y) * (1 - y)); pivot.location = (0, 0, 0)
        pivot.scale = (s, s, s); pivot.keyframe_insert("rotation_euler", frame=f); pivot.keyframe_insert("scale", frame=f); pivot.keyframe_insert("location", frame=f)
        rim.energy = 1500 + 4200 * math.exp(-((f - LAND) / 2.2) ** 2); rim.keyframe_insert("energy", frame=f)
    S.render.filepath = os.path.join(OUT, f"{SLUG}_"); bpy.ops.render.render(animation=True)
print("RENDERED", SLUG, MODE)

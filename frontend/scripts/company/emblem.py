"""Renders the TechPlay mark as a lacquered sign standing on a dark studio floor. Runs inside Blender:
blender -b --factory-startup --python emblem.py -- <out.png> <wide|close|test>
The outline comes from mark.json (scripts/company/mark.py), so the sign is the logo itself, not a redrawing."""
import bpy, json, math, pathlib, sys
from mathutils import Vector

OUT, SHOT = sys.argv[sys.argv.index("--") + 1:][:2]
HERE = pathlib.Path(__file__).parent
M = json.loads((HERE / "mark.json").read_text(encoding="utf-8"))
S = bpy.context.scene
for o in list(bpy.data.objects): bpy.data.objects.remove(o)

S.render.engine = "CYCLES"
pr = bpy.context.preferences.addons["cycles"].preferences; pr.compute_device_type = "OPTIX"; pr.get_devices()
for d in pr.devices: d.use = d.type == "OPTIX"
S.cycles.device = "GPU"; S.cycles.samples = 48 if SHOT == "test" else 320; S.cycles.use_denoising = True
S.cycles.max_bounces = 8; S.cycles.glossy_bounces = 6
S.view_settings.view_transform = "Standard"; S.view_settings.look = "None"
S.render.image_settings.file_format = "PNG"; S.render.image_settings.color_depth = "16"; S.render.filepath = OUT
W, H = (2880, 1280) if SHOT != "close" else (2400, 1200)
if SHOT == "test": W, H = W // 3, H // 3
S.render.resolution_x, S.render.resolution_y, S.render.resolution_percentage = W, H, 100

def lin(hexs):
    """sRGB hex to the linear values Blender wants"""
    c = [int(hexs[i:i + 2], 16) / 255 for i in (1, 3, 5)]
    return [v / 12.92 if v <= 0.04045 else ((v + 0.055) / 1.055) ** 2.4 for v in c] + [1]

def mat(name, base, rough, metal=0.0, coat=0.0, spec=0.5):
    m = bpy.data.materials.new(name); m.use_nodes = True; b = m.node_tree.nodes["Principled BSDF"]
    b.inputs["Base Color"].default_value = base; b.inputs["Roughness"].default_value = rough; b.inputs["Metallic"].default_value = metal
    for k, v in (("Coat Weight", coat), ("Coat Roughness", 0.04), ("Specular IOR Level", spec)):
        if k in b.inputs: b.inputs[k].default_value = v
    return m

# the sign: the logo's outline, 4 units wide, extruded and rounded at the edges
K = 4.0 / M["w"]; DEPTH, BEVEL = 0.36, 0.045
cu = bpy.data.curves.new("mark", "CURVE"); cu.dimensions = "2D"; cu.fill_mode = "BOTH"
cu.extrude = DEPTH / 2 - BEVEL; cu.bevel_depth = BEVEL; cu.bevel_resolution = 6; cu.offset = -BEVEL
for shape in M["shapes"]:
    sp = cu.splines.new("POLY"); sp.points.add(len(shape) - 1); sp.use_cyclic_u = True
    for p, (x, y) in zip(sp.points, shape): p.co = ((x - M["w"] / 2) * K, (M["h"] - y) * K, 0, 1)
sign = bpy.data.objects.new("sign", cu); S.collection.objects.link(sign)
sign.rotation_euler = (math.radians(90), 0, math.radians(-24)); sign.location = (0, 0, 0.004)
sign.data.materials.append(mat("lacquer", lin("#DC143C"), 0.26, metal=0.25, coat=1.0))

# the floor: dark and polished, so the sign stands on its own reflection
bpy.ops.mesh.primitive_plane_add(size=120, location=(0, 0, 0)); floor = bpy.context.object
floor.data.materials.append(mat("floor", (0.010, 0.009, 0.014, 1), 0.16, spec=1.0))
S.world = bpy.data.worlds.new("w"); S.world.use_nodes = True
S.world.node_tree.nodes["Background"].inputs[0].default_value = (0.0035, 0.003, 0.005, 1)

def light(name, loc, aim, size, power, color=(1, 1, 1)):
    d = bpy.data.lights.new(name, "AREA"); d.shape = "RECTANGLE"; d.size, d.size_y = size; d.energy = power; d.color = color
    o = bpy.data.objects.new(name, d); S.collection.objects.link(o); o.location = loc
    o.rotation_euler = (Vector(aim) - Vector(loc)).to_track_quat("-Z", "Y").to_euler()
    return o

light("key", (-5.5, -7.5, 6.0), (0, 0, 1.6), (4.0, 2.0), 720, (1.0, 0.97, 0.95))
light("top", (0.5, -0.8, 6.5), (0, 0, 1.4), (7.0, 0.7), 300)
light("rim", (5.2, 4.2, 3.6), (0, 0, 1.5), (0.6, 5.0), 360, (1.0, 0.94, 0.93))
light("fill", (6.0, -8.0, 2.4), (0, 0, 1.4), (3.0, 3.0), 110).visible_glossy = False

cam = bpy.data.cameras.new("cam"); co = bpy.data.objects.new("cam", cam); S.collection.objects.link(co); S.camera = co
if SHOT == "close":
    cam.lens = 85; co.location = (-2.9, -5.6, 1.05); aim = (0.55, 0, 1.25)
    cam.dof.use_dof = True; cam.dof.focus_distance = 5.9; cam.dof.aperture_fstop = 2.2
else:
    cam.lens = 48; co.location = (-1.0, -13.5, 1.5); aim = (0.0, 0, 1.25); cam.shift_x = -0.225
co.rotation_euler = (Vector(aim) - co.location).to_track_quat("-Z", "Y").to_euler()

bpy.ops.render.render(write_still=True)
print("RENDERED", SHOT, OUT)

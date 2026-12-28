"""Renders one Meshy owl (GLB) from the front and from three quarters, same light and framing for every model, transparent background.
Usage: blender -b --factory-startup --python owl_shot.py -- <in.glb> <out_prefix> [size]"""
import bpy, math, sys
from mathutils import Vector

a = sys.argv[sys.argv.index("--") + 1:]; src, out = a[0], a[1]; SIZE = int(a[2]) if len(a) > 2 else 640
bpy.ops.wm.read_factory_settings(use_empty=True)
S = bpy.context.scene; C = bpy.context.collection
S.render.engine = "CYCLES"
pr = bpy.context.preferences.addons["cycles"].preferences; pr.compute_device_type = "OPTIX"; pr.get_devices()
for d in pr.devices: d.use = d.type == "OPTIX"
S.cycles.device = "GPU"; S.cycles.samples = 96; S.cycles.use_denoising = True
S.render.film_transparent = True; S.render.resolution_x = S.render.resolution_y = SIZE
S.view_settings.view_transform = "Standard"
w = bpy.data.worlds.new("w"); S.world = w; w.use_nodes = True
w.node_tree.nodes["Background"].inputs["Color"].default_value = (.55, .52, .55, 1); w.node_tree.nodes["Background"].inputs["Strength"].default_value = .6

bpy.ops.import_scene.gltf(filepath=src)
meshes = [o for o in S.objects if o.type == "MESH"]
lo, hi = Vector((1e9,) * 3), Vector((-1e9,) * 3)
for o in meshes:
    for c in o.bound_box:
        q = o.matrix_world @ Vector(c); lo = Vector(map(min, lo, q)); hi = Vector(map(max, hi, q))
size = hi - lo; mid = (lo + hi) / 2; H = max(size.x, size.y, size.z)
print("BOUNDS", tuple(round(v, 3) for v in size), "VERTS", sum(len(o.data.vertices) for o in meshes))

def light(name, loc, energy, sz, color=(1, 1, 1)):
    d = bpy.data.lights.new(name, "AREA"); d.energy = energy; d.size = sz; d.color = color
    o = bpy.data.objects.new(name, d); C.objects.link(o); o.location = mid + Vector(loc) * H
    o.rotation_euler = (mid - o.location).to_track_quat("-Z", "Y").to_euler()
light("key", (-1.4, -2.2, 1.8), 520 * H * H, 2 * H)
light("fill", (2.0, -1.6, .6), 160 * H * H, 2.5 * H, (.85, .9, 1))
light("rim", (.4, 2.4, 1.6), 700 * H * H, 1.5 * H, (1, .55, .5))

cd = bpy.data.cameras.new("cam"); cd.lens = 70; cam = bpy.data.objects.new("cam", cd); C.objects.link(cam); S.camera = cam
dist = H * 2.55
for tag, ang in (("front", 0), ("34", 35)):
    r = math.radians(ang)
    cam.location = mid + Vector((math.sin(r) * dist, -math.cos(r) * dist, H * .18))
    cam.rotation_euler = (mid - cam.location).to_track_quat("-Z", "Y").to_euler()
    S.render.filepath = f"{out}-{tag}.png"; bpy.ops.render.render(write_still=True)

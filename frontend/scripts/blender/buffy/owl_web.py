"""Makes a web-sized copy of one Meshy owl for the in-page 3D viewer: the mesh decimated to about TARGET triangles,
every texture scaled down to TEX px, exported as a Draco-compressed GLB with JPEG textures.
Usage: blender -b --factory-startup --python owl_web.py -- <in.glb> <out.glb> [target_tris] [tex_px]"""
import bpy, sys

a = sys.argv[sys.argv.index("--") + 1:]; SRC, OUT = a[0], a[1]
TARGET = int(a[2]) if len(a) > 2 else 60000; TEX = int(a[3]) if len(a) > 3 else 1024
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=SRC)
meshes = [o for o in bpy.context.scene.objects if o.type == "MESH"]
before = sum(sum(len(p.vertices) - 2 for p in o.data.polygons) for o in meshes)
for o in meshes:
    tris = sum(len(p.vertices) - 2 for p in o.data.polygons)
    if tris > TARGET:
        m = o.modifiers.new("dec", "DECIMATE"); m.ratio = TARGET / before; m.use_collapse_triangulate = True
        bpy.context.view_layer.objects.active = o; bpy.ops.object.modifier_apply(modifier=m.name)
after = sum(sum(len(p.vertices) - 2 for p in o.data.polygons) for o in meshes)
for img in bpy.data.images:
    if img.size[0] > TEX:
        print("IMG", img.name, tuple(img.size), "->", TEX); img.scale(TEX, int(TEX * img.size[1] / img.size[0]))
bpy.ops.export_scene.gltf(filepath=OUT, export_format="GLB", export_draco_mesh_compression_enable=True, export_draco_mesh_compression_level=6,
                          export_image_format="JPEG", export_jpeg_quality=82, export_animations=False, export_cameras=False, export_lights=False)
print("WEB", before, "->", after, "tris")

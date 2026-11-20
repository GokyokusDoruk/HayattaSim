"""
Bir .glb dosyasının ön / yan önizlemesini PNG olarak basar (Blender Workbench, arka planda çalışır).

Kullanım: blender --background --python tools/avatar/preview.py -- <girdi.glb> <çıktı-öneki> [yükseklik]
Üretir: <önek>_front.png, <önek>_side.png
"""

import math
import sys

import bpy
from mathutils import Vector

argv = sys.argv[sys.argv.index("--") + 1 :]
glb, prefix = argv[0], argv[1]

bpy.ops.object.select_all(action="SELECT")
bpy.ops.object.delete()
bpy.ops.import_scene.gltf(filepath=glb)

# Sahne sınırları
points = []
for o in bpy.context.scene.objects:
    if o.type == "MESH":
        points += [o.matrix_world @ Vector(c) for c in o.bound_box]
low = Vector((min(p.x for p in points), min(p.y for p in points), min(p.z for p in points)))
high = Vector((max(p.x for p in points), max(p.y for p in points), max(p.z for p in points)))
center = (low + high) / 2
height = high.z - low.z

scene = bpy.context.scene
scene.render.engine = "BLENDER_WORKBENCH"
scene.display.shading.light = "STUDIO"
scene.display.shading.color_type = "TEXTURE"
scene.display.shading.show_cavity = False
scene.render.resolution_x = 700
scene.render.resolution_y = 900
scene.render.film_transparent = False
scene.world = bpy.data.worlds.new("w")
scene.world.color = (0.85, 0.88, 0.92)

cam_data = bpy.data.cameras.new("cam")
cam_data.lens = 70
cam = bpy.data.objects.new("cam", cam_data)
scene.collection.objects.link(cam)
scene.camera = cam
dist = height * 2.4
for name, angle in (("front", 0.0), ("side", math.pi / 2), ("three", math.pi / 5)):
    # Karakter -Y'ye bakar (Blender glTF içe aktarımı); kamera önden bakar.
    cam.location = (center.x + math.sin(angle) * dist, center.y - math.cos(angle) * dist, center.z)
    direction = center - cam.location
    cam.rotation_euler = direction.to_track_quat("-Z", "Y").to_euler()
    scene.render.filepath = f"{prefix}_{name}.png"
    bpy.ops.render.render(write_still=True)
print("PREVIEW", prefix)

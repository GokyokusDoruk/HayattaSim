"""
Gövde .glb'si üstüne, kıyafet kümesindeki seçili parçaları giydirip (isteğe bağlı bir duruşta) önizleme
PNG'leri basar. Taşma/oturma kontrolü içindir.

Kullanım:
  blender --background --python tools/avatar/preview_outfit.py -- <body.glb> <outfit.glb> <çıktı-öneki> <parça,parça,...> [duruş]
  duruş: rest | run | kneel | armsup
"""

import math
import sys

import bpy
from mathutils import Vector

args = sys.argv[sys.argv.index("--") + 1 :]
body_glb, outfit_glb, prefix, wanted = args[:4]
pose_name = args[4] if len(args) > 4 else "rest"
wanted = set(wanted.split(","))

POSES = {
    "rest": {},
    "run": {
        "thigh_l": (-55, 0, 0), "calf_l": (70, 0, 0), "thigh_r": (30, 0, 0), "calf_r": (20, 0, 0),
        "upperarm_l": (40, 0, 0), "upperarm_r": (-40, 0, 0), "lowerarm_l": (-80, 0, 0),
        "lowerarm_r": (-80, 0, 0), "spine_01": (10, 0, 0),
    },
    "kneel": {
        "thigh_l": (-80, 0, 0), "thigh_r": (-80, 0, 0), "calf_l": (100, 0, 0), "calf_r": (100, 0, 0),
        "spine_01": (12, 0, 0), "upperarm_l": (-50, 0, 0), "upperarm_r": (-50, 0, 0),
        "lowerarm_l": (-100, 0, 0), "lowerarm_r": (-100, 0, 0), "head": (15, 0, 0),
    },
    "armsup": {"upperarm_l": (0, 0, 150), "upperarm_r": (0, 0, -150)},
}

bpy.ops.object.select_all(action="SELECT")
bpy.ops.object.delete()
bpy.ops.import_scene.gltf(filepath=body_glb)
before = set(bpy.data.objects)
bpy.ops.import_scene.gltf(filepath=outfit_glb)
added = [o for o in bpy.data.objects if o not in before]
for o in added:
    if o.type == "MESH":
        key = o.name.replace("cloth_", "").split(".")[0]
        if key not in wanted:
            o.hide_render = True
            o.hide_viewport = True

# Duruş: gövdenin iskeleti ve kıyafet kümesinin iskeleti ayrı nesneler; ikisine de aynı poz verilir.
for rig in [o for o in bpy.data.objects if o.type == "ARMATURE"]:
    for pb in rig.pose.bones:
        pb.rotation_mode = "XYZ"
        pb.rotation_euler = (0, 0, 0)
    for bone_name, (x, y, z) in POSES[pose_name].items():
        pb = rig.pose.bones.get(bone_name)
        if pb:
            pb.rotation_euler = (math.radians(x), math.radians(y), math.radians(z))
bpy.context.view_layer.update()

depsgraph = bpy.context.evaluated_depsgraph_get()
points = []
for o in bpy.context.scene.objects:
    if o.type == "MESH" and not o.hide_render:
        ev = o.evaluated_get(depsgraph)
        points += [ev.matrix_world @ Vector(c) for c in ev.bound_box]
low = Vector((min(p.x for p in points), min(p.y for p in points), min(p.z for p in points)))
high = Vector((max(p.x for p in points), max(p.y for p in points), max(p.z for p in points)))
center = (low + high) / 2
height = high.z - low.z

scene = bpy.context.scene
scene.render.engine = "BLENDER_WORKBENCH"
scene.display.shading.light = "STUDIO"
scene.display.shading.color_type = "MATERIAL"
scene.render.resolution_x = 600
scene.render.resolution_y = 700
scene.world = bpy.data.worlds.new("w")
scene.world.color = (0.85, 0.88, 0.92)
cam_data = bpy.data.cameras.new("cam")
cam_data.lens = 70
cam = bpy.data.objects.new("cam", cam_data)
scene.collection.objects.link(cam)
scene.camera = cam
dist = max(height, high.y - low.y, high.x - low.x) * 2.6
for name, angle in (("front", 0.0), ("three", math.pi / 4), ("side", math.pi / 2)):
    cam.location = (center.x + math.sin(angle) * dist, center.y - math.cos(angle) * dist, center.z)
    cam.rotation_euler = (center - cam.location).to_track_quat("-Z", "Y").to_euler()
    scene.render.filepath = f"{prefix}_{name}.png"
    bpy.ops.render.render(write_still=True)
print("PREVIEW", prefix)

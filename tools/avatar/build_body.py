"""
Blender (MPFB2 / MakeHuman, CC0 varlıklar) ile bir insan modeli üretip .glb olarak dışa aktarır.

Kullanım:
  blender --background --python tools/avatar/build_body.py -- <dönem> <cinsiyet> <çıktı.glb> [kıyafet ...]

  dönem:    childhood | youth | adulthood | middleAge | oldAge
  cinsiyet: male | female
  kıyafet:  MPFB varlık adı (ör. male_worksuit01); verilirse gövdeye uydurulup ayrı mesh olarak eklenir.

Gerekli: Blender 4.5+, MPFB 2.0.x eklentisi ve MakeHuman CC0 varlık paketleri (sistem varlıkları,
kıyafet, saç, kaş/kirpik). Ayrıntı: tools/avatar/README.md
"""

import math
import os
import sys

import bpy

from bl_ext.user_default.mpfb.services.humanservice import HumanService
from bl_ext.user_default.mpfb.services.locationservice import LocationService

argv = sys.argv[sys.argv.index("--") + 1 :] if "--" in sys.argv else []
stage, gender, output, *clothes = argv

DATA = LocationService.get_user_data()  # kullanıcı veri klasörü (varlık paketleri burada)

# MakeHuman yaş kaydırıcısı: 0 → 1 yaş, 0.1875 → 11, 0.5 → 25, 1 → 90.
def age_value(years: float) -> float:
    if years <= 11:
        return (years - 1) / 10 * 0.1875
    if years <= 25:
        return 0.1875 + (years - 11) / 14 * 0.3125
    return 0.5 + (years - 25) / 65 * 0.5


# Oyun dönemi → görünüm yaşı (Doruk, 2026-10-30: tüm dönemler için ayrı model).
STAGE_AGE = {"childhood": 8, "youth": 22, "adulthood": 38, "middleAge": 55, "oldAge": 76}
SKIN_GROUP = {"childhood": "young", "youth": "young", "adulthood": "young", "middleAge": "middleage", "oldAge": "old"}
HAIR = {
    ("male", "childhood"): "short02",
    ("male", "youth"): "short02",
    ("male", "adulthood"): "short01",
    ("male", "middleAge"): "short03",
    ("male", "oldAge"): "short04",
    ("female", "childhood"): "ponytail01",
    ("female", "youth"): "long01",
    ("female", "adulthood"): "long01",
    ("female", "middleAge"): "bob01",
    ("female", "oldAge"): "bob02",
}

male = gender == "male"
macro = {
    "gender": 1.0 if male else 0.0,
    "age": age_value(STAGE_AGE[stage]),
    "muscle": 0.5,
    "weight": 0.5,
    "proportions": 0.5,
    "height": 0.5,
    "cupsize": 0.5,
    "firmness": 0.5,
    "race": {"asian": 0.0, "caucasian": 1.0, "african": 0.0},
}

# Boş sahne
bpy.ops.object.select_all(action="SELECT")
bpy.ops.object.delete()
basemesh = HumanService.create_human(
    mask_helpers=True, detailed_helpers=False, extra_vertex_groups=True, feet_on_ground=True, scale=0.1,
    macro_detail_dict=macro,
)
rig = HumanService.add_builtin_rig(basemesh, "game_engine")
print("RIG", rig.name if rig else None)


def asset(kind: str, name: str) -> str:
    folder = os.path.join(DATA, kind, name)
    for f in os.listdir(folder):
        if f.endswith(".mhclo"):
            return os.path.join(folder, f)
    raise FileNotFoundError(folder)


skin_name = f"{SKIN_GROUP[stage]}_caucasian_{'male' if male else 'female'}"
skin_file = os.path.join(DATA, "skins", skin_name, skin_name + ".mhmat")
HumanService.set_character_skin(skin_file, basemesh, skin_type="GAMEENGINE")

objects = [basemesh, rig]
objects.append(HumanService.add_mhclo_asset(asset("hair", HAIR[(gender, stage)]), basemesh, asset_type="Hair", material_type="GAMEENGINE", subdiv_levels=0))
objects.append(HumanService.add_mhclo_asset(asset("eyebrows", "eyebrow001"), basemesh, asset_type="Eyebrows", material_type="GAMEENGINE", subdiv_levels=0))
objects.append(HumanService.add_mhclo_asset(asset("eyelashes", "eyelashes01"), basemesh, asset_type="Eyelashes", material_type="GAMEENGINE", subdiv_levels=0))
eyes_dir = os.path.join(DATA, "eyes", "low-poly")
eyes_mhclo = os.path.join(eyes_dir, [f for f in os.listdir(eyes_dir) if f.endswith(".mhclo")][0])
objects.append(HumanService.add_mhclo_asset(eyes_mhclo, basemesh, asset_type="Eyes", material_type="GAMEENGINE", subdiv_levels=0))
for name in clothes:
    objects.append(HumanService.add_mhclo_asset(asset("clothes", name), basemesh, asset_type="Clothes", material_type="GAMEENGINE", subdiv_levels=0))

# Şekil anahtarlarını gövdeye işle, maske değiştiricilerini uygula (yardımcı geometri atılır).
bpy.ops.object.select_all(action="DESELECT")
bpy.context.view_layer.objects.active = basemesh
basemesh.select_set(True)
if basemesh.data.shape_keys:
    bpy.ops.object.shape_key_remove(all=True, apply_mix=True)
for mod in list(basemesh.modifiers):
    if mod.type == "MASK":
        bpy.ops.object.modifier_apply(modifier=mod.name)

# Dışa aktarım
for o in bpy.data.objects:
    o.select_set(False)
for o in objects:
    if o is not None:
        o.select_set(True)
os.makedirs(os.path.dirname(os.path.abspath(output)), exist_ok=True)
bpy.ops.export_scene.gltf(
    filepath=output, export_format="GLB", use_selection=True, export_apply=True, export_skins=True,
    export_animations=False, export_yup=True, export_image_format="JPEG", export_jpeg_quality=80,
    export_texcoords=True, export_normals=True, export_materials="EXPORT",
)
print("DONE", output, os.path.getsize(output))

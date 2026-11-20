"""
Blender (MPFB2 / MakeHuman, CC0 varlıklar) ile oyunun tüm yaş dönemleri ve iki cinsiyet için
insan modelleri üretir ve .glb olarak dışa aktarır.

Kullanım:
  blender --background --python tools/avatar/build_avatar.py -- <çıktı-klasörü> [dönem[,dönem]] [cinsiyet[,cinsiyet]]

Her (dönem, cinsiyet) için iki dosya üretir:
  body_<cinsiyet>_<dönem>.glb    gövde + saç + göz + kaş + kirpik + iç çamaşırı, iskeletli
  outfit_<cinsiyet>_<dönem>.glb  aynı iskelet + tüm kıyafet parçaları (düz renk, uygulamada boyanır)
                                  ve her parçanın gövdeye uyum/taşma ölçümü (outfit_*.report.json)

Gerekli: Blender 4.5+, MPFB 2.0.x eklentisi, MakeHuman CC0 varlık paketleri. Ayrıntı: tools/avatar/README.md
"""

import json
import os
import sys

import bpy
import bmesh
from mathutils import Vector
from mathutils.bvhtree import BVHTree

from bl_ext.user_default.mpfb.services.humanservice import HumanService
from bl_ext.user_default.mpfb.services.locationservice import LocationService

argv = sys.argv[sys.argv.index("--") + 1 :] if "--" in sys.argv else []
out_dir = argv[0]
STAGES = (argv[1] if len(argv) > 1 else "childhood,youth,adulthood,middleAge,oldAge").split(",")
GENDERS = (argv[2] if len(argv) > 2 else "male,female").split(",")

DATA = LocationService.get_user_data()

# Oyun dönemi → görünüm yaşı. MakeHuman yaş kaydırıcısı: 0 → 1 yaş, 0.1875 → 11, 0.5 → 25, 1 → 90.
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

# Kıyafet parçaları: anahtar → (MPFB varlık adı erkek, kadın). Anahtar uygulamada aksesuar stiline eşlenir.
CLOTHES = {
    # üst
    "tshirt": ("elvs_crude_t-shirt_male", "joepal_crude_t-shirt_female"),
    "polo": ("namuhekam_male_polo_shirt", "toigo_basic_tucked_t-shirt"),
    "sweater": ("toigo_fisherman_sweater", "toigo_fisherman_sweater"),
    "suit": ("toigo_male_suit_tie_and_jacket", "toigo_female_suit"),
    "armor": ("matcreator_mc-scifi-armor_guardian", "matcreator_mc-scifi-armor_guardian"),
    "robe": ("donitz_monk_robe", "donitz_monk_robe"),
    "tunic": ("rehmanpolanski_viking_tunic", "rehmanpolanski_viking_tunic"),
    # alt
    "cargo": ("cortu_cargo_pants", "cortu_cargo_pants"),
    "wool": ("toigo_wool_pants", "toigo_wool_pants"),
    "shorts": ("cortu_jeans_shorts", "cortu_jeans_shorts"),
    "vikingpants": ("rehmanpolanski_viking_pants", "rehmanpolanski_viking_pants"),
    # ayakkabı
    "shoe": ("shoes01", "shoes01"),
    "boot": ("culturalibre_male_boots", "toigo_ankle_boots_female"),
    "dress": ("toigo_mj_cloth_shoes", "toigo_ballet_flats"),
    # şapka, kask, maske
    "fedora": ("fedora01", "fedora01"),
    "cap": ("jujube_newsboy_cap", "jujube_newsboy_cap"),
    "cloche": ("aethelraed_unraed_cloche_hat", "aethelraed_unraed_cloche_hat"),
    "helmet": ("mrgreaterthan_m1_helmet", "mrgreaterthan_m1_helmet"),
    "hood": ("culturalibre_hero-heroine_hood_1", "culturalibre_hero-heroine_hood_1"),
    "mask": ("culturalibre_hero_mask_1", "culturalibre_heroine_mask_1"),
}
# Gövdede iç çamaşırı: kadın panties + top, erkek kısa şort + atlet.
UNDERWEAR = {
    "male": [("cortu_jeans_shorts", "#e9e9ee"), ("elvs_crude_t-shirt_male", "#f4f4f7")],
    "female": [("wolgade_female_panties_01", "#e9e9ee"), ("wolgade_female_top_01", "#f4f4f7")],
}
TEXTURE_MAX = 1024
GARMENT_RATIO = 0.5


def age_value(years):
    if years <= 11:
        return (years - 1) / 10 * 0.1875
    if years <= 25:
        return 0.1875 + (years - 11) / 14 * 0.3125
    return 0.5 + (years - 25) / 65 * 0.5


def clear_scene():
    bpy.ops.object.select_all(action="SELECT")
    bpy.ops.object.delete()
    for block in (bpy.data.meshes, bpy.data.materials, bpy.data.images, bpy.data.armatures):
        for item in list(block):
            block.remove(item)


def mhclo_path(kind, name):
    folder = os.path.join(DATA, kind, name)
    for f in os.listdir(folder):
        if f.endswith(".mhclo"):
            return os.path.join(folder, f)
    raise FileNotFoundError(folder)


def flat_material(name, color_hex, metallic=0.0, roughness=0.8):
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    bsdf = mat.node_tree.nodes["Principled BSDF"]
    c = [int(color_hex[i : i + 2], 16) / 255 for i in (1, 3, 5)]
    # sRGB → doğrusal
    lin = [(v / 12.92) if v <= 0.04045 else ((v + 0.055) / 1.055) ** 2.4 for v in c]
    bsdf.inputs["Base Color"].default_value = (*lin, 1.0)
    bsdf.inputs["Metallic"].default_value = metallic
    bsdf.inputs["Roughness"].default_value = roughness
    return mat


def set_flat(obj, color_hex):
    obj.data.materials.clear()
    obj.data.materials.append(flat_material(obj.name, color_hex))


def shrink_textures():
    """Cilt dokusu 1024, diğerleri (saç, kaş, göz...) 512 piksele küçülür: dosya boyutu."""
    for img in bpy.data.images:
        limit = TEXTURE_MAX if "skin" in img.name.lower() else 512
        if img.size[0] > limit or img.size[1] > limit:
            img.scale(min(img.size[0], limit), min(img.size[1], limit))


def bake_body(basemesh):
    """Şekil anahtarlarını işler ve maske değiştiricilerini uygular (yardımcı geometri atılır)."""
    bpy.ops.object.select_all(action="DESELECT")
    bpy.context.view_layer.objects.active = basemesh
    basemesh.select_set(True)
    if basemesh.data.shape_keys:
        bpy.ops.object.shape_key_remove(all=True, apply_mix=True)
    for mod in list(basemesh.modifiers):
        if mod.type == "MASK":
            bpy.ops.object.modifier_apply(modifier=mod.name)


def mesh_children(rig):
    return [o for o in bpy.data.objects if o.type == "MESH" and o.parent == rig]


import math
import tempfile

import numpy as np

_QA = {"cam": None, "dir": tempfile.mkdtemp(prefix="avatar_qa_")}
VIEWS = (("front", 0.0), ("side", math.pi / 2), ("back", math.pi))
QA_W, QA_H = 240, 320


def qa_setup(body_objects):
    """Taşma testi için sahne: düz renk, kenar yumuşatma yok, saydam arka plan, ortografik kamera."""
    scene = bpy.context.scene
    scene.render.engine = "BLENDER_WORKBENCH"
    scene.display.shading.light = "FLAT"
    scene.display.shading.color_type = "OBJECT"
    scene.display.render_aa = "OFF"
    scene.render.film_transparent = True
    scene.render.resolution_x, scene.render.resolution_y = QA_W, QA_H
    scene.render.image_settings.file_format = "PNG"
    scene.render.image_settings.color_mode = "RGBA"
    cam_data = bpy.data.cameras.new("qa_cam")
    cam_data.type = "ORTHO"
    cam = bpy.data.objects.new("qa_cam", cam_data)
    scene.collection.objects.link(cam)
    scene.camera = cam
    _QA["cam"] = cam
    pts = []
    for o in body_objects:
        pts += [o.matrix_world @ Vector(c) for c in o.bound_box]
    low = Vector((min(p.x for p in pts), min(p.y for p in pts), min(p.z for p in pts)))
    high = Vector((max(p.x for p in pts), max(p.y for p in pts), max(p.z for p in pts)))
    _QA["center"] = (low + high) / 2
    cam_data.ortho_scale = (high.z - low.z) * 1.25
    _QA["height"] = high.z - low.z


def qa_render(angle):
    cam, center = _QA["cam"], _QA["center"]
    dist = _QA["height"] * 3
    cam.location = (center.x + math.sin(angle) * dist, center.y - math.cos(angle) * dist, center.z)
    cam.rotation_euler = (center - cam.location).to_track_quat("-Z", "Y").to_euler()
    path = os.path.join(_QA["dir"], "qa.png")
    bpy.context.scene.render.filepath = path
    bpy.ops.render.render(write_still=True)
    img = bpy.data.images.load(path, check_existing=False)
    px = np.array(img.pixels[:], dtype=np.float32).reshape(-1, 4)
    bpy.data.images.remove(img)
    return px


def poke_through(cloth, body_objects):
    """
    Oyuncunun gördüğü taşma: gövde kırmızı, kıyafet mavi; kıyafetin silueti içinde kırmızı (gövde)
    görünen piksellerin oranı (3 açının en kötüsü). Diğer kıyafetler gizlidir.
    """
    worst = 0.0
    for _name, angle in VIEWS:
        for o in body_objects:
            o.hide_render = False
            o.color = (1, 0, 0, 1)
        cloth.hide_render = False
        cloth.color = (0, 0, 1, 1)
        both = qa_render(angle)
        for o in body_objects:
            o.hide_render = True
        only = qa_render(angle)
        mask = (only[:, 3] > 0.5).reshape(QA_H, QA_W)
        red = ((both[:, 3] > 0.5) & (both[:, 0] > 0.5) & (both[:, 2] < 0.5)).reshape(QA_H, QA_W)
        inner = mask.copy()
        for dy in range(-4, 5):
            for dx in range(-4, 5):
                inner &= np.roll(mask, (dy, dx), axis=(0, 1))
        total = int(inner.sum())
        if total:
            worst = max(worst, float((red & inner).sum()) / total)
    for o in body_objects:
        o.hide_render = False
    cloth.hide_render = True
    return worst


# Duruşlar (kemik adı → (x, y, z) derece, dönme kemiğin kendi eksenlerinde): taşmayı hareket halinde test eder.
POSES = {
    "rest": {},
    "run": {
        "thigh_l": (-35, 0, 0), "calf_l": (75, 0, 0), "thigh_r": (30, 0, 0), "calf_r": (10, 0, 0),
        "upperarm_l": (40, 0, 0), "upperarm_r": (-40, 0, 0), "lowerarm_l": (-80, 0, 0), "lowerarm_r": (-80, 0, 0),
        "spine_01": (10, 0, 0),
    },
    "kneel": {
        "thigh_l": (-25, 0, 0), "thigh_r": (-25, 0, 0), "calf_l": (108, 0, 0), "calf_r": (108, 0, 0),
        "spine_01": (12, 0, 0), "upperarm_l": (-50, 0, 0), "upperarm_r": (-50, 0, 0),
        "lowerarm_l": (-100, 0, 0), "lowerarm_r": (-100, 0, 0), "head": (15, 0, 0),
    },
    "armsup": {"upperarm_l": (0, 0, 150), "upperarm_r": (0, 0, -150), "spine_02": (-8, 0, 0), "head": (-15, 0, 0)},
}


# Uzun, bol parçalar (cüppe, tunik) bacak hareketini kısıtlar: uygulama bu parçalar giyiliyken
# kalça/diz açılarını LONG_LEG_SCALE ile çarpar; ölçüm de aynı kısıtlı pozlarla yapılır.
LONG_GARMENTS = {"robe", "tunic"}
LONG_LEG_SCALE = 0.35


def scaled_pose(pose, scale):
    return {b: tuple(a * scale for a in r) if b.startswith(("thigh", "calf")) else r for b, r in pose.items()}


def apply_pose(rig, pose):
    import math

    for pb in rig.pose.bones:
        pb.rotation_mode = "XYZ"
        pb.rotation_euler = (0, 0, 0)
    for name, (x, y, z) in pose.items():
        pb = rig.pose.bones.get(name)
        if pb:
            pb.rotation_euler = (math.radians(x), math.radians(y), math.radians(z))
    bpy.context.view_layer.update()


def qa_sheet(cloth, body_objects, rig, path):
    """Kıyafet için 3 duruş × 3 açı kontak sayfası (kırmızı gövde / mavi kıyafet) kaydeder."""
    rows = []
    for pose_name in ("rest", "run", "kneel"):
        apply_pose(rig, POSES[pose_name])
        cells = []
        for _name, angle in VIEWS:
            for o in body_objects:
                o.hide_render = False
                o.color = (0.9, 0.25, 0.2, 1)
            cloth.hide_render = False
            cloth.color = (0.2, 0.35, 0.9, 1)
            px = qa_render(angle).reshape(QA_H, QA_W, 4)
            bg = np.where(px[:, :, 3:4] > 0.5, px, np.array([0.93, 0.94, 0.96, 1.0], dtype=np.float32))
            cells.append(bg)
        rows.append(np.concatenate(cells, axis=1))
    apply_pose(rig, {})
    cloth.hide_render = True
    sheet = np.concatenate(rows[::-1], axis=0)  # görüntü satırları aşağıdan yukarı
    img = bpy.data.images.new("qa_sheet", sheet.shape[1], sheet.shape[0], alpha=True)
    img.pixels = sheet.flatten().tolist()
    img.filepath_raw = path
    img.file_format = "PNG"
    img.save()
    bpy.data.images.remove(img)


def orient_outward(cloth, body_obj, depsgraph):
    """Kıyafetin yüz yönlerini gövdeden dışarı bakacak şekilde düzeltir (ters ise çevirir)."""
    body_bvh = BVHTree.FromObject(body_obj, depsgraph)
    me = cloth.data
    me.calc_normals_split() if hasattr(me, "calc_normals_split") else None
    votes = 0
    for v in me.vertices:
        co = cloth.matrix_world @ v.co
        hit = body_bvh.find_nearest(co, 0.05)
        if hit[0] is None:
            continue
        outward = (co - hit[0]).dot(hit[1])  # gövde dışına doğru mu?
        n = (cloth.matrix_world.to_3x3() @ v.normal).normalized()
        if abs(outward) > 0.002:
            votes += 1 if outward * n.dot(hit[1]) > 0 else -1
    if votes < 0:
        bm = bmesh.new()
        bm.from_mesh(me)
        bmesh.ops.reverse_faces(bm, faces=bm.faces)
        bm.to_mesh(me)
        bm.free()
        me.update()
        return True
    return False


def refine(cloth, min_verts=3000):
    """Az köşeli kıyafetleri sıklaştırır: büyük üçgenler diz gibi eklemlerde gövdeyi dışarıda bırakır."""
    n = len(cloth.data.vertices)
    if n >= min_verts:
        return
    bm = bmesh.new()
    bm.from_mesh(cloth.data)
    for _ in range(2 if n < 800 else 1):
        bmesh.ops.subdivide_edges(bm, edges=bm.edges[:], cuts=1, use_grid_fill=True)
    bmesh.ops.triangulate(bm, faces=bm.faces[:])
    bm.to_mesh(cloth.data)
    bm.free()


def transfer_weights(cloth, body, rig):
    """
    Kıyafetin kalça hizasının altındaki köşelerinin kemik ağırlıklarını en yakın gövde yüzeyinden kopyalar
    (MakeHuman'ın kendi ağırlıkları bacaklarda gövdeyle aynı eğilmiyor); üst kısım özgün ağırlıklarını korur.
    """
    bones = {b.name for a in bpy.data.armatures for b in a.bones}
    body_groups = {g.index: g.name for g in body.vertex_groups if g.name in bones}
    me = body.data
    bvh = BVHTree.FromPolygons([v.co.copy() for v in me.vertices], [tuple(p.vertices) for p in me.polygons])
    hip_z = (rig.matrix_world @ rig.data.bones["thigh_l"].head_local).z
    groups = {g.name: g for g in cloth.vertex_groups if g.name in bones}
    for name in body_groups.values():
        if name not in groups:
            groups[name] = cloth.vertex_groups.new(name=name)
    mw_c, mw_b_inv = cloth.matrix_world, body.matrix_world.inverted()
    for v in cloth.data.vertices:
        if (mw_c @ v.co).z >= hip_z:
            continue
        loc, _n, idx, _d = bvh.find_nearest(mw_b_inv @ (mw_c @ v.co))
        if idx is None:
            continue
        acc = {}
        for vi in me.polygons[idx].vertices:
            w_dist = 1.0 / (0.0005 + (me.vertices[vi].co - loc).length)
            for g in me.vertices[vi].groups:
                if g.group in body_groups:
                    acc[body_groups[g.group]] = acc.get(body_groups[g.group], 0.0) + g.weight * w_dist
        total = sum(acc.values())
        if not total:
            continue
        for g in v.groups:
            if g.group_name if hasattr(g, "group_name") else False:
                pass
        for name, grp in groups.items():
            if name not in acc:
                try:
                    grp.remove([v.index])
                except RuntimeError:
                    pass
        for name, w in acc.items():
            if w / total > 0.01:
                groups[name].add([v.index], w / total, "REPLACE")


POKE_GROUPS = {}


def poke_vertices(cloth, body_objects, depsgraph, near=0.02, reach=0.03, collect=None):
    """
    Gövdenin kıyafetten dışarı taşan köşelerinin oranı (kesin ölçüm). Her gövde köşesinden dışa doğru
    ışın atılır: kıyafete çarparsa köşe kıyafetin altındadır (iyi). Çarpmazsa ve kıyafet köşenin hemen
    gerisindeyse (içe doğru ışın kıyafetin dış yüzüne çarpıyorsa) köşe dışarı taşmıştır. Yalnızca kıyafete
    yakın (near) köşeler sayılır. Dönen: (taşan oran, en derin taşma metre).
    """
    cloth_bvh = BVHTree.FromObject(cloth, depsgraph)
    total, poking, worst = 0, 0, 0.0
    for obj in body_objects:
        ev = obj.evaluated_get(depsgraph)
        me = ev.to_mesh()
        mw = ev.matrix_world
        normal_matrix = mw.to_3x3()
        bones = {b.name for a in bpy.data.armatures for b in a.bones}
        names = {g.index: g.name for g in obj.vertex_groups if g.name in bones}
        for v in me.vertices:
            # Kol/el köşeleri sayılmaz: pozlarda eller bacağın içine girer (kıyafetten bağımsız çarpışma).
            bone_groups = [g for g in v.groups if g.group in names]
            if bone_groups:
                top = max(bone_groups, key=lambda g: g.weight)
                if any(t in names[top.group] for t in ("hand", "lowerarm", "thumb", "index", "middle", "ring", "pinky")):
                    continue
            co = mw @ v.co
            hit = cloth_bvh.find_nearest(co, near)
            if hit[0] is None:
                continue
            n = (normal_matrix @ v.normal).normalized()
            total += 1
            outward = cloth_bvh.ray_cast(co + n * 0.0005, n, reach)
            if outward[0] is not None:
                continue  # kıyafetin altında
            inward = cloth_bvh.ray_cast(co - n * 0.0005, -n, reach)
            if inward[0] is not None and inward[1].dot(-n) < 0:
                poking += 1
                if collect is not None:
                    collect.update(cloth.data.polygons[inward[2]].vertices)
                if os.environ.get("AVATAR_DEBUG") and bone_groups:
                    g = names[max(bone_groups, key=lambda x: x.weight).group]
                    POKE_GROUPS[obj.name + ":" + g] = POKE_GROUPS.get(obj.name + ":" + g, 0) + 1
                worst = max(worst, (co - inward[0]).length)
        ev.to_mesh_clear()
    return poking / max(1, total), worst


def cut_hair_under_hat(hair_obj, hat_obj, key):
    """Şapkanın altında kalan saç kısmını (şapka alt kenarının üstü) kırpılmış bir kopya olarak üretir."""
    zs = [(hat_obj.matrix_world @ v.co).z for v in hat_obj.data.vertices]
    z_cut = min(zs) + 0.012
    dup = hair_obj.copy()
    dup.data = hair_obj.data.copy()
    dup.name = "hair_" + key
    for coll in hair_obj.users_collection:
        coll.objects.link(dup)
    bm = bmesh.new()
    bm.from_mesh(dup.data)
    mw = dup.matrix_world
    doomed = [f for f in bm.faces if all((mw @ v.co).z > z_cut for v in f.verts)]
    bmesh.ops.delete(bm, geom=doomed, context="FACES")
    bm.to_mesh(dup.data)
    bm.free()
    return dup


def decimate(obj, ratio):
    """Düz renkli kıyafetin üçgen sayısını azaltır (dosya boyutu); ağırlıklar korunur."""
    mod = obj.modifiers.new("Decimate", "DECIMATE")
    mod.ratio = ratio
    bpy.context.view_layer.objects.active = obj
    bpy.ops.object.modifier_apply(modifier=mod.name)


def inflate(cloth, amount):
    bm = bmesh.new()
    bm.from_mesh(cloth.data)
    for v in bm.verts:
        v.co += v.normal * amount
    bm.to_mesh(cloth.data)
    bm.free()


def inflate_local(cloth, indices, amount, rings=3):
    """Yalnızca taşan bölgeyi (ve birkaç halka çevresini) dışa iter; kıyafetin geri kalanı değişmez."""
    bm = bmesh.new()
    bm.from_mesh(cloth.data)
    bm.verts.ensure_lookup_table()
    marked = set(indices)
    for _ in range(rings):
        marked |= {e.other_vert(bm.verts[i]).index for i in list(marked) for e in bm.verts[i].link_edges}
    for i in marked:
        v = bm.verts[i]
        v.co += v.normal * amount
    bm.to_mesh(cloth.data)
    bm.free()


def export(objects, path, texcoords=True):
    bpy.ops.object.select_all(action="DESELECT")
    for o in objects:
        o.select_set(True)
    bpy.ops.export_scene.gltf(
        filepath=path, export_format="GLB", use_selection=True, export_apply=True, export_skins=True,
        export_animations=False, export_yup=True, export_image_format="JPEG", export_jpeg_quality=82,
        export_texcoords=texcoords, export_normals=True, export_materials="EXPORT",
    )
    print("EXPORT", path, os.path.getsize(path))


def build(stage, gender):
    male = gender == "male"
    clear_scene()
    macro = {
        "gender": 1.0 if male else 0.0, "age": age_value(STAGE_AGE[stage]), "muscle": 0.5, "weight": 0.5,
        "proportions": 0.5, "height": 0.5, "cupsize": 0.5, "firmness": 0.5,
        "race": {"asian": 0.0, "caucasian": 1.0, "african": 0.0},
    }
    basemesh = HumanService.create_human(
        mask_helpers=True, detailed_helpers=False, extra_vertex_groups=True, feet_on_ground=True, scale=0.1,
        macro_detail_dict=macro,
    )
    rig = HumanService.add_builtin_rig(basemesh, "game_engine")
    skin = f"{SKIN_GROUP[stage]}_caucasian_{gender}"
    HumanService.set_character_skin(os.path.join(DATA, "skins", skin, skin + ".mhmat"), basemesh, skin_type="GAMEENGINE")

    def add(kind, name, asset_type):
        return HumanService.add_mhclo_asset(
            mhclo_path(kind, name), basemesh, asset_type=asset_type, material_type="GAMEENGINE", subdiv_levels=0
        )

    body_parts = [basemesh, rig]
    body_parts.append(add("hair", HAIR[(gender, stage)], "Hair"))
    body_parts.append(add("eyebrows", "eyebrow001", "Eyebrows"))
    body_parts.append(add("eyelashes", "eyelashes01", "Eyelashes"))
    eyes_dir = os.path.join(DATA, "eyes", "low-poly")
    eyes = HumanService.add_mhclo_asset(
        os.path.join(eyes_dir, [f for f in os.listdir(eyes_dir) if f.endswith(".mhclo")][0]),
        basemesh, asset_type="Eyes", material_type="GAMEENGINE", subdiv_levels=0,
    )
    body_parts.append(eyes)
    for name, color in UNDERWEAR[gender]:
        under = add("clothes", name, "Clothes")
        under.name = "underwear_" + name
        body_parts.append(under)
    # Tüm kıyafetler gövde sadeleştirilmeden önce uydurulur (köşe numaraları tam gövdeye göredir).
    cloths = {}
    for key, (m_name, f_name) in CLOTHES.items():
        name = m_name if male else f_name
        try:
            cloth = add("clothes", name, "Clothes")
        except Exception as exc:  # varlık bu cinsiyete uymayabilir
            print("SKIP", key, exc)
            continue
        cloth.name = "cloth_" + key
        refine(cloth)
        transfer_weights(cloth, basemesh, rig)
        cloths[key] = (cloth, name)

    bake_body(basemesh)
    shrink_textures()
    for o in body_parts:
        if o.type == "MESH" and o.name.startswith("underwear_"):
            set_flat(o, "#e9e9ee")
    for cloth, _ in cloths.values():
        cloth.hide_set(False)
    export(body_parts, os.path.join(out_dir, f"body_{gender}_{stage}.glb"))

    # Kıyafet kümesi: ayrı mesh'ler (düz renk). Gövdenin kıyafetten taşması oyuncunun gördüğü gibi
    # (render'da kırmızı gövde / mavi kıyafet) dinlenme ve hareket pozlarında ölçülür; taşıyorsa kıyafet
    # birkaç adımda şişirilir.
    skin_parts = [o for o in body_parts if o.type == "MESH" and not o.name.startswith("underwear_")]
    hair_name = HAIR[(gender, stage)]
    hair_objs = [o for o in skin_parts if o.name.endswith(hair_name)]
    no_hair = [o for o in skin_parts if o not in hair_objs]
    for o in body_parts:
        if o.type == "MESH" and o.name.startswith("underwear_"):
            o.hide_render = True
    for cloth, _ in cloths.values():
        cloth.hide_render = True
    qa_setup(skin_parts)
    outfit = [rig]
    report = {}
    soft_hats = {"fedora", "cap", "cloche"}
    hat_keys = soft_hats | {"helmet", "motohelmet", "warhelmet", "corinthian", "hood", "mask"}
    hair_variants = []
    for key, (cloth, name) in cloths.items():
        if len(cloth.data.vertices) > 6000:
            decimate(cloth, GARMENT_RATIO)
        flipped = orient_outward(cloth, basemesh, bpy.context.evaluated_depsgraph_get())
        # Uzun saç doğal olarak kıyafetin üstüne düşer; taşma sayılmaz (şapkada ayrıca kırpılır).
        solid = no_hair
        pushed, results = 0.0, {}
        for _step in range(10):
            results, bad = {}, set()
            for pose_name, pose in POSES.items():
                if pose_name == "armsup":
                    continue
                apply_pose(rig, scaled_pose(pose, LONG_LEG_SCALE) if key in LONG_GARMENTS else pose)
                results[pose_name] = round(
                    poke_vertices(cloth, solid, bpy.context.evaluated_depsgraph_get(), collect=bad)[0], 4
                )
            apply_pose(rig, {})
            if max(results.values()) <= 0.004 or pushed >= 0.012:
                break
            inflate_local(cloth, bad, 0.003)
            pushed += 0.003
        if os.environ.get("AVATAR_DEBUG"):
            print("POKEGROUPS", key, sorted(POKE_GROUPS.items(), key=lambda t: -t[1])[:8])
            POKE_GROUPS.clear()
        entry = {"legScale": LONG_LEG_SCALE if key in LONG_GARMENTS else 1.0, "asset": name, "inflated": pushed, "flippedNormals": flipped, "poke": results}
        if key in soft_hats:
            variant = cut_hair_under_hat(hair_objs[0], cloth, key)
            variant.hide_render = True
            hair_variants.append(variant)
            entry["hair"] = "variant"
            apply_pose(rig, {})
            entry["hairPoke"] = round(poke_vertices(cloth, [variant], bpy.context.evaluated_depsgraph_get())[0], 4)
        elif key in hat_keys:
            entry["hair"] = "hidden"
        report[key] = entry
        if os.environ.get("AVATAR_QA"):
            os.makedirs(os.path.join(out_dir, "qa"), exist_ok=True)
            qa_sheet(cloth, no_hair, rig, os.path.join(out_dir, "qa", f"{gender}_{stage}_{key}.png"))
        set_flat(cloth, "#b0b4bc")
        outfit.append(cloth)
    for o in bpy.data.objects:
        o.hide_render = False
    outfit.extend(hair_variants)
    export(outfit, os.path.join(out_dir, f"outfit_{gender}_{stage}.glb"), texcoords=False)
    with open(os.path.join(out_dir, f"outfit_{gender}_{stage}.report.json"), "w", encoding="utf-8") as fh:
        json.dump(report, fh, indent=1)


os.makedirs(out_dir, exist_ok=True)
for st in STAGES:
    for gd in GENDERS:
        print("BUILD", st, gd)
        build(st, gd)
print("ALLDONE")

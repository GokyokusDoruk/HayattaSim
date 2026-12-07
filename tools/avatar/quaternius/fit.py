"""Oyunun kıyafetlerini (MakeHuman, CC0) Quaternius Universal Base Characters (CC0) gövdelerine giydirir.

Adımlar (her cinsiyet için):
1. Kaynak eklem konumları: MakeHuman kıyafet dosyalarındaki iskelet ağın ~0.8 m altında kaydedilmiş
   (kadın kıyafeti erkek iskeletiyle). Gerçek eklemler kemik ağırlıklarının %50/%50 geçtiği
   halkaların merkezinden bulunur.
2. Kemik çerçeveleriyle aktarım: her kemik için eklemden çocuğa giden eksenle kurulan çerçeve; köşe,
   kaynak çerçeveden hedef çerçeveye (kemik boyu oranında uzatılarak) ağırlıklı taşınır.
3. Yüzeye oturtma: gövdenin en yakın yüzey noktasına göre işaretli mesafe ölçülür. İçeri giren köşe
   en az `clear` kadar dışarı itilir, gövdeye yakın ama boşlukta kalan köşe gövdeye çekilir; yer
   değiştirme alanı örgü üzerinde yumuşatılır (kırışık / sivri uç olmasın).
4. Kemik ağırlıkları: gövdeye yakın köşeler ağırlığı en yakın gövde üçgeninden (barisentrik) alır,
   böylece animasyonda deriyle aynı hareket eder ve kaymaz. Uzak kısımlar (cüppe eteği, şapka kenarı)
   kaynağın ağırlıklarını kemik adıyla eşleyerek kullanır.
5. Taşma testi: animasyon kütüphanesinden zorlu karelerde (koşu, diz çökme, oturma...) gövde ve kıyafet
   aynı iskeletle pozlanır; gövdenin içine giren kıyafet köşeleri bulunur, o bölgede boşluk artırılıp
   (en çok `clear_max`) yeniden oturtulur.

Çıktı: `avatar_<cinsiyet>.glb` (gövde + gözler + kaşlar + saçlar + kıyafetler, tek iskelet) ve
`avatar_<cinsiyet>.report.json`.
"""

from __future__ import annotations

import io
import json
import os
import sys

import numpy as np
from scipy.sparse import coo_matrix
from scipy.spatial import cKDTree

import gltf_io as G

HERE = os.path.dirname(os.path.abspath(__file__))
REPO = os.path.abspath(os.path.join(HERE, "..", "..", ".."))
AVATARS = os.path.join(REPO, "apps", "mobile", "assets", "avatars")

# Kıyafet: (boşluk m, en çok boşluk m, gövdeye çekme oranı)
GARMENTS: dict[str, tuple[float, float, float]] = {
    "tshirt": (0.005, 0.016, 0.7),
    "polo": (0.006, 0.016, 0.7),
    "sweater": (0.009, 0.020, 0.6),
    "suit": (0.010, 0.022, 0.6),
    "armor": (0.016, 0.030, 0.5),
    "robe": (0.010, 0.022, 0.5),
    "tunic": (0.009, 0.020, 0.5),
    "cargo": (0.007, 0.018, 0.6),
    "wool": (0.007, 0.018, 0.6),
    "shorts": (0.006, 0.016, 0.7),
    "vikingpants": (0.009, 0.020, 0.6),
    "shoe": (0.004, 0.012, 0.6),
    "boot": (0.005, 0.014, 0.6),
    "dress": (0.004, 0.012, 0.6),
    "fedora": (0.006, 0.014, 0.6),
    "cap": (0.005, 0.014, 0.7),
    "cloche": (0.005, 0.014, 0.7),
    "helmet": (0.008, 0.018, 0.4),
    "hood": (0.008, 0.018, 0.5),
    "mask": (0.006, 0.016, 0.5),
}
# Gövdeye "yakın" kabul edilen bant (bunun ötesi serbest kumaş).
TIGHT = 0.035
# Ağırlıkta gövdeden kaynağa geçiş bandı.
W_NEAR, W_FAR = 0.03, 0.07

HAIRS = {
    "male": ["Hair_SimpleParted", "Hair_Buzzed", "Hair_Beard"],
    "female": ["Hair_Long", "Hair_Buns", "Hair_BuzzedFemale"],
}

# Taşma testi için animasyon kareleri (klip, zaman oranları).
QA_CLIPS = [
    ("Idle_Loop", [0.0, 0.5]),
    ("Jog_Fwd_Loop", [0.0, 0.25, 0.5, 0.75]),
    ("Walk_Loop", [0.0, 0.5]),
    ("Fixing_Kneeling", [0.3, 0.6]),
    ("Idle_Talking_Loop", [0.3, 0.7]),
    ("Interact", [0.5]),
]

MAIN_BONES = [
    "pelvis", "spine_01", "spine_02", "spine_03", "neck_01", "Head",
    "clavicle_l", "upperarm_l", "lowerarm_l", "hand_l",
    "clavicle_r", "upperarm_r", "lowerarm_r", "hand_r",
    "thigh_l", "calf_l", "foot_l", "ball_l",
    "thigh_r", "calf_r", "foot_r", "ball_r",
]
CHILD = {
    "pelvis": "spine_01", "spine_01": "spine_02", "spine_02": "spine_03", "spine_03": "neck_01",
    "neck_01": "Head",
    "clavicle_l": "upperarm_l", "upperarm_l": "lowerarm_l", "lowerarm_l": "hand_l",
    "clavicle_r": "upperarm_r", "upperarm_r": "lowerarm_r", "lowerarm_r": "hand_r",
    "thigh_l": "calf_l", "calf_l": "foot_l", "foot_l": "ball_l",
    "thigh_r": "calf_r", "calf_r": "foot_r", "foot_r": "ball_r",
}
PARENT = {c: p for p, c in CHILD.items()}
PARENT.update({"thigh_l": "pelvis", "thigh_r": "pelvis", "clavicle_l": "spine_03", "clavicle_r": "spine_03"})


def region_sets(jnames: list[str]) -> np.ndarray:
    """(nj, nj): kemik i'ye bağlı kıyafet, kemik j bölgesindeki gövdeyle karşılaştırılır mı?
    Kendisi, ana kemik zincirindeki ebeveyni/çocuğu ve parmak→el eşlemesi."""
    n = len(jnames)
    idx = {nm: i for i, nm in enumerate(jnames)}
    fb = [frame_bone(nm) for nm in jnames]
    R = np.zeros((n, n), bool)
    for i in range(n):
        for j in range(n):
            a, b = fb[i], fb[j]
            R[i, j] = a == b or PARENT.get(a) == b or PARENT.get(b) == a
    return R


def canon(name: str) -> str:
    """Kaynak kemik adını hedef iskeletteki ada çevirir (head→Head, Root→pelvis...)."""
    low = name.lower()
    if low == "head":
        return "Head"
    if low == "root":
        return "pelvis"
    return name


def frame_bone(name: str) -> str:
    """Parmaklar elin, ayak ucu ayağın çerçevesini kullanır."""
    if name in MAIN_BONES:
        return name
    for side in ("_l", "_r"):
        if name.endswith(side) and any(f in name for f in ("thumb", "index", "middle", "ring", "pinky")):
            return "hand" + side
    if name.startswith("ball_leaf"):
        return "ball" + name[-2:]
    return "pelvis"


# ---------------------------------------------------------------------------------------------
# Eklem konumları


def estimate_source_joints(parts: list[G.SkinnedPart]) -> dict[str, np.ndarray]:
    """Kaynak eklemleri ağırlık geçiş halkalarının merkezinden bulur."""
    pts: dict[str, list[np.ndarray]] = {}
    for child in MAIN_BONES:
        parent = PARENT.get(child)
        if parent is None:
            continue
        acc = []
        for p in parts:
            names = [canon(n) for n in p.joint_names]
            if child not in names or parent not in names:
                continue
            wc = np.zeros(len(p.rest))
            wp = np.zeros(len(p.rest))
            for k in range(4):
                jn = np.array(names)[p.joints[:, k]]
                wc += np.where(jn == child, p.weights[:, k], 0)
                wp += np.where(jn == parent, p.weights[:, k], 0)
            m = (np.abs(wc - 0.5) < 0.15) & (np.abs(wp - 0.5) < 0.15)
            acc.append(p.rest[m])
        cat = np.concatenate(acc) if acc else np.zeros((0, 3))
        if len(cat) >= 8:
            pts[child] = [cat]
    J = {k: v[0].mean(0) for k, v in pts.items()}
    # Simetri: eksik tarafı aynadan tamamla, iki tarafı ortala.
    for b in MAIN_BONES:
        if b.endswith("_l"):
            r = b[:-2] + "_r"
            if b in J and r in J:
                m = (J[b] * [1, 1, 1] + J[r] * [-1, 1, 1]) / 2
                J[b], J[r] = m, m * [-1, 1, 1]
            elif b in J:
                J[r] = J[b] * [-1, 1, 1]
            elif r in J:
                J[b] = J[r] * [-1, 1, 1]
    for b in ("spine_01", "spine_02", "spine_03", "neck_01", "Head"):
        if b in J:
            J[b][0] = 0.0
    if "pelvis" not in J:
        hip = (J["thigh_l"] + J["thigh_r"]) / 2
        J["pelvis"] = hip.copy()
    if "spine_01" not in J:
        J["spine_01"] = J["pelvis"] + (J.get("spine_02", J["pelvis"] + [0, 0.2, 0]) - J["pelvis"]) * 0.4
    return J


def target_joints(g) -> dict[str, np.ndarray]:
    return {k: v[:3, 3].copy() for k, v in G.joint_world(g).items()}


def bone_frames(J: dict[str, np.ndarray], head_top: float) -> dict[str, tuple[np.ndarray, float]]:
    """Kemik çerçevesi (4x4, sütunlar x,y,z ekseni + köken) ve kemik boyu."""
    out = {}
    for b in MAIN_BONES:
        o = J[b]
        if b in CHILD and CHILD[b] in J:
            y = J[CHILD[b]] - o
        elif b == "Head":
            y = np.array([0.0, head_top - o[1], 0.0])
        elif b.startswith("hand"):
            y = J[b] - J["lowerarm" + b[-2:]]
            y = y / np.linalg.norm(y) * 0.08
        else:  # ball
            y = np.array([0.0, 0.0, 0.05])
        length = float(np.linalg.norm(y))
        y = y / length
        ref = np.array([0.0, 1.0, 0.0]) if b.startswith(("foot", "ball")) else np.array([0.0, 0.0, 1.0])
        x = np.cross(y, ref)
        if np.linalg.norm(x) < 1e-6:
            x = np.cross(y, [1.0, 0.0, 0.0])
        x /= np.linalg.norm(x)
        z = np.cross(x, y)
        F = np.eye(4)
        F[:3, 0], F[:3, 1], F[:3, 2], F[:3, 3] = x, y, z, o
        out[b] = (F, length)
    return out


def retarget_matrices(src, dst, lateral: dict[str, float]) -> dict[str, np.ndarray]:
    M = {}
    for b in MAIN_BONES:
        Fs, ls = src[b]
        Fd, ld = dst[b]
        s = ld / ls if b in CHILD else 1.0
        lat = lateral.get(b, 1.0)
        S = np.diag([lat, s, lat, 1.0])
        M[b] = Fd @ S @ np.linalg.inv(Fs)
    return M


# ---------------------------------------------------------------------------------------------
# Gövde yüzeyi


class Surface:
    """Gövde yüzeyinde yoğun örnekler: en yakın nokta, normal ve barisentrik ağırlık sorgusu."""

    def __init__(self, V: np.ndarray, N: np.ndarray, T: np.ndarray, levels: int = 4):
        self.V, self.N, self.T = V, N, T
        bary = []
        for i in range(levels + 1):
            for j in range(levels + 1 - i):
                bary.append((i / levels, j / levels, 1 - (i + j) / levels))
        B = np.array(bary)
        self.B = B
        tri = np.repeat(np.arange(len(T)), len(B))
        bb = np.tile(B, (len(T), 1))
        self.tri, self.bb = tri, bb
        self.rebuild(V, N)

    def rebuild(self, V: np.ndarray, N: np.ndarray) -> None:
        T, tri, bb = self.T, self.tri, self.bb
        P = (V[T[tri]] * bb[:, :, None]).sum(1)
        n = (N[T[tri]] * bb[:, :, None]).sum(1)
        n /= np.linalg.norm(n, axis=1, keepdims=True) + 1e-12
        self.P, self.Pn = P, n
        self.tree = cKDTree(P)

    def query(self, X: np.ndarray, k: int = 4):
        d, i = self.tree.query(X, k=k)
        if k == 1:
            d, i = d[:, None], i[:, None]
        # k komşu ortalaması: dirsek/koltuk altı gibi yerlerde normal titremesin.
        w = 1.0 / (d + 1e-4)
        w /= w.sum(1, keepdims=True)
        p = (self.P[i] * w[:, :, None]).sum(1)
        n = (self.Pn[i] * w[:, :, None]).sum(1)
        n /= np.linalg.norm(n, axis=1, keepdims=True) + 1e-12
        s = ((X - p) * n).sum(1)
        return s, n, i[:, 0]


def enforce_clearance(Y, clear_v, surf, BV, BN, A, deg, iters: int = 4):
    """Kıyafeti dinlenme pozunda gövdenin kesin dışına alır, iki yönden:
    - kıyafet köşesi deri yüzeyinin altındaysa (en yakın tek nokta normaliyle) dışarı itilir;
    - deri köşesi kıyafet köşelerinin arasından dışarı çıkıyorsa (kaslı omuz, göğüs) en yakın kıyafet
      köşeleri o derinin önüne itilir. Yer değiştirme komşulara yayılır ki kumaş buruşmasın."""
    for _ in range(iters):
        s1, n1, _ = surf.query(Y, k=1)
        under = s1 < clear_v
        push = np.zeros_like(Y)
        push[under] = (clear_v[under] - s1[under])[:, None] * n1[under]
        tree = cKDTree(Y)
        d, i = tree.query(BV)
        near = d < 0.04
        ahead = ((Y[i] - BV) * BN).sum(1)
        lateral = np.linalg.norm((Y[i] - BV) - ahead[:, None] * BN, axis=1)
        # Yalnız kumaşın tam altındaki deri (yaka/kol ağzı dışındaki deri kumaşı itmesin).
        need = near & (lateral < 0.012) & (ahead < clear_v[i])
        amt = np.where(need, clear_v[i] - ahead, 0.0)
        body_push = np.zeros_like(Y)
        best = np.zeros(len(Y))
        for v in np.nonzero(need)[0]:
            j = i[v]
            if amt[v] > best[j]:
                best[j] = amt[v]
                body_push[j] = amt[v] * BN[v]
        push = np.where((np.linalg.norm(body_push, axis=1) > np.linalg.norm(push, axis=1))[:, None], body_push, push)
        if not np.any(push):
            break
        need_len = np.linalg.norm(push, axis=1)
        sm = smooth(push, A, deg, 3, 0.5)
        got = np.linalg.norm(sm, axis=1)
        scale = np.where(got > 1e-9, np.maximum(1, need_len / np.maximum(got, 1e-9)), 1)
        Y = Y + sm * scale[:, None]
    return Y



def adjacency(n: int, T: np.ndarray):
    e = np.vstack([T[:, [0, 1]], T[:, [1, 2]], T[:, [2, 0]]])
    e = np.vstack([e, e[:, ::-1]])
    A = coo_matrix((np.ones(len(e)), (e[:, 0], e[:, 1])), shape=(n, n)).tocsr()
    A.data[:] = 1.0
    deg = np.asarray(A.sum(1)).ravel()
    deg[deg == 0] = 1
    return A, deg


def smooth(field: np.ndarray, A, deg, iters: int, lam: float = 0.6) -> np.ndarray:
    f = field.copy()
    for _ in range(iters):
        avg = (A @ f) / deg[:, None]
        f = f + lam * (avg - f)
    return f


def weld(V: np.ndarray, T: np.ndarray, eps: float = 1e-5):
    """UV dikişlerinde ayrılmış köşeleri konumla birleştirir (yumuşatma dikişte açılmasın)."""
    key = np.round(V / eps).astype(np.int64)
    _, inv = np.unique(key, axis=0, return_inverse=True)
    return inv.ravel(), T if T is None else inv.ravel()[T]


# ---------------------------------------------------------------------------------------------
# Animasyon (taşma testi için ileri kinematik)


class Rig:
    def __init__(self, g):
        self.g = g
        self.loc = [G.local_matrix(n) for n in g.nodes]
        self.names = {n.name: i for i, n in enumerate(g.nodes)}
        skin = g.skins[0]
        self.joints = skin.joints
        self.ibm = G.accessor(g, skin.inverseBindMatrices).reshape(-1, 4, 4).transpose(0, 2, 1)
        self.jnames = [g.nodes[j].name for j in skin.joints]

    def pose(self, anim_g, anim, t: float, mann_pelvis: np.ndarray) -> np.ndarray:
        loc = [m.copy() for m in self.loc]
        rest_pelvis = self.loc[self.names["pelvis"]][:3, 3].copy()
        for ch in anim.channels:
            name = anim_g.nodes[ch.target.node].name
            if name not in self.names:
                continue
            i = self.names[name]
            smp = anim.samplers[ch.sampler]
            tin = G.accessor(anim_g, smp.input).ravel()
            out = G.accessor(anim_g, smp.output)
            k = int(np.clip(np.searchsorted(tin, t), 0, len(tin) - 1))
            v = out[k]
            node = self.g.nodes[i]
            if ch.target.path == "rotation":
                tr = loc[i][:3, 3].copy()
                sc = node.scale or [1, 1, 1]
                loc[i] = G.trs(tr, v, sc)
            elif ch.target.path == "translation" and name == "pelvis":
                loc[i][:3, 3] = rest_pelvis + (v - mann_pelvis)
        W = G.world_matrices(self.g, loc)
        return np.stack([W[j] @ self.ibm[k] for k, j in enumerate(self.joints)])


def skin_points(mats, X, J, Wt):
    ph = np.c_[X, np.ones(len(X))]
    out = np.zeros((len(X), 3))
    for k in range(4):
        out += Wt[:, k : k + 1] * np.einsum("nij,nj->ni", mats[J[:, k]], ph)[:, :3]
    return out


def skin_normals(mats, N, J, Wt):
    out = np.zeros_like(N)
    for k in range(4):
        out += Wt[:, k : k + 1] * np.einsum("nij,nj->ni", mats[J[:, k], :3, :3], N)
    return out / (np.linalg.norm(out, axis=1, keepdims=True) + 1e-12)


# ---------------------------------------------------------------------------------------------


def top4(J: np.ndarray, W: np.ndarray):
    """(n, k) dizin/ağırlıktan en büyük 4'ü, toplamı 1."""
    order = np.argsort(-W, axis=1)[:, :4]
    J4 = np.take_along_axis(J, order, 1)
    W4 = np.take_along_axis(W, order, 1)
    W4 /= W4.sum(1, keepdims=True) + 1e-12
    return J4, W4


def merge_weights(Ja, Wa, Jb, Wb, t):
    J = np.concatenate([Ja, Jb], 1)
    W = np.concatenate([Wa * t[:, None], Wb * (1 - t)[:, None]], 1)
    # Aynı kemiği topla.
    n, k = J.shape
    for a in range(k):
        for b in range(a + 1, k):
            same = J[:, a] == J[:, b]
            W[same, a] += W[same, b]
            W[same, b] = 0
    return top4(J, W)


def fit_gender(gender: str, ubc: str, ual_path: str, out_dir: str, qa_iters: int = 3) -> dict:
    body_g = G.load(os.path.join(ubc, "Base Characters", "Godot - UE", f"Superhero_{gender.title()}_FullBody.gltf"))
    parts = G.skinned_parts(body_g)
    body = max(parts, key=lambda p: len(p.rest))
    jnames = body.joint_names
    jindex = {n: i for i, n in enumerate(jnames)}
    BV, BN, BT = body.rest, body.normals, body.indices
    head_top = BV[:, 1].max()
    # Yüzey: UV dikişinde ayrılan köşeleri birleştirerek normaller yumuşasın.
    surf = Surface(BV, BN, BT)
    dstJ = target_joints(body_g)
    dst = bone_frames(dstJ, head_top)

    src_g = G.load(os.path.join(AVATARS, f"outfit_{gender}_adulthood.glb"))
    cloth = [p for p in G.skinned_parts(src_g) if p.name.startswith("cloth_")]
    srcJ = estimate_source_joints(cloth)
    mh_body = G.load(os.path.join(AVATARS, f"body_{gender}_adulthood.glb"))
    src_top = max(p.rest[:, 1].max() for p in G.skinned_parts(mh_body) if p.name == "Human")
    src = bone_frames(srcJ, src_top)
    # Yanal ölçek: omuz ve kalça genişliği oranı (gövde kalınlığı yüzeye oturtmada düzelir).
    sh = np.linalg.norm(dstJ["upperarm_l"] - dstJ["upperarm_r"]) / np.linalg.norm(srcJ["upperarm_l"] - srcJ["upperarm_r"])
    hp = np.linalg.norm(dstJ["thigh_l"] - dstJ["thigh_r"]) / np.linalg.norm(srcJ["thigh_l"] - srcJ["thigh_r"])
    lateral = {"spine_02": sh, "spine_03": sh, "neck_01": 1.0, "pelvis": hp, "spine_01": (sh + hp) / 2}
    M = retarget_matrices(src, dst, lateral)

    # Her yüzey örneğinin baskın kemiği (taşma testinde bölge eşleşmesi için).
    tri_dom = body.joints[BT[:, 0], np.argmax(body.weights[BT[:, 0]], 1)]
    sample_dom = tri_dom[surf.tri]

    # Animasyonlar (taşma testi).
    ual = G.load(ual_path)
    anims = {a.name: a for a in ual.animations}
    mann_pelvis = np.array(next(n for n in ual.nodes if n.name == "pelvis").translation)
    rig = Rig(body_g)
    qa_frames = []
    for clip, fracs in QA_CLIPS:
        a = anims[clip]
        dur = float(G.accessor(ual, a.samplers[0].input).max())
        for f in fracs:
            mats = rig.pose(ual, a, f * dur, mann_pelvis)
            PV = skin_points(mats, BV, body.joints, body.weights)
            PN = skin_normals(mats, BN, body.joints, body.weights)
            qa_frames.append((f"{clip}@{f}", mats, PV, PN))

    report: dict = {"gender": gender, "source_joints": {k: v.round(3).tolist() for k, v in srcJ.items()}, "garments": {}}
    out_parts = []
    for p in cloth:
        key = p.name[len("cloth_"):]
        clear, clear_max, pull = GARMENTS[key]
        names = [canon(n) for n in p.joint_names]
        # 2. kemik çerçeveleriyle aktarım
        X = np.zeros_like(p.rest)
        ph = np.c_[p.rest, np.ones(len(p.rest))]
        for k in range(4):
            fb = [frame_bone(n) for n in names]
            mats = np.stack([M[b] for b in fb])[p.joints[:, k]]
            X += p.weights[:, k : k + 1] * np.einsum("nij,nj->ni", mats, ph)[:, :3]
        weld_idx, _ = weld(p.rest, None)
        nw = weld_idx.max() + 1
        Tw = weld_idx[p.indices]
        A, deg = adjacency(nw, Tw)
        # Birleştirilmiş köşe uzayında çalış.
        Xw = np.zeros((nw, 3))
        np.add.at(Xw, weld_idx, X)
        cnt = np.bincount(weld_idx, minlength=nw)[:, None]
        Xw /= cnt

        # Kaynak ağırlıkları hedef dizinlerine
        src_J = np.zeros((len(X), 4), np.int64)
        for k in range(4):
            src_J[:, k] = [jindex.get(names[j], jindex["pelvis"]) for j in p.joints[:, k]]
        src_W = p.weights.copy()
        Jw_src = np.zeros((nw, 4), np.int64)
        Ww_src = np.zeros((nw, 4))
        Jw_src[weld_idx] = src_J
        Ww_src[weld_idx] = src_W

        clear_v = np.full(nw, clear)
        orig_offset = None
        for it in range(qa_iters + 1):
            # 3. yüzeye oturtma
            s0, n0, _ = surf.query(Xw)
            if orig_offset is None:
                orig_offset = s0.copy()
            s0 = orig_offset
            target = s0.copy()
            low = s0 < clear_v
            target[low] = clear_v[low]
            band = (s0 >= clear_v) & (s0 < TIGHT)
            fade = 1 - (s0[band] - clear_v[band]) / (TIGHT - clear_v[band])
            target[band] = s0[band] - (s0[band] - clear_v[band]) * pull * fade
            disp = (target - s0)[:, None] * n0
            disp = smooth(disp, A, deg, 12, 0.5)
            Y = Xw + disp
            # Yumuşatma sonrası hâlâ içerde kalanları kesin it.
            Y = enforce_clearance(Y, clear_v, surf, BV, BN, A, deg)
            s_fin, _, nearest = surf.query(Y)

            # 4. ağırlıklar: gövdeye yakınsa en yakın gövde örneğinin üçgeninden
            tri = surf.tri[nearest]
            bb = surf.bb[nearest]
            TJ = body.joints[BT[tri]]  # (n,3,4)
            TW = body.weights[BT[tri]] * bb[:, :, None]
            Jb, Wb = top4(TJ.reshape(nw, 12), TW.reshape(nw, 12))
            t = np.clip((W_FAR - s_fin) / (W_FAR - W_NEAR), 0, 1)
            # Ayak/şapka gibi tek kemikli parçalar da gövdeyi izlesin.
            Jf, Wf = merge_weights(Jb, Wb, Jw_src, Ww_src, t)
            # Serbest kısımda ağırlık geçişi yumuşasın; gövdeye yapışık köşeler deriyi birebir izlesin.
            loose = t < 0.999
            if loose.any():
                D = np.zeros((nw, len(jnames)))
                np.add.at(D, (np.repeat(np.arange(nw), 4), Jf.ravel()), Wf.ravel())
                Ds = smooth(D, A, deg, 2, 0.5)
                D[loose] = Ds[loose]
                Jf, Wf = top4(np.tile(np.arange(len(jnames)), (nw, 1)), D)

            # 5. taşma testi
            # Yalnız kıyafet köşesinin bağlı olduğu bölgeyle (kemik ve komşuları) karşılaştır: kol inince
            # kolun gövdeye değmesi gövdenin kendi derisinde de olur, kıyafet taşması sayılmaz.
            gar_dom = Jf[np.arange(nw), np.argmax(Wf, 1)]
            gar_ok = region_sets(jnames)[gar_dom]  # (n, nj) bool
            worst = np.zeros(nw)
            frame_stats = {}
            folds: dict[str, float] = {}
            for fname, mats, PV, PN in qa_frames:
                GV = skin_points(mats, Y, Jf, Wf)
                surf_p = Surface.__new__(Surface)
                surf_p.T, surf_p.tri, surf_p.bb = BT, surf.tri, surf.bb
                surf_p.rebuild(PV, PN)
                sp, _, near = surf_p.query(GV)
                own = gar_ok[np.arange(nw), sample_dom[near]]
                # Kendi deri noktasına göre (ağırlığın alındığı nokta): kıyafet deriyi izliyor mu?
                so = ((GV - surf_p.P[nearest]) * surf_p.Pn[nearest]).sum(1)
                fold = (sp < 0) & (t > 0.5) & own & (so >= 0)
                folds[fname] = round(float(fold.mean()) * 100, 2)
                sp = so
                pen = (sp < 0) & (t > 0.5)
                own = np.ones(nw, bool)
                frame_stats[fname] = round(float(pen.mean()) * 100, 2)
                worst = np.maximum(worst, np.clip(-sp, 0, None) * ((t > 0.5) & own))
            bad = worst > 0.001
            pct = float(bad.mean() * 100)
            if it == qa_iters or pct < 0.3:
                break
            grow = smooth((worst + 0.003)[:, None] * bad[:, None], A, deg, 4, 0.5).ravel()
            clear_v = np.minimum(clear_v + grow * 1.2, clear_max)

        rep = {
            "rest_min_clearance_mm": round(float(s_fin[t > 0.5].min()) * 1000, 1) if (t > 0.5).any() else None,
            "penetrating_pct": round(pct, 2),
            "per_frame_pct": frame_stats,
            "max_depth_mm": round(float(worst.max()) * 1000, 1),
            "body_fold_pct": folds,
            "iterations": it,
            "vertices": int(nw),
        }
        report["garments"][key] = rep
        print(f"  {gender} {key:12s} taşma %{pct:5.2f}  iter {it}  min boşluk {rep['rest_min_clearance_mm']} mm", flush=True)
        # Birleştirilmişten açık köşelere geri
        out_parts.append(
            {
                "name": p.name,
                "pos": Y[weld_idx],
                "joints": Jf[weld_idx],
                "weights": Wf[weld_idx],
                "indices": p.indices,
            }
        )

    # Saçlar: kafa kemiğine bağlı; saç dosyasındaki kafa ile gövdenin kafası arasındaki fark kadar taşınır.
    hairs = []
    for h in HAIRS[gender]:
        hg = G.load(os.path.join(ubc, "Hairstyles", "Rigged to Head Bone", "glTF (Godot -Unreal)", f"{h}.gltf"))
        hp_ = G.skinned_parts(hg)[0]
        hj = target_joints(hg)["Head"]
        pos = hp_.rest + (dstJ["Head"] - hj)
        hairs.append({"name": "hair_" + h[len("Hair_"):].lower(), "part": hp_, "pos": pos, "g": hg})

    report["layer_push_mm"] = apply_layers(out_parts, surf)
    cover, bit_of = coverage(out_parts, BV, BN, BT)
    for name, bits in garment_coverage(out_parts, bit_of, surf).items():
        next(q for q in out_parts if q["name"] == name)["cover"] = bits
    report["covered_body_vertices"] = {n: int(((cover >> b) & 1).sum()) for n, b in bit_of.items()}
    print(f"  {gender} katman itme (mm): {report['layer_push_mm']}", flush=True)
    write_glb(os.path.join(out_dir, f"avatar_{gender}.glb"), body_g, parts, out_parts, hairs, jindex["Head"], cover, bit_of)
    with open(os.path.join(out_dir, f"avatar_{gender}.report.json"), "w", encoding="utf-8") as f:
        json.dump(report, f, indent=1, ensure_ascii=False)
    return report



# ---------------------------------------------------------------------------------------------
# Katmanlar ve gövde maskesi

SHOES = ["shoe", "boot", "dress"]
BOTTOMS = ["cargo", "wool", "shorts", "vikingpants"]
TOPS = ["tshirt", "polo", "sweater", "armor", "tunic"]
FULL = ["suit", "robe"]
# (dış, iç): dıştaki parça içtekinin en az LAYER_GAP dışında kalır (birlikte giyilince çakışmasın).
LAYERS = [(BOTTOMS, SHOES), (FULL, SHOES), (TOPS, BOTTOMS)]
LAYER_GAP = 0.004
LAYER_REACH = 0.03
HATS = {"fedora", "cap", "cloche", "helmet", "hood", "mask"}


def vnormals(V: np.ndarray, T: np.ndarray) -> np.ndarray:
    N = np.zeros_like(V)
    fn = np.cross(V[T[:, 1]] - V[T[:, 0]], V[T[:, 2]] - V[T[:, 0]])
    for k in range(3):
        np.add.at(N, T[:, k], fn)
    wi, _ = weld(V, None)
    S = np.zeros((wi.max() + 1, 3))
    np.add.at(S, wi, N)
    N = S[wi]
    return N / (np.linalg.norm(N, axis=1, keepdims=True) + 1e-12)


def outward(surf_body: "Surface", V: np.ndarray, N: np.ndarray) -> np.ndarray:
    """Kıyafet normallerini gövdeden dışarı bakacak şekilde çevirir."""
    _, nb, _ = surf_body.query(V)
    flip = (N * nb).sum(1) < 0
    N = N.copy()
    N[flip] *= -1
    return N


def apply_layers(parts: list[dict], surf_body: "Surface") -> dict[str, float]:
    by = {p["name"][len("cloth_"):]: p for p in parts}
    moved: dict[str, float] = {}
    for outer, inner in LAYERS:
        ins = [by[k] for k in inner if k in by]
        if not ins:
            continue
        V = np.concatenate([q["pos"] for q in ins])
        off = np.cumsum([0] + [len(q["pos"]) for q in ins])
        T = np.concatenate([q["indices"] + off[i] for i, q in enumerate(ins)])
        N = outward(surf_body, V, vnormals(V, T))
        inner_surf = Surface(V, N, T, levels=2)
        for k in outer:
            if k not in by:
                continue
            o = by[k]
            s, n, _ = inner_surf.query(o["pos"])
            d, _ = inner_surf.tree.query(o["pos"])
            hit = (s < LAYER_GAP) & (d < LAYER_REACH)
            push = np.where(hit, LAYER_GAP - s, 0.0)
            wi, _ = weld(o["pos"], None)
            nw = wi.max() + 1
            A, deg = adjacency(nw, wi[o["indices"]])
            disp = np.zeros((nw, 3))
            np.add.at(disp, wi, push[:, None] * n)
            disp /= np.bincount(wi, minlength=nw)[:, None]
            # Komşulara yayarak yumuşat; itilmesi gereken köşe en az o kadar itilsin.
            sm = smooth(disp, A, deg, 6, 0.5)
            need = np.linalg.norm(disp, axis=1)
            got = np.linalg.norm(sm, axis=1)
            scale = np.where(got > 1e-9, np.maximum(1, need / np.maximum(got, 1e-9)), 1)
            disp = sm * scale[:, None]
            o["pos"] = o["pos"] + disp[wi]
            moved[k] = round(float(np.linalg.norm(disp, axis=1).max()) * 1000, 1)
    return moved


def garment_coverage(parts: list[dict], bit_of: dict[str, int], surf_body: "Surface") -> dict[str, np.ndarray]:
    """Alttaki giysinin (pantolon, ayakkabı) üstteki giysinin örttüğü köşeleri: birlikte giyilince
    alttaki kısım çizilmez, böylece hareket sırasında birbirinin içinden geçemezler."""
    by = {p["name"][len("cloth_"):]: p for p in parts}
    out: dict[str, np.ndarray] = {}
    for outer, inner in LAYERS:
        for ik in inner:
            if ik not in by:
                continue
            q = by[ik]
            N = outward(surf_body, q["pos"], vnormals(q["pos"], q["indices"]))
            wi, _ = weld(q["pos"], None)
            nw = wi.max() + 1
            A, deg = adjacency(nw, wi[q["indices"]])
            bits = out.setdefault(q["name"], np.zeros(len(q["pos"]), np.int64))
            for ok in outer:
                if ok not in by:
                    continue
                o = by[ok]
                d, i = cKDTree(o["pos"]).query(q["pos"])
                ahead = ((o["pos"][i] - q["pos"]) * N).sum(1)
                cov = (d < 0.045) & (ahead > -0.002)
                cw = np.ones(nw, bool)
                np.logical_and.at(cw, wi, cov)
                nb_un = (A @ (~cw).astype(float)) > 0
                cw = cw & ~nb_un
                bits[cw[wi]] |= 1 << bit_of[o["name"]]
    return out


def coverage(parts: list[dict], body_V: np.ndarray, body_N: np.ndarray, body_T: np.ndarray):
    """Her kıyafetin tamamen örttüğü gövde köşeleri (bit maskesi). Kenarlardan 1 halka geri çekilir ki
    yaka, kol ağzı ve paçada boşluk görünmesin."""
    bits = np.zeros(len(body_V), np.int64)
    bit_of: dict[str, int] = {}
    wi, _ = weld(body_V, None)
    nw = wi.max() + 1
    A, deg = adjacency(nw, wi[body_T])
    for p in parts:
        key = p["name"][len("cloth_"):]
        if key in HATS:
            continue
        b = len(bit_of)
        bit_of[p["name"]] = b
        tree = cKDTree(p["pos"])
        d, i = tree.query(body_V)
        g = p["pos"][i]
        outside = ((g - body_V) * body_N).sum(1) > -0.002
        cov = (d < 0.045) & outside
        cw_all = np.ones(nw, bool)
        np.logical_and.at(cw_all, wi, cov)
        cw = cw_all
        for _ in range(1):
            nb_un = (A @ (~cw).astype(float)) > 0
            cw = cw & ~nb_un
        bits[cw[wi]] |= 1 << b
    return bits, bit_of

# ---------------------------------------------------------------------------------------------
# GLB yazımı


class Builder:
    def __init__(self):
        import pygltflib as P

        self.P = P
        self.g = P.GLTF2(asset=P.Asset(version="2.0", generator="HayattaSim tools/avatar/quaternius"))
        self.blob = bytearray()

    def view(self, data: bytes, target=None) -> int:
        P = self.P
        while len(self.blob) % 4:
            self.blob.append(0)
        off = len(self.blob)
        self.blob += data
        self.g.bufferViews.append(P.BufferView(buffer=0, byteOffset=off, byteLength=len(data), target=target))
        return len(self.g.bufferViews) - 1

    def acc(self, arr: np.ndarray, kind: str, comp: int, normalized=False, target=None, minmax=False) -> int:
        P = self.P
        dt = {5126: np.float32, 5125: np.uint32, 5123: np.uint16, 5121: np.uint8}[comp]
        a = np.ascontiguousarray(arr.astype(dt))
        v = self.view(a.tobytes(), target)
        n = a.shape[0]
        acc = P.Accessor(bufferView=v, componentType=comp, count=n, type=kind, normalized=normalized or None)
        if minmax:
            flat = a.reshape(n, -1)
            acc.min = flat.min(0).astype(float).tolist()
            acc.max = flat.max(0).astype(float).tolist()
        self.g.accessors.append(acc)
        return len(self.g.accessors) - 1

    def image(self, path: str, size: int, jpeg: bool = True) -> int:
        from PIL import Image

        im = Image.open(path)
        im = im.convert("RGB") if jpeg else im
        if max(im.size) > size:
            im = im.resize((size, size), Image.LANCZOS)
        buf = io.BytesIO()
        if jpeg:
            im.save(buf, "JPEG", quality=86)
        else:
            im.save(buf, "PNG", optimize=True)
        v = self.view(buf.getvalue())
        P = self.P
        self.g.images.append(P.Image(bufferView=v, mimeType="image/jpeg" if jpeg else "image/png"))
        self.g.textures.append(P.Texture(source=len(self.g.images) - 1, sampler=0))
        return len(self.g.textures) - 1

    def save(self, path: str) -> None:
        P = self.P
        self.g.buffers = [P.Buffer(byteLength=len(self.blob))]
        self.g.set_binary_blob(bytes(self.blob))
        self.g.save_binary(path)


def weights_u8(W: np.ndarray) -> np.ndarray:
    q = np.round(W * 255).astype(np.int64)
    diff = 255 - q.sum(1)
    q[np.arange(len(q)), np.argmax(W, 1)] += diff
    return q.astype(np.uint8)


def write_glb(path, body_g, body_parts, garments, hairs, head_joint: int, cover: np.ndarray, bit_of: dict[str, int]) -> None:
    import pygltflib as P

    b = Builder()
    g = b.g
    g.samplers = [P.Sampler(magFilter=9729, minFilter=9987, wrapS=10497, wrapT=10497)]
    base = body_g._base_dir  # type: ignore[attr-defined]

    def tex_of(mat, slot):
        info = getattr(mat.pbrMetallicRoughness, slot, None) if slot == "baseColorTexture" else getattr(mat, slot, None)
        if info is None:
            return None
        src = body_g.images[body_g.textures[info.index].source].uri
        return os.path.join(base, src)

    # İskelet düğümleri (gövde dosyasındaki gibi).
    for n in body_g.nodes:
        if n.mesh is not None:
            continue
        g.nodes.append(P.Node(name=n.name, translation=n.translation, rotation=n.rotation, scale=n.scale, matrix=n.matrix))
    old_to_new = {}
    k = 0
    for i, n in enumerate(body_g.nodes):
        if n.mesh is None:
            old_to_new[i] = k
            k += 1
    for i, n in enumerate(body_g.nodes):
        if n.mesh is None and n.children:
            g.nodes[old_to_new[i]].children = [old_to_new[c] for c in n.children if c in old_to_new]
    skin0 = body_g.skins[0]
    ibm = G.accessor(body_g, skin0.inverseBindMatrices).reshape(-1, 4, 4)
    ibm_acc = b.acc(ibm.reshape(-1, 16), "MAT4", 5126)
    g.skins = [P.Skin(joints=[old_to_new[j] for j in skin0.joints], inverseBindMatrices=ibm_acc)]
    roots = [old_to_new[i] for i in range(len(body_g.nodes)) if i in old_to_new and G.parents(body_g)[i] < 0]
    mesh_nodes: list[int] = []

    def add_mesh(name, pos, nor, uv, joints, weights, idx, mat, extra_attr=None, extras=None):
        attrs = P.Attributes(
            POSITION=b.acc(pos, "VEC3", 5126, target=34962, minmax=True),
            NORMAL=b.acc(nor, "VEC3", 5126, target=34962),
            JOINTS_0=b.acc(joints, "VEC4", 5121, target=34962),
            WEIGHTS_0=b.acc(weights_u8(weights), "VEC4", 5121, normalized=True, target=34962),
        )
        if uv is not None:
            attrs.TEXCOORD_0 = b.acc(uv, "VEC2", 5126, target=34962)
        for k, v in (extra_attr or {}).items():
            setattr(attrs, k, b.acc(v, "SCALAR", 5126, target=34962))
        comp = 5123 if idx.max() < 65535 else 5125
        prim = P.Primitive(attributes=attrs, indices=b.acc(idx.reshape(-1), "SCALAR", comp, target=34963), material=mat)
        g.meshes.append(P.Mesh(name=name, primitives=[prim]))
        g.nodes.append(P.Node(name=name, mesh=len(g.meshes) - 1, skin=0, extras=extras or {}))
        mesh_nodes.append(len(g.nodes) - 1)

    # Gövde parçaları (dokulu malzemeler).
    for p in body_parts:
        mat = body_g.materials[p.material]
        is_body = p is max(body_parts, key=lambda q: len(q.rest))
        pbr = P.PbrMetallicRoughness(metallicFactor=0.0, roughnessFactor=0.75 if is_body else 0.5)
        col = tex_of(mat, "baseColorTexture")
        if is_body:
            light = col.replace("Dark_BaseColor", "Light_BaseColor").replace("Male_Dark", "Male_Ligh")
            light = light.replace(os.path.join("Godot - UE", ""), os.path.join("Textures", ""))
            col = light if os.path.exists(light) else col
            name = "Body"
        else:
            name = "Eyes" if "Eye" in mat.name else "Eyebrows"
        pbr.baseColorTexture = P.TextureInfo(index=b.image(col, 1024 if is_body else 256, jpeg=not name == "Eyebrows"))
        m = P.Material(name=name, pbrMetallicRoughness=pbr, doubleSided=False)
        if name == "Eyebrows":
            m.alphaMode = "MASK"
            m.alphaCutoff = 0.5
            m.doubleSided = True
        if is_body:
            nt = tex_of(mat, "normalTexture")
            if nt:
                m.normalTexture = P.NormalMaterialTexture(index=b.image(nt, 1024))
        g.materials.append(m)
        uv = p.attrs.get("TEXCOORD_0")
        extra = {"_COVER": cover.astype(np.float32)} if is_body else None
        add_mesh(name, p.rest, p.normals, uv, p.joints, p.weights, p.indices, len(g.materials) - 1, extra)

    # Kıyafetler: düz renk, renk çalışma anında verilir.
    g.materials.append(P.Material(name="Cloth", pbrMetallicRoughness=P.PbrMetallicRoughness(baseColorFactor=[0.7, 0.7, 0.72, 1], metallicFactor=0.0, roughnessFactor=0.85), doubleSided=True))
    cloth_mat = len(g.materials) - 1
    for gm in garments:
        extras = {"coverBit": bit_of[gm["name"]]} if gm["name"] in bit_of else None
        extra = {"_COVER": gm["cover"].astype(np.float32)} if "cover" in gm else None
        add_mesh(gm["name"], gm["pos"], vnormals(gm["pos"], gm["indices"]), None, gm["joints"], gm["weights"], gm["indices"], cloth_mat, extra, extras)

    # Saçlar: tek doku, kafa kemiği.
    hair_tex: dict[str, int] = {}
    for h in hairs:
        part = h["part"]
        hg = h["g"]
        mat = hg.materials[part.material]
        src = os.path.join(hg._base_dir, hg.images[hg.textures[mat.pbrMetallicRoughness.baseColorTexture.index].source].uri)
        if src not in hair_tex:
            pbr = P.PbrMetallicRoughness(metallicFactor=0.0, roughnessFactor=0.7)
            pbr.baseColorTexture = P.TextureInfo(index=b.image(src, 512))
            g.materials.append(P.Material(name="Hair", pbrMetallicRoughness=pbr, doubleSided=True))
            hair_tex[src] = len(g.materials) - 1
        n = len(h["pos"])
        J = np.zeros((n, 4), np.int64)
        J[:, 0] = head_joint
        W = np.zeros((n, 4))
        W[:, 0] = 1
        add_mesh(h["name"], h["pos"], part.normals, part.attrs.get("TEXCOORD_0"), J, W, part.indices, hair_tex[src])

    g.scenes = [P.Scene(nodes=roots + mesh_nodes)]
    g.scene = 0
    b.save(path)


# ---------------------------------------------------------------------------------------------
# Animasyon dosyası

CLIPS = [
    "Idle_Loop",
    "Jog_Fwd_Loop",
    "Idle_Talking_Loop",
    "Fixing_Kneeling",
    "Walk_Loop",
    "Interact",
    "Dance_Loop",
    # 2026-12-07: koşuda ara ara depar.
    "Sprint_Loop",
]

# Universal Animation Library 2 (CC0) klipleri: aynı iskelet, kemikler adla eşlenir. Kollarını
# kavuşturup bekleme: boşta duruş döngüsü ve düşünme (2026-11-30). Dosya küçük kalsın diye yalnız
# kullanılanlar alınır; yenisi eklenecekse avatar-actions.ts AVAILABLE_CLIPS de güncellenir.
CLIPS_UAL2 = [
    "Idle_FoldArms_Loop",
    # 2026-12-07: düşünürken "buldum" diye baş sallama; biten görevde başarıda evet, başarısızlıkta
    # hayır diye baş sallama.
    "Yes",
    "Idle_No_Loop",
]


def write_animations(ual_path: str, out: str, clips: list[str] = CLIPS, extra: list[tuple[str, list[str]]] | None = None) -> None:
    """Yalnız iskelet + seçili klipler. Kemik boylarını bozmamak için yalnız dönüş izleri (kalça hariç).

    `extra`: başka kütüphanelerden (ör. UAL2) (yol, klipler); iskelet ilk dosyadan alınır, ek dosyaların
    kemikleri adla eşlenir.
    """
    import pygltflib as P

    u = G.load(ual_path)
    b = Builder()
    g = b.g
    keep = [i for i, n in enumerate(u.nodes) if n.mesh is None]
    remap = {o: k for k, o in enumerate(keep)}
    for i in keep:
        n = u.nodes[i]
        g.nodes.append(P.Node(name=n.name, translation=n.translation, rotation=n.rotation, scale=n.scale, children=[remap[c] for c in (n.children or []) if c in remap]))
    par = G.parents(u)
    g.scenes = [P.Scene(nodes=[remap[i] for i in keep if par[i] < 0])]
    g.scene = 0
    by_name = {g.nodes[k].name: k for k in range(len(g.nodes))}

    def add_clips(src, wanted: list[str]) -> None:
        for a in src.animations:
            if a.name not in wanted:
                continue
            samplers, channels = [], []
            for ch in a.channels:
                name = src.nodes[ch.target.node].name
                if name not in by_name:
                    continue
                if ch.target.path == "scale":
                    continue
                if ch.target.path == "translation" and name != "pelvis":
                    continue
                s = a.samplers[ch.sampler]
                tin = G.accessor(src, s.input)
                vals = G.accessor(src, s.output)
                # Değişmeyen izleri at.
                if np.abs(vals - vals[0]).max() < 1e-5 and ch.target.path == "rotation":
                    rest = np.array(src.nodes[ch.target.node].rotation or [0, 0, 0, 1])
                    if min(np.abs(vals[0] - rest).max(), np.abs(vals[0] + rest).max()) < 1e-4:
                        continue
                ia = b.acc(tin, "SCALAR", 5126, minmax=True)
                oa = b.acc(vals, "VEC4" if ch.target.path == "rotation" else "VEC3", 5126)
                samplers.append(P.AnimationSampler(input=ia, output=oa, interpolation=s.interpolation or "LINEAR"))
                channels.append(P.AnimationChannel(sampler=len(samplers) - 1, target=P.AnimationChannelTarget(node=by_name[name], path=ch.target.path)))
            g.animations.append(P.Animation(name=a.name, samplers=samplers, channels=channels))

    add_clips(u, clips)
    for path, wanted in extra or []:
        add_clips(G.load(path), wanted)
    b.save(out)


if __name__ == "__main__":
    if len(sys.argv) < 4:
        print("kullanım: python fit.py <UniversalBaseCharacters klasörü> <UAL1_Standard.glb> <çıktı> [male|female ...]")
        print("UAL2 klipleri için: UAL2=<UAL2_Standard.glb> ortam değişkeni")
        sys.exit(1)
    ubc, ual, out = sys.argv[1:4]
    genders = sys.argv[4:] or ["male", "female"]
    os.makedirs(out, exist_ok=True)
    if os.environ.get("SKIP_ANIM") != "1":
        ual2 = os.environ.get("UAL2")
        write_animations(ual, os.path.join(out, "animations.glb"), extra=[(ual2, CLIPS_UAL2)] if ual2 else None)
        print("animations.glb yazıldı", flush=True)
    for gnd in genders:
        fit_gender(gnd, ubc, ual, out, int(os.environ.get("QA_ITERS", "3")))

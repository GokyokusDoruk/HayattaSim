"""glTF / GLB okuma-yazma yardımcıları (numpy + pygltflib).

Düğüm dünya matrisleri, deri (skin) eklemleri ve dinlenme pozundaki deri uygulanmış köşe konumları.
"""

from __future__ import annotations

import base64
import os
import struct
from dataclasses import dataclass, field

import numpy as np
import pygltflib

COMP = {5120: np.int8, 5121: np.uint8, 5122: np.int16, 5123: np.uint16, 5125: np.uint32, 5126: np.float32}
NCOMP = {"SCALAR": 1, "VEC2": 2, "VEC3": 3, "VEC4": 4, "MAT4": 16}


def load(path: str) -> pygltflib.GLTF2:
    g = pygltflib.GLTF2().load(path)
    g._base_dir = os.path.dirname(path)  # type: ignore[attr-defined]
    return g


def _buffer_bytes(g: pygltflib.GLTF2, index: int) -> bytes:
    cache = g.__dict__.setdefault("_bufcache", {})
    if index in cache:
        return cache[index]
    buf = g.buffers[index]
    if buf.uri is None:
        data = g.binary_blob()
    elif buf.uri.startswith("data:"):
        data = base64.b64decode(buf.uri.split(",", 1)[1])
    else:
        with open(os.path.join(g._base_dir, buf.uri), "rb") as f:  # type: ignore[attr-defined]
            data = f.read()
    cache[index] = data
    return data


def accessor(g: pygltflib.GLTF2, index: int) -> np.ndarray:
    acc = g.accessors[index]
    n = NCOMP[acc.type]
    dtype = np.dtype(COMP[acc.componentType])
    if acc.bufferView is None:
        return np.zeros((acc.count, n), dtype)
    bv = g.bufferViews[acc.bufferView]
    data = _buffer_bytes(g, bv.buffer)
    start = (bv.byteOffset or 0) + (acc.byteOffset or 0)
    item = dtype.itemsize * n
    stride = bv.byteStride or item
    if stride == item:
        arr = np.frombuffer(data, dtype, acc.count * n, start).reshape(acc.count, n)
    else:
        raw = np.frombuffer(data, np.uint8, stride * (acc.count - 1) + item, start)
        arr = np.lib.stride_tricks.as_strided(raw, (acc.count, item), (stride, 1)).copy()
        arr = arr.view(dtype).reshape(acc.count, n)
    arr = arr.astype(np.float64) if dtype == np.float32 else arr.copy()
    if acc.normalized:
        arr = arr / float(np.iinfo(dtype).max)
    if acc.sparse is not None:
        raise NotImplementedError("sparse accessor")
    return arr


def quat_to_mat(q) -> np.ndarray:
    x, y, z, w = q
    return np.array(
        [
            [1 - 2 * (y * y + z * z), 2 * (x * y - z * w), 2 * (x * z + y * w)],
            [2 * (x * y + z * w), 1 - 2 * (x * x + z * z), 2 * (y * z - x * w)],
            [2 * (x * z - y * w), 2 * (y * z + x * w), 1 - 2 * (x * x + y * y)],
        ]
    )


def mat_to_quat(m: np.ndarray) -> np.ndarray:
    t = np.trace(m)
    if t > 0:
        s = np.sqrt(t + 1.0) * 2
        q = [(m[2, 1] - m[1, 2]) / s, (m[0, 2] - m[2, 0]) / s, (m[1, 0] - m[0, 1]) / s, 0.25 * s]
    elif m[0, 0] > m[1, 1] and m[0, 0] > m[2, 2]:
        s = np.sqrt(1.0 + m[0, 0] - m[1, 1] - m[2, 2]) * 2
        q = [0.25 * s, (m[0, 1] + m[1, 0]) / s, (m[0, 2] + m[2, 0]) / s, (m[2, 1] - m[1, 2]) / s]
    elif m[1, 1] > m[2, 2]:
        s = np.sqrt(1.0 + m[1, 1] - m[0, 0] - m[2, 2]) * 2
        q = [(m[0, 1] + m[1, 0]) / s, 0.25 * s, (m[1, 2] + m[2, 1]) / s, (m[0, 2] - m[2, 0]) / s]
    else:
        s = np.sqrt(1.0 + m[2, 2] - m[0, 0] - m[1, 1]) * 2
        q = [(m[0, 2] + m[2, 0]) / s, (m[1, 2] + m[2, 1]) / s, 0.25 * s, (m[1, 0] - m[0, 1]) / s]
    q = np.array(q)
    return q / np.linalg.norm(q)


def trs(t=None, r=None, s=None) -> np.ndarray:
    m = np.eye(4)
    rot = quat_to_mat(r) if r is not None else np.eye(3)
    sc = np.array(s if s is not None else [1, 1, 1], float)
    m[:3, :3] = rot * sc
    if t is not None:
        m[:3, 3] = t
    return m


def local_matrix(node: pygltflib.Node) -> np.ndarray:
    if node.matrix:
        return np.array(node.matrix, float).reshape(4, 4).T
    return trs(node.translation, node.rotation, node.scale)


def parents(g: pygltflib.GLTF2) -> list[int]:
    par = [-1] * len(g.nodes)
    for i, n in enumerate(g.nodes):
        for c in n.children or []:
            par[c] = i
    return par


def world_matrices(g: pygltflib.GLTF2, local: list[np.ndarray] | None = None) -> list[np.ndarray]:
    par = parents(g)
    loc = local or [local_matrix(n) for n in g.nodes]
    out: list[np.ndarray | None] = [None] * len(g.nodes)

    def w(i: int) -> np.ndarray:
        if out[i] is None:
            out[i] = loc[i] if par[i] < 0 else w(par[i]) @ loc[i]
        return out[i]  # type: ignore[return-value]

    for i in range(len(g.nodes)):
        w(i)
    return out  # type: ignore[return-value]


@dataclass
class SkinnedPart:
    name: str
    node: int
    mesh: int
    prim: int
    material: int | None
    rest: np.ndarray  # (n,3) dinlenme pozunda dünya konumu
    normals: np.ndarray  # (n,3)
    joints: np.ndarray  # (n,4) iskelet kemik adlarına göre değil, deri dizinine göre
    weights: np.ndarray  # (n,4)
    joint_names: list[str]
    indices: np.ndarray  # (m,3)
    attrs: dict = field(default_factory=dict)


def skinned_parts(g: pygltflib.GLTF2) -> list[SkinnedPart]:
    W = world_matrices(g)
    out: list[SkinnedPart] = []
    for ni, node in enumerate(g.nodes):
        if node.mesh is None:
            continue
        mesh = g.meshes[node.mesh]
        for pi, prim in enumerate(mesh.primitives):
            a = prim.attributes
            pos = accessor(g, a.POSITION)
            nor = accessor(g, a.NORMAL) if a.NORMAL is not None else np.zeros_like(pos)
            idx = accessor(g, prim.indices).reshape(-1, 3).astype(np.int64)
            if node.skin is not None and a.JOINTS_0 is not None:
                skin = g.skins[node.skin]
                jn = [g.nodes[j].name for j in skin.joints]
                J = accessor(g, a.JOINTS_0).astype(np.int64)
                Wt = accessor(g, a.WEIGHTS_0)
                ibm = accessor(g, skin.inverseBindMatrices).reshape(-1, 4, 4).transpose(0, 2, 1)
                mats = np.stack([W[j] @ ibm[k] for k, j in enumerate(skin.joints)])
                ph = np.c_[pos, np.ones(len(pos))]
                rest = np.zeros((len(pos), 3))
                nr = np.zeros((len(pos), 3))
                for k in range(4):
                    M = mats[J[:, k]]
                    rest += Wt[:, k : k + 1] * np.einsum("nij,nj->ni", M, ph)[:, :3]
                    nr += Wt[:, k : k + 1] * np.einsum("nij,nj->ni", M[:, :3, :3], nor)
                nr /= np.linalg.norm(nr, axis=1, keepdims=True) + 1e-12
            else:
                M = W[ni]
                rest = (np.c_[pos, np.ones(len(pos))] @ M.T)[:, :3]
                nr = nor @ M[:3, :3].T
                J = np.zeros((len(pos), 4), np.int64)
                Wt = np.zeros((len(pos), 4))
                jn = []
            attrs = {}
            for key in ("TEXCOORD_0",):
                v = getattr(a, key)
                if v is not None:
                    attrs[key] = accessor(g, v)
            out.append(
                SkinnedPart(
                    name=node.name or mesh.name or f"mesh{node.mesh}",
                    node=ni,
                    mesh=node.mesh,
                    prim=pi,
                    material=prim.material,
                    rest=rest,
                    normals=nr,
                    joints=J,
                    weights=Wt,
                    joint_names=jn,
                    indices=idx,
                    attrs=attrs,
                )
            )
    return out


def joint_world(g: pygltflib.GLTF2) -> dict[str, np.ndarray]:
    W = world_matrices(g)
    names: dict[str, np.ndarray] = {}
    for s in g.skins:
        for j in s.joints:
            names[g.nodes[j].name] = W[j]
    return names

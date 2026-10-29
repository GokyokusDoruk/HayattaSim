// Quaternius "Universal Base Characters" (CC0) glTF dosyasını tek bir .glb'ye paketler:
// - dış .bin ve .png dosyalarını gömer,
// - kullanılmayan dokuları (normal, pürüzlülük) atar: dosya küçülür,
// - isteğe bağlı olarak taban renk dokusunu başka bir dosyayla değiştirir (açık ten dokusu).
//
// Kullanım: node scripts/pack-glb.mjs <girdi.gltf> <çıktı.glb> [eski.png=yeni.png ...]
import { readFileSync, writeFileSync } from "node:fs";
import { basename, dirname, join } from "node:path";

const [input, output, ...swaps] = process.argv.slice(2);
if (!input || !output) {
  console.error(
    "Kullanım: node scripts/pack-glb.mjs <girdi.gltf> <çıktı.glb> [eski.png=yeni.png ...]",
  );
  process.exit(1);
}
const dir = dirname(input);
const gltf = JSON.parse(readFileSync(input, "utf8"));
const replace = new Map(swaps.map((s) => s.split("=")));

// Kullanılan dokular: yalnızca taban renk (normal ve pürüzlülük atılır).
const used = new Set();
for (const m of gltf.materials ?? []) {
  delete m.normalTexture;
  delete m.occlusionTexture;
  if (m.pbrMetallicRoughness) {
    delete m.pbrMetallicRoughness.metallicRoughnessTexture;
    if (m.pbrMetallicRoughness.baseColorTexture)
      used.add(m.pbrMetallicRoughness.baseColorTexture.index);
  }
  if (m.emissiveTexture) used.add(m.emissiveTexture.index);
}
const textureMap = new Map();
const textures = [];
for (const i of [...used].sort((a, b) => a - b)) {
  textureMap.set(i, textures.length);
  textures.push(gltf.textures[i]);
}
for (const m of gltf.materials ?? []) {
  const b = m.pbrMetallicRoughness?.baseColorTexture;
  if (b) b.index = textureMap.get(b.index);
  if (m.emissiveTexture) m.emissiveTexture.index = textureMap.get(m.emissiveTexture.index);
}
const imageMap = new Map();
const images = [];
for (const t of textures) {
  if (!imageMap.has(t.source)) {
    imageMap.set(t.source, images.length);
    images.push(gltf.images[t.source]);
  }
  t.source = imageMap.get(t.source);
}

// İkili veri: önce geometri, sonra görüntüler (4 bayta hizalı).
const chunks = [];
let offset = 0;
const push = (buf) => {
  const pad = (4 - (buf.length % 4)) % 4;
  const aligned = Buffer.concat([buf, Buffer.alloc(pad)]);
  chunks.push(aligned);
  const start = offset;
  offset += aligned.length;
  return { start, length: buf.length };
};
const geometry = readFileSync(join(dir, gltf.buffers[0].uri));
push(geometry);
for (const img of images) {
  const file = replace.get(basename(img.uri)) ?? img.uri;
  const { start, length } = push(readFileSync(join(dir, file)));
  gltf.bufferViews.push({ buffer: 0, byteOffset: start, byteLength: length });
  img.bufferView = gltf.bufferViews.length - 1;
  img.mimeType = "image/png";
  delete img.uri;
}
gltf.textures = textures;
gltf.images = images;
gltf.buffers = [{ byteLength: offset }];

const bin = Buffer.concat(chunks);
let json = Buffer.from(JSON.stringify(gltf));
json = Buffer.concat([json, Buffer.alloc((4 - (json.length % 4)) % 4, 0x20)]);
const header = Buffer.alloc(12);
header.writeUInt32LE(0x46546c67, 0);
header.writeUInt32LE(2, 4);
header.writeUInt32LE(12 + 8 + json.length + 8 + bin.length, 8);
const jsonHead = Buffer.alloc(8);
jsonHead.writeUInt32LE(json.length, 0);
jsonHead.writeUInt32LE(0x4e4f534a, 4);
const binHead = Buffer.alloc(8);
binHead.writeUInt32LE(bin.length, 0);
binHead.writeUInt32LE(0x004e4942, 4);
writeFileSync(output, Buffer.concat([header, jsonHead, json, binHead, bin]));
console.log(
  `${output}: ${((12 + 16 + json.length + bin.length) / 1e6).toFixed(2)} MB, ${images.length} doku`,
);

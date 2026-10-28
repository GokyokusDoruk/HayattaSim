// Telefon uygulaması için src/effects/cues.ts'deki notalardan WAV dosyaları üretir.
// Çalıştırma: node scripts/generate-sounds.mjs
import { mkdirSync, writeFileSync } from "node:fs";

import { CUE_NOTES } from "../src/effects/cues.ts";

const RATE = 22050;
const OUT = new URL("../assets/sounds/", import.meta.url);

function wave(type, phase) {
  const p = phase - Math.floor(phase);
  if (type === "square") return p < 0.5 ? 1 : -1;
  if (type === "sawtooth") return 2 * p - 1;
  if (type === "triangle") return 4 * Math.abs(p - 0.5) - 1;
  return Math.sin(2 * Math.PI * p);
}

function render(notes) {
  const length = Math.ceil(Math.max(...notes.map((n) => n.at + n.dur + 0.05)) * RATE);
  const mix = new Float32Array(length);
  for (const n of notes) {
    const from = Math.floor(n.at * RATE);
    const count = Math.floor(n.dur * RATE);
    for (let i = 0; i < count && from + i < length; i++) {
      const t = i / RATE;
      // Web sürümündeki zarf: 20 ms yükseliş, sonra üstel sönüm.
      const env =
        t < 0.02 ? t / 0.02 : Math.pow(0.0001 / n.gain, (t - 0.02) / (n.dur - 0.02)) * n.gain;
      mix[from + i] += wave(n.type, n.freq * t) * env;
    }
  }
  return mix;
}

function toWav(samples) {
  const buffer = Buffer.alloc(44 + samples.length * 2);
  buffer.write("RIFF", 0);
  buffer.writeUInt32LE(36 + samples.length * 2, 4);
  buffer.write("WAVEfmt ", 8);
  buffer.writeUInt32LE(16, 16);
  buffer.writeUInt16LE(1, 20);
  buffer.writeUInt16LE(1, 22);
  buffer.writeUInt32LE(RATE, 24);
  buffer.writeUInt32LE(RATE * 2, 28);
  buffer.writeUInt16LE(2, 32);
  buffer.writeUInt16LE(16, 34);
  buffer.write("data", 36);
  buffer.writeUInt32LE(samples.length * 2, 40);
  samples.forEach((s, i) =>
    buffer.writeInt16LE(Math.round(Math.max(-1, Math.min(1, s)) * 32767), 44 + i * 2),
  );
  return buffer;
}

mkdirSync(OUT, { recursive: true });
for (const [cue, notes] of Object.entries(CUE_NOTES)) {
  writeFileSync(new URL(`${cue}.wav`, OUT), toWav(render(notes)));
}

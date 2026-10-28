/* eslint-disable @typescript-eslint/no-require-imports -- Metro ses dosyalarını yalnız require ile bağlar */
// Telefon uygulamasında oyun sesleri: scripts/generate-sounds.mjs ile üretilen WAV dosyalarını çalar
// (Doruk, T59). Tarayıcıda Web Audio kullanan cues.ts devrede.
import { createAudioPlayer, type AudioPlayer } from "expo-audio";

export type { Cue } from "./cues";
import type { Cue } from "./cues";

const SOURCES: Record<Cue, number> = {
  win: require("../../assets/sounds/win.wav") as number,
  lose: require("../../assets/sounds/lose.wav") as number,
  goodEvent: require("../../assets/sounds/goodEvent.wav") as number,
  badEvent: require("../../assets/sounds/badEvent.wav") as number,
};

const players: Partial<Record<Cue, AudioPlayer>> = {};

/** Sesi çalar; dosya yüklenemezse ya da ses desteklenmiyorsa hiçbir şey yapmaz. */
export function playCue(cue: Cue): void {
  try {
    const player = (players[cue] ??= createAudioPlayer(SOURCES[cue]));
    void player.seekTo(0).catch(() => undefined);
    player.play();
  } catch {
    // Ses çıkmazsa oyun etkilenmez.
  }
}

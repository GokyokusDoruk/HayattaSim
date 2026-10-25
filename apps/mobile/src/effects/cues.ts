// Kısa oyun sesleri: dosya gerekmeden Web Audio ile üretilir (Doruk, T59). Tarayıcıda çalışır;
// ses desteği olmayan ortamda (ör. telefon uygulaması, test) sessizce geçer.

export type Cue = "win" | "lose" | "goodEvent" | "badEvent";

interface Note {
  /** Hz. */
  freq: number;
  /** Başlangıç, saniye. */
  at: number;
  /** Süre, saniye. */
  dur: number;
  type: "sine" | "triangle" | "square" | "sawtooth";
  /** 0–1 arası ses seviyesi. */
  gain: number;
}

/** Her sesin notaları: zafer yükselen fanfar, yenilgi inen üzgün sesler, olaylar tını ve uğultu. */
export const CUE_NOTES: Record<Cue, readonly Note[]> = {
  win: [
    { freq: 523.25, at: 0, dur: 0.14, type: "square", gain: 0.12 },
    { freq: 659.25, at: 0.12, dur: 0.14, type: "square", gain: 0.12 },
    { freq: 783.99, at: 0.24, dur: 0.14, type: "square", gain: 0.12 },
    { freq: 1046.5, at: 0.36, dur: 0.5, type: "triangle", gain: 0.2 },
    { freq: 1318.5, at: 0.36, dur: 0.5, type: "sine", gain: 0.1 },
  ],
  lose: [
    { freq: 392, at: 0, dur: 0.28, type: "sawtooth", gain: 0.1 },
    { freq: 349.23, at: 0.26, dur: 0.28, type: "sawtooth", gain: 0.1 },
    { freq: 311.13, at: 0.52, dur: 0.28, type: "sawtooth", gain: 0.1 },
    { freq: 233.08, at: 0.78, dur: 0.7, type: "sawtooth", gain: 0.12 },
  ],
  goodEvent: [
    { freq: 784, at: 0, dur: 0.3, type: "sine", gain: 0.16 },
    { freq: 988, at: 0.12, dur: 0.3, type: "sine", gain: 0.16 },
    { freq: 1175, at: 0.24, dur: 0.3, type: "sine", gain: 0.16 },
    { freq: 1568, at: 0.36, dur: 0.9, type: "triangle", gain: 0.18 },
    { freq: 2093, at: 0.5, dur: 0.7, type: "sine", gain: 0.08 },
  ],
  badEvent: [
    { freq: 110, at: 0, dur: 0.9, type: "sawtooth", gain: 0.14 },
    { freq: 116.5, at: 0, dur: 0.9, type: "sawtooth", gain: 0.12 },
    { freq: 82.4, at: 0.5, dur: 1, type: "triangle", gain: 0.2 },
  ],
};

interface AudioContextLike {
  currentTime: number;
  state: string;
  destination: unknown;
  resume(): Promise<void>;
  createOscillator(): {
    type: string;
    frequency: { value: number };
    connect(node: unknown): void;
    start(at: number): void;
    stop(at: number): void;
  };
  createGain(): {
    gain: {
      setValueAtTime(value: number, at: number): void;
      linearRampToValueAtTime(value: number, at: number): void;
      exponentialRampToValueAtTime(value: number, at: number): void;
    };
    connect(node: unknown): void;
  };
}

let context: AudioContextLike | null | undefined;

function audio(): AudioContextLike | null {
  if (context !== undefined) return context;
  const scope = globalThis as unknown as {
    AudioContext?: new () => AudioContextLike;
    webkitAudioContext?: new () => AudioContextLike;
  };
  const Ctor = scope.AudioContext ?? scope.webkitAudioContext;
  try {
    context = Ctor ? new Ctor() : null;
  } catch {
    context = null;
  }
  return context;
}

/** Sesi çalar; ses kapalıysa ya da desteklenmiyorsa hiçbir şey yapmaz. */
export function playCue(cue: Cue): void {
  try {
    const ctx = audio();
    if (!ctx) return;
    if (ctx.state === "suspended") void ctx.resume().catch(() => undefined);
    const start = ctx.currentTime + 0.02;
    for (const note of CUE_NOTES[cue]) {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = note.type;
      osc.frequency.value = note.freq;
      const from = start + note.at;
      gain.gain.setValueAtTime(0.0001, from);
      gain.gain.linearRampToValueAtTime(note.gain, from + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, from + note.dur);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(from);
      osc.stop(from + note.dur + 0.05);
    }
  } catch {
    // Ses çıkmazsa oyun etkilenmez.
  }
}

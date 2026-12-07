import { TASK_CATEGORIES } from "@hayattasim/shared";
import { describe, expect, it } from "vitest";

import { ACTION_BY_CATEGORY, ACTIONS, poseFor, track } from "./pose";

function numbers(value: unknown): number[] {
  if (typeof value === "number") return [value];
  if (value && typeof value === "object") return Object.values(value).flatMap(numbers);
  return [];
}

describe("poseFor", () => {
  it("her eylem her anda sonlu açılar döndürür", () => {
    for (const action of ACTIONS) {
      for (let t = 0; t < 4; t += 0.173) {
        for (const n of numbers(poseFor(action, t))) expect(Number.isFinite(n)).toBe(true);
      }
    }
  });

  it("her task kategorisinin kendi animasyonu vardır ve hepsi farklıdır", () => {
    const actions = TASK_CATEGORIES.map((c) => ACTION_BY_CATEGORY[c]);
    expect(new Set(actions).size).toBe(TASK_CATEGORIES.length);
    expect(ACTION_BY_CATEGORY.physical).toBe("run");
    expect(ACTION_BY_CATEGORY.mental).toBe("think");
    expect(ACTION_BY_CATEGORY.financial).toBe("count");
    expect(ACTION_BY_CATEGORY.team).toBe("sport");
    expect(ACTION_BY_CATEGORY.religion).toBe("pray");
    expect(ACTION_BY_CATEGORY.ideology).toBe("speech");
  });

  it("koşuda bacaklar ve kollar karşılıklı hareket eder", () => {
    const p = poseFor("run", 0.1);
    expect(Math.sign(p.hipL)).toBe(-Math.sign(p.hipR));
    expect(Math.sign(p.shL.x)).toBe(-Math.sign(p.shR.x));
    // Bacak ileri giderken (negatif) kol geri gider (pozitif): çapraz hareket.
    expect(Math.sign(p.hipL)).not.toBe(Math.sign(p.shL.x));
  });

  it("ibadette diz çökülür, düşünürken sağ el yukarıdadır, konuşmada sağ kol havadadır", () => {
    const pray = poseFor("pray", 0);
    expect(pray.bob).toBeLessThan(-0.3);
    expect(pray.kneeL).toBeGreaterThan(1.5);
    expect(poseFor("think", 0).shR.x).toBeLessThan(-1);
    expect(poseFor("speech", 0).shR.x).toBeLessThan(-2);
  });

  it("zamanla değişir: koşu iki farklı anda farklı poz verir", () => {
    expect(poseFor("run", 0.0).hipL).not.toBeCloseTo(poseFor("run", 0.2).hipL, 3);
  });

  it("anahtar kare eğrisi karelerden geçer ve döngüde kesintisizdir", () => {
    const keys = [
      [0.1, 1],
      [0.5, -1],
      [0.8, 0.5],
    ] as const;
    expect(track(0.1, keys)).toBeCloseTo(1);
    expect(track(0.5, keys)).toBeCloseTo(-1);
    expect(track(0.3, keys)).toBeCloseTo(0);
    // 0.8'den sonra başa (1.1) sarar: uçlarda sıçrama yok.
    expect(track(0.999, keys)).toBeCloseTo(track(-0.001, keys), 5);
    expect(track(1.5, keys)).toBeCloseTo(track(0.5, keys));
  });

  it("futbolda top anında (0.25) bacak öndedir, kurulurken geride", () => {
    const at = (p: number) => poseFor("sport", (p * Math.PI * 2) / 3.6);
    expect(at(0.14).hipR).toBeGreaterThan(0.4);
    expect(at(0.25).hipR).toBeLessThan(-1);
  });

  it("duada eğilip doğrulur", () => {
    expect(poseFor("pray", 0).lean).toBeLessThan(0.3);
    expect(poseFor("pray", 8 * 0.65).lean).toBeGreaterThan(0.7);
  });
});

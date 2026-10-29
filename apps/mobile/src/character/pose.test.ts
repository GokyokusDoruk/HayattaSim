import { TASK_CATEGORIES } from "@hayattasim/shared";
import { describe, expect, it } from "vitest";

import { ACTION_BY_CATEGORY, ACTIONS, poseFor } from "./pose";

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
});

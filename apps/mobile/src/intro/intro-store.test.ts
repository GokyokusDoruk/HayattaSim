import { describe, expect, it } from "vitest";

import { introKey, loadIntroSeen, saveIntroSeen } from "./intro-store";

function memory() {
  const data = new Map<string, string>();
  return {
    getItem: async (key: string) => data.get(key) ?? null,
    setItem: async (key: string, value: string) => void data.set(key, value),
  };
}

describe("tanıtım deposu", () => {
  it("kaydedilmeden önce görülmemiş, sonra görülmüş; hesaplar birbirinden ayrı", async () => {
    const storage = memory();
    expect(await loadIntroSeen(storage, "ada")).toBe(false);
    await saveIntroSeen(storage, "ada");
    expect(await loadIntroSeen(storage, "ada")).toBe(true);
    expect(await loadIntroSeen(storage, "can")).toBe(false);
    expect(introKey("ada")).not.toBe(introKey("can"));
  });

  it("depo hata verirse görülmemiş sayılır ve yazma sessizce geçer", async () => {
    const broken = {
      getItem: async () => {
        throw new Error("kapalı");
      },
      setItem: async () => {
        throw new Error("kapalı");
      },
    };
    expect(await loadIntroSeen(broken, "ada")).toBe(false);
    await expect(saveIntroSeen(broken, "ada")).resolves.toBeUndefined();
  });
});

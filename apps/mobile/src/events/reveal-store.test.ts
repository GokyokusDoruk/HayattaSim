import { describe, expect, it } from "vitest";

import { loadRevealSeen, revealKey, saveRevealSeen } from "./reveal-store";

function memory() {
  const data = new Map<string, string>();
  return {
    getItem: async (key: string) => data.get(key) ?? null,
    setItem: async (key: string, value: string) => void data.set(key, value),
  };
}

describe("günün olayı gösteri deposu", () => {
  it("aynı olay bir kez gösterilir, yeni gün ve başka hesap yeniden görür", async () => {
    const storage = memory();
    expect(await loadRevealSeen(storage, "ada", "gun-1")).toBe(false);
    await saveRevealSeen(storage, "ada", "gun-1");
    expect(await loadRevealSeen(storage, "ada", "gun-1")).toBe(true);
    expect(await loadRevealSeen(storage, "ada", "gun-2")).toBe(false);
    expect(await loadRevealSeen(storage, "can", "gun-1")).toBe(false);
    expect(revealKey("ada")).not.toBe(revealKey("can"));
  });

  it("depo hata verirse görülmemiş sayılır", async () => {
    const broken = {
      getItem: async () => {
        throw new Error("kapalı");
      },
      setItem: async () => {
        throw new Error("kapalı");
      },
    };
    expect(await loadRevealSeen(broken, "ada", "gun-1")).toBe(false);
    await expect(saveRevealSeen(broken, "ada", "gun-1")).resolves.toBeUndefined();
  });
});

import { describe, expect, it } from "vitest";

import {
  LANGUAGE_STORAGE_KEY,
  loadLanguage,
  saveLanguage,
  type KeyValueStorage,
} from "./language-store";

function memoryStorage(initial: Record<string, string> = {}): KeyValueStorage & {
  data: Record<string, string>;
} {
  const data = { ...initial };
  return {
    data,
    getItem: async (key) => data[key] ?? null,
    setItem: async (key, value) => {
      data[key] = value;
    },
  };
}

const brokenStorage: KeyValueStorage = {
  getItem: () => Promise.reject(new Error("depo yok")),
  setItem: () => Promise.reject(new Error("depo yok")),
};

describe("loadLanguage", () => {
  it("kayıtlı tercihi cihaz dilinin önüne koyar", async () => {
    const storage = memoryStorage({ [LANGUAGE_STORAGE_KEY]: "en" });
    expect(await loadLanguage(storage, ["tr"])).toBe("en");
  });

  it("tercih yoksa cihaz dili, o da desteklenmiyorsa Türkçe", async () => {
    expect(await loadLanguage(memoryStorage(), ["en"])).toBe("en");
    expect(await loadLanguage(memoryStorage(), ["de", null])).toBe("tr");
  });

  it("bozuk kayıt ya da okunamayan depo uygulamayı durdurmaz", async () => {
    const storage = memoryStorage({ [LANGUAGE_STORAGE_KEY]: "klingon" });
    expect(await loadLanguage(storage, ["en"])).toBe("en");
    expect(await loadLanguage(brokenStorage, ["en"])).toBe("en");
  });
});

describe("saveLanguage", () => {
  it("seçimi kaydeder, sonraki açılışta geri gelir", async () => {
    const storage = memoryStorage();
    await saveLanguage(storage, "en");
    expect(await loadLanguage(storage, ["tr"])).toBe("en");
  });

  it("depo hatasını yutar", async () => {
    await expect(saveLanguage(brokenStorage, "en")).resolves.toBeUndefined();
  });
});

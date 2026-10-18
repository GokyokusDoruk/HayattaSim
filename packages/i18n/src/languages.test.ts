import { describe, expect, it } from "vitest";

import { DEFAULT_LANGUAGE, isLanguage, resolveLanguage, toLanguage } from "./languages.js";

describe("toLanguage", () => {
  it.each([
    ["tr", "tr"],
    ["tr-TR", "tr"],
    ["TR", "tr"],
    ["en-US", "en"],
    ["en_GB", "en"],
    ["de-DE", null],
    ["", null],
    [null, null],
    [undefined, null],
  ])("%s → %s", (tag, expected) => {
    expect(toLanguage(tag)).toBe(expected);
  });
});

describe("resolveLanguage", () => {
  it("varsayılan Türkçe", () => {
    expect(DEFAULT_LANGUAGE).toBe("tr");
    expect(resolveLanguage([])).toBe("tr");
    expect(resolveLanguage([null, "de-DE", "fr"])).toBe("tr");
  });

  it("kayıtlı tercih cihaz dilinden önce gelir", () => {
    expect(resolveLanguage(["en", "tr-TR"])).toBe("en");
    expect(resolveLanguage(["tr", "en-US"])).toBe("tr");
  });

  it("kayıtlı tercih yoksa ya da bozuksa desteklenen ilk cihaz dili", () => {
    expect(resolveLanguage([null, "de-DE", "en-US", "tr-TR"])).toBe("en");
    expect(resolveLanguage(["xx", "en-US"])).toBe("en");
  });
});

describe("isLanguage", () => {
  it("yalnızca tam dil kodlarını kabul eder", () => {
    expect(isLanguage("tr")).toBe(true);
    expect(isLanguage("en")).toBe(true);
    expect(isLanguage("en-US")).toBe(false);
    expect(isLanguage(1)).toBe(false);
  });
});

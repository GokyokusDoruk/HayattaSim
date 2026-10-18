import { describe, expect, it } from "vitest";

import { SUPPORTED_LANGUAGES, messages } from "./index.js";

type Tree = { [key: string]: string | Tree };

function flatten(tree: Tree, prefix = ""): Map<string, string> {
  const entries = new Map<string, string>();
  for (const [key, value] of Object.entries(tree)) {
    const path = prefix ? `${prefix}.${key}` : key;
    if (typeof value === "string") entries.set(path, value);
    else for (const [k, v] of flatten(value, path)) entries.set(k, v);
  }
  return entries;
}

function placeholders(text: string): string[] {
  return [...text.matchAll(/\{\{\s*(\w+)\s*\}\}/g)].map((m) => m[1] ?? "").sort();
}

describe("arayüz metinleri", () => {
  const trEntries = flatten(messages.tr);

  it.each(SUPPORTED_LANGUAGES)("%s: tr ile aynı anahtarlar, boş metin yok", (language) => {
    const entries = flatten(messages[language]);
    expect([...entries.keys()].sort()).toEqual([...trEntries.keys()].sort());
    for (const [key, text] of entries) expect(text.trim(), key).not.toBe("");
  });

  it.each(SUPPORTED_LANGUAGES)("%s: {{değişken}} adları tr ile aynı", (language) => {
    for (const [key, text] of flatten(messages[language])) {
      expect(placeholders(text), key).toEqual(placeholders(trEntries.get(key) ?? ""));
    }
  });
});

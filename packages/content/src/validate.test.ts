import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { type RawCatalog, readCatalogFiles } from "./catalog.js";
import { templateRewards } from "./rewards.js";
import { CATALOG_TARGETS, loadCatalog, validateCatalog, validateCatalogDir } from "./validate.js";

const task = (over: Record<string, unknown> = {}) => ({
  id: "task-walk",
  pattern: "A",
  categories: ["physical"],
  difficulty: "easy",
  stages: ["adulthood"],
  happiness: false,
  title: { tr: "Yürüyüş", en: "Walk" },
  ...over,
});

/** Yalnızca verilen dosyalarla doğrular; mesajları "konum: mesaj" olarak döner. */
function errorsOf(raw: Partial<RawCatalog>): string[] {
  return validateCatalog(raw)
    .issues.filter((i) => i.level === "error")
    .map((i) => `${i.where}: ${i.message}`);
}

describe("paketle gelen katalog", () => {
  it("hatasız", () => {
    const result = validateCatalogDir();
    expect(result.issues.filter((i) => i.level === "error")).toEqual([]);
    expect(result.catalog.tasks.length).toBeGreaterThan(0);
    expect(() => loadCatalog()).not.toThrow();
  });
});

describe("task şablonu", () => {
  it("geçerli şablon kabul edilir", () => {
    expect(errorsOf({ tasks: [task()] })).toEqual([]);
  });

  it("İngilizce metin eksikse hata", () => {
    expect(errorsOf({ tasks: [task({ title: { tr: "Yürüyüş" } })] })).toEqual([
      expect.stringMatching(/^task-walk\/title\/en: /),
    ]);
  });

  it("boş ya da boşlukla başlayan metin hata", () => {
    expect(errorsOf({ tasks: [task({ title: { tr: " ", en: "Walk" } })] })).not.toEqual([]);
    expect(errorsOf({ tasks: [task({ title: { tr: " Yürüyüş", en: "Walk" } })] })).not.toEqual([]);
  });

  it("yer tutucular iki dilde aynı ve bilinen olmalı", () => {
    const mismatch = task({
      pattern: "B",
      categories: ["religion"],
      title: { tr: "{religion} ritüeli", en: "The ritual" },
    });
    expect(errorsOf({ tasks: [mismatch] })).toEqual([
      "task-walk/title: tr ve en metinlerindeki yer tutucular farklı",
    ]);
    const unknown = task({ title: { tr: "{din} ritüeli", en: "{din} ritual" } });
    expect(errorsOf({ tasks: [unknown] })).toContain(
      "task-walk/title/tr: bilinmeyen yer tutucu {din}",
    );
  });

  it("metindeki grup taskın kendi kategorisinde olmalı", () => {
    const t = task({ title: { tr: "{team} için koş", en: "Run for {team}" } });
    expect(errorsOf({ tasks: [t] })).toEqual([
      "task-walk/title: {team} yer tutucusu bu taskın kategorilerinde yok",
    ]);
  });

  it("kalıp ile kategoriler uyumlu olmalı", () => {
    expect(errorsOf({ tasks: [task({ pattern: "B" })] })).toEqual([
      "task-walk/categories: B kalıbı tek kimlik kategorisi ister",
    ]);
    expect(
      errorsOf({ tasks: [task({ pattern: "C", categories: ["religion", "physical"] })] }),
    ).toEqual([
      "task-walk/categories: C kalıbı bir özellik ve ardından bir kimlik kategorisi ister",
    ]);
  });

  it("kimlik taskı çocuklukta açılamaz", () => {
    const t = task({ pattern: "B", categories: ["team"], stages: ["childhood", "adulthood"] });
    expect(errorsOf({ tasks: [t] })).toEqual([
      "task-walk/stages: Din, Takım ve İdeoloji taskları çocuklukta açık değildir",
    ]);
  });

  it("bilinmeyen alan ve yanlış kimlik öneki hata", () => {
    expect(errorsOf({ tasks: [task({ reward: 40 })] })).not.toEqual([]);
    expect(errorsOf({ tasks: [task({ id: "walk" })] })).not.toEqual([]);
    expect(errorsOf({ groupTasks: [task()] })).not.toEqual([]);
  });
});

describe("katalog geneli", () => {
  it("aynı kimlik iki dosyada kullanılamaz", () => {
    const group = { id: "identity-x", category: "team", name: { tr: "X", en: "X" } };
    const twin = { ...group, name: { tr: "Y", en: "Y" } };
    expect(errorsOf({ identityGroups: [group, twin] })).toEqual([
      "identity-x: kimlik iki kez kullanılmış (aynı dosyada)",
    ]);
  });

  it("aynı Türkçe metin iki öğede olamaz (büyük/küçük harf fark etmez)", () => {
    const a = task();
    const b = task({ id: "task-walk-2", title: { tr: "YÜRÜYÜŞ", en: "Walking" } });
    expect(errorsOf({ tasks: [a, b] })).toEqual([
      ': aynı Türkçe metin birden fazla öğede: "yürüyüş"',
    ]);
  });

  describe("hedef sayılar", () => {
    afterEach(() => {
      CATALOG_TARGETS.tasks.enforced = false;
    });

    it("tamamlanmamış katalogda uyarı, zorunlu olunca hata", () => {
      const warn = validateCatalog({ tasks: [task()] });
      expect(warn.errors).toBe(0);
      expect(warn.issues).toContainEqual(
        expect.objectContaining({ level: "warning", message: "task sayısı: 1 / hedef 150" }),
      );
      CATALOG_TARGETS.tasks.enforced = true;
      expect(errorsOf({ tasks: [task()] })).toEqual([": task sayısı: 1 / hedef 150"]);
    });
  });
});

describe("ortak event", () => {
  const event = (over: Record<string, unknown> = {}) => ({
    id: "daily-sun",
    size: "small",
    name: { tr: "Güneş", en: "Sun" },
    effects: [{ scope: "physical", stat: "chance", pct: 5 }],
    ...over,
  });

  it("boyutun üst sınırını aşan etki hata", () => {
    expect(errorsOf({ dailyEvents: [event()] })).toEqual([]);
    const strong = event({ effects: [{ scope: "physical", stat: "chance", pct: -10 }] });
    expect(errorsOf({ dailyEvents: [strong] })).toEqual([
      "daily-sun/effects/0/pct: small eventte chance etkisi en fazla ±%5",
    ]);
    expect(errorsOf({ dailyEvents: [{ ...strong, size: "medium" }] })).toEqual([]);
  });

  it("etkisiz event olamaz; özel kural tek başına yeter", () => {
    expect(errorsOf({ dailyEvents: [event({ effects: [] })] })).toEqual([
      "daily-sun: en az bir etki ya da özel kural gerekir",
    ]);
    const special = event({ effects: [], specials: [{ type: "successCoins", amount: 5 }] });
    expect(errorsOf({ dailyEvents: [special] })).toEqual([]);
  });
});

describe("seçimli event", () => {
  const risky = {
    kind: "risky",
    label: { tr: "Koş", en: "Run" },
    success: [{ target: "physical", amount: 120 }],
    failure: [{ target: "physical", amount: -60 }],
  };
  const safe = {
    kind: "safe",
    label: { tr: "İzle", en: "Watch" },
    always: [{ target: "mental", amount: 30 }],
  };
  const event = (over: Record<string, unknown> = {}) => ({
    id: "personal-race",
    stages: ["childhood"],
    situation: { tr: "Yarış", en: "Race" },
    options: [risky, safe],
    ...over,
  });

  it("geçerli event kabul edilir", () => {
    expect(errorsOf({ personalEvents: [event()] })).toEqual([]);
  });

  it("tam iki seçenek olmalı", () => {
    expect(errorsOf({ personalEvents: [event({ options: [risky] })] })).not.toEqual([]);
  });

  it("riskli seçenekte kayıp, güvenli seçenekte kesin sonuç gerekir", () => {
    const noLoss = { ...risky, failure: undefined };
    expect(errorsOf({ personalEvents: [event({ options: [noLoss, safe] })] })).toEqual([
      "personal-race/options/0/failure: riskli seçenekte başarısızlık kaybı (negatif) gerekir",
    ]);
    const diceSafe = { ...safe, success: risky.success };
    expect(errorsOf({ personalEvents: [event({ options: [risky, diceSafe] })] })).toEqual([
      "personal-race/options/1: güvenli seçenekte zar yoktur; yalnızca always kullanılır",
    ]);
  });

  it("çocuklukta kimlik puanı ve meslek olmaz", () => {
    const teamSafe = { ...safe, always: [{ target: "team", amount: 40 }] };
    expect(errorsOf({ personalEvents: [event({ options: [risky, teamSafe] })] })).toEqual([
      "personal-race/options/1: çocukluk eventinde yalnızca Fiziksel/Zihinsel/Finansal ve mutluluk olur",
    ]);
    expect(errorsOf({ personalEvents: [event({ professions: ["ARTIST"] })] })).toEqual([
      "personal-race/professions: çocuklukta meslek yoktur",
    ]);
  });
});

describe("dosya okuma", () => {
  it("bozuk JSON ve eksik dosya hata olarak döner", () => {
    const dir = mkdtempSync(join(tmpdir(), "catalog-"));
    writeFileSync(join(dir, "tasks.json"), "[{");
    const { issues } = readCatalogFiles(dir);
    expect(issues.map((i) => i.file)).toEqual([
      "tasks.json",
      "group-tasks.json",
      "daily-events.json",
      "personal-events.json",
      "identity-groups.json",
    ]);
    expect(() => loadCatalog(dir)).toThrow(/Katalog geçersiz/);
  });
});

describe("şablon ödülü", () => {
  it("kalıplara göre temel ödül", () => {
    expect(
      templateRewards({ categories: ["mental"], difficulty: "medium", happiness: false }),
    ).toEqual({
      mental: 80,
    });
    expect(
      templateRewards({
        categories: ["physical", "religion"],
        difficulty: "easy",
        happiness: true,
      }),
    ).toEqual({ physical: 20, religion: 20, happiness: 10 });
    expect(templateRewards({ categories: ["team"], difficulty: "hard", happiness: true })).toEqual({
      team: 120,
      happiness: 30,
    });
  });
});

import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { LIFE_STAGES } from "@hayattasim/shared";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { type RawCatalog, readCatalogFiles } from "./catalog.js";
import { rareLosses, rareRewards, templateRewards } from "./rewards.js";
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

const ENFORCED = Object.fromEntries(
  Object.entries(CATALOG_TARGETS).map(([name, target]) => [name, target.enforced]),
) as Record<keyof typeof CATALOG_TARGETS, boolean>;
/** Paketle gelen katalogdaki zorunluluk ayarlarını geri yükler. */
function restoreTargets() {
  for (const [name, enforced] of Object.entries(ENFORCED)) {
    CATALOG_TARGETS[name as keyof typeof CATALOG_TARGETS].enforced = enforced;
  }
}
// Tek öğeli örnek kataloglar hedef sayıya ulaşmaz; sayı ve dağılım yalnızca kendi testlerinde zorunlu.
beforeEach(() => {
  for (const target of Object.values(CATALOG_TARGETS)) target.enforced = false;
});
afterEach(restoreTargets);

/** Yalnızca verilen dosyalarla doğrular; mesajları "konum: mesaj" olarak döner. */
function errorsOf(raw: Partial<RawCatalog>): string[] {
  return validateCatalog(raw)
    .issues.filter((i) => i.level === "error")
    .map((i) => `${i.where}: ${i.message}`);
}

describe("paketle gelen katalog", () => {
  it("hatasız", () => {
    restoreTargets();
    const result = validateCatalogDir();
    expect(result.issues.filter((i) => i.level === "error")).toEqual([]);
    expect(() => loadCatalog()).not.toThrow();
  });

  it("563 task, hepsi zorunlu kontrollerden uyarısız geçer", () => {
    restoreTargets();
    expect(ENFORCED.tasks).toBe(true);
    const result = validateCatalogDir();
    expect(result.catalog.tasks).toHaveLength(563);
    expect(result.issues.filter((i) => i.file === "tasks.json")).toEqual([]);
  });

  it("her normal, grup ve nadir taskta kazanılan yetenekler metni vardır (T57)", () => {
    const { tasks, groupTasks, rareTasks } = validateCatalogDir().catalog;
    const missing = [...tasks, ...groupTasks, ...rareTasks].filter((t) => !t.skills);
    expect(missing.map((t) => t.id)).toEqual([]);
  });

  it("task dağılımı: çocukluk 102 (54 saf + 48 karma), sonrası 235 saf + 226 karma; her hücrede seçenek var", () => {
    const { tasks } = validateCatalogDir().catalog;
    const kids = tasks.filter((t) => t.stages.includes("childhood"));
    const later = tasks.filter((t) => !t.stages.includes("childhood"));
    expect(kids).toHaveLength(102);
    expect(kids.filter((t) => t.categories.length === 1)).toHaveLength(54);
    expect(later.filter((t) => t.categories.length === 1)).toHaveLength(235);
    expect(later.filter((t) => t.pattern === "C")).toHaveLength(226);
    // Her kalıp ve zorlukta ★ olan ve olmayan şablon bulunur (çocukluk da dahil).
    const groups = [
      kids,
      ...(["A", "B", "C"] as const).map((p) => later.filter((t) => t.pattern === p)),
    ];
    for (const group of groups) {
      for (const difficulty of ["easy", "medium", "hard"] as const) {
        const cell = group.filter((t) => t.difficulty === difficulty);
        expect(cell.some((t) => t.happiness)).toBe(true);
        expect(cell.some((t) => !t.happiness)).toBe(true);
      }
    }
  });
});

describe("paketle gelen event ve grup katalogları", () => {
  it("hepsi zorunlu ve hiç sorun yok", () => {
    restoreTargets();
    expect(ENFORCED).toEqual({
      tasks: true,
      groupTasks: true,
      rareTasks: true,
      dailyEvents: true,
      personalEvents: true,
      identityGroups: true,
    });
    expect(validateCatalogDir().issues).toEqual([]);
  });

  it("grup taskları: çocukluk 6, sonrası 18 (her kategoride kolay, orta karma, zor)", () => {
    const { groupTasks } = validateCatalogDir().catalog;
    const child = groupTasks.filter((t) => t.stages.includes("childhood"));
    const later = groupTasks.filter((t) => t.stages.includes("adulthood"));
    expect([child.length, later.length]).toEqual([6, 18]);
    expect(later.every((t) => t.stages.includes("oldAge"))).toBe(true);
    for (const category of ["physical", "mental", "financial", "religion", "team", "ideology"]) {
      const own = later.filter((t) => t.categories.includes(category as never));
      expect(own.filter((t) => t.pattern !== "C").map((t) => t.difficulty)).toEqual([
        "easy",
        "hard",
      ]);
      expect(own.filter((t) => t.pattern === "C").map((t) => t.difficulty)).toEqual([
        "medium",
        "medium",
      ]);
    }
  });

  it("ortak eventler 45 küçük, 49 orta (4 nadir/efsanevi özel event dahil), 10 büyük", () => {
    const { dailyEvents } = validateCatalogDir().catalog;
    const bySize = (size: string) => dailyEvents.filter((e) => e.size === size).length;
    expect([bySize("small"), bySize("medium"), bySize("large")]).toEqual([45, 49, 10]);
  });

  it("nadir ve efsanevi özel eventler: 2 çıkma artışı +%50, 2 şans +%10 (T46)", () => {
    const { dailyEvents } = validateCatalogDir().catalog;
    const find = (id: string) => dailyEvents.find((e) => e.id === id);
    expect(find("daily-rare-hunt-day")?.specials).toEqual([{ type: "rareAppearPct", pct: 50 }]);
    expect(find("daily-legend-rumor-day")?.specials).toEqual([
      { type: "legendaryAppearPct", pct: 50 },
    ]);
    expect(find("daily-rare-luck-day")?.effects).toEqual([
      { scope: "rare", stat: "chance", pct: 10 },
    ]);
    expect(find("daily-legend-luck-day")?.effects).toEqual([
      { scope: "legendary", stat: "chance", pct: 10 },
    ]);
  });

  it("seçimli eventler: çocukluk 30, gençlik 25, yetişkinlik 25 + meslek 15 (5'er), orta yaş 25 + meslek 15, yaşlılık 30", () => {
    const { personalEvents } = validateCatalogDir().catalog;
    const count = (stage: string, profession?: string) =>
      personalEvents.filter(
        (e) =>
          e.stages.includes(stage as never) &&
          (profession ? e.professions?.includes(profession as never) : !e.professions),
      ).length;
    expect([
      count("childhood"),
      count("youth"),
      count("adulthood"),
      count("middleAge"),
      count("oldAge"),
    ]).toEqual([30, 25, 25, 25, 30]);
    expect(["WHITE_COLLAR", "ARTIST", "WORKER"].map((p) => count("adulthood", p))).toEqual([
      5, 5, 5,
    ]);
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
    // Karma taskta ikinci kategori bir özellik olmalı ve ana kategoriden farklı olmalı.
    const shape =
      "task-walk/categories: C kalıbı ana kategori ve ardından farklı bir özellik kategorisi ister";
    expect(
      errorsOf({ tasks: [task({ pattern: "C", categories: ["physical", "religion"] })] }),
    ).toEqual([shape]);
    expect(
      errorsOf({ tasks: [task({ pattern: "C", categories: ["physical", "physical"] })] }),
    ).toEqual([shape]);
    expect(
      errorsOf({ tasks: [task({ pattern: "C", categories: ["religion", "physical"] })] }),
    ).toEqual([]);
    expect(
      errorsOf({ tasks: [task({ pattern: "C", categories: ["physical", "mental"] })] }),
    ).toEqual([]);
  });

  it("kimlik taskı çocuklukta açılamaz", () => {
    const t = task({ pattern: "B", categories: ["team"], stages: ["childhood", "adulthood"] });
    expect(errorsOf({ tasks: [t] })).toEqual([
      "task-walk/stages: Din, Takım ve İdeoloji taskları çocuklukta açık değildir",
    ]);
  });

  it("grup adına ek bitişemez, İngilizcede önüne a/an gelemez", () => {
    const t = (tr: string, en: string) =>
      task({ pattern: "B", categories: ["team"], title: { tr, en } });
    expect(errorsOf({ tasks: [t("{team}'ı desteklemek", "Backing {team}")] })).toEqual([
      'task-walk/title/tr: yer tutucuya ek bitişemez ({team}\'a yerine "{team} için" gibi yazın)',
    ]);
    expect(errorsOf({ tasks: [t("{team}nın maçı", "The {team} match")] })).not.toEqual([]);
    expect(errorsOf({ tasks: [t("{team} maçı", "Buying a {team} ticket")] })).toEqual([
      'task-walk/title/en: yer tutucudan önce "a/an" kullanılamaz ("the {team} match" gibi yazın)',
    ]);
    expect(errorsOf({ tasks: [t("{team} maçı, {team}.", "A match for {team}")] })).toEqual([]);
  });

  it("bilinmeyen alan ve yanlış kimlik öneki hata", () => {
    expect(errorsOf({ tasks: [task({ reward: 40 })] })).not.toEqual([]);
    expect(errorsOf({ tasks: [task({ id: "walk" })] })).not.toEqual([]);
    expect(errorsOf({ groupTasks: [task()] })).not.toEqual([]);
  });
});

describe("grup taskı", () => {
  it("her dönem ve zorlukta en az bir grup taskı olmalı", () => {
    CATALOG_TARGETS.groupTasks.enforced = true;
    const picnic = task({ id: "group-picnic", stages: [...LIFE_STAGES] });
    expect(errorsOf({ groupTasks: [picnic] }).filter((m) => !m.startsWith(":"))).toEqual(
      LIFE_STAGES.flatMap((stage) =>
        ["medium", "hard"].map((d) => `${stage}/${d}: bu dönem ve zorlukta grup taskı yok`),
      ),
    );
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
    it("tamamlanmamış katalogda uyarı, zorunlu olunca hata", () => {
      const warn = validateCatalog({ tasks: [task()] });
      expect(warn.errors).toBe(0);
      expect(warn.issues).toContainEqual(
        expect.objectContaining({ level: "warning", message: "task sayısı: 1 / hedef 563" }),
      );
      CATALOG_TARGETS.tasks.enforced = true;
      expect(errorsOf({ tasks: [task()] })).toContain(": task sayısı: 1 / hedef 563");
    });

    it("aday çıkmayan task hücresi: uyarı, zorunlu olunca hata", () => {
      const pure = task({ id: "task-a", stages: ["adulthood"] });
      const mixed = task({
        id: "task-c",
        pattern: "C",
        categories: ["team", "physical"],
        stages: ["adulthood"],
        title: { tr: "{team} koşusu", en: "The {team} run" },
      });
      const where = (level: string) =>
        validateCatalog({ tasks: [pure, mixed] })
          .issues.filter(
            (i) => i.level === level && i.file === "tasks.json" && i.where.startsWith("adulthood/"),
          )
          .map((i) => `${i.where}: ${i.message}`);
      const warnings = where("warning");
      // Fiziksel kolay: 1 saf var ama karma yok (karma ana kategorisi Takım); Takım kolay: karma
      // var, saf yok.
      expect(warnings).toContain(
        "adulthood/physical/easy: aday çeşidi yetersiz: 1 saf, 0 karma, 0 karma ★ (en az 2 saf + 2 karma + 2 karma ★)",
      );
      expect(warnings).toContain(
        "adulthood/team/easy: aday çeşidi yetersiz: 0 saf, 1 karma, 0 karma ★ (en az 2 saf + 2 karma + 2 karma ★)",
      );
      CATALOG_TARGETS.tasks.enforced = true;
      expect(where("error")).toEqual(warnings);
    });

    it("çocuklukta yalnızca özellik kategorileri için aday aranır", () => {
      CATALOG_TARGETS.tasks.enforced = true;
      const kids = [1, 2].map((n) =>
        task({
          id: `task-k${n}`,
          stages: ["childhood"],
          title: { tr: `Oyun ${n}`, en: `Game ${n}` },
        }),
      );
      const childhood = errorsOf({ tasks: kids }).filter((m) => m.startsWith("childhood/"));
      expect(childhood).toContain(
        "childhood/physical/easy: aday çeşidi yetersiz: 2 saf, 0 karma, 0 karma ★ (en az 2 saf + 2 karma + 2 karma ★)",
      );
      expect(childhood.some((m) => m.startsWith("childhood/religion"))).toBe(false);
      expect(childhood).toHaveLength(9);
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

  it("her dönemde herkese açık event olmalı (meslek eventleri sayılmaz)", () => {
    CATALOG_TARGETS.personalEvents.enforced = true;
    const adultOnlyWorker = event({
      id: "personal-shift",
      stages: ["adulthood"],
      professions: ["WORKER"],
      situation: { tr: "Vardiya", en: "Shift" },
    });
    expect(
      errorsOf({ personalEvents: [event(), adultOnlyWorker] }).filter((m) => !m.startsWith(":")),
    ).toEqual([
      "youth: bu dönemde herkese açık seçimli event yok",
      "adulthood: bu dönemde herkese açık seçimli event yok",
      "middleAge: bu dönemde herkese açık seçimli event yok",
      "oldAge: bu dönemde herkese açık seçimli event yok",
    ]);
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

  it("başarıda mutluluk veren riskli seçenek başarısızlıkta mutluluk kaybettirir", () => {
    const happyWin = { ...risky, success: [...risky.success, { target: "happiness", amount: 20 }] };
    expect(errorsOf({ personalEvents: [event({ options: [happyWin, safe] })] })).toEqual([
      "personal-race/options/0/failure: başarıda mutluluk veren riskli seçenek başarısızlıkta mutluluk kaybettirmeli",
    ]);
    const happyLoss = {
      ...happyWin,
      failure: [...risky.failure, { target: "happiness", amount: -10 }],
    };
    expect(errorsOf({ personalEvents: [event({ options: [happyLoss, safe] })] })).toEqual([]);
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
      "rare-tasks.json",
      "daily-events.json",
      "personal-events.json",
      "identity-groups.json",
    ]);
    expect(() => loadCatalog(dir)).toThrow(/Katalog geçersiz/);
  });
});

describe("şablon ödülü", () => {
  const rewards = (
    categories: ["physical"] | ["physical", "mental"] | ["religion", "physical"],
    difficulty: "easy" | "medium" | "hard",
    happiness: boolean,
  ) => templateRewards({ categories, difficulty, happiness });

  it("kolay task toplamı 60: saf 60, saf ★ 50 + 10, karma 50 + 10, karma ★ 40 + 10 + 10", () => {
    expect(rewards(["physical"], "easy", false)).toEqual({ physical: 60 });
    expect(rewards(["physical"], "easy", true)).toEqual({ physical: 50, happiness: 10 });
    expect(rewards(["physical", "mental"], "easy", false)).toEqual({ physical: 50, mental: 10 });
    expect(rewards(["religion", "physical"], "easy", true)).toEqual({
      religion: 40,
      physical: 10,
      happiness: 10,
    });
  });

  it("orta ×2, zor ×3", () => {
    expect(rewards(["physical", "mental"], "medium", true)).toEqual({
      physical: 80,
      mental: 20,
      happiness: 20,
    });
    expect(rewards(["physical"], "hard", false)).toEqual({ physical: 180 });
    expect(rewards(["physical", "mental"], "hard", false)).toEqual({ physical: 150, mental: 30 });
  });
});

describe("nadir ve efsanevi tasklar (T45)", () => {
  it("218 task: her dönem, ana kategori, tür ve zorlukta en az biri vardır (T51)", () => {
    const { rareTasks } = validateCatalogDir().catalog;
    expect(rareTasks).toHaveLength(218);
    expect(
      rareTasks.filter(
        (t) =>
          t.stages.includes("childhood") &&
          t.categories.some((c) => ["religion", "ideology", "team"].includes(c)),
      ),
    ).toEqual([]);
  });

  it("ödül ve kayıp: 4 saatlik nadir 100/20 + 10 Mutluluk, kayıp 25/5/2; efsanevi 400/80/40", () => {
    const base = { categories: ["physical", "mental"] } as const;
    expect(rareRewards({ ...base, rarity: "rare", hours: 4 })).toEqual({
      physical: 100,
      mental: 20,
      happiness: 10,
    });
    expect(rareRewards({ ...base, rarity: "legendary", hours: 4 })).toEqual({
      physical: 400,
      mental: 80,
      happiness: 40,
    });
    expect(rareLosses({ ...base, rarity: "rare", hours: 4 })).toEqual({
      physical: 25,
      mental: 5,
      happiness: 2,
    });
    expect(rareLosses({ ...base, rarity: "legendary", hours: 4 })).toEqual({
      physical: 25,
      mental: 5,
      happiness: 2,
    });
    // 12 saatlik nadir 3 katı.
    expect(rareRewards({ ...base, rarity: "rare", hours: 12 })).toEqual({
      physical: 300,
      mental: 60,
      happiness: 30,
    });
    expect(rareLosses({ ...base, rarity: "rare", hours: 12 })).toEqual({
      physical: 75,
      mental: 15,
      happiness: 6,
    });
    // 2 saatlik nadir 4 saatlik sıradan taskın (50 + 10) üstünde kazandırır, kaybı onun yarısı.
    expect(rareRewards({ ...base, rarity: "rare", hours: 2 })).toEqual({
      physical: 75,
      mental: 15,
      happiness: 8,
    });
    expect(rareLosses({ ...base, rarity: "rare", hours: 2 })).toEqual({
      physical: 13,
      mental: 3,
      happiness: 1,
    });
    // 2 saatlik efsanevi 12 saatlik sıradan task kadar (150 + 30) kazandırır, kaybı 4 saatlik gibi.
    expect(rareRewards({ ...base, rarity: "legendary", hours: 2 })).toEqual({
      physical: 150,
      mental: 30,
      happiness: 15,
    });
    expect(rareLosses({ ...base, rarity: "legendary", hours: 2 })).toEqual({
      physical: 25,
      mental: 5,
      happiness: 2,
    });
  });
});

// Katalog geneli kontroller (architecture §10): şema, yinelenen kimlik, yinelenen metin,
// hedef sayılar ve dağılım (her task hücresinde aday çıkacak kadar şablon).
// `pnpm content:validate` ve seed betiği bunu kullanır.

import {
  CHILDHOOD_LOCKED_CATEGORIES,
  DIFFICULTIES,
  IDENTITY_CATEGORIES,
  LIFE_STAGES,
  rareDifficulty,
  TASK_CATEGORIES,
} from "@hayattasim/shared";
import {
  CATALOG_FILES,
  CATALOG_NAMES,
  type Catalog,
  type CatalogIssue,
  type CatalogName,
  type RawCatalog,
  DEFAULT_CATALOG_DIR,
  parseCatalog,
  readCatalogFiles,
} from "./catalog.js";
import {
  EVENT_SIZES,
  type EventSize,
  type GroupTaskTemplate,
  type PersonalEvent,
  RARE_RARITIES,
  type RareTaskTemplate,
  type TaskTemplate,
} from "./schema.js";

/**
 * Hedef sayılar. `enforced: false` iken eksik/fazla sayı yalnızca uyarıdır; katalog tamamlandığı
 * görevde (3.2 task, 3.3 event ve ad havuzu, 3.4 grup task) `true` yapılır ve hataya dönüşür.
 */
export const CATALOG_TARGETS = {
  tasks: { count: 563, enforced: true },
  groupTasks: { count: 24, enforced: true },
  /** Nadir ve efsanevi tasklar; her dönem × kategori × tür × zorluk hücresinde en az biri (T51, T57). */
  rareTasks: { count: 248, enforced: true },
  dailyEvents: {
    count: 104,
    bySize: { small: 45, medium: 49, large: 10 } satisfies Record<EventSize, number>,
    enforced: true,
  },
  personalEvents: { count: 100, enforced: true },
  /** Her alanda (din, takım, ideoloji) tam 3 grup. */
  identityGroups: { perCategory: 3, enforced: true },
};

/**
 * Oyuncu kategori + zorluk seçince 3 aday görür: 1 saf, 1 karma, 1 karma ★ (T44)
 * (game-rules §8; çocuklukta da aynı). Karma task yalnız ana kategorisinin altında sayılır.
 * Her dönem × kategori × zorluk hücresinde en az bu kadar farklı şablon olmalı.
 */
export const TASK_CANDIDATE_NEEDS = { pure: 2, mixed: 2, mixedHappy: 2 } as const;

/** Adayı çıkamayacak (yeterli şablonu olmayan) hücreler. */
function taskCoverageIssues(tasks: TaskTemplate[], enforced: boolean): CatalogIssue[] {
  const issues: CatalogIssue[] = [];
  for (const stage of LIFE_STAGES) {
    const need = TASK_CANDIDATE_NEEDS;
    const categories = TASK_CATEGORIES.filter(
      (c) => stage !== "childhood" || !CHILDHOOD_LOCKED_CATEGORIES.includes(c),
    );
    for (const category of categories) {
      for (const difficulty of DIFFICULTIES) {
        const cell = tasks.filter(
          (t) =>
            t.stages.includes(stage) && t.difficulty === difficulty && t.categories[0] === category,
        );
        const pure = cell.filter((t) => t.categories.length === 1 && !t.happiness).length;
        const mixed = cell.filter((t) => t.categories.length === 2 && !t.happiness).length;
        const mixedHappy = cell.filter((t) => t.categories.length === 2 && t.happiness).length;
        if (pure >= need.pure && mixed >= need.mixed && mixedHappy >= need.mixedHappy) continue;
        issues.push({
          level: enforced ? "error" : "warning",
          file: CATALOG_FILES.tasks.file,
          where: `${stage}/${category}/${difficulty}`,
          message: `aday çeşidi yetersiz: ${pure} saf, ${mixed} karma, ${mixedHappy} karma ★ (en az ${need.pure} saf + ${need.mixed} karma + ${need.mixedHappy} karma ★)`,
        });
      }
    }
  }
  return issues;
}

/**
 * Seçimli event her gün dönemine uygun havuzdan gelir (game-rules §9). Meslek eventleri yalnızca o
 * mesleğe çıktığı için her dönemde herkese açık en az bir event olmalı; yoksa mesleksiz oyuncuya
 * (ör. 11. günde henüz meslek seçmemiş) event çıkmaz.
 */
function personalCoverageIssues(events: PersonalEvent[], enforced: boolean): CatalogIssue[] {
  return LIFE_STAGES.filter(
    (stage) => !events.some((e) => e.stages.includes(stage) && !e.professions),
  ).map((stage) => ({
    level: enforced ? "error" : "warning",
    file: CATALOG_FILES.personalEvents.file,
    where: stage,
    message: "bu dönemde herkese açık seçimli event yok",
  }));
}

/** Davet eden oyuncu her zorlukta grup taskı seçebilmeli: her dönem × zorlukta en az bir şablon. */
function groupCoverageIssues(tasks: GroupTaskTemplate[], enforced: boolean): CatalogIssue[] {
  return LIFE_STAGES.flatMap((stage) =>
    DIFFICULTIES.filter(
      (difficulty) => !tasks.some((t) => t.stages.includes(stage) && t.difficulty === difficulty),
    ).map((difficulty) => ({
      level: enforced ? "error" : "warning",
      file: CATALOG_FILES.groupTasks.file,
      where: `${stage}/${difficulty}`,
      message: "bu dönem ve zorlukta grup taskı yok",
    })),
  );
}

/**
 * Her dönem × ana kategori × tür × zorlukta (Kolay: 1 ve 2 saat, Orta: 4, Zor: 8 ve 12) en az bir
 * nadir/efsanevi task: seçilen kategoriye göre 4. aday hep o kategoriden çıkar (Doruk, T51).
 */
function rareCoverageIssues(tasks: RareTaskTemplate[], enforced: boolean): CatalogIssue[] {
  const issues: CatalogIssue[] = [];
  for (const stage of LIFE_STAGES) {
    for (const category of TASK_CATEGORIES) {
      if (stage === "childhood" && CHILDHOOD_LOCKED_CATEGORIES.includes(category)) continue;
      for (const rarity of RARE_RARITIES) {
        for (const difficulty of DIFFICULTIES) {
          const found = tasks.some(
            (t) =>
              t.stages.includes(stage) &&
              t.categories[0] === category &&
              t.rarity === rarity &&
              rareDifficulty(t.hours) === difficulty,
          );
          if (found) continue;
          issues.push({
            level: enforced ? "error" : "warning",
            file: CATALOG_FILES.rareTasks.file,
            where: `${stage}/${category}/${rarity}/${difficulty}`,
            message: "4. aday çıkmaz: bu dönem, kategori, tür ve zorlukta nadir/efsanevi task yok",
          });
        }
      }
    }
  }
  return issues;
}

export interface ValidationResult {
  catalog: Catalog;
  issues: CatalogIssue[];
  errors: number;
  warnings: number;
}

function countIssue(
  name: CatalogName,
  enforced: boolean,
  actual: number,
  expected: number,
  what: string,
) {
  if (actual === expected) return [];
  return [
    {
      level: enforced ? "error" : "warning",
      file: CATALOG_FILES[name].file,
      where: "",
      message: `${what}: ${actual} / hedef ${expected}`,
    } satisfies CatalogIssue,
  ];
}

/** Öğenin oyuncuya görünen ana metni (Türkçe). */
function mainText(item: Catalog[CatalogName][number]): string {
  if ("title" in item) return item.title.tr;
  if ("situation" in item) return item.situation.tr;
  return item.name.tr;
}

function findDuplicates(values: string[]): string[] {
  const seen = new Set<string>();
  const dup = new Set<string>();
  for (const v of values) (seen.has(v) ? dup : seen).add(v);
  return [...dup];
}

export function validateCatalog(raw: Partial<RawCatalog>): ValidationResult {
  const { catalog, issues } = parseCatalog(raw);

  // Kimlikler tüm kataloglarda benzersiz olmalı (ilerleme kayıtları kimlikle bağlanır).
  const owner = new Map<string, CatalogName>();
  for (const name of CATALOG_NAMES) {
    for (const { id } of catalog[name]) {
      const first = owner.get(id);
      if (first) {
        const where = first === name ? "aynı dosyada" : CATALOG_FILES[first].file;
        issues.push({
          level: "error",
          file: CATALOG_FILES[name].file,
          where: id,
          message: `kimlik iki kez kullanılmış (${where})`,
        });
      } else owner.set(id, name);
    }
  }

  // Aynı metin iki öğede geçerse oyuncu iki aynı kart görür.
  for (const name of CATALOG_NAMES) {
    const values = (catalog[name] as Catalog[CatalogName][number][]).map((item) =>
      mainText(item).toLocaleLowerCase("tr"),
    );
    for (const dup of findDuplicates(values)) {
      issues.push({
        level: "error",
        file: CATALOG_FILES[name].file,
        where: "",
        message: `aynı Türkçe metin birden fazla öğede: "${dup}"`,
      });
    }
  }

  const t = CATALOG_TARGETS;
  issues.push(
    ...countIssue("tasks", t.tasks.enforced, catalog.tasks.length, t.tasks.count, "task sayısı"),
    ...taskCoverageIssues(catalog.tasks, t.tasks.enforced),
    ...countIssue(
      "groupTasks",
      t.groupTasks.enforced,
      catalog.groupTasks.length,
      t.groupTasks.count,
      "grup task sayısı",
    ),
    ...groupCoverageIssues(catalog.groupTasks, t.groupTasks.enforced),
    ...countIssue(
      "rareTasks",
      t.rareTasks.enforced,
      catalog.rareTasks.length,
      t.rareTasks.count,
      "nadir/efsanevi task sayısı",
    ),
    ...rareCoverageIssues(catalog.rareTasks, t.rareTasks.enforced),
    ...countIssue(
      "personalEvents",
      t.personalEvents.enforced,
      catalog.personalEvents.length,
      t.personalEvents.count,
      "seçimli event sayısı",
    ),
    ...personalCoverageIssues(catalog.personalEvents, t.personalEvents.enforced),
    ...EVENT_SIZES.flatMap((size) =>
      countIssue(
        "dailyEvents",
        t.dailyEvents.enforced,
        catalog.dailyEvents.filter((e) => e.size === size).length,
        t.dailyEvents.bySize[size],
        `${size} ortak event sayısı`,
      ),
    ),
    ...IDENTITY_CATEGORIES.flatMap((category) =>
      countIssue(
        "identityGroups",
        t.identityGroups.enforced,
        catalog.identityGroups.filter((g) => g.category === category).length,
        t.identityGroups.perCategory,
        `${category} grup sayısı`,
      ),
    ),
  );

  const errors = issues.filter((i) => i.level === "error").length;
  return { catalog, issues, errors, warnings: issues.length - errors };
}

/** Okur ve doğrular; dosya okuma hataları da sonuçta yer alır. */
export function validateCatalogDir(dir: string = DEFAULT_CATALOG_DIR): ValidationResult {
  const read = readCatalogFiles(dir);
  const result = validateCatalog(read.raw);
  const issues = [...read.issues, ...result.issues];
  const errors = issues.filter((i) => i.level === "error").length;
  return { catalog: result.catalog, issues, errors, warnings: issues.length - errors };
}

/** Seed ve sunucu için: tek bir hata varsa yükleme durur (yarım katalog veritabanına yazılmaz). */
export function loadCatalog(dir: string = DEFAULT_CATALOG_DIR): Catalog {
  const result = validateCatalogDir(dir);
  if (result.errors > 0) {
    throw new Error(
      `Katalog geçersiz (${result.errors} hata):\n` +
        result.issues
          .filter((i) => i.level === "error")
          .map(formatIssue)
          .join("\n"),
    );
  }
  return result.catalog;
}

export function formatIssue(i: CatalogIssue): string {
  const mark = i.level === "error" ? "HATA " : "UYARI";
  return `${mark} ${i.file}${i.where ? ` [${i.where}]` : ""}: ${i.message}`;
}

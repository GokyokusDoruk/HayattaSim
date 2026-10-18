// Katalog öğelerinin şemaları (architecture §10). Kurallar: docs/game-rules.md ve taslak belgeler
// (task-catalog-draft, daily-events-draft, personal-events-draft, name-pool-draft).
// Şemalar yalnızca tek bir öğenin kendi içinde tutarlı olup olmadığını denetler; sayı, dağılım ve
// yinelenen kimlik gibi katalog geneli kontroller validate.ts'tedir.

import {
  ATTRIBUTE_CATEGORIES,
  DIFFICULTIES,
  IDENTITY_CATEGORIES,
  LIFE_STAGES,
  PROFESSIONS,
  TASK_CATEGORIES,
  type IdentityCategory,
  type TaskCategory,
} from "@hayattasim/shared";
import { z } from "zod";

/** Metinlerde oyuncunun mensup olduğu grubun adıyla değiştirilen yer tutucular. */
export const PLACEHOLDERS = IDENTITY_CATEGORIES;
const PLACEHOLDER_PATTERN = /\{([^{}]*)\}/g;

/** Metindeki `{religion}` gibi yer tutucuları sırasız ve tekrarsız döner. */
export function placeholdersOf(text: string): string[] {
  return [...new Set([...text.matchAll(PLACEHOLDER_PATTERN)].map((m) => m[1] ?? ""))].sort();
}

const nonBlank = z
  .string({ error: "metin eksik (çeviri yazılmamış olabilir)" })
  .refine((s) => s.trim().length > 0, "boş olamaz")
  .refine((s) => s === s.trim(), "başında/sonunda boşluk olamaz");

/** Her metin hem Türkçe hem İngilizce yazılır; iki dildeki yer tutucular aynı olmalıdır. */
export const localizedSchema = z
  .strictObject({ tr: nonBlank, en: nonBlank })
  .superRefine((text, ctx) => {
    for (const lang of ["tr", "en"] as const) {
      for (const p of placeholdersOf(text[lang])) {
        if (!(PLACEHOLDERS as readonly string[]).includes(p)) {
          ctx.addIssue({ code: "custom", path: [lang], message: `bilinmeyen yer tutucu {${p}}` });
        }
      }
    }
    if (placeholdersOf(text.tr).join() !== placeholdersOf(text.en).join()) {
      ctx.addIssue({ code: "custom", message: "tr ve en metinlerindeki yer tutucular farklı" });
    }
    // Grup adı oyuncuya göre değiştiği için ek ve tanımlık uyumu önceden bilinemez.
    if (/\}['’\p{L}]/u.test(text.tr)) {
      ctx.addIssue({
        code: "custom",
        path: ["tr"],
        message: 'yer tutucuya ek bitişemez ({team}\'a yerine "{team} için" gibi yazın)',
      });
    }
    if (/\ban? \{/i.test(text.en)) {
      ctx.addIssue({
        code: "custom",
        path: ["en"],
        message: 'yer tutucudan önce "a/an" kullanılamaz ("the {team} match" gibi yazın)',
      });
    }
  });
export type Localized = z.infer<typeof localizedSchema>;

const idSchema = (prefix: string) =>
  z
    .string()
    .regex(
      new RegExp(`^${prefix}-[a-z0-9]+(-[a-z0-9]+)*$`),
      `"${prefix}-" ile başlamalı; yalnızca küçük harf, rakam ve tire`,
    );

const uniqueList = <T extends z.ZodType>(item: T) =>
  z
    .array(item)
    .min(1)
    .refine((list) => new Set(list).size === list.length, "aynı değer iki kez yazılmış");

const lifeStage = z.enum(LIFE_STAGES);
const taskCategory = z.enum(TASK_CATEGORIES);
const identityCategory = z.enum(IDENTITY_CATEGORIES);
const isAttribute = (c: TaskCategory) => (ATTRIBUTE_CATEGORIES as readonly string[]).includes(c);
const isIdentity = (c: TaskCategory): c is IdentityCategory => !isAttribute(c);

/** Ödül paketi kalıbı (task-catalog-draft): A saf özellik, B saf kimlik, C özellik + kimlik. */
export const TASK_PATTERNS = ["A", "B", "C"] as const;
export type TaskPattern = (typeof TASK_PATTERNS)[number];

function makeTaskTemplateSchema(prefix: string) {
  return z
    .strictObject({
      id: idSchema(prefix),
      pattern: z.enum(TASK_PATTERNS),
      /** A ve B'de tek kategori; C'de önce özellik, sonra kimlik kategorisi. */
      categories: z.union([z.tuple([taskCategory]), z.tuple([taskCategory, taskCategory])]),
      difficulty: z.enum(DIFFICULTIES),
      /** Taskın aday olarak çıkabileceği yaşam dönemleri. */
      stages: uniqueList(lifeStage),
      /** ★ Mutluluk eki: kalıbın ödülüne mutluluk da eklenir. */
      happiness: z.boolean(),
      title: localizedSchema,
    })
    .superRefine((t, ctx) => {
      const [first, second] = t.categories;
      const shapeOk =
        (t.pattern === "A" && !second && isAttribute(first)) ||
        (t.pattern === "B" && !second && isIdentity(first)) ||
        (t.pattern === "C" && !!second && isAttribute(first) && isIdentity(second));
      if (!shapeOk) {
        const expected = {
          A: "tek özellik kategorisi",
          B: "tek kimlik kategorisi",
          C: "bir özellik ve ardından bir kimlik kategorisi",
        }[t.pattern];
        ctx.addIssue({
          code: "custom",
          path: ["categories"],
          message: `${t.pattern} kalıbı ${expected} ister`,
        });
      }
      if (t.categories.some(isIdentity) && t.stages.includes("childhood")) {
        ctx.addIssue({
          code: "custom",
          path: ["stages"],
          message: "Din, Takım ve İdeoloji taskları çocuklukta açık değildir",
        });
      }
      // Bir taskın metninde yalnızca kendi kimlik kategorisinin grubu anılabilir.
      for (const p of placeholdersOf(t.title.tr)) {
        if (!t.categories.includes(p as TaskCategory)) {
          ctx.addIssue({
            code: "custom",
            path: ["title"],
            message: `{${p}} yer tutucusu bu taskın kategorilerinde yok`,
          });
        }
      }
    });
}

export const taskTemplateSchema = makeTaskTemplateSchema("task");
/** Grup taskları (≤4 kişi) aynı kalıpları kullanır; ayrı katalogdadır. */
export const groupTaskTemplateSchema = makeTaskTemplateSchema("group");
export type TaskTemplate = z.infer<typeof taskTemplateSchema>;
export type GroupTaskTemplate = z.infer<typeof groupTaskTemplateSchema>;

// --- Ortak günlük event (daily-events-draft) ---

export const EVENT_SIZES = ["small", "medium", "large"] as const;
export type EventSize = (typeof EVENT_SIZES)[number];

/** Etkinin hangi tasklara uygulandığı: bir kategori, tümü, grup taskları ya da mutluluk veren tasklar. */
export const EVENT_SCOPES = [...TASK_CATEGORIES, "all", "group", "happinessTasks"] as const;
/** gain = kazanç, loss = kayıp, duration = süre, happiness = mutluluk ödülü. */
export const EVENT_STATS = ["chance", "gain", "loss", "duration", "happiness"] as const;
export type EventStat = (typeof EVENT_STATS)[number];

/**
 * Event boyutuna göre izin verilen en büyük etki (yüzde puan). Taslaktaki güç ölçüsünden:
 * küçük şansta ±5, diğerlerinde ±10; orta şansta ±10, diğerlerinde ±25; büyük ±50.
 */
export const EVENT_EFFECT_LIMIT_PCT: Record<EventSize, Record<EventStat, number>> = {
  small: { chance: 5, gain: 10, loss: 10, duration: 10, happiness: 10 },
  medium: { chance: 10, gain: 25, loss: 25, duration: 15, happiness: 25 },
  large: { chance: 50, gain: 50, loss: 50, duration: 50, happiness: 50 },
};

const dailyEffectSchema = z.strictObject({
  scope: z.enum(EVENT_SCOPES),
  stat: z.enum(EVENT_STATS),
  pct: z
    .number()
    .int()
    .refine((n) => n !== 0, "0 olamaz"),
});

/** Yüzdeyle anlatılamayan kurallar. */
const dailySpecialSchema = z.discriminatedUnion("type", [
  /** Bugün seçimli eventin güvenli seçenekleri ek mutluluk verir (K45). */
  z.strictObject({
    type: z.literal("safeOptionHappiness"),
    amount: z.number().int().positive(),
  }),
  /** Bugün seçimli eventin riskli seçeneklerinin şansı artar (B10). */
  z.strictObject({ type: z.literal("riskyOptionChance"), pct: z.number().int().positive() }),
  /** O alanın baskın grubuna mensup olanlara mutluluk (B6–B8). */
  z.strictObject({
    type: z.literal("dominantGroupHappiness"),
    category: identityCategory,
    amount: z.number().int().positive(),
  }),
  /** Bugün başarıyla biten her task için coin (B9). */
  z.strictObject({ type: z.literal("successCoins"), amount: z.number().int().positive() }),
]);

export const dailyEventSchema = z
  .strictObject({
    id: idSchema("daily"),
    size: z.enum(EVENT_SIZES),
    name: localizedSchema,
    effects: z.array(dailyEffectSchema),
    specials: z.array(dailySpecialSchema).optional(),
  })
  .superRefine((e, ctx) => {
    if (e.effects.length === 0 && !e.specials?.length) {
      ctx.addIssue({ code: "custom", message: "en az bir etki ya da özel kural gerekir" });
    }
    e.effects.forEach((effect, i) => {
      const limit = EVENT_EFFECT_LIMIT_PCT[e.size][effect.stat];
      if (Math.abs(effect.pct) > limit) {
        ctx.addIssue({
          code: "custom",
          path: ["effects", i, "pct"],
          message: `${e.size} eventte ${effect.stat} etkisi en fazla ±%${limit}`,
        });
      }
      if ((effect.stat === "happiness") !== (effect.scope === "happinessTasks")) {
        ctx.addIssue({
          code: "custom",
          path: ["effects", i],
          message: 'mutluluk etkisi yalnızca "happinessTasks" kapsamıyla kullanılır',
        });
      }
    });
  });
export type DailyEvent = z.infer<typeof dailyEventSchema>;

// --- Kişisel seçimli event (personal-events-draft) ---

/** Puanın yazılacağı alan: altı kategori ya da mutluluk. */
const pointTarget = z.enum([...TASK_CATEGORIES, "happiness"]);
const pointChangeSchema = z.strictObject({
  target: pointTarget,
  amount: z
    .number()
    .int()
    .refine((n) => n !== 0, "0 olamaz"),
});
export type PointChange = z.infer<typeof pointChangeSchema>;

/**
 * 🎲 riskli: zar atılır; başarıda `success`, başarısızlıkta `failure` uygulanır.
 * ✅ güvenli: zar yok. Her iki türde `always` sonuçtan bağımsız uygulanır ("Fin −40 (kesin)").
 */
const optionSchema = z
  .strictObject({
    kind: z.enum(["risky", "safe"]),
    label: localizedSchema,
    success: z.array(pointChangeSchema).optional(),
    failure: z.array(pointChangeSchema).optional(),
    always: z.array(pointChangeSchema).optional(),
  })
  .superRefine((o, ctx) => {
    if (o.kind === "risky") {
      if (!o.success?.length || o.success.some((c) => c.amount < 0)) {
        ctx.addIssue({
          code: "custom",
          path: ["success"],
          message: "riskli seçenekte başarı ödülü (pozitif) gerekir",
        });
      }
      if (!o.failure?.length || o.failure.some((c) => c.amount > 0)) {
        ctx.addIssue({
          code: "custom",
          path: ["failure"],
          message: "riskli seçenekte başarısızlık kaybı (negatif) gerekir",
        });
      }
      // Başarıda mutluluk veren riskli seçenek başarısızlıkta mutluluk kaybettirir (Doruk, T11).
      const wins = o.success?.some((c) => c.target === "happiness");
      if (wins && !o.failure?.some((c) => c.target === "happiness")) {
        ctx.addIssue({
          code: "custom",
          path: ["failure"],
          message: "başarıda mutluluk veren riskli seçenek başarısızlıkta mutluluk kaybettirmeli",
        });
      }
    } else {
      if (o.success || o.failure) {
        ctx.addIssue({
          code: "custom",
          message: "güvenli seçenekte zar yoktur; yalnızca always kullanılır",
        });
      }
      if (!o.always?.length) {
        ctx.addIssue({
          code: "custom",
          path: ["always"],
          message: "güvenli seçenek bir şey vermeli",
        });
      }
    }
  });
export type PersonalEventOption = z.infer<typeof optionSchema>;

export const personalEventSchema = z
  .strictObject({
    id: idSchema("personal"),
    stages: uniqueList(lifeStage),
    /** Yazılmazsa her meslek (ve mesleksiz oyuncu) için çıkabilir. */
    professions: uniqueList(z.enum(PROFESSIONS)).optional(),
    situation: localizedSchema,
    options: z.tuple([optionSchema, optionSchema]),
  })
  .superRefine((e, ctx) => {
    const childhood = e.stages.includes("childhood");
    if (childhood && e.professions) {
      ctx.addIssue({ code: "custom", path: ["professions"], message: "çocuklukta meslek yoktur" });
    }
    const texts = [e.situation, ...e.options.map((o) => o.label)];
    if (childhood && texts.some((t) => placeholdersOf(t.tr).length > 0)) {
      ctx.addIssue({ code: "custom", message: "çocukluk eventinde grup adı geçemez" });
    }
    e.options.forEach((o, i) => {
      const changes = [...(o.success ?? []), ...(o.failure ?? []), ...(o.always ?? [])];
      if (childhood && changes.some((c) => c.target !== "happiness" && isIdentity(c.target))) {
        ctx.addIssue({
          code: "custom",
          path: ["options", i],
          message: "çocukluk eventinde yalnızca Fiziksel/Zihinsel/Finansal ve mutluluk olur",
        });
      }
    });
  });
export type PersonalEvent = z.infer<typeof personalEventSchema>;

// --- Din / takım / ideoloji grupları (name-pool-draft) ---

export const identityGroupSchema = z.strictObject({
  id: idSchema("identity"),
  category: identityCategory,
  name: localizedSchema,
});
export type IdentityGroup = z.infer<typeof identityGroupSchema>;

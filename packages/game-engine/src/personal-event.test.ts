import { describe, expect, it } from "vitest";
import {
  eligiblePersonalEvents,
  type EventOption,
  optionOutcome,
  pickPersonalEvent,
  previewOption,
} from "./personal-event.js";
import type { OwnedSkill } from "./skills.js";

const pool = [
  { id: "child", stages: ["childhood"], professions: [] },
  { id: "adult", stages: ["adulthood"], professions: [] },
  { id: "artist", stages: ["adulthood"], professions: ["ARTIST"] },
  { id: "old", stages: ["oldAge"], professions: [] },
] as const;

describe("uygun eventler", () => {
  it("döneme uyan; meslek eventi yalnızca o mesleğe", () => {
    const ids = (stage: "childhood" | "adulthood" | "oldAge", p: "ARTIST" | "WORKER" | null) =>
      eligiblePersonalEvents(pool, stage, p).map((e) => e.id);
    expect(ids("childhood", null)).toEqual(["child"]);
    expect(ids("adulthood", "ARTIST")).toEqual(["adult", "artist"]);
    expect(ids("adulthood", "WORKER")).toEqual(["adult"]);
    expect(ids("oldAge", "ARTIST")).toEqual(["old"]);
  });

  it("uygun eventlerden zarla biri; uygun yoksa null", () => {
    expect(pickPersonalEvent(pool, "adulthood", "ARTIST", () => 1)?.id).toBe("artist");
    expect(pickPersonalEvent([], "adulthood", null, () => 0)).toBeNull();
  });
});

const race: EventOption = {
  kind: "risky",
  success: [{ target: "physical", amount: 120 }],
  failure: [{ target: "physical", amount: -60 }],
};
const watch: EventOption = { kind: "safe", always: [{ target: "mental", amount: 30 }] };
const child = { stage: "childhood", profession: null, skills: [] } as const;
const strength = (levels: number, upgraded = false): OwnedSkill[] =>
  Array.from({ length: levels }, (_, i) => ({
    branch: "strength",
    level: (i + 1) as OwnedSkill["level"],
    upgraded,
  }));

describe("previewOption", () => {
  it("Ç1: riskli seçenek %50, +120 / −60; güvenli seçenek kesin +30", () => {
    expect(previewOption(race, child)).toEqual({
      kind: "risky",
      chancePct: 50,
      success: { physical: 120 },
      failure: { physical: -60 },
      always: {},
    });
    expect(previewOption(watch, child)).toEqual({
      kind: "safe",
      chancePct: null,
      success: {},
      failure: {},
      // Zihni Açık: zihinsel kazanç +%10 (T58).
      always: { mental: 33 },
    });
  });

  it("seçeneğin kategorisindeki her beceri +6, geliştirilmiş +13; başka kategori eklemez (T68)", () => {
    expect(previewOption(race, { ...child, skills: strength(2) }).chancePct).toBe(62);
    expect(previewOption(race, { ...child, skills: strength(2, true) }).chancePct).toBe(76);
    const think: EventOption = { ...race, success: [{ target: "mental", amount: 120 }] };
    expect(previewOption(think, { ...child, skills: strength(3) }).chancePct).toBe(50);
  });

  it("şans en fazla %100", () => {
    const p = previewOption(race, {
      ...child,
      skills: strength(3, true),
      modifiers: { riskyOptionChancePct: 50 },
    });
    expect(p.chancePct).toBe(100);
  });

  it("genç Beyaz Yaka: kazanç ×1,6 (dönem +%10 ve meslek +%50 toplanır); kayıp değişmez", () => {
    const p = previewOption(race, { stage: "youth", profession: "WHITE_COLLAR", skills: [] });
    expect(p.success).toEqual({ physical: 192 });
    expect(p.failure).toEqual({ physical: -60 });
  });

  it("orta yaş İşçi: kayıp azaltmaları çarpılır (−%25 × −%50 → 60 kayıp 23); kesin kayıp da azalır", () => {
    const tax: EventOption = {
      kind: "safe",
      always: [
        { target: "financial", amount: -40 },
        { target: "happiness", amount: 20 },
      ],
    };
    const old = { stage: "middleAge", profession: "WORKER", skills: [] } as const;
    // 60 × 0,75 × 0,5 = 22,5 → 23; 40 × 0,375 = 15.
    expect(previewOption(race, old).failure).toEqual({ physical: -23 });
    expect(previewOption(tax, old).always).toEqual({ financial: -15, happiness: 20 });
  });

  it("mutluluk bonuslardan etkilenmez", () => {
    const party: EventOption = {
      kind: "risky",
      success: [{ target: "happiness", amount: 20 }],
      failure: [{ target: "happiness", amount: -10 }],
    };
    const p = previewOption(party, { stage: "adulthood", profession: "WHITE_COLLAR", skills: [] });
    expect(p).toMatchObject({
      chancePct: 50,
      success: { happiness: 20 },
      failure: { happiness: -10 },
    });
  });

  it("Sakin Gün: güvenli seçenekler +10 mutluluk; riskli seçeneğe eklenmez", () => {
    const modifiers = { safeOptionHappiness: 10 };
    expect(previewOption(watch, { ...child, modifiers }).always).toEqual({
      mental: 33,
      happiness: 10,
    });
    expect(previewOption(race, { ...child, modifiers }).always).toEqual({});
  });
});

describe("optionOutcome", () => {
  it("riskli: başarıda kazanç, başarısızlıkta kayıp; kesin kısım her durumda", () => {
    const mixed: EventOption = { ...race, always: [{ target: "financial", amount: -40 }] };
    const p = previewOption(mixed, child);
    expect(optionOutcome(p, true)).toEqual({ financial: -40, physical: 120 });
    expect(optionOutcome(p, false)).toEqual({ financial: -40, physical: -60 });
  });

  it("güvenli: kesin sonuç", () => {
    expect(optionOutcome(previewOption(watch, child), false)).toEqual({ mental: 33 });
  });
});

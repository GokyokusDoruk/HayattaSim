import { describe, expect, it } from "vitest";
import { type CandidateTemplate, pickCandidates, TaskRuleViolation } from "./candidates.js";

const t = (
  id: string,
  categories: CandidateTemplate["categories"],
  stages: CandidateTemplate["stages"] = ["adulthood", "oldAge"],
  difficulty: CandidateTemplate["difficulty"] = "easy",
  happiness = false,
): CandidateTemplate => ({ id, categories, difficulty, stages, happiness });

const POOL = [
  t("kid-1", ["physical"], ["childhood"]),
  t("kid-2", ["physical"], ["childhood"]),
  t("kid-3", ["physical"], ["childhood"]),
  t("pure-star", ["physical"], undefined, undefined, true),
  t("pure-1", ["physical"]),
  t("pure-2", ["physical"]),
  t("pure-hard", ["physical"], ["adulthood"], "hard"),
  t("mix-1", ["physical", "mental"]),
  t("mix-2", ["physical", "financial"]),
  t("mix-star-1", ["physical", "mental"], undefined, undefined, true),
  t("mix-star-2", ["physical", "financial"], undefined, undefined, true),
  t("mix-other", ["mental", "physical"]),
  t("kid-mix-1", ["physical", "mental"], ["childhood"]),
  t("kid-mix-star", ["physical", "financial"], ["childhood"], "easy", true),
  t("religion-1", ["religion"]),
  t("religion-mix-1", ["religion", "physical"]),
  t("religion-mix-star", ["religion", "mental"], undefined, undefined, true),
  t("team-mix", ["team", "physical"]),
];

// Deterministik "rastgele": hep ilk öğe.
const first = () => 0;

describe("task adayları (game-rules §8, T44)", () => {
  it("yetişkinlikte 1 saf, 1 karma ve 1 karma ★ çıkar; hepsi seçilen kategori ve zorlukta", () => {
    const picked = pickCandidates(
      POOL,
      { stage: "adulthood", category: "physical", difficulty: "easy" },
      first,
    );
    expect(picked.map((c) => c.id)).toEqual(["pure-1", "mix-1", "mix-star-1"]);
  });

  it("saf adayda ★ olmayan tercih edilir; tek saf ★ varsa o çıkar", () => {
    const starOnly = [t("only-star", ["mental"], undefined, undefined, true)];
    const picked = pickCandidates(
      starOnly,
      { stage: "adulthood", category: "mental", difficulty: "easy" },
      first,
    );
    expect(picked.map((c) => c.id)).toEqual(["only-star"]);
    const ids = new Set<string>();
    for (let i = 0; i < 20; i += 1) {
      const p = pickCandidates(
        POOL,
        { stage: "adulthood", category: "physical", difficulty: "easy" },
        (n) => (i + n) % n,
      );
      expect(p[0]?.happiness).toBe(false);
      ids.add(p[0]?.id ?? "");
    }
    expect(ids).not.toContain("pure-star");
  });

  it("çocuklukta da 1 saf, 1 karma ve 1 karma ★ çıkar", () => {
    const picked = pickCandidates(
      POOL,
      { stage: "childhood", category: "physical", difficulty: "easy" },
      first,
    );
    expect(picked.map((c) => c.id)).toEqual(["kid-1", "kid-mix-1", "kid-mix-star"]);
  });

  it("kimlik kategorisinde de saf + karma + karma ★ çıkar", () => {
    const picked = pickCandidates(
      POOL,
      { stage: "oldAge", category: "religion", difficulty: "easy" },
      first,
    );
    expect(picked.map((c) => c.id)).toEqual(["religion-1", "religion-mix-1", "religion-mix-star"]);
  });

  it("karma ★ yoksa eksik yer kalan karma adaydan doldurulur", () => {
    const picked = pickCandidates(
      POOL,
      { stage: "adulthood", category: "team", difficulty: "easy" },
      first,
    );
    expect(picked.map((c) => c.id)).toEqual(["team-mix"]);
    const more = [...POOL, t("team-mix-2", ["team", "mental"])];
    expect(
      pickCandidates(more, { stage: "adulthood", category: "team", difficulty: "easy" }, first).map(
        (c) => c.id,
      ),
    ).toEqual(["team-mix", "team-mix-2"]);
  });

  it("karma task yalnız ana kategorisinin altında çıkar", () => {
    const ids = pickCandidates(
      POOL,
      { stage: "adulthood", category: "mental", difficulty: "easy" },
      first,
    ).map((c) => c.id);
    // mix-other (Zihinsel + Fiziksel) Zihinselde çıkar, Fiziksel adaylarında çıkmaz.
    expect(ids).toEqual(["mix-other"]);
  });

  it("rastgele seçim farklı adaylar verebilir", () => {
    const last = (n: number) => n - 1;
    const picked = pickCandidates(
      POOL,
      { stage: "adulthood", category: "physical", difficulty: "easy" },
      last,
    );
    expect(picked.map((c) => c.id)).toEqual(["pure-2", "mix-2", "mix-star-2"]);
  });

  it("çocuklukta kimlik kategorisi kapalıdır", () => {
    expect(() =>
      pickCandidates(POOL, { stage: "childhood", category: "team", difficulty: "easy" }, first),
    ).toThrow(TaskRuleViolation);
  });
});

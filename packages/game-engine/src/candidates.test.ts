import { describe, expect, it } from "vitest";
import { type CandidateTemplate, pickCandidates, TaskRuleViolation } from "./candidates.js";

const t = (
  id: string,
  categories: CandidateTemplate["categories"],
  stages: CandidateTemplate["stages"] = ["adulthood", "oldAge"],
  difficulty: CandidateTemplate["difficulty"] = "easy",
): CandidateTemplate => ({ id, categories, difficulty, stages });

const POOL = [
  t("kid-1", ["physical"], ["childhood"]),
  t("kid-2", ["physical"], ["childhood"]),
  t("kid-3", ["physical"], ["childhood"]),
  t("kid-4", ["physical"], ["childhood"]),
  t("pure-1", ["physical"]),
  t("pure-2", ["physical"]),
  t("pure-hard", ["physical"], ["adulthood"], "hard"),
  t("mix-1", ["physical", "mental"]),
  t("mix-2", ["physical", "financial"]),
  t("mix-3", ["physical", "mental"]),
  t("mix-other", ["mental", "physical"]),
  t("kid-mix-1", ["physical", "mental"], ["childhood"]),
  t("kid-mix-2", ["physical", "financial"], ["childhood"]),
  t("religion-1", ["religion"]),
  t("religion-mix-1", ["religion", "physical"]),
  t("religion-mix-2", ["religion", "mental"]),
  t("team-mix", ["team", "physical"]),
];

// Deterministik "rastgele": hep ilk öğe.
const first = () => 0;

describe("task adayları (game-rules §8)", () => {
  it("yetişkinlikte 1 saf + 2 karma, hepsi seçilen kategori ve zorlukta", () => {
    const picked = pickCandidates(
      POOL,
      { stage: "adulthood", category: "physical", difficulty: "easy" },
      first,
    );
    expect(picked.map((c) => c.id)).toEqual(["pure-1", "mix-1", "mix-2"]);
  });

  it("çocuklukta da 1 saf + 2 karma çıkar", () => {
    const picked = pickCandidates(
      POOL,
      { stage: "childhood", category: "physical", difficulty: "easy" },
      first,
    );
    expect(picked.map((c) => c.id)).toEqual(["kid-1", "kid-mix-1", "kid-mix-2"]);
  });

  it("kimlik kategorisinde de saf + karma çıkar", () => {
    const picked = pickCandidates(
      POOL,
      { stage: "oldAge", category: "religion", difficulty: "easy" },
      first,
    );
    expect(picked.map((c) => c.id)).toEqual(["religion-1", "religion-mix-1", "religion-mix-2"]);
  });

  it("karma task yalnız ana kategorisinin altında çıkar", () => {
    const ids = (category: "mental" | "team") =>
      pickCandidates(POOL, { stage: "adulthood", category, difficulty: "easy" }, first).map(
        (c) => c.id,
      );
    // mix-other (Zihinsel + Fiziksel) Zihinselde çıkar, Fiziksel adaylarında çıkmaz.
    expect(ids("mental")).toEqual(["mix-other"]);
    expect(ids("team")).toEqual(["team-mix"]);
  });

  it("rastgele seçim farklı adaylar verebilir", () => {
    const last = (n: number) => n - 1;
    const picked = pickCandidates(
      POOL,
      { stage: "adulthood", category: "physical", difficulty: "easy" },
      last,
    );
    expect(picked.map((c) => c.id)).toEqual(["pure-2", "mix-3", "mix-2"]);
  });

  it("çocuklukta kimlik kategorisi kapalıdır", () => {
    expect(() =>
      pickCandidates(POOL, { stage: "childhood", category: "team", difficulty: "easy" }, first),
    ).toThrow(TaskRuleViolation);
  });
});

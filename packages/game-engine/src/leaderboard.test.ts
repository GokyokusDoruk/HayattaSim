import { describe, expect, it } from "vitest";

import { groupStandings, profileScore, rankScores } from "./leaderboard.js";

const religion = (groupId: string, total: number) =>
  ({ groupId, category: "religion", total }) as const;

describe("groupStandings", () => {
  it("en çok baskın, en az sonuncu, arası orta; eşitler aynı sırada; hepsi eşitse orta", () => {
    const s = groupStandings([
      religion("a", 300),
      religion("b", 200),
      religion("c", 100),
      { groupId: "x", category: "team", total: 50 },
      { groupId: "y", category: "team", total: 50 },
      { groupId: "z", category: "team", total: 10 },
      { groupId: "p", category: "ideology", total: 0 },
      { groupId: "q", category: "ideology", total: 0 },
    ]);
    expect(Object.fromEntries(s)).toEqual({
      a: "first",
      b: "middle",
      c: "last",
      x: "first",
      y: "first",
      z: "last",
      p: "middle",
      q: "middle",
    });
  });
});

describe("profileScore", () => {
  const standings = groupStandings([religion("a", 300), religion("b", 200), religion("c", 100)]);

  it("Mutluluk Sayısı + Özellik Puanı (meslek alanı ×1,2) + Kimlik Puanı (sıra çarpanı)", () => {
    const score = profileScore(
      {
        happiness: 150,
        attributes: { physical: 1000, mental: 500, financial: 255 },
        profession: "WHITE_COLLAR", // alanı Finansal
        investments: [
          { groupId: "a", amount: 100 }, // ×1,2 = 120
          { groupId: "b", amount: 50 }, // ×1 = 50
          { groupId: "c", amount: 33 }, // ×0,8 = 26,4
        ],
      },
      standings,
    );
    // 1000 + 500 + 255 × 1,2 = 1806; 120 + 50 + 26,4 = 196,4 → 196.
    expect(score).toEqual({ happiness: 150, attributes: 1806, identity: 196, total: 2152 });
  });

  it("meslek yoksa bütün özellikler ×1; yarım yukarı yuvarlanır", () => {
    const score = profileScore(
      {
        happiness: 0,
        attributes: { physical: 1, mental: 0, financial: 0 },
        profession: null,
        investments: [{ groupId: "c", amount: 5 }], // 4
      },
      standings,
    );
    expect(score.attributes).toBe(1);
    expect(score.identity).toBe(4);
    const half = profileScore(
      {
        happiness: 0,
        attributes: { physical: 0, mental: 0, financial: 0 },
        profession: null,
        investments: [
          { groupId: "a", amount: 5 },
          { groupId: "c", amount: 1 },
        ], // 6 + 0,8
      },
      standings,
    );
    expect(half.identity).toBe(7);
  });

  it("sezon sonunda cepteki kimlik puanı ×1 eklenir", () => {
    const standings = groupStandings([
      { groupId: "a", category: "religion", total: 10 },
      { groupId: "b", category: "religion", total: 0 },
    ]);
    // 300 baskın gruba (×1,2 = 360) + cepte 200 Din (×1) = 560.
    const score = profileScore(
      {
        happiness: 50,
        attributes: { physical: 1000, mental: 0, financial: 0 },
        profession: null,
        investments: [{ groupId: "a", amount: 300 }],
        pocketIdentity: 200,
      },
      standings,
    );
    expect(score).toEqual({ happiness: 50, attributes: 1000, identity: 560, total: 1610 });
  });
});

describe("rankScores", () => {
  it("eşit puanlar aynı sırayı alır, sonraki sıra atlanır", () => {
    const ranked = rankScores(
      [
        { name: "b", score: 10 },
        { name: "a", score: 10 },
        { name: "c", score: 30 },
        { name: "d", score: 5 },
      ],
      (x, y) => x.name.localeCompare(y.name),
    );
    expect(ranked.map((r) => [r.name, r.rank])).toEqual([
      ["c", 1],
      ["a", 2],
      ["b", 2],
      ["d", 4],
    ]);
  });
});

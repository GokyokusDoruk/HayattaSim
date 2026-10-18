import { describe, expect, it } from "vitest";
import { fillTitle } from "./titles.js";

describe("başlıktaki grup adı", () => {
  const title = {
    tr: "{religion} için dağlara çıkmak",
    en: "Climbing the mountains for {religion}",
  };

  it("mensup olunan grubun adı yazılır", () => {
    const name = { tr: "Mezopotamya Kökü", en: "Mesopotamian Root" };
    expect(fillTitle(title, { religion: name })).toEqual({
      tr: "Mezopotamya Kökü için dağlara çıkmak",
      en: "Climbing the mountains for Mesopotamian Root",
    });
  });

  it("mensubiyet yoksa genel ad yazılır", () => {
    expect(fillTitle(title, {}).tr).toBe("Dinin için dağlara çıkmak");
  });
});

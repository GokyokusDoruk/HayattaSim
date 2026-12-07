/// <reference types="node" />
import { existsSync, readFileSync } from "node:fs";
import { ACCESSORIES } from "@hayattasim/shared";
import { describe, expect, it } from "vitest";

import { MODEL_FILES, modelFitFor } from "./accessory-model-fit";

const asset = (name: string) => new URL(`../../assets/accessories/${name}`, import.meta.url);

describe("hazır aksesuar modelleri", () => {
  it("her model dosyası vardır, GLB biçimindedir ve lisans dosyasında anılır", () => {
    const license = readFileSync(asset("LICENSE.txt"), "utf8");
    for (const file of MODEL_FILES) {
      expect(existsSync(asset(`${file}.glb`)), file).toBe(true);
      expect(
        readFileSync(asset(`${file}.glb`))
          .subarray(0, 4)
          .toString(),
        file,
      ).toBe("glTF");
      expect(license, file).toContain(`${file}.glb`);
    }
  });

  it("her model stili katalogda en az bir eşyada kullanılır", () => {
    const used = new Set(ACCESSORIES.flatMap((a) => modelFitFor(a)?.file ?? []));
    expect([...used].sort()).toEqual([...MODEL_FILES].sort());
  });

  it("şapka, gözlük, kolye, küpe, kemer ve atkı modele eşlenir; diğerleri ve modeli olmayan stil kodla çizilir", () => {
    for (const def of ACCESSORIES) {
      if (def.slot === "ring") expect(modelFitFor(def)?.file).toBe("necklace");
      else if (def.slot === "earring") expect(modelFitFor(def)?.file).toMatch(/^earring_/);
      else if (def.slot === "scarf") expect(modelFitFor(def)?.file).toBe("scarf");
      else if (def.slot === "belt")
        expect(modelFitFor(def)?.file ?? null).toBe(
          { belt: "belt", sash: "belt_sash" }[def.look.style] ?? null,
        );
      else if (def.slot !== "hat" && def.slot !== "glasses") expect(modelFitFor(def)).toBeNull();
    }
    expect(modelFitFor({ slot: "hat", look: { style: "visor", color: "#fff" } })).toBeNull();
    expect(modelFitFor({ slot: "belt", look: { style: "toolbelt", color: "#fff" } })).toBeNull();
  });
});

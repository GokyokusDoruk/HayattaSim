import { ACCESSORIES } from "@hayattasim/shared";
import { describe, expect, it } from "vitest";

import { GARMENT_KEYS, garmentFor } from "./avatar-garments";

describe("garmentFor", () => {
  it("giyilebilir slotlardaki (şapka, üst, alt, ayakkabı) her aksesuar bilinen bir parçaya ya da bilinçli olarak null'a eşlenir", () => {
    const procedural = new Set(["crown", "halo", "visor", "beret"]);
    for (const def of ACCESSORIES) {
      if (!["hat", "top", "bottom", "shoes"].includes(def.slot)) continue;
      const plan = garmentFor(def);
      if (plan === null) {
        expect(procedural.has(def.look.style), `${def.id}: ${def.look.style} eşlenmemiş`).toBe(
          true,
        );
      } else {
        expect(GARMENT_KEYS as readonly string[], def.id).toContain(plan.key);
      }
    }
  });

  it("küpe ve yüzük gerçek parçaya eşlenmez (eski kodla çizilir)", () => {
    for (const def of ACCESSORIES.filter((a) => a.slot === "earring" || a.slot === "ring")) {
      expect(garmentFor(def)).toBeNull();
    }
  });

  it("takım elbise ve cüppe tam vücuttur; kask ve maske saçı gizler; kasket yumuşak şapkadır", () => {
    const byStyle = (slot: string, style: string) =>
      ACCESSORIES.find((a) => a.slot === slot && a.look.style === style)!;
    expect(garmentFor(byStyle("top", "jacket"))?.fullBody).toBe(true);
    expect(garmentFor(byStyle("top", "robe"))?.fullBody).toBe(true);
    expect(garmentFor(byStyle("hat", "helmet"))?.hidesHair).toBe(true);
    expect(garmentFor(byStyle("hat", "welder"))?.hidesHair).toBe(true);
    expect(garmentFor(byStyle("hat", "cap"))?.softHat).toBe(true);
  });

  it("zırh göğsü örten bir gövde parçasının üstüne giyilir (zırh parçasında göğüs yok)", () => {
    const armor = ACCESSORIES.find((a) => a.slot === "top" && a.look.style === "armor")!;
    const plan = garmentFor(armor)!;
    expect(plan.under).toBeDefined();
    expect(GARMENT_KEYS as readonly string[]).toContain(plan.under);
  });

  it("işçi pantolonu kargo, diğerleri kumaş pantolon", () => {
    const pants = ACCESSORIES.filter((a) => a.slot === "bottom" && a.look.style === "pants");
    const worker = pants.find((a) => a.requires?.profession === "WORKER")!;
    const other = pants.find((a) => a.requires?.profession !== "WORKER")!;
    expect(garmentFor(worker)?.key).toBe("cargo");
    expect(garmentFor(other)?.key).toBe("wool");
  });
});

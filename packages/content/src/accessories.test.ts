import { ACCESSORIES, IDENTITY_SET_NAMES } from "@hayattasim/shared";
import { describe, expect, it } from "vitest";

import { validateCatalogDir } from "./validate.js";

describe("aksesuar kataloğu ↔ içerik kataloğu", () => {
  it("kimlik grubu aksesuarlarının grup kimlikleri ve kategorileri gerçek gruplarla eşleşir", () => {
    const groups = validateCatalogDir().catalog.identityGroups;
    const byId = new Map(groups.map((g) => [g.id, g]));
    const used = new Set<string>();
    for (const a of ACCESSORIES) {
      const id = a.requires?.identityGroupId;
      if (!id) continue;
      used.add(id);
      expect(byId.has(id), `${a.id}: bilinmeyen grup ${id}`).toBe(true);
      expect(byId.get(id)?.category, `${a.id}: kategori uyuşmuyor`).toBe(a.category);
    }
    // Her grubun aksesuarı vardır.
    expect([...used].sort()).toEqual(groups.map((g) => g.id).sort());
  });

  it("set adları grupların katalogdaki adlarıyla aynıdır", () => {
    const groups = validateCatalogDir().catalog.identityGroups;
    expect(Object.keys(IDENTITY_SET_NAMES).sort()).toEqual(groups.map((g) => g.id).sort());
    for (const g of groups) expect(IDENTITY_SET_NAMES[g.id], g.id).toEqual(g.name);
  });
});

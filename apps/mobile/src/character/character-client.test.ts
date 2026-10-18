import { describe, expect, it } from "vitest";

import { ApiError } from "../auth/auth-client";

import { createErrorKey } from "./character-client";

describe("karakter oluşturma hataları", () => {
  it("alınmış ad, ad alanının altında gösterilir", () => {
    expect(createErrorKey(new ApiError(409, "NAME_TAKEN"))).toEqual({
      field: true,
      key: "nameTaken",
    });
  });

  it("sunucunun ad kuralı hatası ad alanına gider", () => {
    const err = new ApiError(400, "VALIDATION_FAILED", { name: "tooShort" });
    expect(createErrorKey(err)).toEqual({ field: true, key: "tooShort" });
  });

  it("diğer hatalar formun üstünde gösterilir", () => {
    expect(createErrorKey(new ApiError(409, "CHARACTER_EXISTS"))).toEqual({
      field: false,
      key: "characterExists",
    });
    expect(createErrorKey(new ApiError(0, "NETWORK"))).toEqual({ field: false, key: "network" });
    expect(createErrorKey(new Error("x"))).toEqual({ field: false, key: "unknown" });
  });
});

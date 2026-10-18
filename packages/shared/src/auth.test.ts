import { describe, expect, it } from "vitest";

import { isValidEmail, normalizeEmail } from "./auth.js";

describe("normalizeEmail", () => {
  it("boşlukları kırpar ve küçük harfe çevirir", () => {
    expect(normalizeEmail("  Ada.Yilmaz@Example.COM ")).toBe("ada.yilmaz@example.com");
  });
});

describe("isValidEmail", () => {
  it.each(["ada@example.com", "a.b+c@alt.example.com.tr"])("%s geçerli", (email) => {
    expect(isValidEmail(email)).toBe(true);
  });

  it.each(["", "ada", "ada@", "ada@example", "a da@example.com", "a@b@example.com"])(
    "%j geçersiz",
    (email) => {
      expect(isValidEmail(email)).toBe(false);
    },
  );
});

import { describe, expect, it } from "vitest";

import { validateLogin, validateRegister } from "./validation";

const valid = {
  firstName: "Ada",
  lastName: "Yılmaz",
  email: "ada@example.com",
  password: "12345678",
  ageConfirmed: true,
};

describe("validateRegister", () => {
  it("geçerli formda hata yok", () => {
    expect(validateRegister(valid)).toEqual({});
  });

  it("boş form: her alan zorunlu, 13 yaş beyanı işaretlenmeli", () => {
    expect(
      validateRegister({
        firstName: " ",
        lastName: "",
        email: "",
        password: "",
        ageConfirmed: false,
      }),
    ).toEqual({
      firstName: "required",
      lastName: "required",
      email: "required",
      password: "required",
      ageConfirmed: "ageRequired",
    });
  });

  it("şifre en az 8, en fazla 128 karakter; ad en fazla 50", () => {
    expect(validateRegister({ ...valid, password: "1234567" })).toEqual({
      password: "passwordTooShort",
    });
    expect(validateRegister({ ...valid, password: "x".repeat(129) })).toEqual({
      password: "tooLong",
    });
    expect(validateRegister({ ...valid, firstName: "a".repeat(51) })).toEqual({
      firstName: "tooLong",
    });
  });

  it("e-posta biçimini denetler", () => {
    expect(validateRegister({ ...valid, email: "ada@example" })).toEqual({ email: "invalidEmail" });
    expect(validateRegister({ ...valid, email: " ada@example.com " })).toEqual({});
  });
});

describe("validateLogin", () => {
  it("iki alan da zorunlu", () => {
    expect(validateLogin({ email: "", password: "" })).toEqual({
      email: "required",
      password: "required",
    });
    expect(validateLogin({ email: "ada@example.com", password: "x" })).toEqual({});
  });
});

import { describe, expect, it } from "vitest";
import {
  AVATAR_IDS,
  characterNameKey,
  isAvatarId,
  normalizeCharacterName,
  validateCharacterName,
} from "./character.js";

describe("karakter adı anahtarı", () => {
  it('"Işık", "IŞIK" ve "ışık" aynı anahtarı verir', () => {
    expect(characterNameKey("Işık")).toBe("ışık");
    expect(characterNameKey("IŞIK")).toBe("ışık");
    expect(characterNameKey("ışık")).toBe("ışık");
  });

  it('Türkçe kurala göre "İ" → "i", "I" → "ı"', () => {
    expect(characterNameKey("İpek")).toBe(characterNameKey("ipek"));
    expect(characterNameKey("Irmak")).toBe("ırmak");
    expect(characterNameKey("Irmak")).not.toBe(characterNameKey("irmak"));
  });

  it("NFKC: tam genişlikli ve ayrışık yazımlar aynı anahtara iner", () => {
    expect(characterNameKey("Ａｄａ")).toBe("ada");
    // "ş" tek karakter ya da "s" + birleşen çengel olarak yazılabilir.
    expect(characterNameKey("Ayşe")).toBe(characterNameKey("Ayşe"));
    expect(characterNameKey("İpek")).toBe(characterNameKey("ipek"));
  });

  it("boşluklar kırpılır ve teke iner", () => {
    expect(normalizeCharacterName("  Kara   Kuzu ")).toBe("Kara Kuzu");
    expect(characterNameKey("  KARA   kuzu ")).toBe("kara kuzu");
  });
});

describe("karakter adı denetimi", () => {
  it.each([
    ["Işık", undefined],
    ["Ada 34", undefined],
    ["Çağrı", undefined],
    ["", "required"],
    ["   ", "required"],
    ["Al", "tooShort"],
    ["Abcdefghijklmnopqrstu", "tooLong"],
    ["Abcdefghijklmnopqrst", undefined],
    ["Ada_34", "invalidCharacters"],
    ["Ada!", "invalidCharacters"],
    ["Ada​Ada", "invalidCharacters"],
    ["Ada🦊", "invalidCharacters"],
  ])("%j → %s", (name, error) => {
    expect(validateCharacterName(name)).toBe(error);
  });
});

describe("avatarlar", () => {
  it("8 hazır avatar var ve kimlikleri tanınıyor", () => {
    expect(AVATAR_IDS).toHaveLength(8);
    expect(isAvatarId("fox")).toBe(true);
    expect(isAvatarId("dragon")).toBe(false);
  });
});

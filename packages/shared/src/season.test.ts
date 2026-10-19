import { describe, expect, it } from "vitest";
import {
  finishesWithinSeason,
  gameDayAt,
  gameWeekAt,
  isSeasonKey,
  msUntilSeasonEnd,
  seasonAt,
  seasonBounds,
  toSeasonKey,
} from "./season.js";

describe("toSeasonKey", () => {
  it("ay İstanbul gece yarısında değişir (UTC'de bir gün önce 21:00)", () => {
    expect(toSeasonKey(new Date("2026-10-31T20:59:59.999Z"))).toBe("2026-10");
    expect(toSeasonKey(new Date("2026-10-31T21:00:00Z"))).toBe("2026-11");
  });

  it("yıl sınırını İstanbul'a göre geçer", () => {
    expect(toSeasonKey(new Date("2026-12-31T20:59:59Z"))).toBe("2026-12");
    expect(toSeasonKey(new Date("2026-12-31T21:00:00Z"))).toBe("2027-01");
  });
});

describe("seasonBounds", () => {
  it("Ekim 2026: 1 Ekim 00:00 İstanbul → 1 Kasım 00:00 İstanbul", () => {
    expect(seasonBounds("2026-10")).toEqual({
      key: "2026-10",
      startsAt: new Date("2026-09-30T21:00:00Z"),
      endsAt: new Date("2026-10-31T21:00:00Z"),
    });
  });

  it("Aralık sezonu ertesi yılın Ocak'ında biter", () => {
    const { startsAt, endsAt } = seasonBounds("2026-12");
    expect(startsAt.toISOString()).toBe("2026-11-30T21:00:00.000Z");
    expect(endsAt.toISOString()).toBe("2026-12-31T21:00:00.000Z");
  });

  it("şubat uzunluğu: 2027'de 28, 2028'de 29 gün", () => {
    const days = (key: string) => {
      const { startsAt, endsAt } = seasonBounds(key);
      return (endsAt.getTime() - startsAt.getTime()) / (24 * 60 * 60 * 1000);
    };
    expect(days("2027-02")).toBe(28);
    expect(days("2028-02")).toBe(29);
    expect(days("2026-10")).toBe(31);
  });

  it("art arda sezonlar boşluksuz ve çakışmasız ilerler", () => {
    expect(seasonBounds("2026-10").endsAt).toEqual(seasonBounds("2026-11").startsAt);
    expect(seasonBounds("2026-12").endsAt).toEqual(seasonBounds("2027-01").startsAt);
  });

  it("Türkiye'nin yaz saatli dönemini de doğru hesaplar (2015: UTC+2 → UTC+3)", () => {
    expect(seasonBounds("2015-02").startsAt.toISOString()).toBe("2015-01-31T22:00:00.000Z");
    expect(seasonBounds("2015-07").startsAt.toISOString()).toBe("2015-06-30T21:00:00.000Z");
  });

  it.each(["2026-13", "2026-00", "2026-1", "26-10", "2026/10", ""])("%j geçersiz", (key) => {
    expect(isSeasonKey(key)).toBe(false);
    expect(() => seasonBounds(key)).toThrow(RangeError);
  });
});

describe("seasonAt", () => {
  it("başlangıç anı sezona dahil, bitiş anı sonraki sezona aittir", () => {
    const october = seasonBounds("2026-10");
    expect(seasonAt(october.startsAt).key).toBe("2026-10");
    expect(seasonAt(october.endsAt).key).toBe("2026-11");
  });
});

describe("sezon bitişi", () => {
  const october = seasonBounds("2026-10"); // bitiş: 2026-10-31T21:00Z

  it("kalan süreyi verir, sezon bittiyse 0", () => {
    expect(msUntilSeasonEnd(october, new Date("2026-10-31T09:00:00Z"))).toBe(12 * 60 * 60 * 1000);
    expect(msUntilSeasonEnd(october, new Date("2026-11-02T00:00:00Z"))).toBe(0);
  });

  it("31 Ekim 12:00 İstanbul'da başlayan 12 saatlik task tam sınırda biter, yetişmez", () => {
    const start = new Date("2026-10-31T09:00:00Z");
    const finish = (hours: number) => new Date(start.getTime() + hours * 60 * 60 * 1000);
    expect(finishesWithinSeason(october, finish(8))).toBe(true);
    expect(finishesWithinSeason(october, finish(12))).toBe(false);
  });
});

describe("gameDayAt", () => {
  it("gün İstanbul gece yarısında (UTC 21:00) değişir", () => {
    expect(gameDayAt(new Date("2026-10-18T20:59:59Z"))).toEqual({
      date: "2026-10-18",
      startsAt: new Date("2026-10-17T21:00:00Z"),
      endsAt: new Date("2026-10-18T21:00:00Z"),
    });
    expect(gameDayAt(new Date("2026-10-18T21:00:00Z")).date).toBe("2026-10-19");
  });

  it("ay ve yıl sonunda ertesi gün doğru bulunur", () => {
    expect(gameDayAt(new Date("2026-10-31T12:00:00Z")).endsAt).toEqual(
      new Date("2026-10-31T21:00:00Z"),
    );
    expect(gameDayAt(new Date("2026-12-31T12:00:00Z")).endsAt).toEqual(
      new Date("2026-12-31T21:00:00Z"),
    );
  });
});

describe("gameWeekAt", () => {
  it("hafta pazartesi 00:00 İstanbul'da başlar", () => {
    // 2026-10-19 pazartesi; İstanbul 00:00 = 2026-10-18T21:00Z.
    const week = {
      date: "2026-10-19",
      startsAt: new Date("2026-10-18T21:00:00Z"),
      endsAt: new Date("2026-10-25T21:00:00Z"),
    };
    expect(gameWeekAt(new Date("2026-10-18T21:00:00Z"))).toEqual(week);
    expect(gameWeekAt(new Date("2026-10-25T20:59:59Z"))).toEqual(week);
    expect(gameWeekAt(new Date("2026-10-18T20:59:59Z")).date).toBe("2026-10-12");
    // Ay sınırını aşan hafta: 2026-11-01 pazar → 26 Ekim haftası.
    expect(gameWeekAt(new Date("2026-11-01T10:00:00Z")).date).toBe("2026-10-26");
  });
});

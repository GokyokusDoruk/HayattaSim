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
  it("sezon pazartesi İstanbul gece yarısında değişir (UTC'de pazar 21:00)", () => {
    expect(toSeasonKey(new Date("2026-11-01T20:59:59.999Z"))).toBe("2026-10-26");
    expect(toSeasonKey(new Date("2026-11-01T21:00:00Z"))).toBe("2026-11-02");
  });

  it("haftanın her günü aynı pazartesi anahtarını verir", () => {
    expect(toSeasonKey(new Date("2026-11-04T10:00:00Z"))).toBe("2026-11-02");
    expect(toSeasonKey(new Date("2026-11-08T10:00:00Z"))).toBe("2026-11-02");
  });

  it("yıl sınırını geçen hafta eski yılın pazartesisiyle adlanır", () => {
    expect(toSeasonKey(new Date("2027-01-01T10:00:00Z"))).toBe("2026-12-28");
    expect(toSeasonKey(new Date("2027-01-03T21:00:00Z"))).toBe("2027-01-04");
  });
});

describe("seasonBounds", () => {
  it("26 Ekim 2026 haftası: pazartesi 00:00 İstanbul → sonraki pazartesi 00:00 İstanbul", () => {
    expect(seasonBounds("2026-10-26")).toEqual({
      key: "2026-10-26",
      startsAt: new Date("2026-10-25T21:00:00Z"),
      endsAt: new Date("2026-11-01T21:00:00Z"),
    });
  });

  it("yılı aşan sezon ertesi yılın ocağında biter", () => {
    const { startsAt, endsAt } = seasonBounds("2026-12-28");
    expect(startsAt.toISOString()).toBe("2026-12-27T21:00:00.000Z");
    expect(endsAt.toISOString()).toBe("2027-01-03T21:00:00.000Z");
  });

  it("her sezon tam 7 gündür", () => {
    for (const key of ["2026-10-26", "2026-12-28", "2028-02-28"]) {
      const { startsAt, endsAt } = seasonBounds(key);
      expect((endsAt.getTime() - startsAt.getTime()) / (24 * 60 * 60 * 1000)).toBe(7);
    }
  });

  it("art arda sezonlar boşluksuz ve çakışmasız ilerler", () => {
    expect(seasonBounds("2026-10-26").endsAt).toEqual(seasonBounds("2026-11-02").startsAt);
    expect(seasonBounds("2026-12-28").endsAt).toEqual(seasonBounds("2027-01-04").startsAt);
  });

  it("Türkiye'nin yaz saatli dönemini de doğru hesaplar (2015: UTC+2 → UTC+3)", () => {
    expect(seasonBounds("2015-01-26").startsAt.toISOString()).toBe("2015-01-25T22:00:00.000Z");
    expect(seasonBounds("2015-06-29").startsAt.toISOString()).toBe("2015-06-28T21:00:00.000Z");
  });

  it("eski aylık anahtarlar hâlâ okunur (canlıda açık kalmış eski sezon satırları)", () => {
    expect(isSeasonKey("2026-10")).toBe(true);
    expect(seasonBounds("2026-10")).toEqual({
      key: "2026-10",
      startsAt: new Date("2026-09-30T21:00:00Z"),
      endsAt: new Date("2026-10-31T21:00:00Z"),
    });
  });

  it.each(["2026-13", "2026-00", "2026-1", "26-10", "2026/10", "2026-10-32", "2026-13-01", ""])(
    "%j geçersiz",
    (key) => {
      expect(isSeasonKey(key)).toBe(false);
      expect(() => seasonBounds(key)).toThrow(RangeError);
    },
  );
});

describe("seasonAt", () => {
  it("başlangıç anı sezona dahil, bitiş anı sonraki sezona aittir", () => {
    const week = seasonBounds("2026-10-26");
    expect(seasonAt(week.startsAt).key).toBe("2026-10-26");
    expect(seasonAt(week.endsAt).key).toBe("2026-11-02");
  });
});

describe("sezon bitişi", () => {
  const week = seasonBounds("2026-10-26"); // bitiş: 2026-11-01T21:00Z (2 Kasım 00:00 İstanbul)

  it("kalan süreyi verir, sezon bittiyse 0", () => {
    expect(msUntilSeasonEnd(week, new Date("2026-11-01T09:00:00Z"))).toBe(12 * 60 * 60 * 1000);
    expect(msUntilSeasonEnd(week, new Date("2026-11-03T00:00:00Z"))).toBe(0);
  });

  it("pazar 12:00 İstanbul'da başlayan 12 saatlik task tam sınırda biter, yetişmez", () => {
    const start = new Date("2026-11-01T09:00:00Z");
    const finish = (hours: number) => new Date(start.getTime() + hours * 60 * 60 * 1000);
    expect(finishesWithinSeason(week, finish(8))).toBe(true);
    expect(finishesWithinSeason(week, finish(12))).toBe(false);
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

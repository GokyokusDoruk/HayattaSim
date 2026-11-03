// Sezon takvimi: bir sezon, İstanbul takviminde bir haftadır (docs/game-rules.md §2, T82).
// Sezon pazartesi 00:00 İstanbul'da başlar (dahil), sonraki pazartesi 00:00 İstanbul'da biter (hariç).
// Anahtar, haftanın pazartesisinin tarihidir (ör. "2026-11-02"). Eski aylık anahtarlar ("2026-10")
// geriye dönük okunabilir: canlıda açık kalmış eski sezon satırları bozulmasın diye.

import { GAME_TIME_ZONE, SEASON_DAYS } from "./game-config.js";
import { toGameDate } from "./time.js";

const SEASON_KEY_PATTERN = /^(\d{4})-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/;
const LEGACY_MONTH_KEY_PATTERN = /^(\d{4})-(0[1-9]|1[0-2])$/;

const zonedPartsFormat = new Intl.DateTimeFormat("en-US", {
  timeZone: GAME_TIME_ZONE,
  hourCycle: "h23",
  year: "numeric",
  month: "numeric",
  day: "numeric",
  hour: "numeric",
  minute: "numeric",
  second: "numeric",
});

/** Verilen anda İstanbul saatinin UTC'den farkı (ms). Türkiye 2016'dan beri sabit +03:00. */
function gameTimeZoneOffsetMs(instant: Date): number {
  const parts: Record<string, number> = {};
  for (const { type, value } of zonedPartsFormat.formatToParts(instant)) {
    if (type !== "literal") parts[type] = Number(value);
  }
  const asUtc = Date.UTC(
    parts.year!,
    parts.month! - 1,
    parts.day!,
    parts.hour!,
    parts.minute!,
    parts.second!,
  );
  return asUtc - Math.floor(instant.getTime() / 1000) * 1000;
}

/** İstanbul'da verilen günün 00:00 anı (UTC olarak). */
function gameMidnight(year: number, month: number, day: number): Date {
  const wallClock = Date.UTC(year, month - 1, day);
  // Fark, aranan anın kendisinde ölçülmeli; ilk tahminle bulup bir kez düzeltmek yeter.
  const guess = wallClock - gameTimeZoneOffsetMs(new Date(wallClock));
  return new Date(wallClock - gameTimeZoneOffsetMs(new Date(guess)));
}

export interface SeasonBounds {
  /** Haftanın pazartesisinin İstanbul tarihi, ör. "2026-11-02". */
  key: string;
  /** Pazartesi 00:00 İstanbul (dahil). */
  startsAt: Date;
  /** Sonraki pazartesi 00:00 İstanbul (hariç). */
  endsAt: Date;
}

export function isSeasonKey(key: string): boolean {
  return SEASON_KEY_PATTERN.test(key) || LEGACY_MONTH_KEY_PATTERN.test(key);
}

/** Verilen anın düştüğü sezonun anahtarı. Ör. 2026-11-04T10:00Z (çarşamba) → "2026-11-02" (pazartesi). */
export function toSeasonKey(instant: Date): string {
  return gameWeekAt(instant).date;
}

/** Sezon anahtarının başlangıç ve bitiş anları. */
export function seasonBounds(key: string): SeasonBounds {
  const week = SEASON_KEY_PATTERN.exec(key);
  if (week) {
    const [year, month, day] = [Number(week[1]), Number(week[2]), Number(week[3])];
    return {
      key,
      startsAt: gameMidnight(year, month, day),
      endsAt: gameMidnight(year, month, day + SEASON_DAYS),
    };
  }
  const legacy = LEGACY_MONTH_KEY_PATTERN.exec(key);
  if (!legacy) throw new RangeError(`Geçersiz sezon anahtarı: ${key}`);
  const year = Number(legacy[1]);
  const month = Number(legacy[2]);
  const next = month === 12 ? { year: year + 1, month: 1 } : { year, month: month + 1 };
  return {
    key,
    startsAt: gameMidnight(year, month, 1),
    endsAt: gameMidnight(next.year, next.month, 1),
  };
}

/** Verilen anın düştüğü sezonun sınırları. */
export function seasonAt(instant: Date): SeasonBounds {
  return seasonBounds(toSeasonKey(instant));
}

/** Sezonun bitmesine kalan süre (ms); sezon bittiyse 0. Üst bilgi şeridindeki geri sayım için. */
export function msUntilSeasonEnd(season: Pick<SeasonBounds, "endsAt">, now: Date): number {
  return Math.max(0, season.endsAt.getTime() - now.getTime());
}

/** Verilen anda biten bir iş (ör. task) sezon bitmeden tamamlanıyor mu? Bitiş anı tam sınırdaysa yetişmez. */
export function finishesWithinSeason(
  season: Pick<SeasonBounds, "endsAt">,
  finishAt: Date,
): boolean {
  return finishAt.getTime() < season.endsAt.getTime();
}

export interface GameDayBounds {
  /** İstanbul takvimine göre gün, ör. "2026-10-19". */
  date: string;
  /** O gün 00:00 İstanbul (dahil). */
  startsAt: Date;
  /** Ertesi gün 00:00 İstanbul (hariç). Günün eventi bu anda değişir. */
  endsAt: Date;
}

/** Verilen anın düştüğü oyun günü (İstanbul takvimi). Ör. 2026-10-18T21:00Z → "2026-10-19". */
export function gameDayAt(instant: Date): GameDayBounds {
  const date = toGameDate(instant);
  const [year, month, day] = date.split("-").map(Number) as [number, number, number];
  return {
    date,
    startsAt: gameMidnight(year, month, day),
    endsAt: gameMidnight(year, month, day + 1),
  };
}

/**
 * Verilen anın düştüğü oyun haftası: pazartesi 00:00 İstanbul (dahil) ile sonraki pazartesi 00:00
 * (hariç). `date` haftanın pazartesisi; haftalık görevler bu anahtarla yenilenir.
 */
export function gameWeekAt(instant: Date): GameDayBounds {
  const [year, month, day] = toGameDate(instant).split("-").map(Number) as [number, number, number];
  // 0 = pazar … 6 = cumartesi; pazartesiye kaç gün geri gidileceği.
  const back = (new Date(Date.UTC(year, month - 1, day)).getUTCDay() + 6) % 7;
  const startsAt = gameMidnight(year, month, day - back);
  return {
    date: toGameDate(startsAt),
    startsAt,
    endsAt: gameMidnight(year, month, day - back + 7),
  };
}

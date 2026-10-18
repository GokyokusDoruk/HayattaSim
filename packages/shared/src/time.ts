import { GAME_TIME_ZONE } from "./game-config.js";

const gameDateFormat = new Intl.DateTimeFormat("en-CA", {
  timeZone: GAME_TIME_ZONE,
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

/** Verilen anın İstanbul takvimindeki günü, `YYYY-MM-DD` biçiminde (sunucu günü). */
export function toGameDate(instant: Date): string {
  return gameDateFormat.format(instant);
}

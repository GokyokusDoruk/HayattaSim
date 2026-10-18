import { toGameDate } from "@hayattasim/shared";

/**
 * Uygulamanın tek saat kaynağı. Kodun hiçbir yeri `new Date()` / `Date.now()` ile
 * şimdiki zamanı okumaz; Clock enjekte edilir, testlerde FakeClock kullanılır.
 */
export abstract class Clock {
  abstract now(): Date;

  /** İstanbul takvimine göre bugünün tarihi (`YYYY-MM-DD`). */
  today(): string {
    return toGameDate(this.now());
  }
}

export class SystemClock extends Clock {
  now(): Date {
    return new Date();
  }
}

/** Testler için elle ayarlanan ve ileri sarılabilen saat. */
export class FakeClock extends Clock {
  private current: Date;

  constructor(start: Date | string = "2026-01-01T00:00:00Z") {
    super();
    this.current = new Date(start);
  }

  now(): Date {
    return new Date(this.current);
  }

  set(instant: Date | string): void {
    this.current = new Date(instant);
  }

  advance(ms: number): void {
    this.current = new Date(this.current.getTime() + ms);
  }
}

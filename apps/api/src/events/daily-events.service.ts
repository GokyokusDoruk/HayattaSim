import { randomInt } from "node:crypto";
import { Inject, Injectable } from "@nestjs/common";
import type { Localized } from "@hayattasim/content";
import { type DailyEffect, type DailyEventSize, pickDailyEvent } from "@hayattasim/game-engine";
import { gameDayAt } from "@hayattasim/shared";
import { Clock } from "../clock/clock.js";
import type { DailyEvent } from "../generated/prisma/client.js";
import { Database } from "../infra/infra.module.js";
import { SeasonsService } from "../seasons/seasons.service.js";

/** Yüzdeyle anlatılamayan kural, ör. { type: "successCoins", amount: 5 }; ilgili görevlerde uygulanır. */
export type DailySpecial = { type: string } & Record<string, unknown>;

export interface TodayEvent {
  /** İstanbul takvimine göre gün, ör. "2026-10-19". */
  date: string;
  /** Günün başı ve sonu (00:00 İstanbul); event `endsAt` anında değişir. */
  startsAt: string;
  endsAt: string;
  serverTime: string;
  event: {
    id: string;
    size: DailyEventSize;
    name: Localized;
    effects: DailyEffect[];
    specials: DailySpecial[];
  };
}

/** Katalogdan gelen etkiler (içerik doğrulamasından geçmiş JSON). */
export function eventEffects(event: DailyEvent): DailyEffect[] {
  return event.effects as unknown as DailyEffect[];
}

/** `@db.Date` sütunu için gün: "2026-10-19" → 2026-10-19T00:00:00Z. */
const dateColumn = (date: string) => new Date(`${date}T00:00:00Z`);

/**
 * Ortak günlük event (daily-events-draft): her gün için herkese aynı tek event. Günün ilk isteği
 * (ya da 00:00'daki iş) seçer; aynı anda gelen seçimlerden yalnızca biri yazılır (gün birincil
 * anahtardır), diğerleri yazılanı okur. Aynı event bir sezonda iki kez çıkmaz.
 */
@Injectable()
export class DailyEventsService {
  constructor(
    @Inject(Database) private readonly db: Database,
    @Inject(Clock) private readonly clock: Clock,
    @Inject(SeasonsService) private readonly seasons: SeasonsService,
  ) {}

  /** Bugünün eventi; seçilmemişse şimdi seçilir. */
  async today(): Promise<{ date: string; event: DailyEvent }> {
    const { date } = gameDayAt(this.clock.now());
    const where = { date: dateColumn(date) };
    const existing = await this.db.dailyEventDay.findUnique({ where, include: { event: true } });
    if (existing) return { date, event: existing.event };

    const season = await this.seasons.current();
    const [pool, used] = await Promise.all([
      this.db.dailyEvent.findMany({ where: { retiredAt: null }, orderBy: { id: "asc" } }),
      this.db.dailyEventDay.findMany({ where: { seasonId: season.id }, select: { eventId: true } }),
    ]);
    const picked = pickDailyEvent(pool, new Set(used.map((d) => d.eventId)), randomInt);
    await this.db.dailyEventDay.createMany({
      data: [{ ...where, eventId: picked.id, seasonId: season.id, createdAt: this.clock.now() }],
      skipDuplicates: true,
    });
    const day = await this.db.dailyEventDay.findUniqueOrThrow({ where, include: { event: true } });
    return { date, event: day.event };
  }

  /** Bugünün eventi, istemcinin göstereceği biçimde. */
  async todayView(): Promise<TodayEvent> {
    const now = this.clock.now();
    const { event } = await this.today();
    const day = gameDayAt(now);
    return {
      date: day.date,
      startsAt: day.startsAt.toISOString(),
      endsAt: day.endsAt.toISOString(),
      serverTime: now.toISOString(),
      event: {
        id: event.id,
        size: event.size,
        name: event.name as Localized,
        effects: eventEffects(event),
        specials: event.specials as unknown as DailySpecial[],
      },
    };
  }
}

import { Inject, Injectable } from "@nestjs/common";
import { seasonAt } from "@hayattasim/shared";
import { Clock } from "../clock/clock.js";
import type { Season } from "../generated/prisma/client.js";
import { Database } from "../infra/infra.module.js";

/**
 * Aktif sezonu bulur, yoksa oluşturur. Sezon = İstanbul takviminde bir hafta (pazartesi–pazar)
 * (sınırlar: `@hayattasim/shared` → `seasonBounds`).
 */
@Injectable()
export class SeasonsService {
  constructor(
    @Inject(Database) private readonly db: Database,
    @Inject(Clock) private readonly clock: Clock,
  ) {}

  /**
   * Şu anki sezon. Haftanın ilk isteği sezonu oluşturur ve süresi dolmuş ACTIVE sezonları
   * CLOSED yapar; böylece aynı anda tek ACTIVE sezon olur. Aynı anda gelen istekler
   * aynı satırı alır (`key` benzersiz, ikinci ekleme sessizce atlanır).
   * Kapanışın diğer adımları worker'daki `season-close` işindedir (görev 7.4).
   */
  async current(): Promise<Season> {
    const now = this.clock.now();
    const bounds = seasonAt(now);
    const existing = await this.db.season.findUnique({ where: { key: bounds.key } });
    if (existing) return existing;

    return this.db.$transaction(async (tx) => {
      await tx.season.updateMany({
        where: { status: "ACTIVE", OR: [{ endsAt: { lte: now } }, { key: { not: bounds.key } }] },
        data: { status: "CLOSED", closedAt: now },
      });
      await tx.season.createMany({ data: [bounds], skipDuplicates: true });
      return tx.season.findUniqueOrThrow({ where: { key: bounds.key } });
    });
  }
}

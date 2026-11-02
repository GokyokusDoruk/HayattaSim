import { Inject, Injectable, Logger } from "@nestjs/common";
import { GUEST_IDLE_HOURS } from "@hayattasim/shared";
import { Clock } from "../clock/clock.js";
import { Database } from "../infra/infra.module.js";
import type { JobHandler } from "../jobs/jobs.js";
import { AccountDeletionService } from "./account-deletion.service.js";

/**
 * Her saat çalışır: `GUEST_IDLE_HOURS` saattir kullanılmayan misafir hesapları karakterleriyle
 * birlikte siler (sekmeyi kapatıp dönmeyen misafirler; çıkış yapanlar zaten anında silinir).
 */
@Injectable()
export class GuestCleanupHandler implements JobHandler {
  readonly name = "guest-cleanup";
  readonly repeat = { pattern: "17 * * * *" };
  private readonly logger = new Logger("GuestCleanup");

  constructor(
    @Inject(Database) private readonly db: Database,
    @Inject(Clock) private readonly clock: Clock,
    @Inject(AccountDeletionService) private readonly deletion: AccountDeletionService,
  ) {}

  async process(): Promise<void> {
    const cutoff = new Date(this.clock.now().getTime() - GUEST_IDLE_HOURS * 3_600_000);
    const idle = await this.db.account.findMany({
      where: {
        isGuest: true,
        sessions: { none: { lastUsedAt: { gt: cutoff } } },
      },
      select: { id: true },
      take: 500,
    });
    for (const { id } of idle) await this.deletion.purge(id);
    if (idle.length > 0) this.logger.log(`${idle.length} kullanılmayan misafir hesap silindi`);
  }
}

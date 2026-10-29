import { Inject, Injectable, Logger } from "@nestjs/common";
import { Clock } from "../clock/clock.js";
import type { Season } from "../generated/prisma/client.js";
import { Database } from "../infra/infra.module.js";
import { LeaderboardSnapshotsService } from "../leaderboard/leaderboard-snapshots.service.js";
import { collectQuest } from "../quests/quests.service.js";

/**
 * Sezon kapanışı (game-rules §2, görev 7.4, Doruk T32). Sezon bitince:
 * 1. Son sıralama kaydı alınır. Bakiyelerdeki puan sayılır; "Topla" denmemiş task ve seçimli event
 *    sonuçları sayılmaz. Gruba yatırılmamış kimlik puanı ×1 sayılır.
 * 2. Tamamlanıp toplanmamış görevlerin coini hesaba eklenir (coin hesapta kalır).
 * 3. Eski karakterden yalnızca adı, avatarı, mesleği, son puanı ve sırası kalır; puanları, becerileri,
 *    yatırımları, taskları, eventleri, görevleri ve takasları silinir.
 * Hesap, coin, coinle alınan haklar, arkadaşlıklar ve sıralama arşivi kalır. Yeni sezonda oyuncu
 * yeni karakter açar.
 */
@Injectable()
export class SeasonCloseService {
  private readonly logger = new Logger("SeasonClose");

  constructor(
    @Inject(Database) private readonly db: Database,
    @Inject(Clock) private readonly clock: Clock,
    @Inject(LeaderboardSnapshotsService) private readonly snapshots: LeaderboardSnapshotsService,
  ) {}

  /** Bitmiş ama kapanışı yapılmamış sezonlar. */
  unsettled(now: Date = this.clock.now()): Promise<Season[]> {
    return this.db.season.findMany({
      where: { endsAt: { lte: now }, settledAt: null },
      orderBy: { endsAt: "asc" },
    });
  }

  /** Bitmiş bütün sezonları kapatır, sonra eksik haftalık sıralama kaydını alır. */
  async settleDue(): Promise<string[]> {
    const settled: string[] = [];
    for (const season of await this.unsettled()) {
      if (await this.settle(season.id)) settled.push(season.key);
    }
    await this.snapshots.takeDue();
    return settled;
  }

  /**
   * Bir sezonu kapatır. Her adım tekrar çalışmaya dayanıklıdır: kayıt bir kez yazılır, coin defter
   * anahtarı bir kez eklenir, silme ve işaretleme aynı işlemdedir.
   */
  async settle(seasonId: string): Promise<boolean> {
    const now = this.clock.now();
    const season = await this.db.season.findUniqueOrThrow({ where: { id: seasonId } });
    if (season.settledAt) return true;
    if (season.endsAt > now) return false;

    await this.snapshots.takeFinal(season);
    const final = await this.db.leaderboardSnapshot.findUniqueOrThrow({
      where: { kind_key: { kind: "final", key: season.key } },
      include: { entries: { select: { characterId: true, rank: true, total: true } } },
    });

    const inSeason = { character: { seasonId } };
    await this.db.$transaction(
      async (tx) => {
        const quests = await tx.quest.findMany({
          where: { ...inSeason, completedAt: { not: null }, collectedAt: null },
          select: { id: true, character: { select: { accountId: true } } },
        });
        if (quests.length > 0) {
          await tx.$executeRaw`SELECT 1 FROM quests WHERE id = ANY(${quests.map((q) => q.id)}::uuid[]) ORDER BY id FOR UPDATE`;
          for (const q of quests) {
            const still = await tx.quest.findUniqueOrThrow({ where: { id: q.id } });
            if (!still.collectedAt) await collectQuest(tx, q.character.accountId, q.id, now);
          }
        }
        for (const e of final.entries) {
          await tx.character.update({
            where: { id: e.characterId },
            data: { finalScore: e.total, finalRank: e.rank },
          });
        }
        const characterId = {
          in: (await tx.character.findMany({ where: { seasonId } })).map((c) => c.id),
        };
        await tx.taskRun.deleteMany({ where: { characterId } });
        await tx.groupTask.deleteMany({ where: { creatorId: characterId } });
        await tx.taskOffer.deleteMany({ where: { characterId } });
        await tx.pickRoll.deleteMany({ where: { characterId } });
        await tx.personalEventDay.deleteMany({ where: { characterId } });
        await tx.quest.deleteMany({ where: { characterId } });
        await tx.tradeOffer.deleteMany({
          where: { OR: [{ proposerId: characterId }, { receiverId: characterId }] },
        });
        await tx.identityInvestment.deleteMany({ where: { characterId } });
        await tx.skillUnlock.deleteMany({ where: { characterId } });
        await tx.characterAccessory.deleteMany({ where: { characterId } });
        await tx.character.updateMany({ where: { id: characterId }, data: { equipped: {} } });
        await tx.pointLedger.deleteMany({ where: { characterId } });
        await tx.pointWallet.deleteMany({ where: { characterId } });
        await tx.season.update({
          where: { id: seasonId },
          data: { settledAt: now, status: "CLOSED", closedAt: season.closedAt ?? now },
        });
      },
      { timeout: 120_000 },
    );
    this.logger.log(`${season.key} kapandı: ${final.players} oyuncu son sıralamada`);
    return true;
  }
}

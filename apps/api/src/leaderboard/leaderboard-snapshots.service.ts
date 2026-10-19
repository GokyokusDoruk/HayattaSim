import { randomUUID } from "node:crypto";
import { Inject, Injectable, NotFoundException } from "@nestjs/common";
import { gameWeekAt, seasonAt } from "@hayattasim/shared";
import { Clock } from "../clock/clock.js";
import type { Prisma, SnapshotKind } from "../generated/prisma/client.js";
import { Database } from "../infra/infra.module.js";
import {
  LEADERBOARD_SIZE,
  type LeaderboardEntry,
  type LeaderboardGroup,
  LeaderboardService,
} from "./leaderboard.service.js";

/** Alınması gereken bir kayıt: hangi sezonun, hangi anki sıralaması. */
export interface DueSnapshot {
  kind: SnapshotKind;
  key: string;
  takenAt: Date;
  seasonId: string;
}

/** Arşiv listesindeki bir kayıt (`GET /leaderboard/snapshots`). */
export interface SnapshotSummary {
  id: string;
  kind: SnapshotKind;
  key: string;
  seasonKey: string;
  takenAt: string;
  players: number;
  /** Oyuncunun o kayıttaki sırası ve profil puanı; o sezon sıralamada değilse null. */
  myRank: number | null;
  myScore: number | null;
}

/** Arşivdeki bir kaydın ayrıntısı (`GET /leaderboard/snapshots/:id`). */
export interface SnapshotDetail extends SnapshotSummary {
  entries: LeaderboardEntry[];
  me: {
    rank: number;
    happiness: number;
    attributes: number;
    identity: number;
    total: number;
  } | null;
  groups: LeaderboardGroup[];
}

const MS = 1;

/**
 * Resmî Leaderboard Snapshot (game-rules §12, OD-18, görev 7.3). Her pazartesi 00:00 (İstanbul)
 * biten haftanın, sezon bitince de sezonun son sıralaması değişmez olarak arşivlenir.
 * Kayıt (tür + anahtar) bir kez yazılır: iş tekrar çalışsa ya da iki worker aynı anda çalışsa da
 * ikinci kayıt oluşmaz.
 */
@Injectable()
export class LeaderboardSnapshotsService {
  constructor(
    @Inject(Database) private readonly db: Database,
    @Inject(Clock) private readonly clock: Clock,
    @Inject(LeaderboardService) private readonly leaderboard: LeaderboardService,
  ) {}

  /**
   * Şu ana kadar alınmış olması gereken ama alınmamış en son kayıtlar: son pazartesinin haftalık
   * kaydı ve son biten sezonun son kaydı. Pazartesi aynı zamanda sezonun bittiği anse haftalık kayıt
   * alınmaz, sezon sonu kaydı onun yerini tutar. Daha eski kaçmış kayıtlar geriye dönük alınmaz.
   */
  async due(now: Date = this.clock.now()): Promise<DueSnapshot[]> {
    const candidates: { kind: SnapshotKind; takenAt: Date }[] = [];
    const monday = gameWeekAt(now).startsAt;
    const seasonStart = seasonAt(now).startsAt;
    if (monday.getTime() !== seasonStart.getTime()) {
      candidates.push({ kind: "weekly", takenAt: monday });
    }
    candidates.push({ kind: "final", takenAt: seasonStart });

    const due: DueSnapshot[] = [];
    for (const c of candidates) {
      // Kayıt, o andan hemen önce süren sezonun sıralamasıdır.
      const season = await this.db.season.findUnique({
        where: { key: seasonAt(new Date(c.takenAt.getTime() - MS)).key },
      });
      if (!season) continue;
      // Sezon sonu kaydı, toplanmamış sonuçlar eklendikten sonra alınır (görev 7.4).
      if (c.kind === "final" && !season.settledAt) continue;
      const key = c.kind === "weekly" ? gameWeekAt(c.takenAt).date : season.key;
      const existing = await this.db.leaderboardSnapshot.findUnique({
        where: { kind_key: { kind: c.kind, key } },
        select: { id: true },
      });
      if (!existing) due.push({ kind: c.kind, key, takenAt: c.takenAt, seasonId: season.id });
    }
    return due;
  }

  /** Eksik kayıtları alır; yazılanları döner. */
  async takeDue(): Promise<DueSnapshot[]> {
    const taken: DueSnapshot[] = [];
    for (const snapshot of await this.due()) {
      if (await this.take(snapshot)) taken.push(snapshot);
    }
    return taken;
  }

  /**
   * Kaydı ve bütün oyuncuları tek işlemde yazar. Aynı kayıt zaten varsa (başka worker yazdıysa)
   * hiçbir şey yazmaz ve false döner.
   */
  async take(snapshot: DueSnapshot): Promise<boolean> {
    const board = await this.leaderboard.seasonBoard(snapshot.seasonId);
    const id = randomUUID();
    return this.db.$transaction(async (tx) => {
      const { count } = await tx.leaderboardSnapshot.createMany({
        data: [
          {
            id,
            seasonId: snapshot.seasonId,
            kind: snapshot.kind,
            key: snapshot.key,
            takenAt: snapshot.takenAt,
            players: board.ranked.length,
            groups: board.groups as unknown as Prisma.InputJsonValue,
            createdAt: this.clock.now(),
          },
        ],
        skipDuplicates: true,
      });
      if (count === 0) return false;
      await tx.leaderboardSnapshotEntry.createMany({
        data: board.ranked.map((r, i) => ({
          snapshotId: id,
          characterId: r.characterId,
          accountId: r.accountId,
          position: i + 1,
          rank: r.rank,
          name: r.name,
          avatarId: r.avatarId,
          happiness: r.detail.happiness,
          attributes: r.detail.attributes,
          identity: r.detail.identity,
          total: r.detail.total,
        })),
      });
      return true;
    });
  }

  /** Arşiv: bütün sezonların kayıtları, en yenisi önce. */
  async list(accountId: string): Promise<SnapshotSummary[]> {
    const snapshots = await this.db.leaderboardSnapshot.findMany({
      orderBy: [{ takenAt: "desc" }, { kind: "desc" }],
      include: { season: { select: { key: true } } },
    });
    const mine = await this.db.leaderboardSnapshotEntry.findMany({
      where: { accountId, snapshotId: { in: snapshots.map((s) => s.id) } },
      select: { snapshotId: true, rank: true, total: true },
    });
    const ranks = new Map(mine.map((e) => [e.snapshotId, e]));
    return snapshots.map((s) => ({
      id: s.id,
      kind: s.kind,
      key: s.key,
      seasonKey: s.season.key,
      takenAt: s.takenAt.toISOString(),
      players: s.players,
      myRank: ranks.get(s.id)?.rank ?? null,
      myScore: ranks.get(s.id)?.total ?? null,
    }));
  }

  /** Bir kaydın ilk 100 oyuncusu, oyuncunun kendi satırı ve grupların o anki sırası. */
  async detail(accountId: string, id: string): Promise<SnapshotDetail> {
    const snapshot = await this.db.leaderboardSnapshot.findUnique({
      where: { id },
      include: { season: { select: { key: true } } },
    });
    if (!snapshot) {
      throw new NotFoundException({
        statusCode: 404,
        code: "SNAPSHOT_NOT_FOUND",
        message: "SNAPSHOT_NOT_FOUND",
      });
    }
    const [entries, mine] = await Promise.all([
      this.db.leaderboardSnapshotEntry.findMany({
        where: { snapshotId: id },
        orderBy: { position: "asc" },
        take: LEADERBOARD_SIZE,
      }),
      this.db.leaderboardSnapshotEntry.findFirst({ where: { snapshotId: id, accountId } }),
    ]);
    return {
      id: snapshot.id,
      kind: snapshot.kind,
      key: snapshot.key,
      seasonKey: snapshot.season.key,
      takenAt: snapshot.takenAt.toISOString(),
      players: snapshot.players,
      myRank: mine?.rank ?? null,
      myScore: mine?.total ?? null,
      entries: entries.map((e) => ({
        rank: e.rank,
        characterId: e.characterId,
        name: e.name,
        avatarId: e.avatarId,
        score: e.total,
        me: e.accountId === accountId,
      })),
      me: mine
        ? {
            rank: mine.rank,
            happiness: mine.happiness,
            attributes: mine.attributes,
            identity: mine.identity,
            total: mine.total,
          }
        : null,
      groups: snapshot.groups as unknown as LeaderboardGroup[],
    };
  }
}

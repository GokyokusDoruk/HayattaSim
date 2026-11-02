import { Inject, Injectable } from "@nestjs/common";
import {
  groupStandings,
  type GroupStanding,
  profileScore,
  type ProfileScore,
  rankScores,
} from "@hayattasim/game-engine";
import {
  ATTRIBUTE_CATEGORIES,
  IDENTITY_CATEGORIES,
  type IdentityCategory,
} from "@hayattasim/shared";
import { Database } from "../infra/infra.module.js";
import { SeasonsService } from "../seasons/seasons.service.js";

/** Listede gösterilen en fazla oyuncu; oyuncunun kendi sırası ayrıca döner. */
export const LEADERBOARD_SIZE = 100;

export type LeaderboardScope = "all" | "friends";

export interface LeaderboardEntry {
  rank: number;
  characterId: string;
  name: string;
  avatarId: string;
  score: number;
  me: boolean;
}

export interface LeaderboardGroup {
  id: string;
  category: IdentityCategory;
  name: { tr: string; en: string };
  /** Bu sezon gruba yatırılan toplam kimlik puanı. */
  total: number;
  standing: GroupStanding;
}

/** `GET /leaderboard`: canlı sıralama (görev 7.2). */
export interface Leaderboard {
  scope: LeaderboardScope;
  /** Sıralamadaki oyuncu sayısı (arkadaşlar listesinde oyuncu dahil). */
  players: number;
  entries: LeaderboardEntry[];
  /** Oyuncunun sırası ve puanının ayrıntısı; bu sezon karakteri yoksa ya da oyuna başlamadıysa null. */
  me: (ProfileScore & { rank: number }) | null;
  groups: LeaderboardGroup[];
}

/** Sezon sıralamasındaki bir oyuncu. */
export interface RankedPlayer {
  rank: number;
  characterId: string;
  accountId: string;
  name: string;
  avatarId: string;
  score: number;
  detail: ProfileScore;
}

export interface SeasonBoard {
  ranked: RankedPlayer[];
  groups: LeaderboardGroup[];
}

const byName = (a: { name: string }, b: { name: string }) => a.name.localeCompare(b.name, "tr");

/**
 * Canlı sıralama (game-rules §12): bu sezon oyuna başlamış bütün karakterlerin profil puanı
 * (mutluluk formülü) her istekte hesaplanır. Kimlik Puanı grupların o anki sırasıyla çarpılır
 * (OD-4: sezon ortasında o anki değerler).
 */
@Injectable()
export class LeaderboardService {
  constructor(
    @Inject(Database) private readonly db: Database,
    @Inject(SeasonsService) private readonly seasons: SeasonsService,
  ) {}

  async leaderboard(accountId: string, scope: LeaderboardScope): Promise<Leaderboard> {
    const season = await this.seasons.current();
    const board = await this.seasonBoard(season.id);
    let ranked = board.ranked;
    if (scope === "friends") {
      const friendships = await this.db.friendship.findMany({
        where: { status: "ACCEPTED", OR: [{ requesterId: accountId }, { addresseeId: accountId }] },
        select: { requesterId: true, addresseeId: true },
      });
      const allowed = new Set([accountId]);
      for (const f of friendships) {
        allowed.add(f.requesterId);
        allowed.add(f.addresseeId);
      }
      ranked = rankScores(
        ranked.filter((r) => allowed.has(r.accountId)),
        byName,
      );
    }
    const mine = ranked.find((r) => r.accountId === accountId);
    return {
      scope,
      players: ranked.length,
      entries: ranked.slice(0, LEADERBOARD_SIZE).map((r) => ({
        rank: r.rank,
        characterId: r.characterId,
        name: r.name,
        avatarId: r.avatarId,
        score: r.score,
        me: r.accountId === accountId,
      })),
      me: mine ? { ...mine.detail, rank: mine.rank } : null,
      groups: board.groups,
    };
  }

  /**
   * Sezonun sıralaması: oyuna başlamış bütün karakterler puana göre dizili (eşitler ada göre),
   * grupların toplamı ve sırası. Canlı sıralama ve snapshot'lar bunu kullanır. `final` sezon sonu
   * sıralamasıdır: gruba yatırılmamış kimlik puanı da ×1 sayılır (Doruk, T32).
   */
  async seasonBoard(seasonId: string, options: { final?: boolean } = {}): Promise<SeasonBoard> {
    const [characters, groups] = await Promise.all([
      this.db.character.findMany({
        where: { seasonId, startingPointsAt: { not: null }, account: { isGuest: false } },
        select: {
          id: true,
          accountId: true,
          displayName: true,
          avatarId: true,
          profession: true,
          wallets: { select: { kind: true, balance: true } },
          investments: { select: { groupId: true, amount: true } },
        },
      }),
      this.db.identityGroup.findMany({ orderBy: { id: "asc" } }),
    ]);
    const totals = new Map<string, number>();
    for (const c of characters) {
      for (const inv of c.investments) {
        totals.set(inv.groupId, (totals.get(inv.groupId) ?? 0) + inv.amount);
      }
    }
    const visibleGroups = groups.filter((g) => !g.retiredAt || totals.has(g.id));
    const standings = groupStandings(
      visibleGroups.map((g) => ({
        groupId: g.id,
        category: g.category,
        total: totals.get(g.id) ?? 0,
      })),
    );
    const scored = characters.map((c) => {
      const balance = (kind: string) => c.wallets.find((w) => w.kind === kind)?.balance ?? 0;
      const detail = profileScore(
        {
          happiness: balance("happiness"),
          attributes: Object.fromEntries(
            ATTRIBUTE_CATEGORIES.map((kind) => [kind, balance(kind)]),
          ) as Record<(typeof ATTRIBUTE_CATEGORIES)[number], number>,
          profession: c.profession,
          investments: c.investments,
          pocketIdentity: options.final
            ? IDENTITY_CATEGORIES.reduce((sum, kind) => sum + balance(kind), 0)
            : 0,
        },
        standings,
      );
      return {
        characterId: c.id,
        accountId: c.accountId,
        name: c.displayName,
        avatarId: c.avatarId,
        detail,
        score: detail.total,
      };
    });
    return {
      ranked: rankScores(scored, byName),
      groups: visibleGroups.map((g) => ({
        id: g.id,
        category: g.category,
        name: g.name as LeaderboardGroup["name"],
        total: totals.get(g.id) ?? 0,
        standing: standings.get(g.id) ?? "middle",
      })),
    };
  }
}

import { ConflictException, Inject, Injectable, NotFoundException } from "@nestjs/common";
import { affiliation, type Affiliations, harmonyPct, lifeStatus } from "@hayattasim/game-engine";
import {
  characterNameKey,
  IDENTITY_CATEGORIES,
  type IdentityCategory,
  normalizeCharacterName,
} from "@hayattasim/shared";
import { CharactersService } from "../characters/characters.service.js";
import { Clock } from "../clock/clock.js";
import { type Friendship, Prisma } from "../generated/prisma/client.js";
import { Database } from "../infra/infra.module.js";
import { LeaderboardService } from "../leaderboard/leaderboard.service.js";
import { SeasonsService } from "../seasons/seasons.service.js";
import { recordAccountQuestEvent } from "../quests/quest-progress.js";

/** Başka bir oyuncunun gösterilebilen hâli: oyuncu kimliği, karakter adı ve avatar. */
export interface PlayerView {
  playerId: string;
  name: string;
  avatarId: string;
  /** Bu sezon karakteri var mı; yoksa ad ve avatar son karakterinden gelir. */
  activeThisSeason: boolean;
  /** Uyum yüzdesi (game-rules §10); iki taraftan biri bu sezon oynamıyorsa null. */
  harmonyPct: number | null;
}

export interface FriendRequestView {
  id: string;
  player: PlayerView;
  createdAt: string;
}

export interface FriendsOverview {
  /** Arkadaş yeri: başta 4 (coinle 6'ya kadar, görev 7.1). */
  slots: number;
  friends: (PlayerView & { friendshipId: string })[];
  incoming: FriendRequestView[];
  outgoing: FriendRequestView[];
}

/** Arkadaş sayfası: yaşam dönemi, sezon puanı ve sırası, uyum. Yetenek ve kimlik puanları gösterilmez. */
export interface FriendProfile {
  playerId: string;
  friendshipId: string;
  name: string;
  avatarId: string;
  activeThisSeason: boolean;
  harmonyPct: number | null;
  /** Yaşam dönemi; arkadaş bu sezon oynamıyorsa null. */
  stage: "childhood" | "adulthood" | "oldAge" | null;
  /** Sezon profil puanı ve sırası; oyuna henüz başlamamışsa null. */
  score: number | null;
  rank: number | null;
  /** Sıralamadaki oyuncu sayısı. */
  players: number;
}

export interface BlocksOverview {
  blocked: Omit<PlayerView, "harmonyPct">[];
}

export type SocialErrorCode =
  | "SELF_REQUEST"
  | "SELF_BLOCK"
  | "ALREADY_FRIENDS"
  | "REQUEST_EXISTS"
  | "BLOCKED_BY_YOU"
  | "FRIEND_LIMIT"
  | "FRIEND_LIMIT_OTHER";

function conflict(code: SocialErrorCode) {
  return new ConflictException({ statusCode: 409, code, message: code });
}

function notFound(code: "PLAYER_NOT_FOUND" | "REQUEST_NOT_FOUND") {
  return new NotFoundException({ statusCode: 404, code, message: code });
}

/** İki hesap arasındaki tek arkadaşlık satırının anahtarı (veritabanı kısıtıyla aynı sıra). */
export const pairKey = (a: string, b: string) => (a < b ? `${a}:${b}` : `${b}:${a}`);

/**
 * Arkadaşlık ve engelleme (game-rules §10). Arkadaşlık hesaplar arasındadır, sezonlar arasında
 * korunur. Oyuncu bu sezonki karakter adıyla bulunur. Arkadaş sayısı arkadaş yerini aşamaz: istek
 * gönderirken gönderenin, kabul ederken iki tarafın yeri kontrol edilir. Engellenen oyuncu
 * engelleyeni bulamaz; engelleme aradaki arkadaşlığı ve istekleri siler.
 */
@Injectable()
export class FriendsService {
  constructor(
    @Inject(Database) private readonly db: Database,
    @Inject(Clock) private readonly clock: Clock,
    @Inject(SeasonsService) private readonly seasons: SeasonsService,
    @Inject(CharactersService) private readonly characters: CharactersService,
    @Inject(LeaderboardService) private readonly leaderboard: LeaderboardService,
  ) {}

  /** Bir arkadaşın sayfası; arkadaş olmayan oyuncu "bulunamadı" görünür. */
  async profile(accountId: string, playerId: string): Promise<FriendProfile> {
    const friendship = await this.db.friendship.findUnique({
      where: { pairKey: pairKey(accountId, playerId) },
    });
    if (!friendship || friendship.status !== "ACCEPTED") throw notFound("PLAYER_NOT_FOUND");
    const player = (await this.players(accountId, [playerId])).get(playerId) as PlayerView;
    const season = await this.seasons.current();
    const [character, board] = await Promise.all([
      this.db.character.findUnique({
        where: { accountId_seasonId: { accountId: playerId, seasonId: season.id } },
      }),
      this.leaderboard.seasonBoard(season.id),
    ]);
    const ranked = board.ranked.find((r) => r.accountId === playerId);
    return {
      playerId,
      friendshipId: friendship.id,
      name: player.name,
      avatarId: player.avatarId,
      activeThisSeason: player.activeThisSeason,
      harmonyPct: player.harmonyPct,
      stage: character
        ? lifeStatus(character.birthDate.toISOString().slice(0, 10), this.clock.now()).stage
        : null,
      score: ranked?.score ?? null,
      rank: ranked?.rank ?? null,
      players: board.ranked.length,
    };
  }

  async overview(accountId: string): Promise<FriendsOverview> {
    const [account, rows] = await Promise.all([
      this.db.account.findUniqueOrThrow({ where: { id: accountId } }),
      this.db.friendship.findMany({
        where: { OR: [{ requesterId: accountId }, { addresseeId: accountId }] },
        orderBy: { createdAt: "asc" },
      }),
    ]);
    const other = (f: Friendship) => (f.requesterId === accountId ? f.addresseeId : f.requesterId);
    const players = await this.players(accountId, rows.map(other));
    const request = (f: Friendship): FriendRequestView => ({
      id: f.id,
      player: players.get(other(f)) as PlayerView,
      createdAt: f.createdAt.toISOString(),
    });
    return {
      slots: account.friendSlots,
      friends: rows
        .filter((f) => f.status === "ACCEPTED")
        .map((f) => ({ friendshipId: f.id, ...(players.get(other(f)) as PlayerView) })),
      incoming: rows
        .filter((f) => f.status === "PENDING" && f.addresseeId === accountId)
        .map(request),
      outgoing: rows
        .filter((f) => f.status === "PENDING" && f.requesterId === accountId)
        .map(request),
    };
  }

  /**
   * Bu sezonki karakter adıyla istek gönderir. Karşı taraf zaten istek göndermişse istek kabul
   * edilir. Bizi engellemiş oyuncu "bulunamadı" görünür.
   */
  async request(accountId: string, name: string): Promise<FriendsOverview> {
    const { season } = await this.characters.own(accountId);
    const target = await this.db.character.findUnique({
      where: {
        seasonId_displayNameKey: {
          seasonId: season.id,
          displayNameKey: characterNameKey(normalizeCharacterName(name)),
        },
      },
    });
    if (!target) throw notFound("PLAYER_NOT_FOUND");
    const targetId = target.accountId;
    if (targetId === accountId) throw conflict("SELF_REQUEST");
    const blocks = await this.db.block.findMany({
      where: {
        OR: [
          { blockerId: accountId, blockedId: targetId },
          { blockerId: targetId, blockedId: accountId },
        ],
      },
    });
    if (blocks.some((b) => b.blockerId === targetId)) throw notFound("PLAYER_NOT_FOUND");
    if (blocks.length > 0) throw conflict("BLOCKED_BY_YOU");

    const existing = await this.db.friendship.findUnique({
      where: { pairKey: pairKey(accountId, targetId) },
    });
    if (existing?.status === "ACCEPTED") throw conflict("ALREADY_FRIENDS");
    if (existing && existing.requesterId === accountId) throw conflict("REQUEST_EXISTS");
    if (existing) return this.accept(accountId, existing.id);

    const account = await this.db.account.findUniqueOrThrow({ where: { id: accountId } });
    if ((await this.friendCount(this.db, accountId)) >= account.friendSlots) {
      throw conflict("FRIEND_LIMIT");
    }
    try {
      await this.db.friendship.create({
        data: {
          requesterId: accountId,
          addresseeId: targetId,
          pairKey: pairKey(accountId, targetId),
          createdAt: this.clock.now(),
        },
      });
    } catch (err) {
      // Aynı anda gelen iki istekten yalnızca biri yazılır.
      if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === "P2002") {
        throw conflict("REQUEST_EXISTS");
      }
      throw err;
    }
    return this.overview(accountId);
  }

  /** Gelen isteği kabul eder. İki hesap kilitlenir; aynı anda gelen kabuller yeri aşamaz. */
  async accept(accountId: string, requestId: string): Promise<FriendsOverview> {
    await this.db.$transaction(async (tx) => {
      await tx.$executeRaw`SELECT 1 FROM friendships WHERE id = ${requestId}::uuid FOR UPDATE`;
      const row = await tx.friendship.findFirst({
        where: { id: requestId, addresseeId: accountId, status: "PENDING" },
      });
      if (!row) throw notFound("REQUEST_NOT_FOUND");
      const ids = [row.requesterId, row.addresseeId].sort();
      const accounts = await tx.$queryRaw<{ id: string; friend_slots: number }[]>`
        SELECT id::text, friend_slots FROM accounts
        WHERE id IN (${ids[0]}::uuid, ${ids[1]}::uuid) ORDER BY id FOR UPDATE`;
      const slots = new Map(accounts.map((a) => [a.id, a.friend_slots]));
      if ((await this.friendCount(tx, accountId)) >= (slots.get(accountId) ?? 0)) {
        throw conflict("FRIEND_LIMIT");
      }
      if ((await this.friendCount(tx, row.requesterId)) >= (slots.get(row.requesterId) ?? 0)) {
        throw conflict("FRIEND_LIMIT_OTHER");
      }
      await tx.friendship.update({
        where: { id: row.id },
        data: { status: "ACCEPTED", acceptedAt: this.clock.now() },
      });
      for (const id of ids) {
        await recordAccountQuestEvent(tx, id, { kind: "friendAdded" }, this.clock.now());
      }
    });
    return this.overview(accountId);
  }

  /** Arkadaşlığı siler: arkadaşı çıkarır, gelen isteği reddeder ya da gönderilen isteği geri alır. */
  async remove(accountId: string, friendshipId: string): Promise<FriendsOverview> {
    await this.db.$transaction(async (tx) => {
      const row = await tx.friendship.findFirst({
        where: {
          id: friendshipId,
          OR: [{ requesterId: accountId }, { addresseeId: accountId }],
        },
      });
      if (!row) throw notFound("REQUEST_NOT_FOUND");
      await tx.friendship.delete({ where: { id: row.id } });
      if (row.status === "ACCEPTED") {
        const other = row.requesterId === accountId ? row.addresseeId : row.requesterId;
        await this.separateInGroups(tx, accountId, other);
      }
    });
    return this.overview(accountId);
  }

  async blocks(accountId: string): Promise<BlocksOverview> {
    const rows = await this.db.block.findMany({
      where: { blockerId: accountId },
      orderBy: { createdAt: "asc" },
    });
    const players = await this.players(
      accountId,
      rows.map((b) => b.blockedId),
    );
    return {
      blocked: rows.map((b) => {
        const { playerId, name, avatarId, activeThisSeason } = players.get(
          b.blockedId,
        ) as PlayerView;
        return { playerId, name, avatarId, activeThisSeason };
      }),
    };
  }

  /**
   * Oyuncuyu engeller; aradaki arkadaşlık ya da istek silinir ve ortak gruplarda ikisi birlikte
   * kalmaz (T23).
   */
  async block(accountId: string, playerId: string): Promise<BlocksOverview> {
    if (playerId === accountId) throw conflict("SELF_BLOCK");
    const target = await this.db.account.findUnique({ where: { id: playerId } });
    if (!target) throw notFound("PLAYER_NOT_FOUND");
    await this.db.$transaction(async (tx) => {
      await tx.friendship.deleteMany({ where: { pairKey: pairKey(accountId, playerId) } });
      await tx.block.createMany({
        data: [{ blockerId: accountId, blockedId: playerId, createdAt: this.clock.now() }],
        skipDuplicates: true,
      });
      await this.separateInGroups(tx, accountId, playerId);
    });
    return this.blocks(accountId);
  }

  async unblock(accountId: string, playerId: string): Promise<BlocksOverview> {
    await this.db.block.deleteMany({ where: { blockerId: accountId, blockedId: playerId } });
    return this.blocks(accountId);
  }

  /** İki hesap arkadaş mı (kabul edilmiş). */
  async areFriends(a: string, b: string): Promise<boolean> {
    const row = await this.db.friendship.findUnique({ where: { pairKey: pairKey(a, b) } });
    return row?.status === "ACCEPTED";
  }

  /** İki hesaptan biri diğerini engellemiş mi. */
  async blockedBetween(a: string, b: string): Promise<boolean> {
    const count = await this.db.block.count({
      where: {
        OR: [
          { blockerId: a, blockedId: b },
          { blockerId: b, blockedId: a },
        ],
      },
    });
    return count > 0;
  }

  /**
   * Grupta herkes birbirinin arkadaşıdır (T23): arkadaşlık bitince (çıkarma ya da engelleme) iki
   * oyuncu ortak gruplarda birlikte kalmaz. Bitiren oyuncu gruptan çıkar; grubun yöneticisi oysa
   * diğer oyuncu çıkarılır.
   */
  private async separateInGroups(
    tx: Prisma.TransactionClient,
    actorId: string,
    otherId: string,
  ): Promise<void> {
    const shared = await tx.conversation.findMany({
      where: {
        kind: "GROUP",
        AND: [
          { members: { some: { accountId: actorId } } },
          { members: { some: { accountId: otherId } } },
        ],
      },
      select: { id: true, ownerId: true },
    });
    for (const group of shared) {
      await tx.conversationMember.delete({
        where: {
          conversationId_accountId: {
            conversationId: group.id,
            accountId: group.ownerId === actorId ? otherId : actorId,
          },
        },
      });
    }
  }

  private friendCount(db: Prisma.TransactionClient, accountId: string): Promise<number> {
    return db.friendship.count({
      where: {
        status: "ACCEPTED",
        OR: [{ requesterId: accountId }, { addresseeId: accountId }],
      },
    });
  }

  /**
   * Hesapların oyuncu görünümü. Ad ve avatar bu sezonki karakterden, yoksa son karakterden gelir.
   * Uyum yüzdesi iki tarafın bu sezonki mensubiyetlerinden hesaplanır.
   */
  async players(viewerId: string, accountIds: string[]): Promise<Map<string, PlayerView>> {
    const result = new Map<string, PlayerView>();
    if (accountIds.length === 0) return result;
    const season = await this.seasons.current();
    const current = await this.db.character.findMany({
      where: { seasonId: season.id, accountId: { in: [viewerId, ...accountIds] } },
      include: { investments: { include: { group: true } } },
    });
    const missing = accountIds.filter((id) => !current.some((c) => c.accountId === id));
    const latest = missing.length
      ? await this.db.character.findMany({
          where: { accountId: { in: missing } },
          orderBy: { createdAt: "desc" },
          distinct: ["accountId"],
        })
      : [];
    const affiliations = new Map<string, Affiliations>(
      current.map((c) => [
        c.accountId,
        Object.fromEntries(
          IDENTITY_CATEGORIES.map((category: IdentityCategory) => [
            category,
            affiliation(c.investments.filter((i) => i.group.category === category)),
          ]),
        ),
      ]),
    );
    const mine = affiliations.get(viewerId);
    for (const id of accountIds) {
      const character =
        current.find((c) => c.accountId === id) ?? latest.find((c) => c.accountId === id);
      const theirs = affiliations.get(id);
      result.set(id, {
        playerId: id,
        name: character?.displayName ?? "",
        avatarId: character?.avatarId ?? "",
        activeThisSeason: theirs !== undefined,
        harmonyPct: mine && theirs ? harmonyPct(mine, theirs) : null,
      });
    }
    return result;
  }
}

import { ConflictException, Inject, Injectable, NotFoundException } from "@nestjs/common";
import {
  gameDayAt,
  TRADABLE_KINDS,
  type TradableKind,
  tradeReceivedAmount,
  TRADES_PER_DAY,
} from "@hayattasim/shared";
import { CharactersService } from "../characters/characters.service.js";
import { Clock } from "../clock/clock.js";
import {
  type Character,
  type PointKind,
  Prisma,
  type TradeOffer,
} from "../generated/prisma/client.js";
import { Database } from "../infra/infra.module.js";
import { applyChange } from "../points/apply-change.js";
import { recordQuestEvent } from "../quests/quest-progress.js";
import { Notifier } from "../realtime/realtime.js";
import { FriendsService, type PlayerView } from "../social/friends.service.js";

/** Bir taraftaki puan: verilen miktar ve vergi kesilince karşıya ulaşan miktar. */
export interface TradeSide {
  kind: TradableKind;
  amount: number;
  received: number;
}

export interface TradeView {
  id: string;
  /** Karşıdaki oyuncu. */
  player: Omit<PlayerView, "harmonyPct">;
  /** Teklifi ben mi verdim. */
  mine: boolean;
  /** Teklifi verenin verdiği puan (teklifi alan `received` kadar alır). */
  give: TradeSide;
  /** Teklifi verenin istediği puan (teklifi veren `received` kadar alır). */
  want: TradeSide;
  status: "PENDING" | "ACCEPTED" | "DECLINED" | "CANCELLED" | "COUNTERED";
  createdAt: string;
}

export interface TradesOverview {
  date: string;
  /** Bugün kalan takas hakkı (günde 1). */
  remainingToday: number;
  /** Takas edilebilen bakiyeler. */
  wallets: Record<TradableKind, number>;
  /** Takas vergisini sıfırlama hakkım var mı (Kasa'dan alınır). */
  taxFree: boolean;
  /** Bugün bana gelen, bekleyen teklifler. */
  incoming: TradeView[];
  /** Bugün verdiğim, bekleyen teklif (günde en fazla bir). */
  outgoing: TradeView | null;
  /** Bugün yapılan takas. */
  completed: TradeView | null;
  /** Bugünkü takas hakkını kullanmış arkadaşlar (oyuncu kimlikleri): onlara teklif verilemez. */
  friendsTradedToday: string[];
}

export interface TradeTerms {
  giveKind: TradableKind;
  giveAmount: number;
  wantKind: TradableKind;
  wantAmount: number;
}

export interface TradeProposal extends TradeTerms {
  playerId: string;
}

export type TradeErrorCode =
  | "START_PENDING"
  | "NOT_FRIENDS"
  | "PARTNER_NOT_PLAYING"
  | "TRADE_SAME_KIND"
  | "TRADE_PENDING_EXISTS"
  | "TRADE_DAILY_LIMIT"
  | "TRADE_DAILY_LIMIT_OTHER"
  | "INSUFFICIENT_POINTS"
  | "INSUFFICIENT_POINTS_OTHER"
  | "TRADE_EXPIRED";

function conflict(code: TradeErrorCode) {
  return new ConflictException({ statusCode: 409, code, message: code });
}

function notFound() {
  return new NotFoundException({
    statusCode: 404,
    code: "TRADE_NOT_FOUND",
    message: "TRADE_NOT_FOUND",
  });
}

/** `@db.Date` sütunu için gün: "2026-10-19" → 2026-10-19T00:00:00Z. */
const dateColumn = (date: string) => new Date(`${date}T00:00:00Z`);

/**
 * Puan takası (game-rules §10, OD-16). İki arkadaş harcanmamış puanlarını karşılıklı ve farklı
 * türden takas eder; her iki tarafa ulaşan miktardan %25 vergi (yukarı yuvarlanır) kesilir. Her
 * oyuncu günde en fazla bir takas yapar; takas olunca iki tarafın da günlük hakkı biter (T24). Teklif puanı ayırmaz: bakiyeler kabulde kontrol edilir.
 * Teklif yalnızca verildiği gün kabul edilir. Kabulde iki karakter kilitlenir; aynı anda gelen
 * kabuller ve teklifler günlük hakkı aşamaz. Takas olunca iki tarafın o günkü öteki teklifleri iptal olur.
 */
@Injectable()
export class TradesService {
  constructor(
    @Inject(Database) private readonly db: Database,
    @Inject(Clock) private readonly clock: Clock,
    @Inject(CharactersService) private readonly characters: CharactersService,
    @Inject(FriendsService) private readonly friends: FriendsService,
    @Inject(Notifier) private readonly notifier: Notifier,
  ) {}

  async overview(accountId: string): Promise<TradesOverview> {
    const character = await this.playing(accountId);
    const { date } = gameDayAt(this.clock.now());
    const day = dateColumn(date);
    const [rows, wallets, friendsTradedToday, mine] = await Promise.all([
      this.db.tradeOffer.findMany({
        where: { day, OR: [{ proposerId: character.id }, { receiverId: character.id }] },
        include: {
          proposer: { include: { account: true } },
          receiver: { include: { account: true } },
        },
        orderBy: { createdAt: "asc" },
      }),
      this.db.pointWallet.findMany({ where: { characterId: character.id } }),
      this.friendsTradedOn(accountId, character.seasonId, day),
      this.db.account.findUniqueOrThrow({ where: { id: accountId } }),
    ]);
    const otherAccount = (r: (typeof rows)[number]) =>
      r.proposerId === character.id ? r.receiver.accountId : r.proposer.accountId;
    const players = await this.friends.players(accountId, rows.map(otherAccount));
    const view = (r: (typeof rows)[number]) =>
      toView(r, character.id, players.get(otherAccount(r)) as PlayerView, {
        proposer: r.proposer.account.tradeTaxFree,
        receiver: r.receiver.account.tradeTaxFree,
      });
    const completed = rows.find((r) => r.status === "ACCEPTED");
    const outgoing = rows.find((r) => r.status === "PENDING" && r.proposerId === character.id);
    return {
      date,
      remainingToday: Math.max(
        0,
        TRADES_PER_DAY - rows.filter((r) => r.status === "ACCEPTED").length,
      ),
      taxFree: mine.tradeTaxFree,
      wallets: Object.fromEntries(
        TRADABLE_KINDS.map((kind) => [kind, wallets.find((w) => w.kind === kind)?.balance ?? 0]),
      ) as Record<TradableKind, number>,
      incoming: rows
        .filter((r) => r.status === "PENDING" && r.receiverId === character.id)
        .map(view),
      outgoing: outgoing ? view(outgoing) : null,
      completed: completed ? view(completed) : null,
      friendsTradedToday,
    };
  }

  /** Arkadaşlardan bu sezon o gün takas yapmış olanlar. */
  private async friendsTradedOn(accountId: string, seasonId: string, day: Date): Promise<string[]> {
    const friendships = await this.db.friendship.findMany({
      where: { status: "ACCEPTED", OR: [{ requesterId: accountId }, { addresseeId: accountId }] },
    });
    const friendIds = friendships.map((f) =>
      f.requesterId === accountId ? f.addresseeId : f.requesterId,
    );
    if (friendIds.length === 0) return [];
    const characters = await this.db.character.findMany({
      where: {
        seasonId,
        accountId: { in: friendIds },
        OR: [
          { tradesProposed: { some: { day, status: "ACCEPTED" } } },
          { tradesReceived: { some: { day, status: "ACCEPTED" } } },
        ],
      },
      select: { accountId: true },
    });
    return characters.map((c) => c.accountId);
  }

  /** Arkadaşa teklif verir. Verilen puan şimdi bakiyede olmalı; ayrılmaz, kabulde yeniden bakılır. */
  async propose(accountId: string, proposal: TradeProposal): Promise<TradesOverview> {
    if (proposal.giveKind === proposal.wantKind) throw conflict("TRADE_SAME_KIND");
    const character = await this.playing(accountId);
    const partner = await this.partner(accountId, proposal.playerId);
    const now = this.clock.now();
    const day = dateColumn(gameDayAt(now).date);
    let created: TradeOffer;
    try {
      created = await this.db.$transaction(async (tx) => {
        await this.lockCharacters(tx, [character.id, partner.id]);
        if ((await this.tradesOn(tx, character.id, day)) >= TRADES_PER_DAY) {
          throw conflict("TRADE_DAILY_LIMIT");
        }
        if ((await this.tradesOn(tx, partner.id, day)) >= TRADES_PER_DAY) {
          throw conflict("TRADE_DAILY_LIMIT_OTHER");
        }
        if ((await this.balance(tx, character.id, proposal.giveKind)) < proposal.giveAmount) {
          throw conflict("INSUFFICIENT_POINTS");
        }
        return tx.tradeOffer.create({
          data: {
            proposerId: character.id,
            receiverId: partner.id,
            day,
            giveKind: proposal.giveKind,
            giveAmount: proposal.giveAmount,
            wantKind: proposal.wantKind,
            wantAmount: proposal.wantAmount,
            createdAt: now,
          },
        });
      });
    } catch (err) {
      // Günde tek bekleyen teklif: kısmi benzersiz indeks.
      if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === "P2002") {
        throw conflict("TRADE_PENDING_EXISTS");
      }
      throw err;
    }
    // Bildirim kaybolsa da teklif durur; oyuncu takas sayfasını açınca görür.
    await this.notifier
      .tradeOffer(partner.accountId, { tradeId: created.id, fromName: character.displayName })
      .catch(() => undefined);
    return this.overview(accountId);
  }

  /** Teklifi alan kabul eder: iki tarafın bakiyesi ve günlük hakkı kilit altında kontrol edilir. */
  async accept(accountId: string, tradeId: string): Promise<TradesOverview> {
    const character = await this.playing(accountId);
    const now = this.clock.now();
    const today = dateColumn(gameDayAt(now).date);
    await this.db.$transaction(async (tx) => {
      // Önce iki karakter kilitlenir, sonra teklif: takas öteki teklifleri iptal ederken aynı
      // karakterlerin başka bir kabulüyle ters sırada kilit beklenmez.
      const found = await tx.tradeOffer.findUnique({ where: { id: tradeId } });
      if (!found || found.receiverId !== character.id) throw notFound();
      await this.lockCharacters(tx, [found.proposerId, found.receiverId]);
      const offer = await this.lockOffer(tx, tradeId);
      if (!offer || offer.status !== "PENDING") throw notFound();
      if (offer.day.getTime() !== today.getTime()) throw conflict("TRADE_EXPIRED");
      const proposer = await tx.character.findUniqueOrThrow({
        where: { id: offer.proposerId },
        include: { account: true },
      });
      const receiverAccount = await tx.account.findUniqueOrThrow({ where: { id: accountId } });
      // Vergi, puanı verenin hakkına bağlıdır: hakkı olan oyuncunun verdiği puan eksiksiz ulaşır.
      const taxFree = {
        proposer: proposer.account.tradeTaxFree,
        receiver: receiverAccount.tradeTaxFree,
      };
      if (
        !(await this.friends.areFriends(accountId, proposer.accountId)) ||
        (await this.friends.blockedBetween(accountId, proposer.accountId))
      ) {
        throw conflict("NOT_FRIENDS");
      }
      if ((await this.tradesOn(tx, character.id, today)) >= TRADES_PER_DAY) {
        throw conflict("TRADE_DAILY_LIMIT");
      }
      if ((await this.tradesOn(tx, offer.proposerId, today)) >= TRADES_PER_DAY) {
        throw conflict("TRADE_DAILY_LIMIT_OTHER");
      }
      if ((await this.balance(tx, character.id, offer.wantKind)) < offer.wantAmount) {
        throw conflict("INSUFFICIENT_POINTS");
      }
      if ((await this.balance(tx, offer.proposerId, offer.giveKind)) < offer.giveAmount) {
        throw conflict("INSUFFICIENT_POINTS_OTHER");
      }
      // Bakiyeler yeterli: kayıplar kırpılmadan uygulanır. Vergi kimseye gitmez.
      await applyChange(
        tx,
        offer.proposerId,
        {
          [offer.giveKind]: -offer.giveAmount,
          [offer.wantKind]: tradeReceivedAmount(offer.wantAmount, taxFree.receiver),
        },
        { reason: "trade", keyPrefix: `trade:${offer.id}:${offer.proposerId}` },
      );
      await applyChange(
        tx,
        offer.receiverId,
        {
          [offer.wantKind]: -offer.wantAmount,
          [offer.giveKind]: tradeReceivedAmount(offer.giveAmount, taxFree.proposer),
        },
        { reason: "trade", keyPrefix: `trade:${offer.id}:${offer.receiverId}` },
      );
      await tx.tradeOffer.update({
        where: { id: offer.id },
        data: { status: "ACCEPTED", decidedAt: now },
      });
      // İkisinin de bugünkü hakkı doldu: öteki bekleyen teklifler geçersiz.
      const both = [offer.proposerId, offer.receiverId];
      await tx.tradeOffer.updateMany({
        where: {
          day: today,
          status: "PENDING",
          OR: [{ proposerId: { in: both } }, { receiverId: { in: both } }],
        },
        data: { status: "CANCELLED", decidedAt: now },
      });
      for (const id of [...both].sort()) {
        await recordQuestEvent(tx, id, { kind: "tradeCompleted" }, now);
      }
    });
    return this.overview(accountId);
  }

  /**
   * Teklifi alan değerleri değiştirerek karşı teklif verir (Doruk, 2026-10-20): ilk teklif
   * COUNTERED olur, teklifi alan artık kendi verdiği ve istediği puanla ilk oyuncuya teklif verir.
   * Kabul edilince takas olur; ilk oyuncu da yine karşı teklif verebilir.
   */
  async counter(accountId: string, tradeId: string, terms: TradeTerms): Promise<TradesOverview> {
    if (terms.giveKind === terms.wantKind) throw conflict("TRADE_SAME_KIND");
    const character = await this.playing(accountId);
    const now = this.clock.now();
    const today = dateColumn(gameDayAt(now).date);
    let created: TradeOffer;
    let partner: Character;
    try {
      ({ created, partner } = await this.db.$transaction(async (tx) => {
        const found = await tx.tradeOffer.findUnique({ where: { id: tradeId } });
        if (!found || found.receiverId !== character.id) throw notFound();
        await this.lockCharacters(tx, [found.proposerId, found.receiverId]);
        const offer = await this.lockOffer(tx, tradeId);
        if (!offer || offer.status !== "PENDING") throw notFound();
        if (offer.day.getTime() !== today.getTime()) throw conflict("TRADE_EXPIRED");
        const other = await tx.character.findUniqueOrThrow({ where: { id: offer.proposerId } });
        if (
          !(await this.friends.areFriends(accountId, other.accountId)) ||
          (await this.friends.blockedBetween(accountId, other.accountId))
        ) {
          throw conflict("NOT_FRIENDS");
        }
        if ((await this.tradesOn(tx, character.id, today)) >= TRADES_PER_DAY) {
          throw conflict("TRADE_DAILY_LIMIT");
        }
        if ((await this.tradesOn(tx, other.id, today)) >= TRADES_PER_DAY) {
          throw conflict("TRADE_DAILY_LIMIT_OTHER");
        }
        if ((await this.balance(tx, character.id, terms.giveKind)) < terms.giveAmount) {
          throw conflict("INSUFFICIENT_POINTS");
        }
        await tx.tradeOffer.update({
          where: { id: offer.id },
          data: { status: "COUNTERED", decidedAt: now },
        });
        const created = await tx.tradeOffer.create({
          data: {
            proposerId: character.id,
            receiverId: other.id,
            day: today,
            giveKind: terms.giveKind,
            giveAmount: terms.giveAmount,
            wantKind: terms.wantKind,
            wantAmount: terms.wantAmount,
            createdAt: now,
          },
        });
        return { created, partner: other };
      }));
    } catch (err) {
      if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === "P2002") {
        throw conflict("TRADE_PENDING_EXISTS");
      }
      throw err;
    }
    await this.notifier
      .tradeOffer(partner.accountId, { tradeId: created.id, fromName: character.displayName })
      .catch(() => undefined);
    return this.overview(accountId);
  }

  /** Teklifi alan reddeder. */
  async decline(accountId: string, tradeId: string): Promise<TradesOverview> {
    const character = await this.playing(accountId);
    await this.decide(tradeId, (o) => o.receiverId === character.id, "DECLINED");
    return this.overview(accountId);
  }

  /** Teklifi veren geri alır. */
  async cancel(accountId: string, tradeId: string): Promise<TradesOverview> {
    const character = await this.playing(accountId);
    await this.decide(tradeId, (o) => o.proposerId === character.id, "CANCELLED");
    return this.overview(accountId);
  }

  private async decide(
    tradeId: string,
    allowed: (offer: TradeOffer) => boolean,
    status: "DECLINED" | "CANCELLED",
  ): Promise<void> {
    await this.db.$transaction(async (tx) => {
      const offer = await this.lockOffer(tx, tradeId);
      if (!offer || !allowed(offer) || offer.status !== "PENDING") throw notFound();
      await tx.tradeOffer.update({
        where: { id: offer.id },
        data: { status, decidedAt: this.clock.now() },
      });
    });
  }

  /** Bu sezon oynayan ve başlangıç puanını dağıtmış karakter. */
  private async playing(accountId: string): Promise<Character> {
    const { character } = await this.characters.own(accountId);
    if (!character.startingPointsAt) throw conflict("START_PENDING");
    return character;
  }

  /** Takas edilecek arkadaşın bu sezonki karakteri. */
  private async partner(accountId: string, playerId: string): Promise<Character> {
    if (
      playerId === accountId ||
      !(await this.friends.areFriends(accountId, playerId)) ||
      (await this.friends.blockedBetween(accountId, playerId))
    ) {
      throw conflict("NOT_FRIENDS");
    }
    const { character } = await this.characters.own(playerId).catch(() => ({ character: null }));
    if (!character?.startingPointsAt) throw conflict("PARTNER_NOT_PLAYING");
    return character;
  }

  private async lockOffer(tx: Prisma.TransactionClient, id: string): Promise<TradeOffer | null> {
    await tx.$executeRaw`SELECT 1 FROM trade_offers WHERE id = ${id}::uuid FOR UPDATE`;
    return tx.tradeOffer.findUnique({ where: { id } });
  }

  /** Karakterler hep aynı sırayla kilitlenir ki iki ters takas birbirini beklemesin. */
  private async lockCharacters(tx: Prisma.TransactionClient, ids: string[]): Promise<void> {
    const [a, b] = [...ids].sort();
    await tx.$executeRaw`
      SELECT 1 FROM characters WHERE id IN (${a}::uuid, ${b}::uuid) ORDER BY id FOR UPDATE`;
  }

  private tradesOn(tx: Prisma.TransactionClient, characterId: string, day: Date) {
    return tx.tradeOffer.count({
      where: {
        day,
        status: "ACCEPTED",
        OR: [{ proposerId: characterId }, { receiverId: characterId }],
      },
    });
  }

  private async balance(
    tx: Prisma.TransactionClient,
    characterId: string,
    kind: PointKind,
  ): Promise<number> {
    const wallet = await tx.pointWallet.findUnique({
      where: { characterId_kind: { characterId, kind } },
    });
    return wallet?.balance ?? 0;
  }
}

function toView(
  row: TradeOffer,
  viewerCharacterId: string,
  player: PlayerView,
  taxFree: { proposer: boolean; receiver: boolean },
): TradeView {
  const { playerId, name, avatarId, activeThisSeason } = player;
  const side = (kind: string, amount: number, free: boolean): TradeSide => ({
    kind: kind as TradableKind,
    amount,
    received: tradeReceivedAmount(amount, free),
  });
  return {
    id: row.id,
    player: { playerId, name, avatarId, activeThisSeason },
    mine: row.proposerId === viewerCharacterId,
    give: side(row.giveKind, row.giveAmount, taxFree.proposer),
    want: side(row.wantKind, row.wantAmount, taxFree.receiver),
    status: row.status,
    createdAt: row.createdAt.toISOString(),
  };
}

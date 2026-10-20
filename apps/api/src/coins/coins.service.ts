import { ConflictException, Inject, Injectable } from "@nestjs/common";
import { nextFriendSlotPrice, nextTaskSlotPrice, tradeTaxFreePrice } from "@hayattasim/shared";
import { Clock } from "../clock/clock.js";
import type { CoinReason, Prisma } from "../generated/prisma/client.js";
import { Database } from "../infra/infra.module.js";
import { changeCoins } from "./coin-wallet.js";

/** Coin sayfası: bakiye, kalıcı haklar ve bir sonrakinin fiyatı (alınamıyorsa null), son hareketler. */
export interface CoinsOverview {
  coins: number;
  taskSlots: number;
  nextTaskSlotPrice: number | null;
  friendSlots: number;
  nextFriendSlotPrice: number | null;
  /** "Takas vergisini sıfırla" hakkı alındı mı ve alınmadıysa fiyatı. */
  tradeTaxFree: boolean;
  tradeTaxFreePrice: number | null;
  history: { id: string; delta: number; reason: CoinReason; balanceAfter: number; at: string }[];
}

/** Coin sayfasında gösterilen son hareket sayısı. */
export const COIN_HISTORY_SIZE = 20;

function conflict(code: "MAX_TASK_SLOTS" | "MAX_FRIEND_SLOTS" | "ALREADY_TAX_FREE") {
  return new ConflictException({ statusCode: 409, code, message: code });
}

/**
 * Coin (game-rules §11): hesap düzeyindedir, sezon bitince korunur. Kalıcı haklar: 4. ve 5. task
 * slotu (5000'er coin), 5. ve 6. arkadaş yeri (1000'er coin), takas vergisini sıfırlama (5000 coin). Süre kısaltma TasksService'te.
 */
@Injectable()
export class CoinsService {
  constructor(
    @Inject(Database) private readonly db: Database,
    @Inject(Clock) private readonly clock: Clock,
  ) {}

  async overview(accountId: string): Promise<CoinsOverview> {
    const [account, history] = await Promise.all([
      this.db.account.findUniqueOrThrow({ where: { id: accountId } }),
      this.db.coinLedger.findMany({
        where: { accountId },
        orderBy: [{ createdAt: "desc" }, { id: "desc" }],
        take: COIN_HISTORY_SIZE,
      }),
    ]);
    return {
      coins: account.coins,
      taskSlots: account.taskSlots,
      nextTaskSlotPrice: nextTaskSlotPrice(account.taskSlots),
      friendSlots: account.friendSlots,
      nextFriendSlotPrice: nextFriendSlotPrice(account.friendSlots),
      tradeTaxFree: account.tradeTaxFree,
      tradeTaxFreePrice: tradeTaxFreePrice(account.tradeTaxFree),
      history: history.map((h) => ({
        id: h.id,
        delta: h.delta,
        reason: h.reason,
        balanceAfter: h.balanceAfter,
        at: h.createdAt.toISOString(),
      })),
    };
  }

  /** Sonraki task slotunu alır; kalıcıdır. */
  async buyTaskSlot(accountId: string): Promise<CoinsOverview> {
    await this.db.$transaction(async (tx) => {
      const account = await this.lockAccount(tx, accountId);
      const price = nextTaskSlotPrice(account.taskSlots);
      if (price === null) throw conflict("MAX_TASK_SLOTS");
      const next = account.taskSlots + 1;
      await changeCoins(tx, accountId, -price, {
        reason: "task_slot",
        idempotencyKey: `task-slot:${accountId}:${next}`,
        at: this.clock.now(),
      });
      await tx.account.update({ where: { id: accountId }, data: { taskSlots: next } });
    });
    return this.overview(accountId);
  }

  /** Sonraki arkadaş yerini alır; kalıcıdır. */
  async buyFriendSlot(accountId: string): Promise<CoinsOverview> {
    await this.db.$transaction(async (tx) => {
      const account = await this.lockAccount(tx, accountId);
      const price = nextFriendSlotPrice(account.friendSlots);
      if (price === null) throw conflict("MAX_FRIEND_SLOTS");
      const next = account.friendSlots + 1;
      await changeCoins(tx, accountId, -price, {
        reason: "friend_slot",
        idempotencyKey: `friend-slot:${accountId}:${next}`,
        at: this.clock.now(),
      });
      await tx.account.update({ where: { id: accountId }, data: { friendSlots: next } });
    });
    return this.overview(accountId);
  }

  /** Takas vergisini sıfırlama hakkını alır; kalıcıdır, bir kez alınır. */
  async buyTradeTaxFree(accountId: string): Promise<CoinsOverview> {
    await this.db.$transaction(async (tx) => {
      const account = await this.lockAccount(tx, accountId);
      const price = tradeTaxFreePrice(account.tradeTaxFree);
      if (price === null) throw conflict("ALREADY_TAX_FREE");
      await changeCoins(tx, accountId, -price, {
        reason: "trade_tax_free",
        idempotencyKey: `trade-tax-free:${accountId}`,
        at: this.clock.now(),
      });
      await tx.account.update({ where: { id: accountId }, data: { tradeTaxFree: true } });
    });
    return this.overview(accountId);
  }

  /** Aynı anda iki satın alma aynı slotu iki kez saymaz. */
  private async lockAccount(tx: Prisma.TransactionClient, id: string) {
    await tx.$executeRaw`SELECT 1 FROM accounts WHERE id = ${id}::uuid FOR UPDATE`;
    return tx.account.findUniqueOrThrow({ where: { id } });
  }
}

import { ConflictException, Inject, Injectable } from "@nestjs/common";
import { dailyShopOffer } from "@hayattasim/game-engine";
import {
  ACCESSORY_PRICE,
  type AccessoryRarity,
  accessoryById,
  toGameDate,
} from "@hayattasim/shared";
import { CharactersService } from "../characters/characters.service.js";
import { Clock } from "../clock/clock.js";
import { changeCoins } from "../coins/coin-wallet.js";
import { Prisma } from "../generated/prisma/client.js";
import { Database } from "../infra/infra.module.js";
import { wearableCatalog } from "./wearer.js";

export interface ShopOffer {
  accessoryId: string;
  rarity: AccessoryRarity;
  price: number;
  /** Zaten envanterde; tekrar alınmaz. */
  owned: boolean;
}

export interface ShopView {
  /** Teklifin günü (İstanbul takvimi). */
  date: string;
  /** Mağazanın yenileneceği an (ertesi gün 00:00, İstanbul). */
  refreshesAt: string;
  coins: number;
  offers: ShopOffer[];
}

export type ShopErrorCode = "NOT_IN_SHOP" | "ALREADY_OWNED";

/** Türkiye UTC+3'te sabittir (yaz saati yok); ertesi gün 00:00 yerel = önceki gün 21:00 UTC. */
function nextMidnight(gameDate: string): Date {
  const next = new Date(`${gameDate}T00:00:00+03:00`);
  next.setUTCDate(next.getUTCDate() + 1);
  return next;
}

/**
 * Günlük aksesuar mağazası (Doruk, 2026-10-29): her gün 00:00'da yenilenir; sıradan, nadir ve
 * efsanevi birer ürün. Teklif gün ve oyuncuya göre deterministiktir, depoda tutulmaz. Fiyat coin'dir.
 */
@Injectable()
export class ShopService {
  constructor(
    @Inject(Database) private readonly db: Database,
    @Inject(Clock) private readonly clock: Clock,
    @Inject(CharactersService) private readonly characters: CharactersService,
  ) {}

  async view(accountId: string): Promise<ShopView> {
    const { character } = await this.characters.own(accountId);
    return this.build(accountId, character.id);
  }

  /** Bugünün teklifindeki ürünü coin karşılığı alır. */
  async buy(accountId: string, accessoryId: string): Promise<ShopView> {
    const { character } = await this.characters.own(accountId);
    const shop = await this.build(accountId, character.id);
    const offer = shop.offers.find((o) => o.accessoryId === accessoryId);
    if (!offer) throw this.conflict("NOT_IN_SHOP");
    if (offer.owned) throw this.conflict("ALREADY_OWNED");
    const now = this.clock.now();
    try {
      await this.db.$transaction(async (tx) => {
        await tx.characterAccessory.create({
          data: { characterId: character.id, accessoryId, source: "shop", acquiredAt: now },
        });
        await changeCoins(tx, accountId, -offer.price, {
          reason: "accessory_purchase",
          idempotencyKey: `accessory:${character.id}:${accessoryId}`,
          at: now,
        });
      });
    } catch (err) {
      // Aynı anda iki satın alma: ikincisi benzersiz anahtara çarpar.
      if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === "P2002") {
        throw this.conflict("ALREADY_OWNED");
      }
      throw err;
    }
    return this.build(accountId, character.id);
  }

  private conflict(code: ShopErrorCode) {
    return new ConflictException({ statusCode: 409, code, message: code });
  }

  private async build(accountId: string, characterId: string): Promise<ShopView> {
    const now = this.clock.now();
    const date = toGameDate(now);
    const [wearable, owned, account] = await Promise.all([
      wearableCatalog(this.db, characterId),
      this.db.characterAccessory.findMany({
        where: { characterId },
        select: { accessoryId: true },
      }),
      this.db.account.findUniqueOrThrow({ where: { id: accountId }, select: { coins: true } }),
    ]);
    const have = new Set(owned.map((o) => o.accessoryId));
    const offers = dailyShopOffer(date, characterId, wearable).flatMap((def) => {
      const known = accessoryById(def.id);
      if (!known) return [];
      return [
        {
          accessoryId: def.id,
          rarity: def.rarity,
          price: ACCESSORY_PRICE[def.rarity],
          owned: have.has(def.id),
        },
      ];
    });
    return { date, refreshesAt: nextMidnight(date).toISOString(), coins: account.coins, offers };
  }
}

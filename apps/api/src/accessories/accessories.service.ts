import { randomInt, randomUUID } from "node:crypto";
import { ConflictException, Inject, Injectable, NotFoundException } from "@nestjs/common";
import { pickMergeResult } from "@hayattasim/game-engine";
import {
  ACCESSORY_MERGE_COUNT,
  ACCESSORY_OUTFIT_COUNT,
  accessoryById,
  type AccessoryDef,
  accessorySellPrice,
  type AccessorySlot,
  canWear,
  type Equipped,
  type Profession,
  resolveOutfit,
} from "@hayattasim/shared";
import { CharactersService } from "../characters/characters.service.js";
import { Clock } from "../clock/clock.js";
import { changeCoins } from "../coins/coin-wallet.js";
import { Database } from "../infra/infra.module.js";
import { addAccessory, wearableCatalog, wearerFacts } from "./wearer.js";

export type AccessoryErrorCode =
  | "UNKNOWN_ACCESSORY"
  | "NOT_OWNED"
  | "CANNOT_WEAR"
  | "NOT_WORN"
  | "WORN_LAST_COPY"
  | "NOT_ENOUGH_COPIES"
  | "CANNOT_MERGE";

/** Envanterdeki bir aksesuar: kaç tane var, giyilebilir mi (meslek / grup uyumu), nasıl kazanıldı. */
export interface OwnedAccessory {
  id: string;
  quantity: number;
  source: string;
  acquiredAt: string;
  canWear: boolean;
}

export interface AccessoriesView {
  owned: OwnedAccessory[];
  equipped: Equipped;
  /** Kayıtlı kombinler: her zaman `ACCESSORY_OUTFIT_COUNT` tane; boşu {}. */
  outfits: Equipped[];
}

function outfitsOf(raw: unknown): Equipped[] {
  const list = Array.isArray(raw) ? (raw as Equipped[]) : [];
  return Array.from({ length: ACCESSORY_OUTFIT_COUNT }, (_, i) => list[i] ?? {});
}

function conflict(code: AccessoryErrorCode) {
  return new ConflictException({ statusCode: 409, code, message: code });
}

/**
 * Karakterin aksesuar envanteri ve giydikleri (Doruk, 2026-10-29/30). Giyilen aksesuarlar ilgili
 * kategorideki task başarı oranını artırır (bonus `playerState` ile hesaba girer). Her slotta en
 * fazla bir aksesuar giyilir; aynı aksesuardan birden fazla olabilir. Fazlası alış fiyatının
 * yarısına satılır; 5 tane aynı aksesuar bir üst nadirlikte bir aksesuara birleştirilir.
 */
@Injectable()
export class AccessoriesService {
  /** Birleştirme sonucunu seçen zar; testlerde sabitlenir. */
  random: (max: number) => number = randomInt;

  constructor(
    @Inject(Database) private readonly db: Database,
    @Inject(Clock) private readonly clock: Clock,
    @Inject(CharactersService) private readonly characters: CharactersService,
  ) {}

  async view(accountId: string): Promise<AccessoriesView> {
    const { character } = await this.characters.own(accountId);
    return this.viewOf(character.id);
  }

  /** Envanterdeki aksesuarı giyer; aynı slottakinin yerine geçer. */
  async equip(accountId: string, accessoryId: string): Promise<AccessoriesView> {
    const def = accessoryById(accessoryId);
    if (!def) throw conflict("UNKNOWN_ACCESSORY");
    const { character } = await this.characters.own(accountId);
    const owned = await this.db.characterAccessory.findUnique({
      where: { characterId_accessoryId: { characterId: character.id, accessoryId } },
    });
    if (!owned || owned.quantity < 1) throw conflict("NOT_OWNED");
    if (!(await this.wearable(character.id, character.profession, def))) {
      throw conflict("CANNOT_WEAR");
    }
    await this.db.$transaction(async (tx) => {
      const fresh = await tx.character.findUniqueOrThrow({ where: { id: character.id } });
      const equipped = { ...(fresh.equipped as Equipped), [def.slot]: def.id };
      await tx.character.update({ where: { id: character.id }, data: { equipped } });
    });
    return this.viewOf(character.id);
  }

  /** Slottaki aksesuarı çıkarır. */
  async unequip(accountId: string, slot: AccessorySlot): Promise<AccessoriesView> {
    const { character } = await this.characters.own(accountId);
    await this.db.$transaction(async (tx) => {
      const fresh = await tx.character.findUniqueOrThrow({ where: { id: character.id } });
      const equipped = { ...(fresh.equipped as Equipped) };
      if (!equipped[slot]) throw conflict("NOT_WORN");
      delete equipped[slot];
      await tx.character.update({ where: { id: character.id }, data: { equipped } });
    });
    return this.viewOf(character.id);
  }

  /** Şu an giyilenleri `index`. kombine kaydeder (öncekinin üzerine yazar). */
  async saveOutfit(accountId: string, index: number): Promise<AccessoriesView> {
    const { character } = await this.characters.own(accountId);
    await this.db.$transaction(async (tx) => {
      const fresh = await tx.character.findUniqueOrThrow({ where: { id: character.id } });
      const outfits = outfitsOf(fresh.outfits);
      outfits[index] = { ...(fresh.equipped as Equipped) };
      await tx.character.update({ where: { id: character.id }, data: { outfits } });
    });
    return this.viewOf(character.id);
  }

  /**
   * `index`. kombini giyer: kombindeki slotlar dolar, kombinde olmayan slotlar boşalır. Artık elde
   * olmayan ya da giyilemeyen parçalar atlanır; `skipped` kaç parçanın atlandığıdır.
   */
  async wearOutfit(
    accountId: string,
    index: number,
  ): Promise<AccessoriesView & { skipped: number }> {
    const { character } = await this.characters.own(accountId);
    const player = await wearerFacts(this.db, character.id, character.profession);
    const skipped = await this.db.$transaction(async (tx) => {
      const fresh = await tx.character.findUniqueOrThrow({ where: { id: character.id } });
      const outfit = outfitsOf(fresh.outfits)[index] ?? {};
      const rows = await tx.characterAccessory.findMany({
        where: { characterId: character.id, quantity: { gte: 1 } },
        select: { accessoryId: true },
      });
      const have = new Set(rows.map((r) => r.accessoryId));
      const result = resolveOutfit(outfit, (def) => have.has(def.id) && canWear(def, player));
      await tx.character.update({
        where: { id: character.id },
        data: { equipped: result.equipped },
      });
      return result.skipped;
    });
    return { ...(await this.viewOf(character.id)), skipped };
  }

  /**
   * Bir tane satar ve alış fiyatının yarısını coin olarak öder. Giyilen aksesuarın son kopyası
   * satılamaz: önce çıkarılmalı (giydiğini yanlışlıkla satmasın).
   */
  async sell(accountId: string, accessoryId: string): Promise<AccessoriesView & { coins: number }> {
    const def = accessoryById(accessoryId);
    if (!def) throw conflict("UNKNOWN_ACCESSORY");
    const { character } = await this.characters.own(accountId);
    const now = this.clock.now();
    const coins = await this.db.$transaction(async (tx) => {
      const row = await tx.characterAccessory.findUnique({
        where: { characterId_accessoryId: { characterId: character.id, accessoryId } },
      });
      if (!row || row.quantity < 1) throw conflict("NOT_OWNED");
      const fresh = await tx.character.findUniqueOrThrow({ where: { id: character.id } });
      const worn = (fresh.equipped as Equipped)[def.slot] === def.id;
      if (worn && row.quantity === 1) throw conflict("WORN_LAST_COPY");
      await this.take(tx, character.id, accessoryId, 1);
      return changeCoins(tx, accountId, accessorySellPrice(def.rarity), {
        reason: "accessory_sale",
        idempotencyKey: `accessory-sale:${character.id}:${accessoryId}:${randomUUID()}`,
        at: now,
      });
    });
    return { ...(await this.viewOf(character.id)), coins };
  }

  /**
   * 5 tane aynı aksesuarı bir üst nadirlikte bir aksesuara birleştirir (T64). Giyilen kopya
   * harcanamaz: giyilenin dışında en az 5 tane olmalı ya da giyilen çıkarılmalı.
   */
  async merge(
    accountId: string,
    accessoryId: string,
  ): Promise<AccessoriesView & { result: string }> {
    const def = accessoryById(accessoryId);
    if (!def) throw conflict("UNKNOWN_ACCESSORY");
    const { character } = await this.characters.own(accountId);
    const wearable = await wearableCatalog(this.db, character.id);
    const target = pickMergeResult(def, wearable, this.random);
    if (!target) throw conflict("CANNOT_MERGE");
    const now = this.clock.now();
    await this.db.$transaction(async (tx) => {
      const row = await tx.characterAccessory.findUnique({
        where: { characterId_accessoryId: { characterId: character.id, accessoryId } },
      });
      if (!row || row.quantity < ACCESSORY_MERGE_COUNT) throw conflict("NOT_ENOUGH_COPIES");
      const fresh = await tx.character.findUniqueOrThrow({ where: { id: character.id } });
      const worn = (fresh.equipped as Equipped)[def.slot] === def.id;
      if (worn && row.quantity - ACCESSORY_MERGE_COUNT < 1) throw conflict("WORN_LAST_COPY");
      await this.take(tx, character.id, accessoryId, ACCESSORY_MERGE_COUNT);
      await addAccessory(tx, character.id, target.id, "merge", now);
    });
    return { ...(await this.viewOf(character.id)), result: target.id };
  }

  /**
   * Karaktere aksesuar verir (shop, task düşmesi ya da elle); varsa adedi artırır.
   * Yeni aksesuar eklendiyse true, adet arttıysa false.
   */
  async grant(characterId: string, accessoryId: string, source: string): Promise<boolean> {
    if (!accessoryById(accessoryId)) throw conflict("UNKNOWN_ACCESSORY");
    const before = await this.db.characterAccessory.findUnique({
      where: { characterId_accessoryId: { characterId, accessoryId } },
    });
    await addAccessory(this.db, characterId, accessoryId, source, this.clock.now());
    return !before;
  }

  /** Adedi düşürür; sıfıra inerse satır silinir. */
  private async take(
    tx: Parameters<Parameters<Database["$transaction"]>[0]>[0],
    characterId: string,
    accessoryId: string,
    count: number,
  ): Promise<void> {
    const row = await tx.characterAccessory.findUniqueOrThrow({
      where: { characterId_accessoryId: { characterId, accessoryId } },
    });
    if (row.quantity - count <= 0) {
      await tx.characterAccessory.delete({
        where: { characterId_accessoryId: { characterId, accessoryId } },
      });
    } else {
      await tx.characterAccessory.update({
        where: { characterId_accessoryId: { characterId, accessoryId } },
        data: { quantity: { decrement: count } },
      });
    }
  }

  private async viewOf(characterId: string): Promise<AccessoriesView> {
    const [rows, character] = await Promise.all([
      this.db.characterAccessory.findMany({
        where: { characterId },
        orderBy: { acquiredAt: "asc" },
      }),
      this.db.character.findUnique({ where: { id: characterId } }),
    ]);
    if (!character) throw new NotFoundException({ statusCode: 404, code: "NO_CHARACTER" });
    const player = await wearerFacts(this.db, characterId, character.profession);
    return {
      owned: rows.flatMap((r) => {
        const def = accessoryById(r.accessoryId);
        if (!def) return [];
        return [
          {
            id: def.id,
            quantity: r.quantity,
            source: r.source,
            acquiredAt: r.acquiredAt.toISOString(),
            canWear: canWear(def, player),
          },
        ];
      }),
      equipped: character.equipped as Equipped,
      outfits: outfitsOf(character.outfits),
    };
  }

  private async wearable(
    characterId: string,
    profession: Profession | null,
    def: AccessoryDef,
  ): Promise<boolean> {
    return canWear(def, await wearerFacts(this.db, characterId, profession));
  }
}

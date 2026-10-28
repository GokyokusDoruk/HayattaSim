import { ConflictException, Inject, Injectable, NotFoundException } from "@nestjs/common";
import { affiliation } from "@hayattasim/game-engine";
import {
  type AccessoryDef,
  type AccessorySlot,
  accessoryById,
  canWear,
  type Equipped,
  type Profession,
} from "@hayattasim/shared";
import { CharactersService } from "../characters/characters.service.js";
import { Clock } from "../clock/clock.js";
import { Prisma } from "../generated/prisma/client.js";
import { Database } from "../infra/infra.module.js";

export type AccessoryErrorCode = "UNKNOWN_ACCESSORY" | "NOT_OWNED" | "CANNOT_WEAR" | "NOT_WORN";

/** Envanterdeki bir aksesuar: giyilebilir mi (meslek / grup uyumu) ve nasıl kazanıldı. */
export interface OwnedAccessory {
  id: string;
  source: string;
  acquiredAt: string;
  canWear: boolean;
}

export interface AccessoriesView {
  owned: OwnedAccessory[];
  equipped: Equipped;
}

function conflict(code: AccessoryErrorCode) {
  return new ConflictException({ statusCode: 409, code, message: code });
}

/**
 * Karakterin aksesuar envanteri ve giydikleri (Doruk, 2026-10-29). Giyilen aksesuarlar ilgili
 * kategorideki task başarı oranını artırır (bonus `playerState` ile hesaba girer). Her slotta en
 * fazla bir aksesuar giyilir; meslek ya da kimlik grubuna özel olanı yalnız o oyuncu giyebilir.
 */
@Injectable()
export class AccessoriesService {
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
    if (!owned) throw conflict("NOT_OWNED");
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

  /**
   * Karaktere aksesuar verir (shop, task düşmesi ya da elle). Zaten varsa hiçbir şey yapmaz ve
   * false döner; yeni verildiyse true.
   */
  async grant(characterId: string, accessoryId: string, source: string): Promise<boolean> {
    if (!accessoryById(accessoryId)) throw conflict("UNKNOWN_ACCESSORY");
    try {
      await this.db.characterAccessory.create({
        data: { characterId, accessoryId, source, acquiredAt: this.clock.now() },
      });
      return true;
    } catch (err) {
      if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === "P2002") return false;
      throw err;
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
    const player = await this.playerFacts(characterId, character.profession);
    return {
      owned: rows.flatMap((r) => {
        const def = accessoryById(r.accessoryId);
        if (!def) return [];
        return [
          {
            id: def.id,
            source: r.source,
            acquiredAt: r.acquiredAt.toISOString(),
            canWear: canWear(def, player),
          },
        ];
      }),
      equipped: character.equipped as Equipped,
    };
  }

  private async wearable(
    characterId: string,
    profession: Profession | null,
    def: AccessoryDef,
  ): Promise<boolean> {
    return canWear(def, await this.playerFacts(characterId, profession));
  }

  /** Meslek ve mensup olunan grupların kimlikleri (giyme koşulları için). */
  private async playerFacts(characterId: string, profession: Profession | null) {
    const investments = await this.db.identityInvestment.findMany({
      where: { characterId },
      include: { group: true },
    });
    const identityGroupIds: string[] = [];
    for (const category of ["religion", "team", "ideology"] as const) {
      const own = investments.filter((i) => i.group.category === category);
      const id = affiliation(own);
      if (id) identityGroupIds.push(id);
    }
    return { profession, identityGroupIds };
  }
}

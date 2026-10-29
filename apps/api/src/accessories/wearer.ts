import { affiliation } from "@hayattasim/game-engine";
import { ACCESSORIES, type AccessoryDef, canWear, type Profession } from "@hayattasim/shared";
import type { Prisma } from "../generated/prisma/client.js";

type Db = Pick<Prisma.TransactionClient, "identityInvestment" | "character" | "characterAccessory">;

/** Giyme koşulları için oyuncunun mesleği ve mensup olduğu kimlik gruplarının kimlikleri. */
export async function wearerFacts(
  db: Db,
  characterId: string,
  profession: Profession | null,
): Promise<{ profession: Profession | null; identityGroupIds: string[] }> {
  const investments = await db.identityInvestment.findMany({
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

/** Karakterin giyebileceği tüm aksesuarlar (sahip olduğu dahil). */
export async function wearableCatalog(db: Db, characterId: string): Promise<AccessoryDef[]> {
  const character = await db.character.findUniqueOrThrow({
    where: { id: characterId },
    select: { profession: true },
  });
  const facts = await wearerFacts(db, characterId, character.profession);
  return ACCESSORIES.filter((a) => canWear(a, facts));
}

/**
 * Task düşmesi adayları: giyebileceği tüm aksesuarlar. Sahip olduğu da düşebilir: aynı aksesuardan
 * birden fazla olabilir, fazlası satılır ya da 5 tanesi birleştirilir (T64).
 */
export async function dropCandidates(db: Db, characterId: string): Promise<AccessoryDef[]> {
  return wearableCatalog(db, characterId);
}

/** Envantere bir tane ekler; varsa adedi artırır. */
export async function addAccessory(
  db: Pick<Prisma.TransactionClient, "characterAccessory">,
  characterId: string,
  accessoryId: string,
  source: string,
  at: Date,
): Promise<void> {
  await db.characterAccessory.upsert({
    where: { characterId_accessoryId: { characterId, accessoryId } },
    create: { characterId, accessoryId, source, quantity: 1, acquiredAt: at },
    update: { quantity: { increment: 1 } },
  });
}

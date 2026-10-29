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

/** Task düşmesi adayları: giyebileceği ve henüz sahip olmadığı aksesuarlar. */
export async function dropCandidates(db: Db, characterId: string): Promise<AccessoryDef[]> {
  const [wearable, owned] = await Promise.all([
    wearableCatalog(db, characterId),
    db.characterAccessory.findMany({ where: { characterId }, select: { accessoryId: true } }),
  ]);
  const have = new Set(owned.map((o) => o.accessoryId));
  return wearable.filter((a) => !have.has(a.id));
}

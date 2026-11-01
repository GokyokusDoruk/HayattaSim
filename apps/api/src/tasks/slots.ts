import type { Prisma } from "../generated/prisma/client.js";

export interface Slots {
  used: number;
  total: number;
}

/**
 * Kullanılan task slotu: süren ya da toplanmamış tasklar ve henüz başlamamış grup taskında katılmış
 * olmak (grup taskında herkes bir slot tutar).
 */
export async function usedSlots(
  db: Prisma.TransactionClient,
  characterId: string,
): Promise<number> {
  const [runs, lobbies] = await Promise.all([
    db.taskRun.count({ where: { characterId, collectedAt: null } }),
    db.groupTaskMember.count({
      where: { characterId, status: "JOINED", groupTask: { status: "LOBBY" } },
    }),
  ]);
  return runs + lobbies;
}

/** Hesabın task slotu sayısı: başta 3, coinle 4 ve 5 (görev 7.1). */
export async function slotLimit(
  db: Prisma.TransactionClient,
  characterId: string,
): Promise<number> {
  const { account } = await db.character.findUniqueOrThrow({
    where: { id: characterId },
    select: { account: { select: { taskSlots: true } } },
  });
  return account.taskSlots;
}

/** Slotları dolu mu: yeni task, grup taskı ya da davet kabulü için. */
export async function slotsFull(
  db: Prisma.TransactionClient,
  characterId: string,
): Promise<boolean> {
  const [used, total] = await Promise.all([usedSlots(db, characterId), slotLimit(db, characterId)]);
  return used >= total;
}

export async function slots(db: Prisma.TransactionClient, characterId: string): Promise<Slots> {
  const [used, total] = await Promise.all([usedSlots(db, characterId), slotLimit(db, characterId)]);
  return { used, total };
}

/**
 * Aynı kategoriden aynı anda tek task (T69): ana kategorisi `category` olan, süren ya da toplanmamış
 * bir task varsa o kategoriden yenisi seçilemez.
 */
export async function categoryBusy(
  db: Pick<Prisma.TransactionClient, "taskRun">,
  characterId: string,
  category: string,
): Promise<boolean> {
  const open = await db.taskRun.findMany({
    where: { characterId, collectedAt: null },
    select: { categories: true },
  });
  return open.some((run) => run.categories[0] === category);
}

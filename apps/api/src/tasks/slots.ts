import { BASE_TASK_SLOTS } from "@hayattasim/shared";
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

export async function slots(db: Prisma.TransactionClient, characterId: string): Promise<Slots> {
  return { used: await usedSlots(db, characterId), total: BASE_TASK_SLOTS };
}

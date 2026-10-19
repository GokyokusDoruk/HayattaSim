import type { PointAmounts, RewardKey } from "@hayattasim/game-engine";
import { settleOutcome } from "@hayattasim/game-engine";
import type { PointKind, PointReason, Prisma } from "../generated/prisma/client.js";

/**
 * Değişimi bakiyelere uygular ve deftere yazar; uygulanan değişimi döner. Bakiyeler kilitlenir ki
 * aynı anda yapılan harcamalarla çakışmasın; kayıp bakiyeden fazlaysa bakiye kadar düşülür.
 */
export async function applyChange(
  tx: Prisma.TransactionClient,
  characterId: string,
  change: PointAmounts,
  ledger: { reason: PointReason; keyPrefix: string },
): Promise<PointAmounts> {
  const wallets = await tx.$queryRaw<{ kind: PointKind; balance: number }[]>`
    SELECT kind, balance FROM point_wallets WHERE character_id = ${characterId}::uuid FOR UPDATE`;
  const balances: PointAmounts = Object.fromEntries(wallets.map((w) => [w.kind, w.balance]));
  const outcome = settleOutcome(change, balances);
  for (const [kind, delta] of Object.entries(outcome) as [RewardKey, number][]) {
    const where = { characterId_kind: { characterId, kind } };
    // Kayıp yalnızca var olan bakiyeden düşer; upsert'in INSERT kısmı eksi bakiyeyle CHECK'e takılır.
    if (delta < 0) {
      await tx.pointWallet.update({ where, data: { balance: { increment: delta } } });
    } else {
      await tx.pointWallet.upsert({
        where,
        create: { characterId, kind, balance: delta },
        update: { balance: { increment: delta } },
      });
    }
    await tx.pointLedger.create({
      data: {
        characterId,
        kind,
        delta,
        reason: ledger.reason,
        idempotencyKey: `${ledger.keyPrefix}:${kind}`,
      },
    });
  }
  return outcome;
}

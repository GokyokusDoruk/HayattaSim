import { ConflictException } from "@nestjs/common";
import type { CoinReason, Prisma } from "../generated/prisma/client.js";

/** Bakiye yetmiyor: harcama yapılmaz. */
export function notEnoughCoins() {
  return new ConflictException({
    statusCode: 409,
    code: "NOT_ENOUGH_COINS",
    message: "NOT_ENOUGH_COINS",
  });
}

/**
 * Coin bakiyesini değiştirir ve deftere yazar; işlem içinde çağrılır. Hesap satırı güncellenirken
 * kilitlenir, bakiye eksiye düşecekse hiçbir şey yazılmaz (`NOT_ENOUGH_COINS`). Aynı anahtar ikinci
 * kez yazılamaz (benzersiz indeks).
 */
export async function changeCoins(
  tx: Prisma.TransactionClient,
  accountId: string,
  delta: number,
  entry: { reason: CoinReason; idempotencyKey: string; at: Date },
): Promise<number> {
  const rows = await tx.$queryRaw<{ coins: number }[]>`
    UPDATE accounts SET coins = coins + ${delta}
    WHERE id = ${accountId}::uuid AND coins + ${delta} >= 0
    RETURNING coins`;
  const balance = rows[0]?.coins;
  if (balance === undefined) throw notEnoughCoins();
  await tx.coinLedger.create({
    data: {
      accountId,
      delta,
      reason: entry.reason,
      balanceAfter: balance,
      idempotencyKey: entry.idempotencyKey,
      createdAt: entry.at,
    },
  });
  return balance;
}

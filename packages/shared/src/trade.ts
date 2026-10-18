import { TRADE_TAX_RATE } from "./game-config.js";

/** Takasta karşı tarafa ulaşan miktar: vergi yukarı yuvarlanır (100 → 75, 10 → 7). */
export function tradeReceivedAmount(sent: number): number {
  if (!Number.isInteger(sent) || sent <= 0) {
    throw new RangeError("Takas miktarı pozitif bir tam sayı olmalı");
  }
  return sent - Math.ceil(sent * TRADE_TAX_RATE);
}

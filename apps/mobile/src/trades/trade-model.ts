import { TRADE_MIN_AMOUNT, tradeReceivedAmount } from "@hayattasim/shared";

/** Miktar kutusundaki yazı: yalnızca rakamlardan oluşan, en az 4 olan sayı; değilse null. */
export function parseTradeAmount(text: string): number | null {
  const trimmed = text.trim();
  if (!/^\d{1,9}$/.test(trimmed)) return null;
  const amount = Number(trimmed);
  return amount >= TRADE_MIN_AMOUNT ? amount : null;
}

/**
 * Karşıya ulaşacak miktar; geçersiz miktarda null (ör. "100" → 75, "10" → 7). Puanı veren vergisini
 * sıfırlamışsa (`taxFree`) eksiksiz ulaşır.
 */
export function receivedFor(text: string, taxFree = false): number | null {
  const amount = parseTradeAmount(text);
  return amount === null ? null : tradeReceivedAmount(amount, taxFree);
}

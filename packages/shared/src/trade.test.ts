import { describe, expect, it } from "vitest";
import { tradeReceivedAmount } from "./trade.js";

describe("tradeReceivedAmount", () => {
  it("vergiyi yukarı yuvarlayarak keser", () => {
    expect(tradeReceivedAmount(100)).toBe(75);
    expect(tradeReceivedAmount(10)).toBe(7);
    expect(tradeReceivedAmount(1)).toBe(0);
  });

  it("vergisi sıfırlanmış oyuncunun verdiği puan eksiksiz ulaşır", () => {
    expect(tradeReceivedAmount(100, true)).toBe(100);
    expect(tradeReceivedAmount(10, true)).toBe(10);
  });

  it("geçersiz miktarları reddeder", () => {
    expect(() => tradeReceivedAmount(0)).toThrow(RangeError);
    expect(() => tradeReceivedAmount(-5)).toThrow(RangeError);
    expect(() => tradeReceivedAmount(2.5)).toThrow(RangeError);
  });
});

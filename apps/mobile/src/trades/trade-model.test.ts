import { describe, expect, it } from "vitest";

import { parseTradeAmount, receivedFor } from "./trade-model";

describe("takas miktarı", () => {
  it("rakamları okur, 2'den azını reddeder", () => {
    expect(parseTradeAmount(" 100 ")).toBe(100);
    expect(parseTradeAmount("2")).toBe(2);
    expect(parseTradeAmount("1")).toBeNull();
    expect(parseTradeAmount("")).toBeNull();
    expect(parseTradeAmount("12a")).toBeNull();
    expect(parseTradeAmount("-5")).toBeNull();
    expect(parseTradeAmount("2.5")).toBeNull();
  });

  it("karşıya ulaşan miktarı vergiyi yukarı yuvarlayarak hesaplar", () => {
    expect(receivedFor("100")).toBe(75);
    expect(receivedFor("10")).toBe(7);
    expect(receivedFor("2")).toBe(1);
    expect(receivedFor("x")).toBeNull();
  });
});

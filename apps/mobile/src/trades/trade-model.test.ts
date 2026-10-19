import { describe, expect, it } from "vitest";

import { parseTradeAmount, receivedFor } from "./trade-model";

describe("takas miktarı", () => {
  it("rakamları okur, 4'ten azını reddeder", () => {
    expect(parseTradeAmount(" 100 ")).toBe(100);
    expect(parseTradeAmount("4")).toBe(4);
    expect(parseTradeAmount("3")).toBeNull();
    expect(parseTradeAmount("")).toBeNull();
    expect(parseTradeAmount("12a")).toBeNull();
    expect(parseTradeAmount("-5")).toBeNull();
    expect(parseTradeAmount("2.5")).toBeNull();
  });

  it("karşıya ulaşan miktarı vergiyi yukarı yuvarlayarak hesaplar", () => {
    expect(receivedFor("100")).toBe(75);
    expect(receivedFor("10")).toBe(7);
    expect(receivedFor("4")).toBe(3);
    expect(receivedFor("3")).toBeNull();
    expect(receivedFor("x")).toBeNull();
  });
});

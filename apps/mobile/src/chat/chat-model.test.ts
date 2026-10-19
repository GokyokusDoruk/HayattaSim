import { describe, expect, it } from "vitest";
import type { ChatMessage } from "./chat-client";
import { appendMessage } from "./chat-model";

const message = (id: string): ChatMessage => ({
  id,
  senderId: "a",
  senderName: "Ada",
  body: id,
  hidden: false,
  mine: false,
  reportedByMe: false,
  fromBlocked: false,
  createdAt: "2026-10-19T10:00:00.000Z",
});

describe("appendMessage", () => {
  it("yeni mesajı sona ekler, aynı mesajı ikinci kez eklemez", () => {
    const list = appendMessage([message("1")], message("2"));
    expect(list.map((m) => m.id)).toEqual(["1", "2"]);
    expect(appendMessage(list, message("2"))).toBe(list);
  });
});

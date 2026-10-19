import type { ChatMessage } from "./chat-client";

/** Gelen mesajı listeye ekler; aynı mesaj iki kez gelirse (REST yanıtı + anlık iletim) bir kez. */
export function appendMessage(list: ChatMessage[], message: ChatMessage): ChatMessage[] {
  return list.some((m) => m.id === message.id) ? list : [...list, message];
}

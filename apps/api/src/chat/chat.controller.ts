import {
  Body,
  Controller,
  Get,
  HttpCode,
  Inject,
  Param,
  ParseUUIDPipe,
  Post,
  Query,
  UseGuards,
} from "@nestjs/common";
import { MESSAGE_MAX_LENGTH } from "@hayattasim/shared";
import { z } from "zod";
import { AuthGuard, CurrentAccountId } from "../auth/auth.guard.js";
import { parseBody } from "../common/validation.js";
import { type ConversationView, ChatService, type MessageView } from "./chat.service.js";

const directSchema = z.object({ playerId: z.uuid() });
const sendSchema = z.object({ body: z.string().trim().min(1).max(MESSAGE_MAX_LENGTH) });
const pageSchema = z.object({ before: z.uuid().optional() });

/** Sohbetler ve mesajlar. Kural ihlalleri 409 (NOT_FRIENDS), hız sınırı 429 TOO_MANY_MESSAGES. */
@Controller("conversations")
@UseGuards(AuthGuard)
export class ConversationsController {
  constructor(@Inject(ChatService) private readonly chat: ChatService) {}

  @Get()
  list(@CurrentAccountId() accountId: string): Promise<{ conversations: ConversationView[] }> {
    return this.chat.list(accountId);
  }

  /** Arkadaşla bire bir sohbeti açar (yoksa oluşturur). */
  @Post("direct")
  @HttpCode(200)
  direct(@CurrentAccountId() accountId: string, @Body() body: unknown): Promise<ConversationView> {
    return this.chat.openDirect(accountId, parseBody(directSchema, body).playerId);
  }

  @Get(":id")
  one(
    @CurrentAccountId() accountId: string,
    @Param("id", ParseUUIDPipe) id: string,
  ): Promise<ConversationView> {
    return this.chat.conversation(accountId, id);
  }

  @Get(":id/messages")
  messages(
    @CurrentAccountId() accountId: string,
    @Param("id", ParseUUIDPipe) id: string,
    @Query() query: unknown,
  ): Promise<{ messages: MessageView[]; hasMore: boolean }> {
    return this.chat.messages(accountId, id, parseBody(pageSchema, query).before);
  }

  @Post(":id/messages")
  @HttpCode(200)
  send(
    @CurrentAccountId() accountId: string,
    @Param("id", ParseUUIDPipe) id: string,
    @Body() body: unknown,
  ): Promise<MessageView> {
    return this.chat.send(accountId, id, parseBody(sendSchema, body).body);
  }

  @Post(":id/read")
  @HttpCode(200)
  read(
    @CurrentAccountId() accountId: string,
    @Param("id", ParseUUIDPipe) id: string,
  ): Promise<ConversationView> {
    return this.chat.read(accountId, id);
  }
}

@Controller("messages")
@UseGuards(AuthGuard)
export class MessagesController {
  constructor(@Inject(ChatService) private readonly chat: ChatService) {}

  /** Mesajı şikâyet eder; 3 farklı oyuncu şikâyet edince mesaj gizlenir. */
  @Post(":id/report")
  @HttpCode(200)
  report(
    @CurrentAccountId() accountId: string,
    @Param("id", ParseUUIDPipe) id: string,
  ): Promise<MessageView> {
    return this.chat.report(accountId, id);
  }
}

import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Inject,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
  UseGuards,
} from "@nestjs/common";
import {
  GROUP_NAME_MAX_LENGTH,
  GROUP_NAME_MIN_LENGTH,
  MESSAGE_MAX_LENGTH,
} from "@hayattasim/shared";
import { z } from "zod";
import { AuthGuard, CurrentAccountId, NoGuestGuard } from "../auth/auth.guard.js";
import { parseBody } from "../common/validation.js";
import { RateLimit } from "../rate-limit/rate-limit.js";
import { type ConversationView, ChatService, type MessageView } from "./chat.service.js";

const directSchema = z.object({ playerId: z.uuid() });
const sendSchema = z.object({ body: z.string().trim().min(1).max(MESSAGE_MAX_LENGTH) });
const groupName = z.string().trim().min(GROUP_NAME_MIN_LENGTH).max(GROUP_NAME_MAX_LENGTH);
const playerIds = z.array(z.uuid()).min(1).max(20);
const groupSchema = z.object({ name: groupName, playerIds });
const membersSchema = z.object({ playerIds });
const renameSchema = z.object({ name: groupName });
const pageSchema = z.object({ before: z.uuid().optional() });

/**
 * Sohbetler ve mesajlar. Kural ihlalleri 409 (NOT_FRIENDS, NOT_GROUP_OWNER, GROUP_CLOSED,
 * MEMBERS_NOT_FRIENDS, GROUP_TOO_SMALL), hız sınırı 429 TOO_MANY_MESSAGES.
 */
@Controller("conversations")
@UseGuards(AuthGuard, NoGuestGuard)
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

  /** Arkadaşlarla grup kurar. */
  @Post("groups")
  @HttpCode(200)
  createGroup(
    @CurrentAccountId() accountId: string,
    @Body() body: unknown,
  ): Promise<ConversationView> {
    const { name, playerIds } = parseBody(groupSchema, body);
    return this.chat.createGroup(accountId, name, playerIds);
  }

  /** Yönetici grubun adını değiştirir. */
  @Patch(":id")
  rename(
    @CurrentAccountId() accountId: string,
    @Param("id", ParseUUIDPipe) id: string,
    @Body() body: unknown,
  ): Promise<ConversationView> {
    return this.chat.renameGroup(accountId, id, parseBody(renameSchema, body).name);
  }

  /** Yönetici gruba arkadaşlarını ekler. */
  @Post(":id/members")
  @HttpCode(200)
  addMembers(
    @CurrentAccountId() accountId: string,
    @Param("id", ParseUUIDPipe) id: string,
    @Body() body: unknown,
  ): Promise<ConversationView> {
    return this.chat.addMembers(accountId, id, parseBody(membersSchema, body).playerIds);
  }

  /** Gruptan ayrılır; yönetici ayrılırsa grup dağılır. */
  @Post(":id/leave")
  @HttpCode(200)
  async leave(
    @CurrentAccountId() accountId: string,
    @Param("id", ParseUUIDPipe) id: string,
  ): Promise<{ ok: true }> {
    await this.chat.leave(accountId, id);
    return { ok: true };
  }

  /** Yönetici üyeyi gruptan çıkarır. */
  @Delete(":id/members/:playerId")
  async removeMember(
    @CurrentAccountId() accountId: string,
    @Param("id", ParseUUIDPipe) id: string,
    @Param("playerId", ParseUUIDPipe) playerId: string,
  ): Promise<{ ok: true }> {
    await this.chat.removeMember(accountId, id, playerId);
    return { ok: true };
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
@UseGuards(AuthGuard, NoGuestGuard)
export class MessagesController {
  constructor(@Inject(ChatService) private readonly chat: ChatService) {}

  /** Mesajı şikâyet eder; 3 farklı oyuncu şikâyet edince mesaj gizlenir. */
  @Post(":id/report")
  @RateLimit("messageReport")
  @HttpCode(200)
  report(
    @CurrentAccountId() accountId: string,
    @Param("id", ParseUUIDPipe) id: string,
  ): Promise<MessageView> {
    return this.chat.report(accountId, id);
  }
}

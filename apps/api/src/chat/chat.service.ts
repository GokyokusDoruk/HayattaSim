import {
  ConflictException,
  HttpException,
  Inject,
  Injectable,
  Logger,
  NotFoundException,
} from "@nestjs/common";
import {
  MESSAGE_PAGE_SIZE,
  MESSAGES_PER_MINUTE,
  REPORTS_TO_HIDE,
  seasonAt,
} from "@hayattasim/shared";
import { Clock } from "../clock/clock.js";
import type { Message } from "../generated/prisma/client.js";
import { Database } from "../infra/infra.module.js";
import { Notifier } from "../realtime/realtime.js";
import { FriendsService, pairKey, type PlayerView } from "../social/friends.service.js";

export interface MessageView {
  id: string;
  senderId: string;
  senderName: string;
  /** Şikâyetle gizlenen mesajda null. */
  body: string | null;
  hidden: boolean;
  mine: boolean;
  reportedByMe: boolean;
  createdAt: string;
}

export interface ConversationView {
  id: string;
  kind: "DIRECT" | "GROUP";
  /** Bire bir sohbetteki diğer oyuncu. */
  other: PlayerView | null;
  lastMessage: MessageView | null;
  unread: number;
  /** Mesaj gönderilebilir mi: bire bir sohbette yalnızca arkadaşlar yazışır. */
  canSend: boolean;
}

export type ChatErrorCode = "NOT_FRIENDS" | "CANNOT_REPORT_OWN";

function conflict(code: ChatErrorCode) {
  return new ConflictException({ statusCode: 409, code, message: code });
}

function notFound(code: "CONVERSATION_NOT_FOUND" | "MESSAGE_NOT_FOUND") {
  return new NotFoundException({ statusCode: 404, code, message: code });
}

const MINUTE_MS = 60_000;

/**
 * Bire bir mesajlaşma (game-rules §10). Yalnızca arkadaşlar yazışır; arkadaşlık bitince geçmiş
 * okunur ama yeni mesaj gönderilemez. Mesaj REST ile kaydedilir, sohbetin üyelerine Socket.IO ile
 * iletilir. 3 farklı oyuncunun şikâyet ettiği mesaj herkesten gizlenir (OD-33). Mesajlar her sezon
 * sıfırlanır: yalnızca bu sezon yazılanlar görünür ve okunmamış sayılır (Doruk, T22).
 */
@Injectable()
export class ChatService {
  private readonly logger = new Logger("Chat");

  constructor(
    @Inject(Database) private readonly db: Database,
    @Inject(Clock) private readonly clock: Clock,
    @Inject(FriendsService) private readonly friends: FriendsService,
    @Inject(Notifier) private readonly notifier: Notifier,
  ) {}

  /** Arkadaşla bire bir sohbeti açar; yoksa oluşturur. */
  async openDirect(accountId: string, playerId: string): Promise<ConversationView> {
    if (playerId === accountId || !(await this.friends.areFriends(accountId, playerId))) {
      throw conflict("NOT_FRIENDS");
    }
    const key = pairKey(accountId, playerId);
    const now = this.clock.now();
    // Aynı anda gelen iki açılıştan yalnızca biri sohbeti oluşturur.
    await this.db.conversation.createMany({
      data: [{ kind: "DIRECT", pairKey: key, createdAt: now }],
      skipDuplicates: true,
    });
    const conversation = await this.db.conversation.findUniqueOrThrow({ where: { pairKey: key } });
    await this.db.conversationMember.createMany({
      data: [accountId, playerId].map((id) => ({
        conversationId: conversation.id,
        accountId: id,
        joinedAt: now,
      })),
      skipDuplicates: true,
    });
    const [view] = await this.views(accountId, [conversation.id]);
    return view as ConversationView;
  }

  /** Oyuncunun sohbetleri, son mesajı en yeni olan önce. */
  async list(accountId: string): Promise<{ conversations: ConversationView[] }> {
    const memberships = await this.db.conversationMember.findMany({
      where: { accountId },
      select: { conversationId: true },
    });
    const views = await this.views(
      accountId,
      memberships.map((m) => m.conversationId),
    );
    views.sort((a, b) =>
      (b.lastMessage?.createdAt ?? "").localeCompare(a.lastMessage?.createdAt ?? ""),
    );
    return { conversations: views };
  }

  async conversation(accountId: string, conversationId: string): Promise<ConversationView> {
    await this.membership(accountId, conversationId);
    const [view] = await this.views(accountId, [conversationId]);
    return view as ConversationView;
  }

  /** Bu sezonun mesajları eskiden yeniye, 10'ar; `before` verilirse o mesajdan önceki sayfa. */
  async messages(
    accountId: string,
    conversationId: string,
    before?: string,
  ): Promise<{ messages: MessageView[]; hasMore: boolean }> {
    await this.membership(accountId, conversationId);
    const cursor = before
      ? await this.db.message.findFirst({ where: { id: before, conversationId } })
      : null;
    const rows = await this.db.message.findMany({
      where: {
        conversationId,
        createdAt: { gte: this.seasonStart() },
        ...(cursor
          ? {
              AND: {
                OR: [
                  { createdAt: { lt: cursor.createdAt } },
                  { createdAt: cursor.createdAt, id: { lt: cursor.id } },
                ],
              },
            }
          : {}),
      },
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      take: MESSAGE_PAGE_SIZE + 1,
      include: { reports: { where: { reporterId: accountId }, select: { reporterId: true } } },
    });
    const page = rows.slice(0, MESSAGE_PAGE_SIZE).reverse();
    return {
      messages: await this.messageViews(accountId, page),
      hasMore: rows.length > MESSAGE_PAGE_SIZE,
    };
  }

  /**
   * Mesaj gönderir. Bire bir sohbette karşı taraf hâlâ arkadaş olmalı. Dakikada en fazla 20 mesaj.
   * Gönderenin okuma anı ilerler; mesaj üyelerin tüm cihazlarına iletilir.
   */
  async send(accountId: string, conversationId: string, body: string): Promise<MessageView> {
    await this.membership(accountId, conversationId);
    const members = await this.db.conversationMember.findMany({ where: { conversationId } });
    const others = members.map((m) => m.accountId).filter((id) => id !== accountId);
    for (const other of others) {
      if (!(await this.friends.areFriends(accountId, other))) throw conflict("NOT_FRIENDS");
    }
    const now = this.clock.now();
    const recent = await this.db.message.count({
      where: { senderId: accountId, createdAt: { gt: new Date(now.getTime() - MINUTE_MS) } },
    });
    if (recent >= MESSAGES_PER_MINUTE) {
      throw new HttpException(
        { statusCode: 429, code: "TOO_MANY_MESSAGES", message: "TOO_MANY_MESSAGES" },
        429,
      );
    }
    const message = await this.db.$transaction(async (tx) => {
      const created = await tx.message.create({
        data: { conversationId, senderId: accountId, body, createdAt: now },
      });
      await tx.conversation.update({ where: { id: conversationId }, data: { lastMessageAt: now } });
      await tx.conversationMember.update({
        where: { conversationId_accountId: { conversationId, accountId } },
        data: { lastReadAt: now },
      });
      return created;
    });
    const [view] = await this.messageViews(accountId, [{ ...message, reports: [] }]);
    const sent = view as MessageView;
    // Bildirim kaybolsa da mesaj kayıtlıdır; ekran açılınca yeniden okunur.
    this.notifier
      .chatMessage(
        members.map((m) => m.accountId),
        {
          conversationId,
          message: {
            id: sent.id,
            senderId: sent.senderId,
            senderName: sent.senderName,
            body,
            createdAt: sent.createdAt,
          },
        },
      )
      .catch((err: unknown) => this.logger.warn(`Mesaj iletilemedi: ${String(err)}`));
    return sent;
  }

  /** Sohbeti okundu yapar: şimdiye kadarki mesajlar okunmamış sayılmaz. */
  async read(accountId: string, conversationId: string): Promise<ConversationView> {
    await this.membership(accountId, conversationId);
    await this.db.conversationMember.update({
      where: { conversationId_accountId: { conversationId, accountId } },
      data: { lastReadAt: this.clock.now() },
    });
    return this.conversation(accountId, conversationId);
  }

  /**
   * Mesajı şikâyet eder (bir oyuncu bir mesajı bir kez). Şikâyet eden mesajı artık görmez; farklı
   * oyunculardan 3 şikâyet gelince mesaj herkesten gizlenir. Kendi mesajı şikâyet edilemez.
   */
  async report(accountId: string, messageId: string): Promise<MessageView> {
    const message = await this.db.message.findUnique({ where: { id: messageId } });
    if (!message) throw notFound("MESSAGE_NOT_FOUND");
    const member = await this.db.conversationMember.findUnique({
      where: {
        conversationId_accountId: { conversationId: message.conversationId, accountId },
      },
    });
    if (!member) throw notFound("MESSAGE_NOT_FOUND");
    if (message.senderId === accountId) throw conflict("CANNOT_REPORT_OWN");
    const now = this.clock.now();
    await this.db.messageReport.createMany({
      data: [{ messageId, reporterId: accountId, createdAt: now }],
      skipDuplicates: true,
    });
    const reports = await this.db.messageReport.count({ where: { messageId } });
    if (reports >= REPORTS_TO_HIDE) {
      await this.db.message.updateMany({
        where: { id: messageId, hiddenAt: null },
        data: { hiddenAt: now },
      });
    }
    const updated = await this.db.message.findUniqueOrThrow({
      where: { id: messageId },
      include: { reports: { where: { reporterId: accountId }, select: { reporterId: true } } },
    });
    const [view] = await this.messageViews(accountId, [updated]);
    return view as MessageView;
  }

  private async membership(accountId: string, conversationId: string): Promise<void> {
    const member = await this.db.conversationMember.findUnique({
      where: { conversationId_accountId: { conversationId, accountId } },
    });
    if (!member) throw notFound("CONVERSATION_NOT_FOUND");
  }

  /** Geçmiş sezonların mesajları görünmez. */
  private seasonStart(): Date {
    return seasonAt(this.clock.now()).startsAt;
  }

  private async views(accountId: string, conversationIds: string[]): Promise<ConversationView[]> {
    const seasonStart = this.seasonStart();
    const conversations = await this.db.conversation.findMany({
      where: { id: { in: conversationIds } },
      include: {
        members: true,
        messages: {
          where: { createdAt: { gte: seasonStart } },
          orderBy: [{ createdAt: "desc" }, { id: "desc" }],
          take: 1,
          include: { reports: { where: { reporterId: accountId }, select: { reporterId: true } } },
        },
      },
    });
    const otherIds = conversations.flatMap((c) =>
      c.kind === "DIRECT" ? c.members.map((m) => m.accountId).filter((id) => id !== accountId) : [],
    );
    const players = await this.friends.players(accountId, otherIds);
    return Promise.all(
      conversations.map(async (c) => {
        const me = c.members.find((m) => m.accountId === accountId);
        const otherId = c.members.find((m) => m.accountId !== accountId)?.accountId;
        const unread = await this.db.message.count({
          where: {
            conversationId: c.id,
            senderId: { not: accountId },
            createdAt: {
              gte: seasonStart,
              ...(me?.lastReadAt ? { gt: me.lastReadAt } : {}),
            },
          },
        });
        const [last] = await this.messageViews(accountId, c.messages);
        return {
          id: c.id,
          kind: c.kind,
          other: otherId ? (players.get(otherId) ?? null) : null,
          lastMessage: last ?? null,
          unread,
          canSend: otherId ? await this.friends.areFriends(accountId, otherId) : false,
        };
      }),
    );
  }

  private async messageViews(
    accountId: string,
    messages: (Message & { reports: { reporterId: string }[] })[],
  ): Promise<MessageView[]> {
    const senders = [...new Set(messages.map((m) => m.senderId))];
    const players = await this.friends.players(accountId, senders);
    return messages.map((m) => {
      // Şikâyet eden oyuncu mesajı hemen görmez; 3 şikâyette herkesten gizlenir.
      const hidden = m.hiddenAt !== null || m.reports.length > 0;
      return {
        id: m.id,
        senderId: m.senderId,
        senderName: players.get(m.senderId)?.name ?? "",
        body: hidden ? null : m.body,
        hidden,
        mine: m.senderId === accountId,
        reportedByMe: m.reports.length > 0,
        createdAt: m.createdAt.toISOString(),
      };
    });
  }
}

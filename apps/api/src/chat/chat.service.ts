import {
  ConflictException,
  HttpException,
  Inject,
  Injectable,
  Logger,
  NotFoundException,
} from "@nestjs/common";
import {
  GROUP_CHAT_MIN_INVITES,
  MESSAGE_PAGE_SIZE,
  MESSAGES_PER_MINUTE,
  REPORTS_TO_HIDE,
  seasonAt,
} from "@hayattasim/shared";
import { Clock } from "../clock/clock.js";
import type { Conversation, Message } from "../generated/prisma/client.js";
import { Database } from "../infra/infra.module.js";
import { recordAccountQuestEvent } from "../quests/quest-progress.js";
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
  /** Gönderen, okuyanın engellediği oyuncu: grupta mesajı görünmez. */
  fromBlocked: boolean;
  createdAt: string;
}

export interface ConversationView {
  id: string;
  kind: "DIRECT" | "GROUP";
  /** Bire bir sohbetteki diğer oyuncu. */
  other: PlayerView | null;
  /** Grup sohbetinin adı; bire bir sohbette null. */
  name: string | null;
  /** Grubu kuran ve yöneten oyuncu (üye ekler, çıkarır, adı değiştirir); değişmez. */
  ownerId: string | null;
  /** Okuyan grubun yöneticisi mi. */
  isOwner: boolean;
  /** Yönetici ayrıldı, grup dağıldı: mesajlar okunur, yazılamaz. */
  closed: boolean;
  /** Grubun üyeleri (okuyan hariç); bire bir sohbette boş. */
  members: PlayerView[];
  lastMessage: MessageView | null;
  unread: number;
  /** Mesaj gönderilebilir mi: bire bir sohbette yalnızca arkadaşlar yazışır; grupta her üye. */
  canSend: boolean;
}

export type ChatErrorCode =
  | "NOT_FRIENDS"
  | "CANNOT_REPORT_OWN"
  | "NOT_GROUP_OWNER"
  | "GROUP_CLOSED"
  | "GROUP_TOO_SMALL"
  | "MEMBERS_NOT_FRIENDS";

function conflict(code: ChatErrorCode) {
  return new ConflictException({ statusCode: 409, code, message: code });
}

function notFound(code: "CONVERSATION_NOT_FOUND" | "MESSAGE_NOT_FOUND") {
  return new NotFoundException({ statusCode: 404, code, message: code });
}

const MINUTE_MS = 60_000;

/**
 * Bire bir ve grup mesajlaşma (game-rules §10). Bire bir sohbette yalnızca arkadaşlar yazışır; arkadaşlık bitince geçmiş
 * okunur ama yeni mesaj gönderilemez. Mesaj REST ile kaydedilir, sohbetin üyelerine Socket.IO ile
 * iletilir. 3 farklı oyuncunun şikâyet ettiği mesaj herkesten gizlenir (OD-33). Mesajlar her sezon
 * sıfırlanır: yalnızca bu sezon yazılanlar görünür ve okunmamış sayılır (Doruk, T22).
 * Grubu bir oyuncu kendi arkadaşlarıyla kurar ve yönetir (üye ekler, çıkarır, ad değiştirir); gruptaki
 * herkes birbirinin arkadaşıdır, yönetici ayrılınca grup dağılır (Doruk, T23). Eski mesajlarda
 * engellenen oyuncunun mesajı engelleyene görünmez.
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
    const conversation = await this.db.conversation.findUniqueOrThrow({
      where: { id: conversationId },
      include: { members: true },
    });
    const { members } = conversation;
    if (conversation.closedAt) throw conflict("GROUP_CLOSED");
    if (conversation.kind === "DIRECT") {
      const other = members.find((m) => m.accountId !== accountId);
      if (!other || !(await this.friends.areFriends(accountId, other.accountId))) {
        throw conflict("NOT_FRIENDS");
      }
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
      await recordAccountQuestEvent(tx, accountId, { kind: "chatMessage" }, now);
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
          groupName: conversation.name,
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

  /**
   * Grup kurar: yönetici ve en az 2 arkadaşı. Gruptaki herkes birbirinin arkadaşı olmalı; bu
   * yüzden engelleşen oyuncular da aynı grupta olamaz (Doruk, T23). Üst sınır yöneticinin
   * arkadaş yeri kadardır.
   */
  async createGroup(
    accountId: string,
    name: string,
    playerIds: string[],
  ): Promise<ConversationView> {
    const invited = [...new Set(playerIds)].filter((id) => id !== accountId);
    if (invited.length < GROUP_CHAT_MIN_INVITES) throw conflict("GROUP_TOO_SMALL");
    await this.requireFriends(accountId, invited);
    await this.requireMutualFriends(invited, []);
    const now = this.clock.now();
    const conversation = await this.db.conversation.create({
      data: {
        kind: "GROUP",
        name,
        ownerId: accountId,
        createdAt: now,
        members: {
          create: [accountId, ...invited].map((id) => ({ accountId: id, joinedAt: now })),
        },
      },
    });
    return this.conversation(accountId, conversation.id);
  }

  /** Yönetici gruba arkadaşlarını ekler; eklenen, gruptaki herkesin arkadaşı olmalı. */
  async addMembers(
    accountId: string,
    conversationId: string,
    playerIds: string[],
  ): Promise<ConversationView> {
    await this.ownedGroup(accountId, conversationId);
    const invited = [...new Set(playerIds)].filter((id) => id !== accountId);
    await this.requireFriends(accountId, invited);
    const now = this.clock.now();
    await this.db.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT id FROM conversations WHERE id = ${conversationId}::uuid FOR UPDATE`;
      const current = await tx.conversationMember.findMany({ where: { conversationId } });
      const fresh = invited.filter((id) => !current.some((m) => m.accountId === id));
      await this.requireMutualFriends(
        fresh,
        current.map((m) => m.accountId).filter((id) => id !== accountId),
      );
      await tx.conversationMember.createMany({
        data: fresh.map((id) => ({ conversationId, accountId: id, joinedAt: now })),
        skipDuplicates: true,
      });
    });
    return this.conversation(accountId, conversationId);
  }

  /** Yönetici bir üyeyi gruptan çıkarır. */
  async removeMember(accountId: string, conversationId: string, playerId: string): Promise<void> {
    await this.ownedGroup(accountId, conversationId);
    if (playerId === accountId) return this.leave(accountId, conversationId);
    const removed = await this.db.conversationMember.deleteMany({
      where: { conversationId, accountId: playerId },
    });
    if (removed.count === 0) throw notFound("CONVERSATION_NOT_FOUND");
  }

  /**
   * Gruptan ayrılır. Yönetici ayrılırsa grup dağılır: kalanlar eski mesajları okur ama kimse
   * yazamaz (Doruk, T23). Son üye de ayrılınca grup silinir.
   */
  async leave(accountId: string, conversationId: string): Promise<void> {
    const group = await this.group(accountId, conversationId);
    const now = this.clock.now();
    await this.db.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT id FROM conversations WHERE id = ${conversationId}::uuid FOR UPDATE`;
      await tx.conversationMember.delete({
        where: { conversationId_accountId: { conversationId, accountId } },
      });
      const left = await tx.conversationMember.count({ where: { conversationId } });
      if (left === 0) {
        await tx.conversation.delete({ where: { id: conversationId } });
      } else if (group.ownerId === accountId && !group.closedAt) {
        await tx.conversation.update({ where: { id: conversationId }, data: { closedAt: now } });
      }
    });
  }

  /** Yönetici grubun adını değiştirir. */
  async renameGroup(
    accountId: string,
    conversationId: string,
    name: string,
  ): Promise<ConversationView> {
    await this.ownedGroup(accountId, conversationId);
    await this.db.conversation.update({ where: { id: conversationId }, data: { name } });
    return this.conversation(accountId, conversationId);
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

  /** Oyuncunun üyesi olduğu grup; bire bir sohbet ya da üyelik yoksa bulunamadı. */
  private async group(accountId: string, conversationId: string): Promise<Conversation> {
    await this.membership(accountId, conversationId);
    const conversation = await this.db.conversation.findUniqueOrThrow({
      where: { id: conversationId },
    });
    if (conversation.kind !== "GROUP") throw notFound("CONVERSATION_NOT_FOUND");
    return conversation;
  }

  /** Yöneticinin açık grubu: dağılmış grupta değişiklik yapılmaz. */
  private async ownedGroup(accountId: string, conversationId: string): Promise<Conversation> {
    const group = await this.group(accountId, conversationId);
    if (group.ownerId !== accountId) throw conflict("NOT_GROUP_OWNER");
    if (group.closedAt) throw conflict("GROUP_CLOSED");
    return group;
  }

  /** Yeni üyeler birbirinin ve gruptakilerin arkadaşı olmalı (engelleşenler arkadaş değildir). */
  private async requireMutualFriends(fresh: string[], current: string[]): Promise<void> {
    const pairs: [string, string][] = [];
    fresh.forEach((a, i) => {
      for (const b of [...fresh.slice(i + 1), ...current]) pairs.push([a, b]);
    });
    if (pairs.length === 0) return;
    const accepted = await this.db.friendship.count({
      where: { status: "ACCEPTED", pairKey: { in: pairs.map(([a, b]) => pairKey(a, b)) } },
    });
    if (accepted < new Set(pairs.map(([a, b]) => pairKey(a, b))).size) {
      throw conflict("MEMBERS_NOT_FRIENDS");
    }
  }

  /** Gruba yalnızca kendi arkadaşlarını ekleyebilirsin. */
  private async requireFriends(accountId: string, playerIds: string[]): Promise<void> {
    for (const id of playerIds) {
      if (!(await this.friends.areFriends(accountId, id))) throw conflict("NOT_FRIENDS");
    }
  }

  /** Okuyanın engellediği oyuncular. */
  private async blockedBy(accountId: string): Promise<string[]> {
    const rows = await this.db.block.findMany({
      where: { blockerId: accountId },
      select: { blockedId: true },
    });
    return rows.map((r) => r.blockedId);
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
      c.members.map((m) => m.accountId).filter((id) => id !== accountId),
    );
    const players = await this.friends.players(accountId, [...new Set(otherIds)]);
    const blocked = await this.blockedBy(accountId);
    return Promise.all(
      conversations.map(async (c) => {
        const me = c.members.find((m) => m.accountId === accountId);
        const otherId =
          c.kind === "DIRECT" ? c.members.find((m) => m.accountId !== accountId)?.accountId : null;
        const members = c.members
          .filter((m) => m.accountId !== accountId && c.kind === "GROUP")
          .sort((a, b) => a.joinedAt.getTime() - b.joinedAt.getTime())
          .flatMap((m) => players.get(m.accountId) ?? []);
        const unread = await this.db.message.count({
          where: {
            conversationId: c.id,
            senderId: { notIn: [accountId, ...blocked] },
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
          name: c.name,
          ownerId: c.ownerId,
          isOwner: c.ownerId === accountId,
          closed: c.closedAt !== null,
          members,
          lastMessage: last ?? null,
          unread,
          canSend:
            c.kind === "GROUP"
              ? c.closedAt === null
              : otherId
                ? await this.friends.areFriends(accountId, otherId)
                : false,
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
    const blocked = await this.blockedBy(accountId);
    return messages.map((m) => {
      // Şikâyet eden oyuncu mesajı hemen görmez; 3 şikâyette herkesten gizlenir. Engellenen
      // oyuncunun mesajı engelleyene görünmez.
      const fromBlocked = blocked.includes(m.senderId);
      const hidden = m.hiddenAt !== null || m.reports.length > 0 || fromBlocked;
      return {
        id: m.id,
        senderId: m.senderId,
        senderName: players.get(m.senderId)?.name ?? "",
        body: hidden ? null : m.body,
        hidden,
        mine: m.senderId === accountId,
        reportedByMe: m.reports.length > 0,
        fromBlocked,
        createdAt: m.createdAt.toISOString(),
      };
    });
  }
}

import "reflect-metadata";
import type { INestApplication } from "@nestjs/common";
import { Test } from "@nestjs/testing";
import type { ChatMessageEvent } from "@hayattasim/shared";
import { PrismaPg } from "@prisma/adapter-pg";
import request from "supertest";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { Clock, FakeClock } from "../clock/clock.js";
import { loadConfig } from "../config.js";
import { Database } from "../infra/infra.module.js";
import { Notifier } from "../realtime/realtime.js";
import { APP_CONFIG } from "../tokens.js";
import { ChatModule } from "./chat.module.js";

// Bire bir mesajlaşmayı gerçek veritabanıyla dener. DATABASE_URL_TEST yoksa atlanır.
const url = process.env.DATABASE_URL_TEST;

type MessageView = {
  id: string;
  senderId: string;
  senderName: string;
  body: string | null;
  hidden: boolean;
  mine: boolean;
  reportedByMe: boolean;
  fromBlocked: boolean;
};
type ConversationView = {
  id: string;
  other: { name: string } | null;
  name: string | null;
  ownerId: string | null;
  members: { playerId: string; name: string }[];
  lastMessage: MessageView | null;
  unread: number;
  canSend: boolean;
};

describe.skipIf(!url)("bire bir mesajlaşma ve şikâyet (görev 6.2)", () => {
  const db = new Database({ adapter: new PrismaPg({ connectionString: url }) });
  const clock = new FakeClock();
  const sent: { accountIds: readonly string[]; event: ChatMessageEvent }[] = [];
  const notifier = {
    taskFinished: async () => {},
    chatMessage: async (accountIds: readonly string[], event: ChatMessageEvent) => {
      sent.push({ accountIds, event });
    },
    tradeOffer: async () => {},
    groupTaskInvite: async () => {},
    groupTaskUpdate: async () => {},
  };
  let app: INestApplication;
  const http = () => request(app.getHttpServer());

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [
        {
          module: class TestInfraModule {},
          global: true,
          providers: [
            { provide: Database, useValue: db },
            { provide: Clock, useValue: clock },
            {
              provide: APP_CONFIG,
              useValue: loadConfig({
                DATABASE_URL: url,
                REDIS_URL: "redis://unused",
                RATE_LIMIT: "off",
                RARE_TASKS: "off",
              }),
            },
          ],
          exports: [Database, Clock, APP_CONFIG],
        },
        ChatModule,
      ],
    })
      .overrideProvider(Notifier)
      .useValue(notifier)
      .compile();
    app = moduleRef.createNestApplication();
    await app.init();
  });

  beforeEach(async () => {
    clock.set("2026-10-18T10:00:00Z");
    sent.length = 0;
    await db.$executeRaw`TRUNCATE sessions, characters, seasons, accounts, conversations CASCADE`;
  });

  afterAll(async () => {
    await app?.close();
    await db.$disconnect();
  });

  let accounts = 0;
  async function player(name: string): Promise<{ token: string; id: string; email: string }> {
    accounts += 1;
    const email = `ch${accounts}@example.com`;
    const res = await http()
      .post("/auth/register")
      .send({
        firstName: "Gizli",
        lastName: "Soyad",
        email,
        password: "gizli-sifre-123",
        ageConfirmed: true,
      })
      .expect(201);
    const token = res.body.accessToken as string;
    await http()
      .post("/characters")
      .set(auth(token))
      .send({ name, avatarId: "owl", gender: "male", skinTone: "tone3" })
      .expect(201);
    const account = await db.account.findUniqueOrThrow({ where: { email } });
    return { token, id: account.id, email };
  }
  const auth = (token: string) => ({ Authorization: `Bearer ${token}` });
  /** Saat ilerleyince erişim anahtarı (15 dk) dolar: yeniden giriş yapılır. */
  const login = async (email: string) =>
    (await http().post("/auth/login").send({ email, password: "gizli-sifre-123" }).expect(200)).body
      .accessToken as string;
  async function befriend(a: { token: string }, b: { token: string }, bName: string) {
    await http().post("/friends/requests").set(auth(a.token)).send({ name: bName }).expect(200);
    const incoming = (await http().get("/friends").set(auth(b.token)).expect(200)).body.incoming;
    await http().post(`/friends/requests/${incoming[0].id}/accept`).set(auth(b.token)).expect(200);
  }
  const open = (token: string, playerId: string) =>
    http().post("/conversations/direct").set(auth(token)).send({ playerId });
  const send = (token: string, id: string, body: string) =>
    http().post(`/conversations/${id}/messages`).set(auth(token)).send({ body });
  const list = async (token: string) =>
    (await http().get("/conversations").set(auth(token)).expect(200)).body
      .conversations as ConversationView[];
  const messages = async (token: string, id: string, before?: string) =>
    (
      await http()
        .get(`/conversations/${id}/messages`)
        .query(before ? { before } : {})
        .set(auth(token))
        .expect(200)
    ).body as { messages: MessageView[]; hasMore: boolean };
  /** Arkadaş iki oyuncu ve aralarındaki sohbet. */
  async function pair() {
    const ada = await player("Ada");
    const can = await player("Can");
    await befriend(ada, can, "Can");
    const conversation = (await open(ada.token, can.id).expect(200)).body as ConversationView;
    return { ada, can, conversationId: conversation.id };
  }

  it("arkadaşla sohbet açılır, mesaj iki tarafa iletilir, okunmamış sayısı okuyunca sıfırlanır", async () => {
    const { ada, can, conversationId } = await pair();
    // İki taraftan açılış aynı sohbeti verir.
    expect((await open(can.token, ada.id).expect(200)).body.id).toBe(conversationId);

    const res = await send(ada.token, conversationId, "  Selam Can!  ").expect(200);
    expect(res.body).toMatchObject({ body: "Selam Can!", senderName: "Ada", mine: true });
    expect(sent).toHaveLength(1);
    expect([...sent[0]!.accountIds].sort()).toEqual([ada.id, can.id].sort());
    expect(sent[0]!.event).toMatchObject({
      conversationId,
      message: { senderName: "Ada", body: "Selam Can!" },
    });

    let [conversation] = await list(can.token);
    expect(conversation).toMatchObject({
      other: { name: "Ada" },
      unread: 1,
      canSend: true,
      lastMessage: { body: "Selam Can!", mine: false },
    });
    expect((await list(ada.token))[0]?.unread).toBe(0); // kendi mesajı okunmamış sayılmaz
    clock.advance(1000);
    await http().post(`/conversations/${conversationId}/read`).set(auth(can.token)).expect(200);
    [conversation] = await list(can.token);
    expect(conversation?.unread).toBe(0);

    await send(can.token, conversationId, "Selam Ada").expect(200);
    expect((await messages(ada.token, conversationId)).messages.map((m) => m.body)).toEqual([
      "Selam Can!",
      "Selam Ada",
    ]);
  });

  it("arkadaş olmayanla sohbet açılamaz; sohbet üyesi olmayan okuyamaz ve yazamaz", async () => {
    const { ada, conversationId } = await pair();
    const ece = await player("Ece");
    await open(ece.token, ada.id).expect(409, /NOT_FRIENDS/);
    await open(ece.token, ece.id).expect(409, /NOT_FRIENDS/);
    await http()
      .get(`/conversations/${conversationId}/messages`)
      .set(auth(ece.token))
      .expect(404, /CONVERSATION_NOT_FOUND/);
    await send(ece.token, conversationId, "Merhaba").expect(404, /CONVERSATION_NOT_FOUND/);
  });

  it("arkadaşlık bitince geçmiş okunur ama yeni mesaj gönderilemez", async () => {
    const { ada, can, conversationId } = await pair();
    await send(ada.token, conversationId, "Görüşürüz").expect(200);
    const friends = (await http().get("/friends").set(auth(can.token)).expect(200)).body;
    await http()
      .delete(`/friends/${friends.friends[0].friendshipId}`)
      .set(auth(can.token))
      .expect(200);
    await send(ada.token, conversationId, "Hâlâ orada mısın?").expect(409, /NOT_FRIENDS/);
    expect((await list(ada.token))[0]?.canSend).toBe(false);
    expect((await messages(can.token, conversationId)).messages.map((m) => m.body)).toEqual([
      "Görüşürüz",
    ]);
  });

  it("boş ya da 500 karakterden uzun mesaj olmaz; dakikada en fazla 20 mesaj", async () => {
    const { ada, conversationId } = await pair();
    await send(ada.token, conversationId, "   ").expect(400);
    await send(ada.token, conversationId, "a".repeat(501)).expect(400);
    await send(ada.token, conversationId, "a".repeat(500)).expect(200);
    for (let i = 1; i < 20; i++) await send(ada.token, conversationId, `Mesaj ${i}`).expect(200);
    await send(ada.token, conversationId, "Fazla").expect(429, /TOO_MANY_MESSAGES/);
    clock.advance(61_000);
    await send(ada.token, conversationId, "Bir dakika sonra").expect(200);
  });

  it("şikâyet: eden mesajı artık görmez; 3 farklı şikâyette herkesten gizlenir; kendi mesajı olmaz", async () => {
    const { ada, can, conversationId } = await pair();
    const message = (await send(ada.token, conversationId, "Kaba söz").expect(200))
      .body as MessageView;
    await http()
      .post(`/messages/${message.id}/report`)
      .set(auth(ada.token))
      .expect(409, /CANNOT_REPORT_OWN/);

    const res = await http()
      .post(`/messages/${message.id}/report`)
      .set(auth(can.token))
      .expect(200);
    expect(res.body).toMatchObject({ body: null, hidden: true, reportedByMe: true });
    await http().post(`/messages/${message.id}/report`).set(auth(can.token)).expect(200); // ikinci kez sayılmaz
    expect(await db.messageReport.count()).toBe(1);
    expect((await messages(ada.token, conversationId)).messages[0]).toMatchObject({
      body: "Kaba söz",
      hidden: false,
    });

    // Grup sohbetinde (görev 6.3) başka iki oyuncu da şikâyet etmiş olsun: 3. şikâyette gizlenir.
    const others = [await player("Ece"), await player("Fen")];
    await db.messageReport.createMany({
      data: others.map((o) => ({
        messageId: message.id,
        reporterId: o.id,
        createdAt: clock.now(),
      })),
    });
    await db.messageReport.deleteMany({ where: { reporterId: can.id } });
    await http().post(`/messages/${message.id}/report`).set(auth(can.token)).expect(200);
    expect((await messages(ada.token, conversationId)).messages[0]).toMatchObject({
      body: null,
      hidden: true,
      reportedByMe: false,
    });
  });

  it("mesajlar 10'ar sayfa: en yeniler önce gelir, `before` ile daha eskiler", async () => {
    const { ada, conversationId } = await pair();
    const start = clock.now().getTime();
    await db.message.createMany({
      data: Array.from({ length: 15 }, (_, i) => ({
        conversationId,
        senderId: ada.id,
        body: `m${i}`,
        createdAt: new Date(start + i * 1000),
      })),
    });
    const first = await messages(ada.token, conversationId);
    expect(first.messages).toHaveLength(10);
    expect(first.messages[0]?.body).toBe("m5");
    expect(first.messages[9]?.body).toBe("m14");
    expect(first.hasMore).toBe(true);
    const older = await messages(ada.token, conversationId, first.messages[0]?.id);
    expect(older.messages.map((m) => m.body)).toEqual(["m0", "m1", "m2", "m3", "m4"]);
    expect(older.hasMore).toBe(false);
  });

  it("mesajlar sezonda sıfırlanır: yeni sezonda eski mesajlar görünmez ve okunmamış sayılmaz", async () => {
    const { ada, can, conversationId } = await pair();
    await send(ada.token, conversationId, "Ekim mesajı").expect(200);
    clock.set("2026-11-02T10:00:00Z"); // yeni sezon
    ada.token = await login(ada.email);
    can.token = await login(can.email);
    let [conversation] = await list(can.token);
    expect(conversation).toMatchObject({ unread: 0, lastMessage: null });
    expect(await messages(can.token, conversationId)).toEqual({ messages: [], hasMore: false });

    await send(can.token, conversationId, "Kasım mesajı").expect(200);
    [conversation] = await list(ada.token);
    expect(conversation).toMatchObject({ unread: 1, lastMessage: { body: "Kasım mesajı" } });
    expect((await messages(ada.token, conversationId)).messages.map((m) => m.body)).toEqual([
      "Kasım mesajı",
    ]);
  });

  /** Ada, Can ve Ece birbirinin arkadaşı; grubu Ada kurar. */
  async function trio() {
    const ada = await player("Ada");
    const can = await player("Can");
    const ece = await player("Ece");
    await befriend(ada, can, "Can");
    await befriend(ada, ece, "Ece");
    await befriend(can, ece, "Ece");
    const res = await http()
      .post("/conversations/groups")
      .set(auth(ada.token))
      .send({ name: "  Kankalar ", playerIds: [can.id, ece.id] })
      .expect(200);
    return { ada, can, ece, groupId: (res.body as ConversationView).id };
  }
  const createGroup = (token: string, playerIds: string[]) =>
    http().post("/conversations/groups").set(auth(token)).send({ name: "Kankalar", playerIds });
  const members = (token: string, id: string, playerIds: string[]) =>
    http().post(`/conversations/${id}/members`).set(auth(token)).send({ playerIds });
  const removeMember = (token: string, id: string, playerId: string) =>
    http().delete(`/conversations/${id}/members/${playerId}`).set(auth(token));
  const leave = (token: string, id: string) =>
    http().post(`/conversations/${id}/leave`).set(auth(token));
  const friendshipWith = async (token: string, name: string) =>
    (
      (await http().get("/friends").set(auth(token)).expect(200)).body.friends as {
        friendshipId: string;
        name: string;
      }[]
    ).find((f) => f.name === name)!.friendshipId;

  it("grup: arkadaşlarla kurulur, mesaj tüm üyelere gider, yazanın adı görünür", async () => {
    const { ada, can, ece, groupId } = await trio();
    const [group] = await list(can.token);
    expect(group).toMatchObject({
      name: "Kankalar",
      ownerId: ada.id,
      isOwner: false,
      closed: false,
      canSend: true,
      other: null,
    });
    expect(group?.members.map((m) => m.name)).toEqual(["Ada", "Ece"]);

    await send(ece.token, groupId, "Selam grup").expect(200);
    expect([...sent[0]!.accountIds].sort()).toEqual([ada.id, can.id, ece.id].sort());
    expect(sent[0]!.event).toMatchObject({ groupName: "Kankalar", message: { senderName: "Ece" } });
    expect((await list(can.token))[0]).toMatchObject({
      unread: 1,
      lastMessage: { body: "Selam grup" },
    });
  });

  it("grup kuralları: en az 2 arkadaş, yalnızca yöneticinin arkadaşları, herkes birbirinin arkadaşı", async () => {
    const ada = await player("Ada");
    const can = await player("Can");
    const ece = await player("Ece");
    await befriend(ada, can, "Can");
    await createGroup(ada.token, [can.id]).expect(409, /GROUP_TOO_SMALL/);
    await createGroup(ada.token, [can.id, ada.id]).expect(409, /GROUP_TOO_SMALL/);
    await createGroup(ada.token, [can.id, ece.id]).expect(409, /NOT_FRIENDS/);
    await http()
      .post("/conversations/groups")
      .set(auth(ada.token))
      .send({ name: "AB", playerIds: [can.id, ece.id] })
      .expect(400);
    // Ece, Ada'nın arkadaşı ama Can'ın değil: aynı grupta olamazlar.
    await befriend(ada, ece, "Ece");
    await createGroup(ada.token, [can.id, ece.id]).expect(409, /MEMBERS_NOT_FRIENDS/);
    await befriend(can, ece, "Ece");
    const groupId = (await createGroup(ada.token, [can.id, ece.id]).expect(200)).body.id as string;

    // Yalnızca yönetici ekler; eklenen herkesin arkadaşı olmalı.
    const fen = await player("Fen");
    await befriend(ada, fen, "Fen");
    await members(can.token, groupId, [fen.id]).expect(409, /NOT_GROUP_OWNER/);
    await members(ada.token, groupId, [fen.id]).expect(409, /MEMBERS_NOT_FRIENDS/);
    await befriend(can, fen, "Fen");
    await befriend(ece, fen, "Fen");
    await members(ada.token, groupId, [fen.id]).expect(200);
    expect(await db.conversationMember.count({ where: { conversationId: groupId } })).toBe(4);
  });

  it("yönetim: çıkarma ve ad değiştirme yöneticinin; yönetici ayrılınca grup dağılır", async () => {
    const { ada, can, ece, groupId } = await trio();
    await removeMember(can.token, groupId, ece.id).expect(409, /NOT_GROUP_OWNER/);
    await http()
      .patch(`/conversations/${groupId}`)
      .set(auth(can.token))
      .send({ name: "Bizim Grup" })
      .expect(409, /NOT_GROUP_OWNER/);
    const renamed = await http()
      .patch(`/conversations/${groupId}`)
      .set(auth(ada.token))
      .send({ name: "Bizim Grup" })
      .expect(200);
    expect(renamed.body.name).toBe("Bizim Grup");

    await send(ada.token, groupId, "Hoş geldiniz").expect(200);
    await removeMember(ada.token, groupId, ece.id).expect(200);
    await http()
      .get(`/conversations/${groupId}/messages`)
      .set(auth(ece.token))
      .expect(404, /CONVERSATION_NOT_FOUND/);

    // Üye ayrılması grubu kapatmaz; yöneticinin ayrılması kapatır.
    await leave(ada.token, groupId).expect(200);
    expect((await list(can.token))[0]).toMatchObject({
      ownerId: ada.id,
      closed: true,
      canSend: false,
    });
    await send(can.token, groupId, "Kimse yok mu?").expect(409, /GROUP_CLOSED/);
    expect((await messages(can.token, groupId)).messages.map((m) => m.body)).toEqual([
      "Hoş geldiniz",
    ]);
    await leave(can.token, groupId).expect(200); // son üye: grup silinir
    expect(await db.conversation.count({ where: { id: groupId } })).toBe(0);
  });

  it("arkadaşlık biten ya da engelleşen iki oyuncu aynı grupta kalmaz", async () => {
    const { ada, can, ece } = await trio();
    // Can, Ece'yi arkadaşlıktan çıkarır: bitiren Can gruptan çıkar.
    await http()
      .delete(`/friends/${await friendshipWith(can.token, "Ece")}`)
      .set(auth(can.token))
      .expect(200);
    expect((await list(ada.token))[0]?.members.map((m) => m.name)).toEqual(["Ece"]);

    // Yönetici Ada, Ece'yi engeller: yönetici kalır, Ece çıkar.
    await http().post("/blocks").set(auth(ada.token)).send({ playerId: ece.id }).expect(200);
    expect((await list(ada.token))[0]?.members).toEqual([]);
    expect(await list(ece.token)).toEqual([]);
    expect(await list(can.token)).toEqual([]);
  });
});

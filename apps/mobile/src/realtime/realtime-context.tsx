import {
  accessoryById,
  CHAT_MESSAGE,
  type ChatMessageEvent,
  GROUP_TASK_INVITE,
  type GroupTaskInviteEvent,
  GROUP_TASK_UPDATE,
  type GroupTaskUpdateEvent,
  TASK_FINISHED,
  type TaskFinishedEvent,
  TRADE_OFFER,
  type TradeOfferEvent,
} from "@hayattasim/shared";
import { useRouter } from "expo-router";
import { createContext, type ReactNode, useContext, useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { io, type Socket } from "socket.io-client";

import { AccessoryDetails } from "@/accessories/accessory-info";
import { API_URL, authClient, useAuth } from "@/auth/auth-context";
import { celebrateTask } from "@/effects/screen-flash";
import { Dialog } from "@/ui/dialog";
import { Button } from "@/ui/form";

type Listener = (event: TaskFinishedEvent) => void;
type ChatListener = (event: ChatMessageEvent) => void;
type TradeListener = (event: TradeOfferEvent) => void;
type GroupTaskListener = () => void;

interface Realtime {
  tasks: Set<Listener>;
  chat: Set<ChatListener>;
  trades: Set<TradeListener>;
  /** Grup taskı daveti, başlaması ya da iptali. */
  groupTasks: Set<GroupTaskListener>;
  /** Açık sohbet ekranı; o sohbetin mesajları için kart çıkmaz. */
  activeConversation: { current: string | null };
  /** Bir görev bitince üstte kart çıkarır (görevler sağlayıcısı çağırır). */
  showQuest(event: QuestNoticeEvent): void;
  /** Yeni arkadaşlık isteği kartı (arkadaş sağlayıcısı çağırır). */
  showFriendRequest(name: string): void;
  /** Kazanılan aksesuarın pop-up'ı (task düşmesi ya da birleştirme). */
  showAccessory(id: string, kind: "found" | "merged"): void;
}

/** Biten görevin kartı: dönemi ve başlığı. */
export interface QuestNoticeEvent {
  period: "daily" | "weekly" | "seasonal";
  title: { tr: string; en: string };
}

type NoticeState =
  | { kind: "task"; event: TaskFinishedEvent }
  | { kind: "chat"; event: ChatMessageEvent }
  | { kind: "trade"; event: TradeOfferEvent }
  | { kind: "groupInvite"; event: GroupTaskInviteEvent }
  | { kind: "groupUpdate"; event: GroupTaskUpdateEvent }
  | { kind: "quest"; event: QuestNoticeEvent }
  | { kind: "friendRequest"; name: string };

/** Bildirim kartı ekranda bu kadar kalır (dokununca hemen kapanır). */
const NOTICE_MS = 6000;

const RealtimeContext = createContext<Realtime | null>(null);

/**
 * Uygulama içi anlık bildirimler (architecture §8): giriş yapan oyuncu Socket.IO ile bağlanır.
 * Task bitince, mesaj ya da takas teklifi gelince ekranın üstünde kısa bir kart çıkar; dinleyen ekranlar (ör. task
 * slotları, sohbet) yenilenir. Açık sohbetin kendi mesajları ve oyuncunun kendi mesajları kart çıkarmaz.
 * Bağlantı belirtecin süresi dolduğu için reddedilirse belirteç yenilenip yeniden bağlanılır.
 */
export function RealtimeProvider({ children }: { children: ReactNode }) {
  const { state } = useAuth();
  const realtime = useRef<Realtime>({
    tasks: new Set(),
    chat: new Set(),
    trades: new Set(),
    groupTasks: new Set(),
    activeConversation: { current: null },
    showQuest: () => {},
    showFriendRequest: () => {},
    showAccessory: () => {},
  }).current;
  const [notice, setNotice] = useState<NoticeState | null>(null);
  const [reward, setReward] = useState<{ id: string; kind: "found" | "merged" } | null>(null);
  realtime.showAccessory = (id, kind) => setReward({ id, kind });
  realtime.showQuest = (event) => setNotice({ kind: "quest", event });
  realtime.showFriendRequest = (name) => setNotice({ kind: "friendRequest", name });
  const accountId = state.status === "signedIn" ? state.account.id : null;
  const signedIn = state.status === "signedIn";

  useEffect(() => {
    if (!signedIn) return;
    const socket: Socket = io(API_URL, {
      transports: ["websocket"],
      auth: (cb) => cb({ token: authClient.currentAccessToken() }),
    });
    socket.on("connect_error", (err) => {
      if (err.message !== "UNAUTHORIZED") return; // ağ hatasında socket.io kendisi yeniden dener
      void authClient.refreshAccess().then((ok) => ok && socket.connect());
    });
    socket.on(TASK_FINISHED, (event: TaskFinishedEvent) => {
      celebrateTask(event.status === "SUCCEEDED");
      setNotice({ kind: "task", event });
      // Task aksesuar bulduysa ekrana pop-up çıkar (Doruk, 2026-10-30).
      if (event.accessory) setReward({ id: event.accessory, kind: "found" });
      for (const listener of realtime.tasks) listener(event);
    });
    socket.on(CHAT_MESSAGE, (event: ChatMessageEvent) => {
      const own = event.message.senderId === accountId;
      if (!own && realtime.activeConversation.current !== event.conversationId) {
        setNotice({ kind: "chat", event });
      }
      for (const listener of realtime.chat) listener(event);
    });
    socket.on(TRADE_OFFER, (event: TradeOfferEvent) => {
      setNotice({ kind: "trade", event });
      for (const listener of realtime.trades) listener(event);
    });
    socket.on(GROUP_TASK_INVITE, (event: GroupTaskInviteEvent) => {
      setNotice({ kind: "groupInvite", event });
      for (const listener of realtime.groupTasks) listener();
    });
    socket.on(GROUP_TASK_UPDATE, (event: GroupTaskUpdateEvent) => {
      setNotice({ kind: "groupUpdate", event });
      for (const listener of realtime.groupTasks) listener();
    });
    return () => {
      socket.disconnect();
    };
  }, [signedIn, accountId, realtime]);

  useEffect(() => {
    if (!notice) return;
    const id = setTimeout(() => setNotice(null), NOTICE_MS);
    return () => clearTimeout(id);
  }, [notice]);

  return (
    <RealtimeContext.Provider value={realtime}>
      <View style={styles.root}>
        {children}
        {notice?.kind === "task" ? (
          <Notice event={notice.event} onClose={() => setNotice(null)} />
        ) : notice?.kind === "chat" ? (
          <ChatNotice event={notice.event} onClose={() => setNotice(null)} />
        ) : notice?.kind === "trade" ? (
          <TradeNotice event={notice.event} onClose={() => setNotice(null)} />
        ) : notice?.kind === "groupInvite" ? (
          <GroupInviteNotice event={notice.event} onClose={() => setNotice(null)} />
        ) : notice?.kind === "groupUpdate" ? (
          <GroupUpdateNotice event={notice.event} onClose={() => setNotice(null)} />
        ) : notice?.kind === "friendRequest" ? (
          <FriendRequestNotice name={notice.name} onClose={() => setNotice(null)} />
        ) : notice?.kind === "quest" ? (
          <QuestNotice event={notice.event} onClose={() => setNotice(null)} />
        ) : null}
        <AccessoryRewardDialog reward={reward} onClose={() => setReward(null)} />
      </View>
    </RealtimeContext.Provider>
  );
}

/** Aksesuar kazanma pop-up'ını açar (birleştirme sonucu gibi sunucu olayı olmayan durumlar için). */
export function useShowAccessory(): (id: string, kind: "found" | "merged") => void {
  const realtime = useContext(RealtimeContext);
  return (id, kind) => realtime?.showAccessory(id, kind);
}

/** Task bitince çağrılır (ör. slotları yenilemek için). */
export function useTaskFinished(listener: Listener): void {
  const realtime = useContext(RealtimeContext);
  const latest = useRef(listener);
  latest.current = listener;
  useEffect(() => {
    if (!realtime) return;
    const call: Listener = (event) => latest.current(event);
    realtime.tasks.add(call);
    return () => {
      realtime.tasks.delete(call);
    };
  }, [realtime]);
}

/** Yeni mesaj gelince çağrılır (oyuncunun kendi gönderdikleri dahil, diğer cihazlar için). */
export function useChatMessage(listener: ChatListener): void {
  const realtime = useContext(RealtimeContext);
  const latest = useRef(listener);
  latest.current = listener;
  useEffect(() => {
    if (!realtime) return;
    const call: ChatListener = (event) => latest.current(event);
    realtime.chat.add(call);
    return () => {
      realtime.chat.delete(call);
    };
  }, [realtime]);
}

/** Takas teklifi gelince çağrılır (ör. takas sayfasını yenilemek için). */
export function useTradeOffer(listener: TradeListener): void {
  const realtime = useContext(RealtimeContext);
  const latest = useRef(listener);
  latest.current = listener;
  useEffect(() => {
    if (!realtime) return;
    const call: TradeListener = (event) => latest.current(event);
    realtime.trades.add(call);
    return () => {
      realtime.trades.delete(call);
    };
  }, [realtime]);
}

/** Grup taskı daveti gelince, grup taskı başlayınca ya da iptal olunca çağrılır (ekranı yenilemek için). */
export function useGroupTaskEvents(listener: GroupTaskListener): void {
  const realtime = useContext(RealtimeContext);
  const latest = useRef(listener);
  latest.current = listener;
  useEffect(() => {
    if (!realtime) return;
    const call: GroupTaskListener = () => latest.current();
    realtime.groupTasks.add(call);
    return () => {
      realtime.groupTasks.delete(call);
    };
  }, [realtime]);
}

/** Görev bitti kartını çıkaran işlev (bağlam yoksa hiçbir şey yapmaz). */
export function useShowQuestNotice(): (event: QuestNoticeEvent) => void {
  const realtime = useContext(RealtimeContext);
  return (event) => realtime?.showQuest(event);
}

/** Yeni arkadaşlık isteği kartını çıkaran işlev. */
export function useShowFriendRequestNotice(): (name: string) => void {
  const realtime = useContext(RealtimeContext);
  return (name) => realtime?.showFriendRequest(name);
}

/** Sohbet ekranı açıkken o sohbetin mesajları için kart çıkmaz. */
export function useActiveConversation(conversationId: string | null): void {
  const realtime = useContext(RealtimeContext);
  useEffect(() => {
    if (!realtime || !conversationId) return;
    realtime.activeConversation.current = conversationId;
    return () => {
      if (realtime.activeConversation.current === conversationId) {
        realtime.activeConversation.current = null;
      }
    };
  }, [realtime, conversationId]);
}

/** Kazanılan aksesuar: adı, nadirliği, özellik rengi ve bonusu; "envantere eklendi" der. */
function AccessoryRewardDialog({
  reward,
  onClose,
}: {
  reward: { id: string; kind: "found" | "merged" } | null;
  onClose(): void;
}) {
  const { t } = useTranslation();
  const router = useRouter();
  const def = reward ? accessoryById(reward.id) : undefined;
  return (
    <Dialog
      visible={reward !== null && def !== undefined}
      testID="accessory-reward"
      title={reward?.kind === "merged" ? t("accessories.mergedTitle") : t("accessories.foundTitle")}
      onClose={onClose}
    >
      {def ? <AccessoryDetails def={def} /> : null}
      <Text testID="accessory-reward-added" style={styles.noticeBody}>
        {t("accessories.addedToInventory")}
      </Text>
      <Button
        testID="accessory-reward-inventory"
        title={t("accessories.goInventory")}
        onPress={() => {
          onClose();
          router.navigate("/profile");
        }}
      />
      <Button
        testID="accessory-reward-ok"
        title={t("accessories.ok")}
        variant="secondary"
        onPress={onClose}
      />
    </Dialog>
  );
}

function ChatNotice({ event, onClose }: { event: ChatMessageEvent; onClose(): void }) {
  const { t } = useTranslation();
  const router = useRouter();
  return (
    <Pressable
      testID="chat-notice"
      accessibilityRole="alert"
      accessibilityLiveRegion="polite"
      onPress={() => {
        onClose();
        router.push(`/chat/${event.conversationId}`);
      }}
      style={[styles.notice, styles.chat]}
    >
      <Text style={styles.noticeTitle}>
        {event.groupName
          ? t("notices.groupMessage", { name: event.message.senderName, group: event.groupName })
          : t("notices.chatMessage", { name: event.message.senderName })}
      </Text>
      <Text style={styles.noticeBody} numberOfLines={2}>
        {event.message.body}
      </Text>
    </Pressable>
  );
}

function FriendRequestNotice({ name, onClose }: { name: string; onClose(): void }) {
  const { t } = useTranslation();
  const router = useRouter();
  return (
    <Pressable
      testID="friend-request-notice"
      accessibilityRole="alert"
      accessibilityLiveRegion="polite"
      onPress={() => {
        onClose();
        router.navigate({
          pathname: "/messages",
          params: { segment: "friends", view: "requests", n: String(Date.now()) },
        });
      }}
      style={[styles.notice, styles.chat]}
    >
      <Text style={styles.noticeTitle}>{t("notices.friendRequest", { name })}</Text>
      <Text style={styles.noticeBody}>{t("notices.friendRequestOpen")}</Text>
    </Pressable>
  );
}

function QuestNotice({ event, onClose }: { event: QuestNoticeEvent; onClose(): void }) {
  const { t, i18n } = useTranslation();
  const router = useRouter();
  const title = i18n.language === "en" ? event.title.en : event.title.tr;
  return (
    <Pressable
      testID="quest-notice"
      accessibilityRole="alert"
      accessibilityLiveRegion="polite"
      onPress={() => {
        onClose();
        router.navigate({
          pathname: "/news",
          params: { segment: "quests", n: String(Date.now()) },
        });
      }}
      style={[styles.notice, styles.success]}
    >
      <Text style={styles.noticeTitle}>{t(`notices.quest.${event.period}`)}</Text>
      <Text style={styles.noticeBody}>
        {title} · {t("notices.quest.open")}
      </Text>
    </Pressable>
  );
}

function TradeNotice({ event, onClose }: { event: TradeOfferEvent; onClose(): void }) {
  const { t } = useTranslation();
  const router = useRouter();
  return (
    <Pressable
      testID="trade-notice"
      accessibilityRole="alert"
      accessibilityLiveRegion="polite"
      onPress={() => {
        onClose();
        router.navigate({
          pathname: "/messages",
          params: { segment: "trades", n: String(Date.now()) },
        });
      }}
      style={[styles.notice, styles.trade]}
    >
      <Text style={styles.noticeTitle}>{t("notices.tradeOffer", { name: event.fromName })}</Text>
      <Text style={styles.noticeBody}>{t("notices.tradeOpen")}</Text>
    </Pressable>
  );
}

function GroupInviteNotice({ event, onClose }: { event: GroupTaskInviteEvent; onClose(): void }) {
  const { t, i18n } = useTranslation();
  const router = useRouter();
  const title = i18n.language === "en" ? event.title.en : event.title.tr;
  return (
    <Pressable
      testID="group-invite-notice"
      accessibilityRole="alert"
      accessibilityLiveRegion="polite"
      onPress={() => {
        onClose();
        router.push("/group-task");
      }}
      style={[styles.notice, styles.group]}
    >
      <Text style={styles.noticeTitle}>
        {t("notices.groupTaskInvite", { name: event.fromName })}
      </Text>
      <Text style={styles.noticeBody}>
        {title} · {t("notices.groupTaskOpen")}
      </Text>
    </Pressable>
  );
}

function GroupUpdateNotice({ event, onClose }: { event: GroupTaskUpdateEvent; onClose(): void }) {
  const { t, i18n } = useTranslation();
  const router = useRouter();
  const title = i18n.language === "en" ? event.title.en : event.title.tr;
  const started = event.status === "STARTED";
  return (
    <Pressable
      testID="group-update-notice"
      accessibilityRole="alert"
      accessibilityLiveRegion="polite"
      onPress={() => {
        onClose();
        router.navigate("/");
      }}
      style={[styles.notice, started ? styles.group : styles.failure]}
    >
      <Text style={styles.noticeTitle}>
        {started
          ? t("notices.groupTaskStarted", { title })
          : t("notices.groupTaskCancelled", { title, name: event.byName ?? "" })}
      </Text>
    </Pressable>
  );
}

function Notice({ event, onClose }: { event: TaskFinishedEvent; onClose(): void }) {
  const { t, i18n } = useTranslation();
  const router = useRouter();
  const succeeded = event.status === "SUCCEEDED";
  const title = i18n.language === "en" ? event.title.en : event.title.tr;
  const found = event.accessory ? accessoryById(event.accessory) : undefined;
  return (
    <Pressable
      testID="notice"
      accessibilityRole="alert"
      accessibilityLiveRegion="polite"
      onPress={() => {
        onClose();
        router.navigate("/");
      }}
      style={[styles.notice, succeeded ? styles.success : styles.failure]}
    >
      <Text style={styles.noticeTitle}>
        {t(succeeded ? "notices.taskSucceeded" : "notices.taskFailed", { title })}
      </Text>
      <Text style={styles.noticeBody}>{t("notices.collect")}</Text>
      {found ? (
        <Text testID="notice-accessory" style={styles.noticeBody}>
          {t("notices.accessoryFound", { name: found.name[i18n.language === "en" ? "en" : "tr"] })}
        </Text>
      ) : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  notice: {
    position: "absolute",
    top: 12,
    left: 16,
    right: 16,
    maxWidth: 520,
    alignSelf: "center",
    marginHorizontal: "auto",
    gap: 4,
    padding: 14,
    borderRadius: 14,
    borderWidth: 2,
    shadowColor: "#000000",
    shadowOpacity: 0.15,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 4 },
    elevation: 6,
  },
  success: { backgroundColor: "#e5f6ea", borderColor: "#2f9e57" },
  failure: { backgroundColor: "#fdeaea", borderColor: "#e5484d" },
  chat: { backgroundColor: "#eaf2fe", borderColor: "#3e63dd" },
  trade: { backgroundColor: "#fff8e6", borderColor: "#f0c45a" },
  group: { backgroundColor: "#f3e8dc", borderColor: "#8b5a2b" },
  noticeTitle: { fontSize: 16, fontWeight: "700", color: "#11181c" },
  noticeBody: { fontSize: 14, color: "#3c3f45" },
});

import { TASK_FINISHED, type TaskFinishedEvent } from "@hayattasim/shared";
import { createContext, type ReactNode, useContext, useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { io, type Socket } from "socket.io-client";

import { API_URL, authClient, useAuth } from "@/auth/auth-context";

type Listener = (event: TaskFinishedEvent) => void;

/** Bildirim kartı ekranda bu kadar kalır (dokununca hemen kapanır). */
const NOTICE_MS = 6000;

const RealtimeContext = createContext<Set<Listener> | null>(null);

/**
 * Uygulama içi anlık bildirimler (architecture §8): giriş yapan oyuncu Socket.IO ile bağlanır.
 * Task bitince ekranın üstünde kısa bir kart çıkar; dinleyen ekranlar (ör. task slotları) yenilenir.
 * Bağlantı belirtecin süresi dolduğu için reddedilirse belirteç yenilenip yeniden bağlanılır.
 */
export function RealtimeProvider({ children }: { children: ReactNode }) {
  const { state } = useAuth();
  const listeners = useRef(new Set<Listener>()).current;
  const [notice, setNotice] = useState<TaskFinishedEvent | null>(null);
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
      setNotice(event);
      for (const listener of listeners) listener(event);
    });
    return () => {
      socket.disconnect();
    };
  }, [signedIn, listeners]);

  useEffect(() => {
    if (!notice) return;
    const id = setTimeout(() => setNotice(null), NOTICE_MS);
    return () => clearTimeout(id);
  }, [notice]);

  return (
    <RealtimeContext.Provider value={listeners}>
      <View style={styles.root}>
        {children}
        {notice ? <Notice event={notice} onClose={() => setNotice(null)} /> : null}
      </View>
    </RealtimeContext.Provider>
  );
}

/** Task bitince çağrılır (ör. slotları yenilemek için). */
export function useTaskFinished(listener: Listener): void {
  const listeners = useContext(RealtimeContext);
  const latest = useRef(listener);
  latest.current = listener;
  useEffect(() => {
    if (!listeners) return;
    const call: Listener = (event) => latest.current(event);
    listeners.add(call);
    return () => {
      listeners.delete(call);
    };
  }, [listeners]);
}

function Notice({ event, onClose }: { event: TaskFinishedEvent; onClose(): void }) {
  const { t, i18n } = useTranslation();
  const succeeded = event.status === "SUCCEEDED";
  const title = i18n.language === "en" ? event.title.en : event.title.tr;
  return (
    <Pressable
      testID="notice"
      accessibilityRole="alert"
      onPress={onClose}
      style={[styles.notice, succeeded ? styles.success : styles.failure]}
    >
      <Text style={styles.noticeTitle}>
        {t(succeeded ? "notices.taskSucceeded" : "notices.taskFailed", { title })}
      </Text>
      <Text style={styles.noticeBody}>{t("notices.collect")}</Text>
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
  noticeTitle: { fontSize: 16, fontWeight: "700", color: "#11181c" },
  noticeBody: { fontSize: 14, color: "#3c3f45" },
});

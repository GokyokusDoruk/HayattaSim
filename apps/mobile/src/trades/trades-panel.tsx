import { TRADABLE_KINDS, type TradableKind } from "@hayattasim/shared";
import { useFocusEffect, useRouter } from "expo-router";
import { useCallback, useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { ScrollView, StyleSheet, Text, View } from "react-native";

import { authClient } from "@/auth/auth-context";
import { Screen } from "@/layout/screen";
import { useTradeOffer } from "@/realtime/realtime-context";
import { fetchFriends, type FriendPlayer } from "@/social/friends-client";
import { Chips } from "@/ui/chips";
import { Dialog } from "@/ui/dialog";
import { Button, FormError, TextField } from "@/ui/form";

import { parseTradeAmount, receivedFor } from "./trade-model";
import {
  acceptTrade,
  cancelTrade,
  counterTrade,
  declineTrade,
  fetchTrades,
  proposeTrade,
  type Trade,
  type TradeErrorKey,
  tradeErrorKey,
  type TradesOverview,
} from "./trades-client";

/**
 * Takas sekmesi (game-rules §10, OD-16; Doruk 2026-10-20): üstte kural notu (%25 vergi örneği,
 * günde 1 takas), bugünkü takas, gelen teklifler (kabul / ret / karşı teklif), gönderilen teklif
 * (geri al) ve "Yeni teklif" düğmesi. Teklif sayfanın ortasında açılan pencerede hazırlanır:
 * solda verdiğin, sağda istediğin; karşıya ulaşacak miktarlar ve %25 vergi yazdıkça gösterilir.
 * `to` ve `open` ile açılınca (arkadaş profilindeki "Takas") pencere o arkadaşla hazır gelir.
 */
export function TradesPanel({ to, open }: { to?: string | undefined; open?: string | undefined }) {
  const { t } = useTranslation();
  const router = useRouter();
  const [trades, setTrades] = useState<TradesOverview | null>(null);
  const [friends, setFriends] = useState<FriendPlayer[]>([]);
  const [error, setError] = useState<TradeErrorKey | null>(null);
  const [busy, setBusy] = useState(false);
  const [partner, setPartner] = useState<string | null>(to ?? null);
  /** Açık teklif penceresi: yeni teklif ya da gelen teklife karşı teklif. */
  const [compose, setCompose] = useState<{ counter: Trade | null } | null>(null);
  const [giveKind, setGiveKind] = useState<TradableKind>("physical");
  const [wantKind, setWantKind] = useState<TradableKind>("mental");
  const [giveText, setGiveText] = useState("");
  const [wantText, setWantText] = useState("");

  const load = useCallback(async (keepError = false) => {
    try {
      const [overview, f] = await Promise.all([fetchTrades(authClient), fetchFriends(authClient)]);
      setTrades(overview);
      setFriends(f.friends.filter((p) => p.activeThisSeason));
      if (!keepError) setError(null);
    } catch (err) {
      setError(tradeErrorKey(err));
    }
  }, []);

  // Arkadaş profilinden gelince pencere o arkadaşla açılır (`open` her basışta değişir).
  useEffect(() => {
    if (!to || !open) return;
    setPartner(to);
    setError(null);
    setCompose({ counter: null });
    // Parametreler temizlenir: sayfa yenilenince ya da sekmeye dönünce pencere yeniden açılmaz.
    router.setParams({ to: undefined, open: undefined });
  }, [to, open, router]);

  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load]),
  );
  // Teklif gelince sayfa yenilenir.
  useTradeOffer(() => void load(true));

  const run = async (call: () => Promise<TradesOverview>, after?: () => void) => {
    setBusy(true);
    setError(null);
    try {
      setTrades(await call());
      after?.();
    } catch (err) {
      setError(tradeErrorKey(err));
      void load(true);
    } finally {
      setBusy(false);
    }
  };

  const errorText = error ? <FormError>{t(`trades.errors.${error}`)}</FormError> : null;
  if (!trades) return <Screen>{errorText}</Screen>;

  const side = (kind: TradableKind, amount: number) =>
    t("trades.side", { amount, kind: t(`categories.${kind}`) });
  const chosen = friends.find((f) => f.playerId === partner) ?? null;
  const giveGets = receivedFor(giveText, trades.taxFree);
  const wantGets = receivedFor(wantText);
  const counter = compose?.counter ?? null;
  const partnerName = counter ? counter.player.name : (chosen?.name ?? "");

  const openNew = () => {
    setError(null);
    setCompose({ counter: null });
  };
  /** Karşı teklif: değerler tersine çevrilmiş gelir; sen verdiği/istediğini değiştirebilirsin. */
  const openCounter = (offer: Trade) => {
    setError(null);
    setGiveKind(offer.want.kind);
    setGiveText(String(offer.want.amount));
    setWantKind(offer.give.kind);
    setWantText(String(offer.give.amount));
    setCompose({ counter: offer });
  };
  const closeCompose = () => {
    setCompose(null);
    setGiveText("");
    setWantText("");
  };

  const send = () => {
    const giveAmount = parseTradeAmount(giveText);
    const wantAmount = parseTradeAmount(wantText);
    if ((!counter && !partner) || giveAmount === null || wantAmount === null) {
      setError("VALIDATION_FAILED");
      return;
    }
    if (counter) {
      void run(
        () => counterTrade(authClient, counter.id, { giveKind, giveAmount, wantKind, wantAmount }),
        closeCompose,
      );
      return;
    }
    if (partner && trades?.friendsTradedToday.includes(partner)) {
      setError("TRADE_DAILY_LIMIT_OTHER");
      return;
    }
    if (giveKind === wantKind) {
      setError("TRADE_SAME_KIND");
      return;
    }
    void run(
      () =>
        proposeTrade(authClient, {
          playerId: partner as string,
          giveKind,
          giveAmount,
          wantKind,
          wantAmount,
        }),
      closeCompose,
    );
  };

  return (
    <Screen>
      <View testID="trade-rule" style={[styles.card, styles.note]}>
        <Text style={styles.body}>{t("trades.rule")}</Text>
        <Text testID="trade-remaining" style={styles.strong}>
          {trades.remainingToday > 0
            ? t("trades.remaining", { count: trades.remainingToday })
            : t("trades.noneLeft")}
        </Text>
      </View>

      {trades.completed ? (
        <View testID="trade-completed" style={styles.card}>
          <Text style={styles.cardTitle}>{t("trades.completed")}</Text>
          <Text style={styles.body}>{completedLine(trades.completed)}</Text>
        </View>
      ) : null}

      <View testID="trade-incoming" style={styles.card}>
        <Text style={styles.cardTitle}>{t("trades.incoming")}</Text>
        {trades.incoming.length === 0 ? (
          <Text style={styles.muted}>{t("trades.noIncoming")}</Text>
        ) : null}
        {trades.incoming.map((offer) => (
          <View key={offer.id} style={styles.offer}>
            <Text style={styles.body}>
              {t("trades.incomingLine", {
                name: offer.player.name,
                give: side(offer.give.kind, offer.give.amount),
                want: side(offer.want.kind, offer.want.amount),
              })}
            </Text>
            <Text testID={`trade-incoming-result-${offer.player.name}`} style={styles.strong}>
              {t("trades.incomingResult", {
                name: offer.player.name,
                get: side(offer.give.kind, offer.give.received),
                other: side(offer.want.kind, offer.want.received),
              })}
            </Text>
            <View style={styles.buttons}>
              <Button
                testID={`trade-accept-${offer.player.name}`}
                title={t("trades.accept")}
                busy={busy}
                onPress={() => void run(() => acceptTrade(authClient, offer.id))}
              />
              <Button
                testID={`trade-counter-${offer.player.name}`}
                title={t("trades.counter")}
                variant="secondary"
                busy={busy}
                onPress={() => openCounter(offer)}
              />
              <Button
                testID={`trade-decline-${offer.player.name}`}
                title={t("trades.decline")}
                variant="secondary"
                busy={busy}
                onPress={() => void run(() => declineTrade(authClient, offer.id))}
              />
            </View>
          </View>
        ))}
      </View>

      {trades.outgoing ? (
        <View testID="trade-outgoing" style={styles.card}>
          <Text style={styles.cardTitle}>{t("trades.outgoing")}</Text>
          <Text style={styles.body}>
            {t("trades.outgoingLine", {
              name: trades.outgoing.player.name,
              give: side(trades.outgoing.give.kind, trades.outgoing.give.amount),
              want: side(trades.outgoing.want.kind, trades.outgoing.want.amount),
            })}
          </Text>
          <View style={styles.buttons}>
            <Button
              testID="trade-cancel"
              title={t("trades.cancel")}
              variant="secondary"
              busy={busy}
              onPress={() => {
                const id = trades.outgoing?.id;
                if (id) void run(() => cancelTrade(authClient, id));
              }}
            />
          </View>
        </View>
      ) : null}

      {trades.remainingToday > 0 && !trades.outgoing ? (
        <View style={styles.buttons}>
          <Button testID="trade-new" title={t("trades.newOffer")} onPress={openNew} />
        </View>
      ) : null}
      {errorText}

      <Dialog
        visible={compose !== null}
        title={counter ? t("trades.counterTitle", { name: partnerName }) : t("trades.newOffer")}
        onClose={closeCompose}
        testID="trade-form"
      >
        <ScrollView style={styles.dialogScroll} contentContainerStyle={styles.dialogBody}>
          {counter ? (
            <Text style={styles.body}>
              {t("trades.counterHint", {
                name: counter.player.name,
                give: side(counter.give.kind, counter.give.amount),
                want: side(counter.want.kind, counter.want.amount),
              })}
            </Text>
          ) : friends.length === 0 ? (
            <Text style={styles.muted}>{t("trades.noFriends")}</Text>
          ) : (
            <>
              <Text style={styles.label}>{t("trades.friend")}</Text>
              <Chips
                values={friends.map((f) => f.playerId)}
                selected={partner}
                label={(id) => {
                  const name = friends.find((f) => f.playerId === id)?.name ?? "";
                  return trades.friendsTradedToday.includes(id)
                    ? t("trades.friendNoRight", { name })
                    : name;
                }}
                testPrefix="trade-friend"
                onSelect={setPartner}
              />
            </>
          )}
          <Text style={styles.label}>{t("trades.give")}</Text>
          <Chips<TradableKind>
            values={TRADABLE_KINDS}
            selected={giveKind}
            label={(kind) => t(`categories.${kind}`)}
            testPrefix="trade-give"
            onSelect={setGiveKind}
          />
          <TextField
            testID="trade-give-amount"
            label={t("trades.amount")}
            hint={t("trades.balance", { count: trades.wallets[giveKind] })}
            value={giveText}
            onChangeText={setGiveText}
            keyboardType="number-pad"
          />
          <Text style={styles.label}>{t("trades.want")}</Text>
          <Chips<TradableKind>
            values={TRADABLE_KINDS}
            selected={wantKind}
            label={(kind) => t(`categories.${kind}`)}
            testPrefix="trade-want"
            onSelect={setWantKind}
          />
          <TextField
            testID="trade-want-amount"
            label={t("trades.amount")}
            value={wantText}
            onChangeText={setWantText}
            keyboardType="number-pad"
          />
          {(chosen || counter) && giveGets !== null && wantGets !== null ? (
            <Text testID="trade-preview" style={styles.strong}>
              {t("trades.preview", {
                name: partnerName,
                give: side(giveKind, giveGets),
                want: side(wantKind, wantGets),
              })}
            </Text>
          ) : null}
          {errorText}
        </ScrollView>
        <View testID="trade-tax-box" style={[styles.card, styles.note]}>
          <Text style={styles.strong}>{t("trades.taxTitle")}</Text>
          <Text testID="trade-tax-give" style={styles.body}>
            {giveGets === null
              ? t("trades.taxGiveEmpty")
              : t("trades.taxGive", {
                  name: partnerName,
                  amount: side(giveKind, parseTradeAmount(giveText) ?? 0),
                  get: side(giveKind, giveGets),
                  tax: (parseTradeAmount(giveText) ?? 0) - giveGets,
                })}
          </Text>
          <Text testID="trade-tax-want" style={styles.body}>
            {wantGets === null
              ? t("trades.taxWantEmpty")
              : t("trades.taxWant", {
                  amount: side(wantKind, parseTradeAmount(wantText) ?? 0),
                  get: side(wantKind, wantGets),
                  tax: (parseTradeAmount(wantText) ?? 0) - wantGets,
                })}
          </Text>
        </View>
        <View style={styles.buttons}>
          <Button
            testID="trade-send"
            title={counter ? t("trades.sendCounter") : t("trades.send")}
            busy={busy}
            onPress={send}
          />
          <Button
            testID="trade-form-close"
            title={t("trades.close")}
            variant="secondary"
            onPress={closeCompose}
          />
        </View>
      </Dialog>
    </Screen>
  );

  function completedLine(trade: Trade) {
    // Teklifi veren verdiğini verir, istediğinin vergi kesilmiş hâlini alır; alan için tersi.
    const [gave, got] = trade.mine ? [trade.give, trade.want] : [trade.want, trade.give];
    return t("trades.completedLine", {
      name: trade.player.name,
      gave: side(gave.kind, gave.amount),
      got: side(got.kind, got.received),
    });
  }
}

const styles = StyleSheet.create({
  card: {
    padding: 16,
    borderRadius: 12,
    backgroundColor: "#ffffff",
    borderWidth: 1,
    borderColor: "#e0e1e6",
    gap: 10,
  },
  note: { backgroundColor: "#fff8e6", borderColor: "#f0c45a" },
  cardTitle: { fontSize: 18, fontWeight: "600", color: "#11181c" },
  label: { fontSize: 15, fontWeight: "600", color: "#11181c", marginTop: 4 },
  body: { fontSize: 15, color: "#3c3f45" },
  strong: { fontSize: 15, fontWeight: "600", color: "#11181c" },
  muted: { fontSize: 14, color: "#60646c" },
  offer: { gap: 6, paddingVertical: 4 },
  dialogScroll: { maxHeight: 340 },
  dialogBody: { gap: 10 },
  buttons: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
});

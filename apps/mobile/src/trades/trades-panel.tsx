import { TRADABLE_KINDS, type TradableKind } from "@hayattasim/shared";
import { useFocusEffect } from "expo-router";
import { useCallback, useState } from "react";
import { useTranslation } from "react-i18next";
import { StyleSheet, Text, View } from "react-native";

import { authClient } from "@/auth/auth-context";
import { Screen } from "@/layout/screen";
import { useTradeOffer } from "@/realtime/realtime-context";
import { fetchFriends, type FriendPlayer } from "@/social/friends-client";
import { Chips } from "@/ui/chips";
import { Button, FormError, TextField } from "@/ui/form";

import { parseTradeAmount, receivedFor } from "./trade-model";
import {
  acceptTrade,
  cancelTrade,
  declineTrade,
  fetchTrades,
  proposeTrade,
  type Trade,
  type TradeErrorKey,
  tradeErrorKey,
  type TradesOverview,
} from "./trades-client";

/**
 * Takas sayfası (game-rules §10, OD-16): üstte kural notu (%25 vergi örneği, günde 1 takas),
 * bugünkü takas, gelen teklifler (kabul / ret), gönderilen teklif (geri al) ve yeni teklif formu.
 * Formda karşıya ulaşacak miktarlar yazdıkça gösterilir. `to` ile açılınca o arkadaş seçili gelir.
 */
export function TradesPanel({ to }: { to?: string | undefined }) {
  const { t } = useTranslation();
  const [trades, setTrades] = useState<TradesOverview | null>(null);
  const [friends, setFriends] = useState<FriendPlayer[]>([]);
  const [error, setError] = useState<TradeErrorKey | null>(null);
  const [busy, setBusy] = useState(false);
  const [partner, setPartner] = useState<string | null>(to ?? null);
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

  const send = () => {
    const giveAmount = parseTradeAmount(giveText);
    const wantAmount = parseTradeAmount(wantText);
    if (!partner || giveAmount === null || wantAmount === null) {
      setError("VALIDATION_FAILED");
      return;
    }
    if (trades?.friendsTradedToday.includes(partner)) {
      setError("TRADE_DAILY_LIMIT_OTHER");
      return;
    }
    if (giveKind === wantKind) {
      setError("TRADE_SAME_KIND");
      return;
    }
    void run(
      () =>
        proposeTrade(authClient, { playerId: partner, giveKind, giveAmount, wantKind, wantAmount }),
      () => {
        setGiveText("");
        setWantText("");
      },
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
        <View testID="trade-form" style={styles.card}>
          <Text style={styles.cardTitle}>{t("trades.newOffer")}</Text>
          {friends.length === 0 ? (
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
              {chosen && giveGets !== null && wantGets !== null ? (
                <Text testID="trade-preview" style={styles.strong}>
                  {t("trades.preview", {
                    name: chosen.name,
                    give: side(giveKind, giveGets),
                    want: side(wantKind, wantGets),
                  })}
                </Text>
              ) : null}
              <View style={styles.buttons}>
                <Button testID="trade-send" title={t("trades.send")} busy={busy} onPress={send} />
              </View>
            </>
          )}
        </View>
      ) : null}
      {errorText}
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
  buttons: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
});

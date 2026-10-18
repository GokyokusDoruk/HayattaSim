import { IDENTITY_CATEGORIES, TASK_CATEGORIES } from "@hayattasim/shared";
import { type ReactNode, useState } from "react";
import { useTranslation } from "react-i18next";
import { StyleSheet, Text, View } from "react-native";

import { authClient } from "@/auth/auth-context";
import { Screen } from "@/layout/screen";
import { useLayout } from "@/layout/use-layout";
import { Button, FormError, TextField } from "@/ui/form";

import { type SkillBranchRow, skillRows } from "./skill-model";
import { effectsText, groupName, skillName } from "./skill-text";
import { investIdentity, type PointsOverview, unlockSkill, upgradeSkill } from "./skills-client";
import { usePoints } from "./use-points";

/**
 * Puanlar, beceri ağaçları (açma ve geliştirme) ve gruplara kimlik yatırımı (game-rules §3–§6).
 * `intro` en üstte gösterilir (ör. oyun başındaki "Oyuna başla" düğmesi).
 */
export function SkillsPanel({ intro }: { intro?: ReactNode }) {
  const { t } = useTranslation();
  const { state, busy, error, run, reload } = usePoints();

  if (state.status === "loading") return <Screen>{null}</Screen>;
  if (state.status === "error") {
    return (
      <Screen>
        <FormError>{t("skills.errors.NETWORK")}</FormError>
        <Button testID="skills-retry" title={t("common.retry")} onPress={reload} />
      </Screen>
    );
  }
  const { points } = state;
  const rows = skillRows(points);

  return (
    <Screen>
      {intro}
      {error ? <FormError>{t(`skills.errors.${error}`)}</FormError> : null}
      <Wallets points={points} />
      {TASK_CATEGORIES.map((category) => (
        <View key={category} style={styles.card}>
          <Text style={styles.cardTitle}>
            {t("skills.tree", { category: t(`categories.${category}`) })}
          </Text>
          {rows
            .filter((row) => row.wallet === category)
            .map((row) => (
              <Branch
                key={row.branch}
                row={row}
                busy={busy}
                onUnlock={() =>
                  run(`unlock-${row.branch}`, () => unlockSkill(authClient, row.branch))
                }
                onUpgrade={(level) =>
                  run(`upgrade-${row.branch}-${level}`, () =>
                    upgradeSkill(authClient, row.branch, level),
                  )
                }
              />
            ))}
        </View>
      ))}
      <Identity points={points} busy={busy} run={run} />
    </Screen>
  );
}

function Wallets({ points }: { points: PointsOverview }) {
  const { t } = useTranslation();
  const { columns } = useLayout();
  const width = `${100 / Math.min(columns * 2, TASK_CATEGORIES.length)}%` as const;
  return (
    <View style={styles.card}>
      <Text style={styles.cardTitle}>{t("skills.wallets")}</Text>
      <View style={styles.wallets}>
        {TASK_CATEGORIES.map((kind) => (
          <View key={kind} style={[styles.wallet, { width }]}>
            <Text style={styles.walletLabel}>{t(`categories.${kind}`)}</Text>
            <Text testID={`wallet-${kind}`} style={styles.walletValue}>
              {points.wallets[kind]}
            </Text>
          </View>
        ))}
      </View>
      <Text style={styles.muted}>{t("skills.walletHint")}</Text>
    </View>
  );
}

function Branch({
  row,
  busy,
  onUnlock,
  onUpgrade,
}: {
  row: SkillBranchRow;
  busy: string | null;
  onUnlock(): void;
  onUpgrade(level: SkillBranchRow["levels"][number]["level"]): void;
}) {
  const { t } = useTranslation();
  return (
    <View style={styles.branch}>
      <Text style={styles.branchTitle}>{t(`skills.branches.${row.branch}`)}</Text>
      {row.levels.map((level) => (
        <View key={level.level} style={[styles.level, !level.owned && styles.levelLocked]}>
          <Text style={styles.levelName}>
            S{level.level} · {skillName(t, row.branch, level.level, level.upgraded)}
            {level.upgraded
              ? ` · ${t("skills.upgraded")}`
              : level.owned
                ? ""
                : ` · ${t("skills.locked")}`}
          </Text>
          <Text style={styles.muted}>{effectsText(t, level.effects)}</Text>
          {level.owned && !level.upgraded ? (
            <>
              <Text style={styles.muted}>
                {t("skills.effects.upgradeTo", { effects: effectsText(t, level.upgradedEffects) })}
              </Text>
              {level.canUpgrade ? (
                <View style={styles.action}>
                  <Button
                    testID={`upgrade-${row.branch}-${level.level}`}
                    variant="secondary"
                    title={t("skills.upgrade", { cost: level.upgradeCost })}
                    busy={busy === `upgrade-${row.branch}-${level.level}`}
                    onPress={() => onUpgrade(level.level)}
                  />
                </View>
              ) : (
                <Text style={styles.muted}>
                  {t("skills.upgradeNeeds", { cost: level.upgradeCost })}
                </Text>
              )}
            </>
          ) : null}
        </View>
      ))}
      {row.next ? (
        row.next.affordable ? (
          <View style={styles.action}>
            <Button
              testID={`unlock-${row.branch}`}
              title={t("skills.unlock", { level: row.next.level, cost: row.next.cost })}
              busy={busy === `unlock-${row.branch}`}
              onPress={onUnlock}
            />
          </View>
        ) : (
          <Text testID={`needs-${row.branch}`} style={styles.muted}>
            {t("skills.needs", { level: row.next.level, cost: row.next.cost })}
          </Text>
        )
      ) : (
        <Text style={styles.muted}>{t("skills.complete")}</Text>
      )}
    </View>
  );
}

function Identity({
  points,
  busy,
  run,
}: {
  points: PointsOverview;
  busy: string | null;
  run: ReturnType<typeof usePoints>["run"];
}) {
  const { t, i18n } = useTranslation();
  const [amounts, setAmounts] = useState<Record<string, string>>({});
  const [invalid, setInvalid] = useState<string | null>(null);

  const invest = async (category: string, groupId: string) => {
    const text = amounts[category] ?? "";
    const amount = Number(text);
    if (!/^\d+$/.test(text) || amount < 1) {
      setInvalid(category);
      return;
    }
    setInvalid(null);
    const ok = await run(`invest-${groupId}`, () => investIdentity(authClient, groupId, amount));
    if (ok) setAmounts((a) => ({ ...a, [category]: "" }));
  };

  return (
    <View style={styles.card}>
      <Text style={styles.cardTitle}>{t("skills.identity.title")}</Text>
      <Text style={styles.muted}>{t("skills.identity.note")}</Text>
      {IDENTITY_CATEGORIES.map((category) => {
        const info = points.identity.find((i) => i.category === category);
        if (!info) return null;
        const affiliated = info.groups.find((g) => g.id === info.affiliation);
        return (
          <View key={category} style={styles.branch}>
            <Text style={styles.branchTitle}>
              {t(`categories.${category}`)} · {points.wallets[category]}
            </Text>
            <Text testID={`affiliation-${category}`} style={styles.muted}>
              {affiliated
                ? t("skills.identity.affiliation", {
                    name: groupName(affiliated.name, i18n.resolvedLanguage),
                  })
                : t("skills.identity.noAffiliation")}
            </Text>
            <TextField
              testID={`invest-amount-${category}`}
              label={t("skills.identity.amount")}
              value={amounts[category] ?? ""}
              onChangeText={(v) => setAmounts((a) => ({ ...a, [category]: v }))}
              keyboardType="number-pad"
              error={invalid === category ? t("skills.errors.invalidAmount") : undefined}
            />
            {info.groups.map((group) => (
              <View key={group.id} style={styles.group}>
                <Text style={styles.groupName}>
                  {groupName(group.name, i18n.resolvedLanguage)} ·{" "}
                  {t("skills.identity.invested", { amount: group.invested })}
                </Text>
                <Button
                  testID={`invest-${group.id}`}
                  variant="secondary"
                  title={t("skills.identity.invest")}
                  busy={busy === `invest-${group.id}`}
                  onPress={() => void invest(category, group.id)}
                />
              </View>
            ))}
          </View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    padding: 16,
    borderRadius: 12,
    backgroundColor: "#ffffff",
    borderWidth: 1,
    borderColor: "#e0e1e6",
    gap: 12,
  },
  cardTitle: { fontSize: 18, fontWeight: "600", color: "#11181c" },
  wallets: { flexDirection: "row", flexWrap: "wrap", rowGap: 8 },
  wallet: { gap: 2 },
  walletLabel: { fontSize: 13, color: "#60646c" },
  walletValue: { fontSize: 20, fontWeight: "700", color: "#11181c" },
  branch: { gap: 6, paddingTop: 8, borderTopWidth: 1, borderTopColor: "#eef0f3" },
  branchTitle: { fontSize: 16, fontWeight: "700", color: "#11181c" },
  level: { gap: 2, paddingLeft: 8, borderLeftWidth: 3, borderLeftColor: "#11181c" },
  levelLocked: { borderLeftColor: "#d0d1d8", opacity: 0.7 },
  levelName: { fontSize: 15, fontWeight: "600", color: "#11181c" },
  muted: { fontSize: 13, color: "#60646c" },
  action: { alignSelf: "flex-start" },
  group: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
    flexWrap: "wrap",
  },
  groupName: { fontSize: 15, color: "#11181c", flexShrink: 1 },
});

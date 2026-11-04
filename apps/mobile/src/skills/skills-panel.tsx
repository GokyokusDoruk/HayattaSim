import { lifeStatus, skillUnlockCost } from "@hayattasim/game-engine";
import {
  ATTRIBUTE_CATEGORIES,
  type SkillBranch,
  TASK_CATEGORIES,
  type TaskCategory,
} from "@hayattasim/shared";
import { useLocalSearchParams } from "expo-router";
import { type ReactNode, useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { Animated, Platform, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";

import { authClient } from "@/auth/auth-context";
import { useCharacter } from "@/character/character-context";
import { Screen } from "@/layout/screen";
import { useLayout } from "@/layout/use-layout";
import { Dialog } from "@/ui/dialog";
import { Button, FormError, TextField } from "@/ui/form";

import { type SkillBranchRow, type SkillLevelRow, skillRows } from "./skill-model";
import { effectLines, groupName, skillName } from "./skill-text";
import { investIdentity, type PointsOverview, unlockSkill, upgradeSkill } from "./skills-client";
import { usePoints } from "./use-points";

/** Ağaçların ve sekmelerin rengi; açık yetenek bu renkle parlar. */
export const CATEGORY_COLOR: Record<TaskCategory, string> = {
  physical: "#e8590c",
  mental: "#1c7ed6",
  financial: "#2f9e44",
  religion: "#7048e8",
  team: "#e03131",
  ideology: "#0c8599",
};

const LOCKED_LINE = "#d0d1d8";

/** Onay penceresinde sorulan açma ya da geliştirme. */
interface SkillConfirm {
  kind: "unlock" | "upgrade";
  branch: SkillBranch;
  level: SkillLevelRow["level"];
  cost: number;
  name: string;
}

/**
 * Yetenek ağacı ekranı: üstte seçili alanın harcanmamış puanı, ortada ağaç, altta alan sekmeleri.
 * Din, Takım ve İdeoloji ağaçları çocuklukta (oyunun başında) gösterilmez. `intro` en üstte
 * gösterilir (ör. oyun başındaki "Oyuna başla" düğmesi). `preview` ağaçları yalnızca gösterir: puan
 * dağıtılmadan önce neyin kaça açıldığını görmek için (Doruk, 2026-10-20); açma düğmesi ve cüzdan yoktur.
 */
export function SkillsPanel({
  intro,
  preview = false,
  hideCategoryTabs = false,
}: {
  intro?: ReactNode;
  preview?: boolean;
  /** Ana ekrandaki puandan tek bir alanın ağacı açıldığında alt alan sekmeleri gizlenir. */
  hideCategoryTabs?: boolean;
}) {
  const { t } = useTranslation();
  const { state, busy, error, run, reload } = usePoints();
  const { state: characterState } = useCharacter();
  const [selected, setSelected] = useState<TaskCategory>("physical");
  const [confirm, setConfirm] = useState<SkillConfirm | null>(null);
  // Puan şeridinden bir puana basılınca o alanın ağacı açılır (Doruk, T59).
  const { category: requested, n: requestNonce } = useLocalSearchParams<{
    category?: string;
    n?: string;
  }>();
  useEffect(() => {
    if (requested && (TASK_CATEGORIES as readonly string[]).includes(requested)) {
      setSelected(requested as TaskCategory);
    }
  }, [requested, requestNonce]);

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
  const childhood =
    characterState.status !== "ready" ||
    lifeStatus(characterState.character.birthDate, new Date()).stage === "childhood";
  const categories: readonly TaskCategory[] = childhood ? ATTRIBUTE_CATEGORIES : TASK_CATEGORIES;
  const category = categories.includes(selected) ? selected : "physical";
  const rows = skillRows(points).filter((row) => row.wallet === category);

  // Açma ve geliştirme önce onay penceresine düşer (Doruk, T59).
  const askUnlock = (branch: SkillBranch) => {
    const next = rows.find((row) => row.branch === branch)?.next;
    if (next) {
      setConfirm({
        kind: "unlock",
        branch,
        level: next.level,
        cost: next.cost,
        name: skillName(t, branch, next.level),
      });
    }
  };
  const askUpgrade = (branch: SkillBranch, level: SkillLevelRow["level"]) => {
    const row = rows.find((r) => r.branch === branch)?.levels.find((l) => l.level === level);
    if (row) {
      setConfirm({
        kind: "upgrade",
        branch,
        level,
        cost: row.upgradeCost,
        name: skillName(t, branch, level, true),
      });
    }
  };
  const approve = () => {
    if (!confirm) return;
    const { kind, branch, level } = confirm;
    setConfirm(null);
    void run(kind === "unlock" ? `unlock-${branch}` : `upgrade-${branch}-${level}`, () =>
      kind === "unlock" ? unlockSkill(authClient, branch) : upgradeSkill(authClient, branch, level),
    );
  };

  return (
    <Screen
      footer={
        hideCategoryTabs ? undefined : (
          <CategoryTabs categories={categories} selected={category} onSelect={setSelected} />
        )
      }
    >
      {intro}
      {error ? <FormError>{t(`skills.errors.${error}`)}</FormError> : null}
      {preview ? null : <Unspent category={category} amount={points.wallets[category]} />}
      <Tree
        category={category}
        rows={rows}
        busy={busy}
        preview={preview}
        onUnlock={askUnlock}
        onUpgrade={askUpgrade}
      />
      <Dialog
        visible={confirm !== null}
        title={t(
          confirm?.kind === "upgrade"
            ? "skills.confirm.upgradeTitle"
            : "skills.confirm.unlockTitle",
        )}
        onClose={() => setConfirm(null)}
        testID="skill-confirm"
      >
        {confirm ? (
          <Text style={styles.confirmBody}>
            {t(
              confirm.kind === "upgrade"
                ? "skills.confirm.upgradeBody"
                : "skills.confirm.unlockBody",
              {
                name: confirm.name,
                cost: confirm.cost,
                category: t(`categories.${category}`),
              },
            )}
          </Text>
        ) : null}
        <Button testID="skill-confirm-yes" title={t("skills.confirm.yes")} onPress={approve} />
        <Button
          testID="skill-confirm-no"
          variant="secondary"
          title={t("skills.confirm.no")}
          onPress={() => setConfirm(null)}
        />
      </Dialog>
      {preview ||
      category === "physical" ||
      category === "mental" ||
      category === "financial" ? null : (
        <Identity category={category} points={points} busy={busy} run={run} />
      )}
    </Screen>
  );
}

function CategoryTabs({
  categories,
  selected,
  onSelect,
}: {
  categories: readonly TaskCategory[];
  selected: TaskCategory;
  onSelect(category: TaskCategory): void;
}) {
  const { t } = useTranslation();
  return (
    <View style={styles.tabs} accessibilityRole="tablist">
      {categories.map((category) => {
        const active = category === selected;
        return (
          <Pressable
            key={category}
            testID={`skills-tab-${category}`}
            accessibilityRole="tab"
            accessibilityState={{ selected: active }}
            onPress={() => onSelect(category)}
            style={[
              styles.tab,
              { borderTopColor: active ? CATEGORY_COLOR[category] : "transparent" },
            ]}
          >
            <Text style={[styles.tabText, active && { color: CATEGORY_COLOR[category] }]}>
              {t(`categories.${category}`)}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

function Unspent({ category, amount }: { category: TaskCategory; amount: number }) {
  const { t } = useTranslation();
  return (
    <View style={styles.unspent}>
      <Text style={styles.muted}>
        {t("skills.unspent", { category: t(`categories.${category}`) })}
      </Text>
      <Text
        testID={`wallet-${category}`}
        style={[styles.unspentValue, { color: CATEGORY_COLOR[category] }]}
      >
        {amount}
      </Text>
      <Text style={styles.muted}>{t("skills.walletHint")}</Text>
    </View>
  );
}

/** Dikey bağlantı çizgisi. */
function Line({ color = LOCKED_LINE, height = 18 }: { color?: string; height?: number }) {
  return <View style={[styles.line, { backgroundColor: color, height }]} />;
}

/** Dalların üstündeki yatay çubuk: ilk dalda yalnızca sağ yarı, sonuncuda yalnızca sol yarı. */
function Bar({ index, count, color }: { index: number; count: number; color: string }) {
  if (count < 2) return null;
  return (
    <View style={styles.bar}>
      <View style={[styles.half, index > 0 && { backgroundColor: color }]} />
      <View style={[styles.half, index < count - 1 && { backgroundColor: color }]} />
    </View>
  );
}

function Tree({
  category,
  rows,
  busy,
  preview,
  onUnlock,
  onUpgrade,
}: {
  category: TaskCategory;
  rows: SkillBranchRow[];
  busy: string | null;
  preview: boolean;
  onUnlock(branch: SkillBranch): void;
  onUpgrade(branch: SkillBranch, level: SkillLevelRow["level"]): void;
}) {
  const { t } = useTranslation();
  const { breakpoint } = useLayout();
  // Telefonda dallar alt alta dizilir; yana kaydırmak dalları gözden kaçırtır.
  const stacked = breakpoint === "phone";
  const color = CATEGORY_COLOR[category];
  const branches = rows.map((row, index) => (
    <Branch
      key={row.branch}
      row={row}
      category={category}
      index={index}
      count={stacked ? 1 : rows.length}
      stacked={stacked}
      busy={busy}
      preview={preview}
      onUnlock={() => onUnlock(row.branch)}
      onUpgrade={(level) => onUpgrade(row.branch, level)}
    />
  ));
  return (
    <View style={styles.tree}>
      <View style={[styles.root, { backgroundColor: color }]}>
        <Text style={styles.rootText} accessibilityRole="header">
          {t("skills.tree", { category: t(`categories.${category}`) })}
        </Text>
      </View>
      {stacked ? (
        <View style={styles.branchesStacked}>{branches}</View>
      ) : (
        <ScrollView horizontal contentContainerStyle={styles.branchesScroll}>
          <View style={styles.branches}>{branches}</View>
        </ScrollView>
      )}
    </View>
  );
}

function Branch({
  row,
  category,
  index,
  count,
  stacked,
  busy,
  preview,
  onUnlock,
  onUpgrade,
}: {
  row: SkillBranchRow;
  category: TaskCategory;
  index: number;
  count: number;
  stacked: boolean;
  busy: string | null;
  preview: boolean;
  onUnlock(): void;
  onUpgrade(level: SkillLevelRow["level"]): void;
}) {
  const { t } = useTranslation();
  const color = CATEGORY_COLOR[category];
  const started = row.levels[0]?.owned ?? false;
  return (
    <View style={[styles.column, stacked && styles.columnStacked]}>
      <Bar index={index} count={count} color={color} />
      <Line color={color} />
      <View style={[styles.branchHead, { borderColor: color }]}>
        <Text style={[styles.branchTitle, { color }]}>{t(`skills.branches.${row.branch}`)}</Text>
      </View>
      {row.levels.map((level) => {
        const above = row.levels[level.level - 2];
        const connected = level.level === 1 ? started || level.owned : level.owned;
        return (
          <View key={level.level} style={styles.levelBlock}>
            <Line color={connected && (!above || above.owned) ? color : LOCKED_LINE} />
            <View style={styles.levelRow}>
              <LevelNode
                row={row}
                level={level}
                category={category}
                busy={busy}
                preview={preview}
                canUnlock={row.next?.level === level.level}
                onUnlock={onUnlock}
              />
              {level.owned ? (
                <>
                  <View
                    style={[
                      styles.hLine,
                      { backgroundColor: level.upgraded ? color : LOCKED_LINE },
                    ]}
                  />
                  <UpgradeNode
                    row={row}
                    level={level}
                    category={category}
                    busy={busy}
                    preview={preview}
                    onUpgrade={() => onUpgrade(level.level)}
                  />
                </>
              ) : (
                <View style={styles.placeholder} />
              )}
            </View>
          </View>
        );
      })}
    </View>
  );
}

/** Açık düğüm renkli çerçeve, hafif parlama ve nabız gibi atan bir ışıkla görünür; kapalı düğüm silik. */
function Node({
  active,
  ready = false,
  soft = false,
  color,
  style,
  children,
}: {
  active: boolean;
  /** Puanı yetiyor, şimdi açılabilir ya da geliştirilebilir: renkli, parlak, belirgin (T59). */
  ready?: boolean;
  /** Kapalı ama sırası gelmiş düğüm (açma düğmesi var): daha az silik. */
  soft?: boolean;
  color: string;
  style?: object;
  children: ReactNode;
}) {
  const pulse = useRef(new Animated.Value(0)).current;
  const lit = active || ready;
  useEffect(() => {
    if (!lit) return;
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(pulse, {
          toValue: 1,
          duration: 1600,
          useNativeDriver: Platform.OS !== "web",
        }),
        Animated.timing(pulse, {
          toValue: 0,
          duration: 1600,
          useNativeDriver: Platform.OS !== "web",
        }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [lit, pulse]);

  if (!lit) {
    return (
      <View style={[styles.node, styles.nodeLocked, soft && styles.nodeSoft, style]}>
        {children}
      </View>
    );
  }
  return (
    <View
      style={[
        styles.node,
        {
          borderColor: color,
          backgroundColor: ready && !active ? `${color}1f` : "#ffffff",
          borderWidth: ready && !active ? 3 : 2,
          boxShadow: [
            {
              offsetX: 0,
              offsetY: 0,
              blurRadius: ready && !active ? 22 : 14,
              spreadDistance: ready && !active ? 3 : 1,
              color,
            },
          ],
        },
        style,
      ]}
    >
      <Animated.View
        pointerEvents="none"
        style={[
          styles.glow,
          {
            backgroundColor: color,
            opacity: pulse.interpolate({
              inputRange: [0, 1],
              outputRange: ready && !active ? [0.12, 0.34] : [0.05, 0.18],
            }),
          },
        ]}
      />
      {children}
    </View>
  );
}

function LevelNode({
  row,
  level,
  category,
  busy,
  preview,
  canUnlock,
  onUnlock,
}: {
  row: SkillBranchRow;
  level: SkillLevelRow;
  category: TaskCategory;
  busy: string | null;
  preview: boolean;
  canUnlock: boolean;
  onUnlock(): void;
}) {
  const { t } = useTranslation();
  const color = CATEGORY_COLOR[category];
  return (
    <Node
      active={level.owned}
      ready={!preview && !level.owned && canUnlock && row.next?.affordable === true}
      soft={canUnlock}
      color={color}
      style={styles.levelNode}
    >
      <Text style={styles.nodeTitle}>
        {t("skills.levelLabel", {
          level: level.level,
          name: skillName(t, row.branch, level.level),
        })}
      </Text>
      {effectLines(t, level.baseEffects, category).map((line) => (
        <Text key={line} style={styles.effect}>
          {line}
        </Text>
      ))}
      {preview ? (
        <Text style={styles.needs}>{t("skills.cost", { cost: skillUnlockCost(level.level) })}</Text>
      ) : level.owned ? (
        <Text style={[styles.state, { color }]}>{t("skills.unlockedState")}</Text>
      ) : canUnlock && row.next ? (
        row.next.affordable ? (
          <View style={styles.action}>
            <Text style={[styles.readyBadge, { color }]}>{t("skills.readyUnlock")}</Text>
            <Button
              testID={`unlock-${row.branch}`}
              title={t("skills.unlock", { level: row.next.level, cost: row.next.cost })}
              busy={busy === `unlock-${row.branch}`}
              onPress={onUnlock}
            />
          </View>
        ) : (
          <Text testID={`needs-${row.branch}`} style={styles.needs}>
            {t("skills.needs", { level: row.next.level, cost: row.next.cost })}
          </Text>
        )
      ) : null}
    </Node>
  );
}

function UpgradeNode({
  row,
  level,
  category,
  busy,
  preview,
  onUpgrade,
}: {
  row: SkillBranchRow;
  level: SkillLevelRow;
  category: TaskCategory;
  busy: string | null;
  preview: boolean;
  onUpgrade(): void;
}) {
  const { t } = useTranslation();
  const color = CATEGORY_COLOR[category];
  return (
    <Node
      active={level.upgraded}
      ready={!preview && !level.upgraded && level.canUpgrade}
      color={color}
      style={styles.upgradeNode}
    >
      <Text style={styles.nodeTitle}>{skillName(t, row.branch, level.level, true)}</Text>
      {effectLines(t, level.upgradeExtras, category, true).map((line) => (
        <Text key={line} style={styles.effect}>
          {line}
        </Text>
      ))}
      {preview ? null : level.upgraded ? (
        <Text style={[styles.state, { color }]}>{t("skills.upgraded")}</Text>
      ) : level.canUpgrade ? (
        <View style={styles.action}>
          <Text style={[styles.readyBadge, { color }]}>{t("skills.readyUpgrade")}</Text>
          <Button
            testID={`upgrade-${row.branch}-${level.level}`}
            title={t("skills.upgrade", { cost: level.upgradeCost })}
            busy={busy === `upgrade-${row.branch}-${level.level}`}
            onPress={onUpgrade}
          />
        </View>
      ) : (
        <Text style={styles.needs}>{t("skills.upgradeNeeds", { cost: level.upgradeCost })}</Text>
      )}
    </Node>
  );
}

/** Seçili kimlik alanının gruplarına puan yatırma (yalnızca Din, Takım ve İdeoloji sekmelerinde). */
function Identity({
  category,
  points,
  busy,
  run,
}: {
  category: TaskCategory;
  points: PointsOverview;
  busy: string | null;
  run: ReturnType<typeof usePoints>["run"];
}) {
  const { t, i18n } = useTranslation();
  const [amount, setAmount] = useState("");
  const [invalid, setInvalid] = useState(false);
  const info = points.identity.find((i) => i.category === category);
  if (!info) return null;
  const affiliated = info.groups.find((g) => g.id === info.affiliation);

  const invest = async (groupId: string) => {
    const value = Number(amount);
    if (!/^\d+$/.test(amount) || value < 1) {
      setInvalid(true);
      return;
    }
    setInvalid(false);
    const ok = await run(`invest-${groupId}`, () => investIdentity(authClient, groupId, value));
    if (ok) setAmount("");
  };

  return (
    <View style={styles.card}>
      <Text style={styles.cardTitle}>{t("skills.identity.title")}</Text>
      <Text style={styles.note}>{t("skills.identity.note")}</Text>
      <Text testID={`affiliation-${category}`} style={styles.note}>
        {affiliated
          ? t("skills.identity.affiliation", {
              name: groupName(affiliated.name, i18n.resolvedLanguage),
            })
          : t("skills.identity.noAffiliation")}
      </Text>
      <TextField
        testID={`invest-amount-${category}`}
        label={t("skills.identity.amount")}
        value={amount}
        onChangeText={setAmount}
        keyboardType="number-pad"
        error={invalid ? t("skills.errors.invalidAmount") : undefined}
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
            onPress={() => void invest(group.id)}
          />
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  tabs: {
    flexDirection: "row",
    backgroundColor: "#ffffff",
    borderTopWidth: 1,
    borderTopColor: "#e0e1e6",
  },
  tab: { flex: 1, alignItems: "center", paddingVertical: 12, borderTopWidth: 3 },
  tabText: { fontSize: 15, fontWeight: "700", color: "#60646c" },
  unspent: { alignItems: "center", gap: 2 },
  unspentValue: { fontSize: 36, fontWeight: "800" },
  tree: { gap: 0, alignItems: "stretch" },
  root: {
    alignSelf: "center",
    paddingHorizontal: 20,
    paddingVertical: 10,
    borderRadius: 24,
  },
  rootText: { fontSize: 17, fontWeight: "700", color: "#ffffff" },
  branchesScroll: { flexGrow: 1, justifyContent: "center" },
  branches: { flexDirection: "row", flexGrow: 1, alignItems: "flex-start" },
  column: { flex: 1, minWidth: 300, alignItems: "stretch", paddingHorizontal: 6 },
  columnStacked: {
    flexGrow: 0,
    flexShrink: 0,
    flexBasis: "auto",
    minWidth: 0,
    paddingHorizontal: 0,
  },
  branchesStacked: { alignItems: "stretch" },
  line: { width: 2, alignSelf: "center" },
  bar: { flexDirection: "row", height: 2, marginHorizontal: -6 },
  half: { flex: 1, height: 2 },
  branchHead: {
    alignSelf: "center",
    paddingHorizontal: 18,
    paddingVertical: 6,
    borderRadius: 20,
    borderWidth: 2,
    backgroundColor: "#ffffff",
  },
  branchTitle: { fontSize: 16, fontWeight: "800" },
  levelBlock: { alignItems: "stretch" },
  levelRow: { flexDirection: "row", alignItems: "center" },
  levelNode: { flex: 5 },
  upgradeNode: { flex: 4 },
  placeholder: { flex: 4, marginLeft: 14 },
  hLine: { width: 14, height: 2 },
  node: {
    gap: 3,
    padding: 10,
    borderRadius: 12,
    borderWidth: 2,
    overflow: "hidden",
  },
  nodeLocked: { borderColor: "#c9cbd3", backgroundColor: "#f0f1f4", opacity: 0.55 },
  nodeSoft: { opacity: 0.9 },
  glow: { ...StyleSheet.absoluteFill },
  nodeTitle: { fontSize: 14, fontWeight: "700", color: "#11181c" },
  effect: { fontSize: 12, color: "#3a3f46" },
  state: { fontSize: 12, fontWeight: "700" },
  needs: { fontSize: 12, color: "#60646c" },
  action: { alignSelf: "stretch", marginTop: 4, gap: 4 },
  readyBadge: { fontSize: 12, fontWeight: "800" },
  confirmBody: { fontSize: 16, lineHeight: 22, color: "#11181c" },
  card: {
    padding: 16,
    borderRadius: 12,
    backgroundColor: "#ffffff",
    borderWidth: 1,
    borderColor: "#e0e1e6",
    gap: 12,
  },
  cardTitle: { fontSize: 18, fontWeight: "600", color: "#11181c" },
  muted: { fontSize: 13, color: "#60646c", textAlign: "center" },
  note: { fontSize: 13, color: "#60646c" },
  group: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
    flexWrap: "wrap",
  },
  groupName: { fontSize: 15, color: "#11181c", flexShrink: 1 },
});

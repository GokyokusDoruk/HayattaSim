import {
  LIFE_STAGES,
  type Difficulty,
  type LifeStage,
  type QuestDefinition,
  type SkillBranch,
  type SkillLevel,
  type TaskCategory,
} from "@hayattasim/shared";

/** Görevi ilerleten oyun olayı. */
export type QuestEvent =
  | {
      kind: "taskStarted";
      categories: readonly TaskCategory[];
      difficulty: Difficulty;
      /** Başlatınca çalışan (toplanmamış) task sayısı, bu task dahil. */
      running: number;
      /** İstanbul saatiyle 0–23. */
      hour: number;
    }
  | {
      kind: "taskCollected";
      categories: readonly TaskCategory[];
      difficulty: Difficulty;
      group: boolean;
      star: boolean;
      succeeded: boolean;
      /** Toplandığı oyun günü (YYYY-MM-DD). */
      day: string;
      /** Grup taskında grubun uyumu (%); normal taskta null. */
      harmony: number | null;
    }
  | { kind: "personalEvent"; risky: boolean; succeeded: boolean | null }
  /** Bakiyelere eklenen puanlar (task ya da seçimli event toplanınca). */
  | { kind: "pointsCollected"; points: number; happiness: number }
  | { kind: "chatMessage" }
  | { kind: "groupTaskJoined" }
  /** Beceri açıldı (`upgrade` false) ya da geliştirildi. */
  | { kind: "skillChanged"; branch: SkillBranch; level: SkillLevel; upgrade: boolean }
  | { kind: "identityInvested"; amount: number }
  | { kind: "tradeCompleted" }
  | { kind: "professionChosen" }
  /** Oyuncunun şu anki yaşam dönemi (görevlere her bakışta gönderilir). */
  | { kind: "stageReached"; stage: LifeStage }
  /** Yeni arkadaş eklendi; `friends` eklendikten sonraki arkadaş sayısı. */
  | { kind: "friendAdded"; friends: number }
  /** Şu anki arkadaş sayısı (görevlere her bakışta gönderilir). */
  | { kind: "friendsNow"; friends: number }
  /** Günün günlük görevlerinin sonuncusu bitti. */
  | { kind: "dailyQuestsDone" };

/** Görevin kayıtlı durumu: sayaç ve sayaca ek bilgi (ör. görülen kategoriler). */
export interface QuestProgress {
  progress: number;
  state: QuestState;
}

export interface QuestState {
  /** distinctStartedCategories / distinctCollectedCategories: görülen kategoriler. */
  categories?: TaskCategory[];
  /** distinctMixedCombos: görülen karma ikililer ("mental+religion"). */
  combos?: string[];
  /** distinctSkillBranches: S1'i açılan dallar. */
  branches?: SkillBranch[];
  /** sameDay: sayacın ait olduğu oyun günü. */
  day?: string;
  /** startAfterFailure: başarısız bir task toplandı mı. */
  failed?: boolean;
}

/**
 * Olayın göreve etkisi: yeni sayaç (hedefi geçmez) ve durum. Görev bu olaydan etkilenmiyorsa
 * aynı değer döner.
 */
export function advanceQuest(
  def: QuestDefinition,
  current: QuestProgress,
  event: QuestEvent,
): QuestProgress {
  const next = step(def, current, event);
  return { progress: Math.min(def.target, Math.max(0, next.progress)), state: next.state };
}

function step(def: QuestDefinition, current: QuestProgress, event: QuestEvent): QuestProgress {
  const { progress, state } = current;
  const add = (n: number) => ({ progress: progress + n, state });
  const metric = def.metric;
  switch (metric.kind) {
    case "taskCollected": {
      if (event.kind !== "taskCollected") return current;
      if (!event.succeeded) return current;
      if (metric.minHarmony !== undefined && (event.harmony ?? -1) < metric.minHarmony) {
        return current;
      }
      if (metric.difficulty && metric.difficulty !== event.difficulty) return current;
      if (metric.star && !event.star) return current;
      if (metric.categories && !event.categories.some((c) => metric.categories?.includes(c))) {
        return current;
      }
      if (metric.type && metric.type !== taskType(event)) return current;
      if (metric.sameDay) {
        const base = state.day === event.day ? progress : 0;
        return { progress: base + 1, state: { ...state, day: event.day } };
      }
      return add(1);
    }
    case "distinctCollectedCategories": {
      if (event.kind !== "taskCollected" || !event.succeeded) return current;
      const seen = new Set(state.categories ?? []);
      for (const c of event.categories) seen.add(c);
      return { progress: seen.size, state: { ...state, categories: [...seen].sort() } };
    }
    case "distinctMixedCombos": {
      if (event.kind !== "taskCollected" || !event.succeeded) return current;
      if (taskType(event) !== "mixed") return current;
      const seen = new Set(state.combos ?? []);
      seen.add([...event.categories].sort().join("+"));
      return { progress: seen.size, state: { ...state, combos: [...seen].sort() } };
    }
    case "taskStarted":
      if (event.kind !== "taskStarted") return current;
      if (metric.difficulty && metric.difficulty !== event.difficulty) return current;
      if (metric.beforeHour !== undefined && event.hour >= metric.beforeHour) return current;
      return add(1);
    case "concurrentTasks":
      if (event.kind !== "taskStarted") return current;
      return { progress: Math.max(progress, event.running), state };
    case "distinctStartedCategories": {
      if (event.kind !== "taskStarted") return current;
      const seen = new Set(state.categories ?? []);
      for (const c of event.categories) seen.add(c);
      return { progress: seen.size, state: { ...state, categories: [...seen].sort() } };
    }
    case "successStreak":
      if (event.kind !== "taskCollected") return current;
      return { progress: event.succeeded ? progress + 1 : 0, state };
    case "startAfterFailure":
      if (event.kind === "taskCollected" && !event.succeeded) {
        return { progress, state: { ...state, failed: true } };
      }
      if (event.kind === "taskStarted" && state.failed) return add(1);
      return current;
    case "personalEvent":
      if (event.kind !== "personalEvent") return current;
      if (metric.risky && !event.risky) return current;
      if (metric.succeeded && event.succeeded !== true) return current;
      return add(1);
    case "pointsGained":
      return event.kind === "pointsCollected" ? add(event.points) : current;
    case "happinessGained":
      return event.kind === "pointsCollected" ? add(event.happiness) : current;
    case "identityPoints":
      return event.kind === "identityInvested" ? add(event.amount) : current;
    case "skillLevel":
      if (event.kind !== "skillChanged" || event.upgrade) return current;
      return event.level >= metric.level ? add(1) : current;
    case "distinctSkillBranches": {
      if (event.kind !== "skillChanged" || event.upgrade || event.level !== 1) return current;
      const seen = new Set(state.branches ?? []);
      seen.add(event.branch);
      return { progress: seen.size, state: { ...state, branches: [...seen].sort() } };
    }
    case "skillUpgraded":
      return event.kind === "skillChanged" && event.upgrade ? add(1) : current;
    case "stageReached":
      if (event.kind !== "stageReached") return current;
      return LIFE_STAGES.indexOf(event.stage) >= LIFE_STAGES.indexOf(metric.stage)
        ? add(1)
        : current;
    case "friendCount":
      if (event.kind !== "friendAdded" && event.kind !== "friendsNow") return current;
      return { progress: Math.max(progress, event.friends), state };
    case "chatMessage":
    case "groupTaskJoined":
    case "skillChanged":
    case "identityInvested":
    case "tradeCompleted":
    case "professionChosen":
    case "friendAdded":
    case "dailyQuestsDone":
      return event.kind === metric.kind ? add(1) : current;
  }
}

function taskType(event: { group: boolean; categories: readonly TaskCategory[] }) {
  if (event.group) return "group";
  return event.categories.length > 1 ? "mixed" : "pure";
}

/**
 * Günün görevlerini seçer: oyuncunun dönemine uygun havuzdan `count` farklı görev. `randomInt(n)`
 * 0…n−1 arası tam sayı döner.
 */
export function pickQuests(
  pool: readonly QuestDefinition[],
  stage: LifeStage,
  count: number,
  randomInt: (n: number) => number,
): QuestDefinition[] {
  const open = pool.filter((q) => !q.stages || q.stages.includes(stage));
  const picked: QuestDefinition[] = [];
  while (picked.length < count && open.length > 0) {
    picked.push(...open.splice(randomInt(open.length), 1));
  }
  return picked;
}

/**
 * Sezonun görevlerini seçer: her coin değeri için o değerdeki görevlerden, daha önce seçilmemiş biri.
 * O değerde görev kalmazsa o sıra boş geçer.
 */
export function pickSeasonalQuests(
  pool: readonly QuestDefinition[],
  coins: readonly number[],
  randomInt: (n: number) => number,
): QuestDefinition[] {
  const left = [...pool];
  const picked: QuestDefinition[] = [];
  for (const value of coins) {
    const options = left.filter((q) => q.coins === value);
    if (options.length === 0) continue;
    const choice = options[randomInt(options.length)]!;
    left.splice(left.indexOf(choice), 1);
    picked.push(choice);
  }
  return picked;
}

import type { Difficulty, LifeStage, QuestDefinition, TaskCategory } from "@hayattasim/shared";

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
    }
  | { kind: "personalEvent"; risky: boolean; succeeded: boolean | null }
  /** Bakiyelere eklenen puanlar (task ya da seçimli event toplanınca). */
  | { kind: "pointsCollected"; points: number; happiness: number }
  | { kind: "chatMessage" }
  | { kind: "groupTaskJoined" }
  | { kind: "skillChanged" }
  | { kind: "identityInvested" }
  | { kind: "tradeCompleted" };

/** Görevin kayıtlı durumu: sayaç ve sayaca ek bilgi (ör. görülen kategoriler). */
export interface QuestProgress {
  progress: number;
  state: QuestState;
}

export interface QuestState {
  /** distinctStartedCategories: başlatılan kategoriler. */
  categories?: TaskCategory[];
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
      if (metric.succeeded && !event.succeeded) return current;
      if (metric.difficulty && metric.difficulty !== event.difficulty) return current;
      if (metric.star && !event.star) return current;
      if (metric.categories && !event.categories.some((c) => metric.categories?.includes(c))) {
        return current;
      }
      if (metric.type && metric.type !== taskType(event)) return current;
      return add(1);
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
    case "chatMessage":
    case "groupTaskJoined":
    case "skillChanged":
    case "identityInvested":
    case "tradeCompleted":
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

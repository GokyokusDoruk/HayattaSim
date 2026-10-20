import type { Quest } from "./quests-client";

/** Görev kartındaki yeşil dolgunun genişliği: ilerleme / hedef (ör. 4 görevde 1 tamam → %25). */
export function fillPercent(quest: Pick<Quest, "progress" | "target" | "completed">): number {
  if (quest.completed) return 100;
  if (quest.target <= 0) return 0;
  return Math.min(100, Math.floor((quest.progress / quest.target) * 100));
}

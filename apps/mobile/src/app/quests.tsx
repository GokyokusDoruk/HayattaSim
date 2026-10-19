import { Screen } from "@/layout/screen";
import { QuestsPanel } from "@/quests/quests-panel";

/** Haftalık ve sezonluk görevler (görev 7.1c). */
export default function QuestsScreen() {
  return (
    <Screen>
      <QuestsPanel periods={["weekly", "seasonal"]} />
    </Screen>
  );
}

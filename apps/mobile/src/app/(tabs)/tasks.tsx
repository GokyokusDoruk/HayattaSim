import { useCallback, useState } from "react";
import { View } from "react-native";

import { useCharacter } from "@/character/character-context";
import { LifeStrip } from "@/character/life-strip";
import { useCoins } from "@/coins/use-coins";
import { Screen } from "@/layout/screen";
import { PointsStrip } from "@/points/points-strip";
import { TaskSlots } from "@/tasks/task-slots";

/** Tasklar sekmesi: yaşam şeridi ve sahip olunan puanlar üstte, altında task slotları (Doruk, T36). */
export default function TasksScreen() {
  const { state } = useCharacter();
  const character = state.status === "ready" ? state.character : null;
  const [coins, setCoins] = useCoins();
  const [pointsKey, setPointsKey] = useState(0);
  const refreshPoints = useCallback(() => setPointsKey((n) => n + 1), []);
  return (
    <Screen
      header={
        character ? (
          <View>
            <LifeStrip character={character} />
            <PointsStrip refreshKey={pointsKey} />
          </View>
        ) : null
      }
    >
      <TaskSlots coins={coins} onCoins={setCoins} onActivity={refreshPoints} />
    </Screen>
  );
}

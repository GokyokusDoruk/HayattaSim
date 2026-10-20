import { useCharacter } from "@/character/character-context";
import { LifeStrip } from "@/character/life-strip";
import { useCoins } from "@/coins/use-coins";
import { Screen } from "@/layout/screen";
import { TaskSlots } from "@/tasks/task-slots";

/** Tasklar sekmesi: yaşam şeridi üstte, altında task slotları (Doruk, T36). */
export default function TasksScreen() {
  const { state } = useCharacter();
  const character = state.status === "ready" ? state.character : null;
  const [coins, setCoins] = useCoins();
  return (
    <Screen header={character ? <LifeStrip character={character} /> : null}>
      <TaskSlots coins={coins} onCoins={setCoins} />
    </Screen>
  );
}

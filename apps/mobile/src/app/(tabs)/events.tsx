import { useTranslation } from "react-i18next";

import { EventsScreen } from "@/screens/events-screen";
import { QuestsScreen } from "@/screens/quests-screen";
import { Segments } from "@/ui/segments";

/** Olaylar ve Görevler sekmesi (Doruk, T56). */
export default function EventsAndQuests() {
  const { t } = useTranslation();
  return (
    <Segments
      testPrefix="segment-events"
      segments={[
        { key: "events", label: t("tabs.segments.events"), render: () => <EventsScreen /> },
        { key: "quests", label: t("tabs.segments.quests"), render: () => <QuestsScreen /> },
      ]}
    />
  );
}

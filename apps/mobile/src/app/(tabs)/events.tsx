import { DailyEventBanner } from "@/events/daily-event-banner";
import { PersonalEventCard } from "@/events/personal-event-card";
import { Screen } from "@/layout/screen";

/** Eventler sekmesi: günün ortak eventi ve günün seçimli eventi (Doruk, T36). */
export default function EventsScreen() {
  return (
    <Screen>
      <DailyEventBanner />
      <PersonalEventCard />
    </Screen>
  );
}

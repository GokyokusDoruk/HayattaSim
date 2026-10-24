import { useTranslation } from "react-i18next";

import { SkillsScreen } from "@/screens/skills-screen";
import { TasksScreen } from "@/screens/tasks-screen";
import { Segments } from "@/ui/segments";

/** İşler ve Yetenekler sekmesi (Doruk, T56). */
export default function TasksAndSkills() {
  const { t } = useTranslation();
  return (
    <Segments
      testPrefix="segment-tasks"
      segments={[
        { key: "tasks", label: t("tabs.segments.tasks"), render: () => <TasksScreen /> },
        { key: "skills", label: t("tabs.segments.skills"), render: () => <SkillsScreen /> },
      ]}
    />
  );
}

/* eslint-disable @typescript-eslint/no-require-imports -- Metro görselleri yalnız require ile bağlar */
// Doruk'un verdiği fotoğraflar (T52); Metro require'ı statik ister, bu yüzden tek tek yazılır.
import type { ImageSourcePropType } from "react-native";

import type { TaskCategory } from "@hayattasim/shared";

export const CATEGORY_PHOTOS: Record<TaskCategory, readonly ImageSourcePropType[]> = {
  physical: [
    require("../../assets/backgrounds/physical/1.jpg"),
    require("../../assets/backgrounds/physical/2.jpg"),
    require("../../assets/backgrounds/physical/3.jpg"),
    require("../../assets/backgrounds/physical/4.jpg"),
    require("../../assets/backgrounds/physical/5.jpg"),
  ],
  mental: [
    require("../../assets/backgrounds/mental/1.jpg"),
    require("../../assets/backgrounds/mental/2.jpg"),
    require("../../assets/backgrounds/mental/3.jpg"),
    require("../../assets/backgrounds/mental/4.jpg"),
    require("../../assets/backgrounds/mental/5.jpg"),
  ],
  financial: [
    require("../../assets/backgrounds/financial/1.jpg"),
    require("../../assets/backgrounds/financial/2.jpg"),
    require("../../assets/backgrounds/financial/3.jpg"),
    require("../../assets/backgrounds/financial/4.jpg"),
    require("../../assets/backgrounds/financial/5.jpg"),
  ],
  religion: [
    require("../../assets/backgrounds/religion/1.jpg"),
    require("../../assets/backgrounds/religion/2.jpg"),
    require("../../assets/backgrounds/religion/3.jpg"),
    require("../../assets/backgrounds/religion/4.jpg"),
    require("../../assets/backgrounds/religion/5.jpg"),
  ],
  team: [
    require("../../assets/backgrounds/team/1.jpg"),
    require("../../assets/backgrounds/team/2.jpg"),
    require("../../assets/backgrounds/team/3.jpg"),
    require("../../assets/backgrounds/team/4.jpg"),
    require("../../assets/backgrounds/team/5.jpg"),
  ],
  ideology: [
    require("../../assets/backgrounds/ideology/1.jpg"),
    require("../../assets/backgrounds/ideology/2.jpg"),
    require("../../assets/backgrounds/ideology/3.jpg"),
    require("../../assets/backgrounds/ideology/4.jpg"),
    require("../../assets/backgrounds/ideology/5.jpg"),
  ],
};

export type TabPhotoName =
  "skills" | "tasks" | "events" | "quests" | "friends" | "trades" | "messages" | "profile";
export const TAB_PHOTOS: Record<TabPhotoName, ImageSourcePropType> = {
  skills: require("../../assets/backgrounds/tabs/skills.jpg"),
  tasks: require("../../assets/backgrounds/tabs/tasks.jpg"),
  events: require("../../assets/backgrounds/tabs/events.jpg"),
  quests: require("../../assets/backgrounds/tabs/quests.jpg"),
  friends: require("../../assets/backgrounds/tabs/friends.jpg"),
  trades: require("../../assets/backgrounds/tabs/trades.jpg"),
  messages: require("../../assets/backgrounds/tabs/messages.jpg"),
  profile: require("../../assets/backgrounds/tabs/profile.jpg"),
};

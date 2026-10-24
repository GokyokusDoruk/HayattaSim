import { useTranslation } from "react-i18next";

import { FriendsScreen } from "@/screens/friends-screen";
import { HomeScreen } from "@/screens/home-screen";
import { Segments } from "@/ui/segments";

/** Profil ve Arkadaşlar sekmesi (Doruk, T56). */
export default function ProfileAndFriends() {
  const { t } = useTranslation();
  return (
    <Segments
      testPrefix="segment-home"
      segments={[
        { key: "profile", label: t("tabs.segments.profile"), render: () => <HomeScreen /> },
        { key: "friends", label: t("tabs.segments.friends"), render: () => <FriendsScreen /> },
      ]}
    />
  );
}

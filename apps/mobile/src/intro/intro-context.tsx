import AsyncStorage from "@react-native-async-storage/async-storage";
import { createContext, type ReactNode, useCallback, useContext, useEffect, useState } from "react";

import { loadIntroSeen, saveIntroSeen } from "./intro-store";

interface IntroValue {
  /** `null`: cihazdaki kayıt okunuyor. */
  seen: boolean | null;
  markSeen(): void;
}

const IntroContext = createContext<IntroValue>({ seen: null, markSeen: () => undefined });

/** Oyunu tanıtan ilk ekranın bu hesap için gösterilip gösterilmediğini tutar. */
export function IntroProvider({
  accountId,
  children,
}: {
  accountId: string | null;
  children: ReactNode;
}) {
  const [seen, setSeen] = useState<boolean | null>(null);

  useEffect(() => {
    setSeen(null);
    if (!accountId) return;
    let active = true;
    void loadIntroSeen(AsyncStorage, accountId).then((value) => active && setSeen(value));
    return () => {
      active = false;
    };
  }, [accountId]);

  const markSeen = useCallback(() => {
    setSeen(true);
    if (accountId) void saveIntroSeen(AsyncStorage, accountId);
  }, [accountId]);

  return <IntroContext.Provider value={{ seen, markSeen }}>{children}</IntroContext.Provider>;
}

export const useIntro = () => useContext(IntroContext);

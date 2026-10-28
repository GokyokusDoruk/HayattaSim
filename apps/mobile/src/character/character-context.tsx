import { type AvatarId, type Gender, type SkinTone, seasonBounds } from "@hayattasim/shared";
import { createContext, type ReactNode, useContext, useEffect, useMemo, useState } from "react";

import { authClient, useAuth } from "@/auth/auth-context";

import {
  type Character,
  createCharacter,
  fetchCharacter,
  updateAppearance,
} from "./character-client";

type CharacterState =
  | { status: "loading" }
  | { status: "error" }
  | { status: "none" }
  | { status: "ready"; character: Character };

interface CharacterContextValue {
  state: CharacterState;
  create(input: {
    name: string;
    avatarId: AvatarId;
    gender: Gender;
    skinTone: SkinTone;
  }): Promise<void>;
  /** Cinsiyet ve ten rengini değiştirir; sunucu kaydedince profil karakteri güncellenir. */
  setAppearance(appearance: { gender: Gender; skinTone: SkinTone }): Promise<void>;
  /** Başlangıç puanı dağıtıldı; ana ekrana geçilir. */
  markStarted(): void;
  /** Sunucunun döndüğü güncel karakter (ör. meslek seçildikten sonra). */
  replace(character: Character): void;
  reload(): void;
}

/** Sezonun bitip bitmediği bu aralıkla denetlenir. */
const SEASON_CHECK_MS = 30_000;

const CharacterContext = createContext<CharacterContextValue | null>(null);

/** Giriş yapan oyuncunun bu sezondaki karakterini yükler; yoksa oluşturma ekranı açılır. */
export function CharacterProvider({ children }: { children: ReactNode }) {
  const { state: auth } = useAuth();
  const accountId = auth.status === "signedIn" ? auth.account.id : null;
  const [state, setState] = useState<CharacterState>({ status: "loading" });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (!accountId) {
      setState({ status: "loading" });
      return;
    }
    let active = true;
    setState({ status: "loading" });
    fetchCharacter(authClient).then(
      (character) => {
        if (active) setState(character ? { status: "ready", character } : { status: "none" });
      },
      () => {
        if (active) setState({ status: "error" });
      },
    );
    return () => {
      active = false;
    };
  }, [accountId, attempt]);

  // Sezon bitince karakter yeniden yüklenir: yeni sezonda karakter yoktur, oluşturma ekranı açılır.
  const seasonKey = state.status === "ready" ? state.character.seasonKey : null;
  useEffect(() => {
    if (!seasonKey) return;
    const endsAt = seasonBounds(seasonKey).endsAt.getTime();
    const timer = setInterval(() => {
      if (Date.now() >= endsAt) setAttempt((n) => n + 1);
    }, SEASON_CHECK_MS);
    return () => clearInterval(timer);
  }, [seasonKey]);

  const value = useMemo<CharacterContextValue>(
    () => ({
      state,
      create: async (input) => {
        const character = await createCharacter(authClient, input);
        setState({ status: "ready", character });
      },
      setAppearance: async (appearance) => {
        const character = await updateAppearance(authClient, appearance);
        setState({ status: "ready", character });
      },
      markStarted: () =>
        setState((s) =>
          s.status === "ready"
            ? { status: "ready", character: { ...s.character, startingPointsPending: false } }
            : s,
        ),
      replace: (character) => setState({ status: "ready", character }),
      reload: () => setAttempt((n) => n + 1),
    }),
    [state],
  );

  return <CharacterContext.Provider value={value}>{children}</CharacterContext.Provider>;
}

export function useCharacter(): CharacterContextValue {
  const value = useContext(CharacterContext);
  if (!value) throw new Error("useCharacter, CharacterProvider içinde kullanılmalı");
  return value;
}

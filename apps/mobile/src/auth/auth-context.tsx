import type { Language } from "@hayattasim/i18n";
import { createContext, type ReactNode, useContext, useEffect, useMemo, useState } from "react";

import { i18n, setLanguage } from "@/i18n";

import { type Account, AuthClient, type RegisterInput } from "./auth-client";
import { tokenStorage } from "./token-storage";

/** API adresi; iPhone'da denerken apps/mobile/.env içinde bilgisayarın yerel IP'si yazılır. */
export const API_URL = process.env.EXPO_PUBLIC_API_URL ?? "http://localhost:3000";

export const authClient = new AuthClient(API_URL, tokenStorage);

type AuthState =
  { status: "loading" } | { status: "signedOut" } | { status: "signedIn"; account: Account };

interface AuthContextValue {
  state: AuthState;
  login(email: string, password: string): Promise<void>;
  /** Kullanıcı adı + şifre: ilk girişte hesap açılır, sonra aynı bilgilerle girilir. */
  enter(username: string, password: string): Promise<void>;
  register(input: Omit<RegisterInput, "language">): Promise<void>;
  /** Misafir girişi: yalnızca karakter adı; çıkışta hesap ve karakter silinir. */
  guest(name: string): Promise<void>;
  logout(): Promise<void>;
  /** E-postadaki bağlantıyla yeni şifreyi kaydeder ve oturum açar. */
  resetPassword(token: string, password: string): Promise<void>;
  /** Hesabı kalıcı olarak siler ve çıkış yapar; şifre yanlışsa hata fırlatır. */
  deleteAccount(password: string): Promise<void>;
  /** Dili anında değiştirir, cihazda saklar; giriş yapılmışsa hesaba da yazar. */
  changeLanguage(language: Language): Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

/** Girişten sonra hesaptaki dil cihazdaki tercihin önüne geçer. */
async function applyAccountLanguage(account: Account) {
  if (i18n.resolvedLanguage !== account.language) await setLanguage(account.language);
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<AuthState>({ status: "loading" });

  useEffect(() => {
    authClient.onSignedOut = () => setState({ status: "signedOut" });
    void authClient.restore().then(async (account) => {
      if (account) await applyAccountLanguage(account);
      setState(account ? { status: "signedIn", account } : { status: "signedOut" });
    });
  }, []);

  const value = useMemo<AuthContextValue>(() => {
    const signIn = async (account: Account) => {
      await applyAccountLanguage(account);
      setState({ status: "signedIn", account });
    };
    return {
      state,
      login: async (email, password) => signIn(await authClient.login(email, password)),
      enter: async (username, password) =>
        signIn(
          await authClient.enter(username, password, i18n.resolvedLanguage === "en" ? "en" : "tr"),
        ),
      register: async (input) =>
        signIn(
          await authClient.register({
            ...input,
            language: i18n.resolvedLanguage === "en" ? "en" : "tr",
          }),
        ),
      guest: async (name) =>
        signIn(await authClient.guest(name, i18n.resolvedLanguage === "en" ? "en" : "tr")),
      logout: async () => {
        await authClient.logout();
        setState({ status: "signedOut" });
      },
      resetPassword: async (token, password) =>
        signIn(await authClient.resetPassword(token, password)),
      deleteAccount: async (password) => {
        await authClient.deleteAccount(password);
        setState({ status: "signedOut" });
      },
      changeLanguage: async (language) => {
        await setLanguage(language);
        if (state.status !== "signedIn") return;
        try {
          const account = await authClient.updateLanguage(language);
          setState({ status: "signedIn", account });
        } catch {
          // Hesaba yazılamasa da dil bu cihazda değişmiş olur; bir sonraki seçimde yeniden denenir.
        }
      },
    };
  }, [state]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const value = useContext(AuthContext);
  if (!value) throw new Error("useAuth, AuthProvider içinde kullanılmalı");
  return value;
}

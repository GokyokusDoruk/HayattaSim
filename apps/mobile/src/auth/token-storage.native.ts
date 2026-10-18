import * as SecureStore from "expo-secure-store";

import type { TokenStorage } from "./auth-client";

// iOS: yenileme belirteci cihazın şifreli anahtar zincirinde (Keychain) saklanır.
const KEY = "hayattasim.refreshToken";

export const tokenStorage: TokenStorage = {
  get: () => SecureStore.getItemAsync(KEY).catch(() => null),
  set: (token) => SecureStore.setItemAsync(KEY, token).catch(() => {}),
  clear: () => SecureStore.deleteItemAsync(KEY).catch(() => {}),
};

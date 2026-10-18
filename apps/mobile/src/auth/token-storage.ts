import AsyncStorage from "@react-native-async-storage/async-storage";

import type { TokenStorage } from "./auth-client";

// Web: yenileme belirteci tarayıcı deposunda (localStorage) durur. iOS sürümü: token-storage.native.ts.
const KEY = "hayattasim.refreshToken";

export const tokenStorage: TokenStorage = {
  get: () => AsyncStorage.getItem(KEY).catch(() => null),
  set: (token) => AsyncStorage.setItem(KEY, token).catch(() => {}),
  clear: () => AsyncStorage.removeItem(KEY).catch(() => {}),
};

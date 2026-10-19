import { ApiError } from "./auth-client";

const ACCOUNT_ERRORS = ["WRONG_PASSWORD", "RATE_LIMITED", "NETWORK"] as const;
export type AccountErrorKey = (typeof ACCOUNT_ERRORS)[number] | "UNKNOWN";

/** Hesap silme hatasını `account.errors.*` metin anahtarına çevirir. */
export function accountErrorKey(err: unknown): AccountErrorKey {
  if (!(err instanceof ApiError)) return "UNKNOWN";
  return (ACCOUNT_ERRORS as readonly string[]).includes(err.code)
    ? (err.code as AccountErrorKey)
    : "UNKNOWN";
}

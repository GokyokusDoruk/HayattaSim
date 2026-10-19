import { ApiError } from "./auth-client";

/** Sunucu hatasını `auth.errors.*` metin anahtarına çevirir. */
export function errorKey(
  err: unknown,
):
  | "emailTaken"
  | "invalidCredentials"
  | "loginLocked"
  | "invalidResetToken"
  | "network"
  | "unknown" {
  if (!(err instanceof ApiError)) return "unknown";
  switch (err.code) {
    case "EMAIL_TAKEN":
      return "emailTaken";
    case "INVALID_CREDENTIALS":
      return "invalidCredentials";
    case "LOGIN_LOCKED":
      return "loginLocked";
    case "INVALID_RESET_TOKEN":
      return "invalidResetToken";
    case "NETWORK":
      return "network";
    default:
      return "unknown";
  }
}

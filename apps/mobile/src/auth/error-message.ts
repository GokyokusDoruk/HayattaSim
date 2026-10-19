import { ApiError } from "./auth-client";

/** Sunucu hatasını `auth.errors.*` metin anahtarına çevirir. */
export function errorKey(
  err: unknown,
): "emailTaken" | "invalidCredentials" | "rateLimited" | "network" | "unknown" {
  if (!(err instanceof ApiError)) return "unknown";
  switch (err.code) {
    case "EMAIL_TAKEN":
      return "emailTaken";
    case "INVALID_CREDENTIALS":
      return "invalidCredentials";
    case "RATE_LIMITED":
      return "rateLimited";
    case "NETWORK":
      return "network";
    default:
      return "unknown";
  }
}

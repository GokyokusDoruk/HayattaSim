import { PASSWORD_RESET_TTL_MINUTES } from "@hayattasim/shared";
import type { Language } from "../generated/prisma/client.js";
import type { Mail } from "./mailer.js";

/** Şifre sıfırlama e-postası, hesabın dilinde. */
export function passwordResetMail(
  to: string,
  firstName: string,
  link: string,
  language: Language,
): Mail {
  const minutes = PASSWORD_RESET_TTL_MINUTES;
  return language === "en"
    ? {
        to,
        subject: "HayattaSim password reset",
        text: [
          `Hi ${firstName},`,
          "",
          "Open this link to set a new password:",
          link,
          "",
          `The link works once and expires in ${minutes} minutes.`,
          "If you didn't ask for this, you can ignore this email; your password stays the same.",
        ].join("\n"),
      }
    : {
        to,
        subject: "HayattaSim şifre sıfırlama",
        text: [
          `Merhaba ${firstName},`,
          "",
          "Yeni şifre belirlemek için bu bağlantıyı aç:",
          link,
          "",
          `Bağlantı bir kez kullanılır ve ${minutes} dakika geçerlidir.`,
          "Bunu sen istemediysen bu e-postayı yok sayabilirsin; şifren değişmez.",
        ].join("\n"),
      };
}

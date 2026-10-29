import type { AvatarId, Gender, Profession, SkinTone } from "@hayattasim/shared";

import { ApiError, type AuthClient } from "../auth/auth-client";

/** Oyuncunun bu sezondaki karakteri (diğer oyuncuların da gördüğü bilgiler). */
export interface Character {
  id: string;
  name: string;
  avatarId: AvatarId;
  gender: Gender;
  skinTone: SkinTone;
  seasonKey: string;
  /** 1. kişisel gün, `YYYY-MM-DD` (İstanbul takvimi). */
  birthDate: string;
  profession: Profession | null;
  /** Başlangıç 1500 puanı henüz dağıtılmadıysa true; oyuncu önce bu adımı tamamlar. */
  startingPointsPending: boolean;
}

export function fetchCharacter(client: AuthClient): Promise<Character | null> {
  return client
    .request<{ character: Character | null }>("GET", "/characters/me")
    .then((res) => res.character);
}

export function createCharacter(
  client: AuthClient,
  input: { name: string; avatarId: AvatarId; gender: Gender; skinTone: SkinTone },
): Promise<Character> {
  return client.request("POST", "/characters", input);
}

/** Cinsiyet ve ten rengini değiştirir (3D profil karakteri buna göre çizilir). */
export function updateAppearance(
  client: AuthClient,
  appearance: { gender: Gender; skinTone: SkinTone },
): Promise<Character> {
  return client.request("PATCH", "/characters/me/appearance", appearance);
}

/** Yetişkinliğe geçen oyuncunun mesleğini seçer (bir kez, sezon sonuna kadar). */
export function chooseProfession(client: AuthClient, profession: Profession): Promise<Character> {
  return client.request("POST", "/characters/me/profession", { profession });
}

/** Meslek seçme hatasının metin anahtarı: `profession.errors.<anahtar>`. */
export type ProfessionErrorKey = "PROFESSION_TOO_EARLY" | "NETWORK" | "UNKNOWN";

export function professionErrorKey(err: unknown): ProfessionErrorKey | "PROFESSION_ALREADY_CHOSEN" {
  if (!(err instanceof ApiError)) return "UNKNOWN";
  if (
    err.code === "PROFESSION_TOO_EARLY" ||
    err.code === "PROFESSION_ALREADY_CHOSEN" ||
    err.code === "NETWORK"
  ) {
    return err.code;
  }
  return "UNKNOWN";
}

/** Karakter oluşturma hatasının metin anahtarı: `character.errors.<anahtar>`. */
export type CreateErrorKey =
  | "nameTaken"
  | "characterExists"
  | "tooShort"
  | "tooLong"
  | "invalidCharacters"
  | "required"
  | "network"
  | "unknown";

/** Sunucu hatasını ad alanının altında ya da formun üstünde gösterilecek metne çevirir. */
export function createErrorKey(err: unknown): { field: boolean; key: CreateErrorKey } {
  if (!(err instanceof ApiError)) return { field: false, key: "unknown" };
  if (err.code === "NAME_TAKEN") return { field: true, key: "nameTaken" };
  if (err.code === "CHARACTER_EXISTS") return { field: false, key: "characterExists" };
  if (err.code === "NETWORK") return { field: false, key: "network" };
  const nameError = err.fields.name;
  if (
    nameError === "tooShort" ||
    nameError === "tooLong" ||
    nameError === "invalidCharacters" ||
    nameError === "required"
  ) {
    return { field: true, key: nameError };
  }
  return { field: false, key: "unknown" };
}

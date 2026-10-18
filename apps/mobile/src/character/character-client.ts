import type { AvatarId } from "@hayattasim/shared";

import { ApiError, type AuthClient } from "../auth/auth-client";

/** Oyuncunun bu sezondaki karakteri (diğer oyuncuların da gördüğü bilgiler). */
export interface Character {
  id: string;
  name: string;
  avatarId: AvatarId;
  seasonKey: string;
  /** 1. kişisel gün, `YYYY-MM-DD` (İstanbul takvimi). */
  birthDate: string;
  profession: "WHITE_COLLAR" | "WORKER" | "ARTIST" | null;
  /** Başlangıç 2000 puanı henüz dağıtılmadıysa true; oyuncu önce bu adımı tamamlar. */
  startingPointsPending: boolean;
}

export function fetchCharacter(client: AuthClient): Promise<Character | null> {
  return client
    .request<{ character: Character | null }>("GET", "/characters/me")
    .then((res) => res.character);
}

export function createCharacter(
  client: AuthClient,
  input: { name: string; avatarId: AvatarId },
): Promise<Character> {
  return client.request("POST", "/characters", input);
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

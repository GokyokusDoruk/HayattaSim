import type { KeyValueStorage } from "@/i18n/language-store";

/** Tanıtımı görmüş hesaplar bu cihazda saklanır; her hesabın anahtarı ayrıdır. */
export const introKey = (accountId: string) => `hayattasim.intro.${accountId}`;

/** Okunamazsa (ör. gizli mod kısıtı) tanıtım görülmemiş sayılır: gösterip geçmek zarar vermez. */
export async function loadIntroSeen(storage: KeyValueStorage, accountId: string): Promise<boolean> {
  try {
    return (await storage.getItem(introKey(accountId))) === "1";
  } catch {
    return false;
  }
}

export async function saveIntroSeen(storage: KeyValueStorage, accountId: string): Promise<void> {
  try {
    await storage.setItem(introKey(accountId), "1");
  } catch {
    // Kaydedilemese de bu oturumda tanıtım bir daha gösterilmez.
  }
}

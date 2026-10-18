import { hash, verify } from "@node-rs/argon2";

// argon2id, kütüphanenin varsayılan (OWASP önerisine uygun) bellek/zaman ayarlarıyla.

export function hashPassword(password: string): Promise<string> {
  return hash(password);
}

export async function verifyPassword(passwordHash: string, password: string): Promise<boolean> {
  try {
    return await verify(passwordHash, password);
  } catch {
    return false;
  }
}

let dummyHash: Promise<string> | undefined;

/**
 * Olmayan bir e-postayla girişte de bir şifre doğrulaması yapılır; böylece yanıt süresinden
 * "bu e-posta kayıtlı mı" bilgisi sızmaz.
 */
export async function burnPasswordCheck(password: string): Promise<void> {
  dummyHash ??= hashPassword("hayattasim-sahte-sifre");
  await verifyPassword(await dummyHash, password);
}

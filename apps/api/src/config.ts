export interface AppConfig {
  port: number;
  databaseUrl: string;
  redisUrl: string;
  /** BullMQ anahtarlarının Redis'teki ön eki; testler kendi ön ekini kullanır. */
  queuePrefix: string;
  /** Erişim belirteçlerini (JWT) imzalayan gizli anahtar. */
  jwtSecret: string;
  /** API'yi tarayıcıdan çağırabilecek adresler (Expo web). */
  corsOrigins: string[];
  /** Hız sınırları açık mı; yalnızca testlerde `RATE_LIMIT=off` ile kapatılır. */
  rateLimit: boolean;
}

export class AppConfigError extends Error {}

/** Yalnızca geliştirmede, JWT_SECRET verilmemişse kullanılır; production'da anahtar zorunludur. */
export const DEV_JWT_SECRET = "hayattasim-yerel-gelistirme-anahtari-degistir";
const MIN_JWT_SECRET_LENGTH = 32;

/** Ortam değişkenlerini okur; eksik ya da hatalı değerde açıklayıcı hata verir. */
export function loadConfig(env: NodeJS.ProcessEnv = process.env): AppConfig {
  const production = env.NODE_ENV === "production";
  const required = ["DATABASE_URL", "REDIS_URL", ...(production ? ["JWT_SECRET"] : [])];
  const missing = required.filter((key) => !env[key]);
  if (missing.length > 0) {
    throw new AppConfigError(
      `Eksik ortam değişkeni: ${missing.join(", ")}. Kök klasörde .env.example dosyasını .env adıyla kopyala.`,
    );
  }

  const port = Number(env.API_PORT ?? 3000);
  if (!Number.isInteger(port) || port <= 0 || port > 65535) {
    throw new AppConfigError(`API_PORT geçersiz: ${env.API_PORT}`);
  }

  const jwtSecret = env.JWT_SECRET || DEV_JWT_SECRET;
  if (jwtSecret.length < MIN_JWT_SECRET_LENGTH) {
    throw new AppConfigError(`JWT_SECRET en az ${MIN_JWT_SECRET_LENGTH} karakter olmalı.`);
  }
  if (production && jwtSecret === DEV_JWT_SECRET) {
    throw new AppConfigError("JWT_SECRET production'da geliştirme anahtarı olamaz.");
  }

  const corsOrigins = (env.CORS_ORIGINS ?? "http://localhost:8081")
    .split(",")
    .map((origin) => origin.trim())
    .filter(Boolean);

  return {
    port,
    databaseUrl: env.DATABASE_URL!,
    redisUrl: env.REDIS_URL!,
    queuePrefix: env.QUEUE_PREFIX || "hayattasim",
    jwtSecret,
    corsOrigins,
    rateLimit: env.RATE_LIMIT !== "off",
  };
}

export interface AppConfig {
  port: number;
  databaseUrl: string;
  redisUrl: string;
}

export class AppConfigError extends Error {}

/** Ortam değişkenlerini okur; eksik ya da hatalı değerde açıklayıcı hata verir. */
export function loadConfig(env: NodeJS.ProcessEnv = process.env): AppConfig {
  const missing = ["DATABASE_URL", "REDIS_URL"].filter((key) => !env[key]);
  if (missing.length > 0) {
    throw new AppConfigError(
      `Eksik ortam değişkeni: ${missing.join(", ")}. Kök klasörde .env.example dosyasını .env adıyla kopyala.`,
    );
  }

  const port = Number(env.API_PORT ?? 3000);
  if (!Number.isInteger(port) || port <= 0 || port > 65535) {
    throw new AppConfigError(`API_PORT geçersiz: ${env.API_PORT}`);
  }

  return { port, databaseUrl: env.DATABASE_URL!, redisUrl: env.REDIS_URL! };
}

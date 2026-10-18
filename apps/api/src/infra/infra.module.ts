import { Global, Inject, Logger, Module, type OnApplicationShutdown } from "@nestjs/common";
import { Redis } from "ioredis";
import pg from "pg";
import { APP_CONFIG } from "../tokens.js";
import type { AppConfig } from "../config.js";

/** PostgreSQL bağlantı havuzu. Görev 2.1'de Prisma istemcisi bunun yerini alacak. */
export class Database extends pg.Pool {}

export { Redis };

const logger = new Logger("Infra");

@Global()
@Module({
  providers: [
    {
      provide: Database,
      inject: [APP_CONFIG],
      useFactory: (config: AppConfig) => {
        const pool = new Database({
          connectionString: config.databaseUrl,
          connectionTimeoutMillis: 2000,
        });
        pool.on("error", (err) => logger.warn(`PostgreSQL: ${err.message}`));
        return pool;
      },
    },
    {
      provide: Redis,
      inject: [APP_CONFIG],
      useFactory: (config: AppConfig) => {
        const redis = new Redis(config.redisUrl, { maxRetriesPerRequest: 1 });
        let lastError = "";
        redis.on("error", (err: Error) => {
          // Redis kapalıyken her yeniden denemede aynı hata gelir; yalnızca değişince yaz.
          if (err.message !== lastError) logger.warn(`Redis: ${err.message}`);
          lastError = err.message;
        });
        redis.on("ready", () => (lastError = ""));
        return redis;
      },
    },
  ],
  exports: [Database, Redis],
})
export class InfraModule implements OnApplicationShutdown {
  constructor(
    @Inject(Database) private readonly db: Database,
    @Inject(Redis) private readonly redis: Redis,
  ) {}

  async onApplicationShutdown(): Promise<void> {
    await Promise.allSettled([this.db.end(), this.redis.quit()]);
  }
}

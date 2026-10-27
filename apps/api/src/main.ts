import "reflect-metadata";
import { existsSync } from "node:fs";
import { Logger } from "@nestjs/common";
import { NestFactory } from "@nestjs/core";
import { AppModule } from "./app.module.js";
import { loadConfig } from "./config.js";
import { RedisIoAdapter } from "./realtime/redis-io.adapter.js";

// Kök klasördeki .env dosyası (varsa) okunur; zaten tanımlı değişkenler ezilmez.
const envFile = new URL("../../../.env", import.meta.url);
if (existsSync(envFile)) process.loadEnvFile(envFile);

const config = loadConfig();
const app = await NestFactory.create(AppModule.forRoot(config));
app.enableShutdownHooks();
// Sunucu/framework bilgisini sızdırma; API yalnız JSON döner, bu yüzden katı başlıklar güvenlidir.
app.getHttpAdapter().getInstance().disable("x-powered-by");
app.use(
  (_req: unknown, res: { setHeader(name: string, value: string): void }, next: () => void) => {
    res.setHeader("X-Content-Type-Options", "nosniff");
    res.setHeader("X-Frame-Options", "DENY");
    res.setHeader("Referrer-Policy", "no-referrer");
    res.setHeader("Strict-Transport-Security", "max-age=31536000; includeSubDomains");
    // Yanıtlar kişisel veri içerir; ara katmanlarda önbelleğe alınmasın (uç nokta isterse ezer).
    res.setHeader("Cache-Control", "no-store");
    next();
  },
);
app.enableCors({ origin: config.corsOrigins });
app.useWebSocketAdapter(new RedisIoAdapter(app, config));
await app.listen(config.port);
new Logger("Main").log(`API hazır: http://localhost:${config.port}/health`);

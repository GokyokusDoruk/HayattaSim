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
app.enableCors({ origin: config.corsOrigins });
app.useWebSocketAdapter(new RedisIoAdapter(app, config));
await app.listen(config.port);
new Logger("Main").log(`API hazır: http://localhost:${config.port}/health`);

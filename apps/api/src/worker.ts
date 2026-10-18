import "reflect-metadata";
import { existsSync } from "node:fs";
import { Logger } from "@nestjs/common";
import { NestFactory } from "@nestjs/core";
import { loadConfig } from "./config.js";
import { WorkerModule } from "./worker/worker.module.js";

// Kök klasördeki .env dosyası (varsa) okunur; zaten tanımlı değişkenler ezilmez.
const envFile = new URL("../../../.env", import.meta.url);
if (existsSync(envFile)) process.loadEnvFile(envFile);

const app = await NestFactory.createApplicationContext(WorkerModule.forRoot(loadConfig()));
app.enableShutdownHooks();
new Logger("Main").log("Worker süreci başladı");

import type { INestApplicationContext } from "@nestjs/common";
import { IoAdapter } from "@nestjs/platform-socket.io";
import { createAdapter } from "@socket.io/redis-adapter";
import { Redis } from "ioredis";
import type { Server, ServerOptions } from "socket.io";
import type { AppConfig } from "../config.js";
import { realtimeKey } from "./realtime.js";

/**
 * Socket.IO sunucusu: CORS ayarı API ile aynı; Redis adaptörü sayesinde worker'ın yayınladığı
 * olaylar (ve birden çok API örneği varsa diğerlerininkiler) bağlı oyunculara ulaşır.
 */
export class RedisIoAdapter extends IoAdapter {
  private readonly pub: Redis;
  private readonly sub: Redis;

  constructor(
    app: INestApplicationContext,
    private readonly config: AppConfig,
  ) {
    super(app);
    this.pub = new Redis(config.redisUrl);
    this.sub = this.pub.duplicate();
  }

  override createIOServer(port: number, options?: ServerOptions): Server {
    const server = super.createIOServer(port, {
      ...options,
      cors: { origin: this.config.corsOrigins },
    } as ServerOptions) as Server;
    server.adapter(createAdapter(this.pub, this.sub, { key: realtimeKey(this.config) }));
    return server;
  }

  override async dispose(): Promise<void> {
    await Promise.all([this.pub.quit(), this.sub.quit()]);
  }
}

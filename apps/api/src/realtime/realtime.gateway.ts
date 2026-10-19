import { Inject, Logger } from "@nestjs/common";
import { type OnGatewayInit, WebSocketGateway } from "@nestjs/websockets";
import type { Server } from "socket.io";
import { TokenService } from "../auth/token.service.js";
import { accountRoom } from "./realtime.js";

/**
 * Bağlantıda erişim belirteci (`auth.token`) doğrulanır; geçerliyse oyuncu kendi hesap odasına
 * girer, değilse bağlantı `UNAUTHORIZED` ile reddedilir (istemci belirteci yenileyip yeniden dener).
 */
@WebSocketGateway()
export class RealtimeGateway implements OnGatewayInit {
  private readonly logger = new Logger("Realtime");

  constructor(@Inject(TokenService) private readonly tokens: TokenService) {}

  afterInit(server: Server): void {
    server.use((socket, next) => {
      const token: unknown = socket.handshake.auth.token;
      const verify = typeof token === "string" ? this.tokens.verifyAccessToken(token) : null;
      void Promise.resolve(verify).then(
        (accountId) => {
          if (!accountId) return next(new Error("UNAUTHORIZED"));
          void socket.join(accountRoom(accountId));
          next();
        },
        (err: unknown) => {
          this.logger.warn(`Bağlantı doğrulanamadı: ${String(err)}`);
          next(new Error("UNAUTHORIZED"));
        },
      );
    });
  }
}

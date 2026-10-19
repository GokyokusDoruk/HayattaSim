import { Module } from "@nestjs/common";
import { RateLimitModule } from "../rate-limit/rate-limit.js";
import { AuthController } from "./auth.controller.js";
import { AuthGuard } from "./auth.guard.js";
import { AuthService } from "./auth.service.js";
import { TokenService } from "./token.service.js";

@Module({
  imports: [RateLimitModule],
  controllers: [AuthController],
  providers: [AuthService, TokenService, AuthGuard],
  exports: [TokenService, AuthGuard, RateLimitModule],
})
export class AuthModule {}

import { Module } from "@nestjs/common";
import { MailModule } from "../mail/mailer.js";
import { RateLimitModule } from "../rate-limit/rate-limit.js";
import { AuthController } from "./auth.controller.js";
import { AuthGuard } from "./auth.guard.js";
import { AuthService } from "./auth.service.js";
import { LoginAttempts } from "./login-attempts.js";
import { TokenService } from "./token.service.js";

@Module({
  imports: [RateLimitModule, MailModule],
  controllers: [AuthController],
  providers: [AuthService, TokenService, AuthGuard, LoginAttempts],
  exports: [TokenService, AuthGuard, RateLimitModule],
})
export class AuthModule {}

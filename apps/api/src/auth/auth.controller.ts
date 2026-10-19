import { Body, Controller, HttpCode, Inject, Post } from "@nestjs/common";
import {
  EMAIL_MAX_LENGTH,
  NAME_MAX_LENGTH,
  PASSWORD_MAX_LENGTH,
  PASSWORD_MIN_LENGTH,
} from "@hayattasim/shared";
import { z } from "zod";
import { parseBody } from "../common/validation.js";
import { type AuthResult, AuthService } from "./auth.service.js";

const name = z.string().trim().min(1).max(NAME_MAX_LENGTH);
const email = z.string().trim().max(EMAIL_MAX_LENGTH).pipe(z.email());
const password = z.string().min(PASSWORD_MIN_LENGTH).max(PASSWORD_MAX_LENGTH);

const registerSchema = z.object({
  firstName: name,
  lastName: name,
  email,
  password,
  /** "13 yaşından büyüğüm" kutusu işaretlenmeden kayıt olunamaz. */
  ageConfirmed: z.literal(true),
  language: z.enum(["tr", "en"]).default("tr"),
});

const loginSchema = z.object({
  email: z.string().trim().min(1).max(EMAIL_MAX_LENGTH),
  password: z.string().min(1).max(PASSWORD_MAX_LENGTH),
});

const refreshSchema = z.object({ refreshToken: z.string().min(1).max(200) });
const resetRequestSchema = z.object({ email: z.string().trim().min(1).max(EMAIL_MAX_LENGTH) });
const resetSchema = z.object({ token: z.string().min(1).max(200), password });

@Controller("auth")
export class AuthController {
  constructor(@Inject(AuthService) private readonly auth: AuthService) {}

  @Post("register")
  register(@Body() body: unknown): Promise<AuthResult> {
    const { firstName, lastName, email, password, language } = parseBody(registerSchema, body);
    return this.auth.register({ firstName, lastName, email, password, language });
  }

  @Post("login")
  @HttpCode(200)
  login(@Body() body: unknown): Promise<AuthResult> {
    const { email, password } = parseBody(loginSchema, body);
    return this.auth.login(email, password);
  }

  @Post("refresh")
  @HttpCode(200)
  refresh(@Body() body: unknown): Promise<AuthResult> {
    return this.auth.refresh(parseBody(refreshSchema, body).refreshToken);
  }

  @Post("logout")
  @HttpCode(204)
  async logout(@Body() body: unknown): Promise<void> {
    await this.auth.logout(parseBody(refreshSchema, body).refreshToken);
  }

  /** Şifre sıfırlama bağlantısını e-postaya gönderir; e-posta kayıtlı olmasa da 204 döner. */
  @Post("password-reset/request")
  @HttpCode(204)
  async requestPasswordReset(@Body() body: unknown): Promise<void> {
    await this.auth.requestPasswordReset(parseBody(resetRequestSchema, body).email);
  }

  /** Bağlantıdaki belirteçle yeni şifreyi yazar ve oturum açar; 400 INVALID_RESET_TOKEN. */
  @Post("password-reset/confirm")
  @HttpCode(200)
  resetPassword(@Body() body: unknown): Promise<AuthResult> {
    const { token, password } = parseBody(resetSchema, body);
    return this.auth.resetPassword(token, password);
  }
}

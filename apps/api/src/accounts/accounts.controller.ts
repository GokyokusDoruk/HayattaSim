import {
  Body,
  Controller,
  Get,
  HttpCode,
  Inject,
  Patch,
  Post,
  UnauthorizedException,
  UseGuards,
} from "@nestjs/common";
import { PASSWORD_MAX_LENGTH } from "@hayattasim/shared";
import { z } from "zod";
import { AuthGuard, CurrentAccountId } from "../auth/auth.guard.js";
import { type PrivateAccount, toPrivateAccount } from "../auth/auth.service.js";
import { parseBody } from "../common/validation.js";
import { Database } from "../infra/infra.module.js";
import { RateLimit } from "../rate-limit/rate-limit.js";
import { AccountDeletionService } from "./account-deletion.service.js";

const updateSchema = z.object({ language: z.enum(["tr", "en"]) });
const deleteSchema = z.object({ password: z.string().min(1).max(PASSWORD_MAX_LENGTH) });

/** Giriş yapmış oyuncunun kendi (özel) hesabı. */
@Controller("me")
@UseGuards(AuthGuard)
export class AccountsController {
  constructor(
    @Inject(Database) private readonly db: Database,
    @Inject(AccountDeletionService) private readonly deletion: AccountDeletionService,
  ) {}

  @Get()
  async me(@CurrentAccountId() accountId: string): Promise<PrivateAccount> {
    const account = await this.db.account.findUnique({ where: { id: accountId } });
    // Belirteç geçerli ama hesap silinmiş olabilir.
    if (!account) throw new UnauthorizedException({ statusCode: 401, code: "UNAUTHORIZED" });
    return toPrivateAccount(account);
  }

  /** Dil tercihini hesaba yazar; sonraki girişlerde cihazdaki tercihin önüne geçer. */
  @Patch()
  async update(
    @CurrentAccountId() accountId: string,
    @Body() body: unknown,
  ): Promise<PrivateAccount> {
    const { language } = parseBody(updateSchema, body);
    const { count } = await this.db.account.updateMany({
      where: { id: accountId },
      data: { language },
    });
    if (count === 0) throw new UnauthorizedException({ statusCode: 401, code: "UNAUTHORIZED" });
    return this.me(accountId);
  }

  /**
   * Hesabı şifreyle onaylayıp kalıcı olarak siler (T33). Şifre yanlışsa 403 WRONG_PASSWORD;
   * çok deneme 429 RATE_LIMITED.
   */
  @Post("delete")
  @HttpCode(204)
  @RateLimit("deleteAccount")
  async delete(@CurrentAccountId() accountId: string, @Body() body: unknown): Promise<void> {
    await this.deletion.delete(accountId, parseBody(deleteSchema, body).password);
  }
}

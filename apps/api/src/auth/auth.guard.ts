import {
  type CanActivate,
  createParamDecorator,
  type ExecutionContext,
  Inject,
  Injectable,
  UnauthorizedException,
} from "@nestjs/common";
import { TokenService } from "./token.service.js";

/** HTTP isteğinin burada kullanılan kısmı. */
interface AuthedRequest {
  headers: { authorization?: string };
  accountId?: string;
}

/** `Authorization: Bearer <erişim belirteci>` başlığını doğrular; hesap kimliğini isteğe ekler. */
@Injectable()
export class AuthGuard implements CanActivate {
  constructor(@Inject(TokenService) private readonly tokens: TokenService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<AuthedRequest>();
    const [scheme, token] = (request.headers.authorization ?? "").split(" ");
    const accountId =
      scheme === "Bearer" && token ? await this.tokens.verifyAccessToken(token) : null;
    if (!accountId) {
      throw new UnauthorizedException({
        statusCode: 401,
        code: "UNAUTHORIZED",
        message: "Giriş yapmalısın.",
      });
    }
    request.accountId = accountId;
    return true;
  }
}

/** AuthGuard'ın doğruladığı hesabın kimliği. */
export const CurrentAccountId = createParamDecorator(
  (_data: unknown, context: ExecutionContext): string =>
    context.switchToHttp().getRequest<AuthedRequest>().accountId!,
);

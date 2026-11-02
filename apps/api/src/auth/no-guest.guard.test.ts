import { ForbiddenException, type ExecutionContext } from "@nestjs/common";
import { describe, expect, it } from "vitest";
import { NoGuestGuard } from "./auth.guard.js";

const context = (isGuest: boolean) =>
  ({ switchToHttp: () => ({ getRequest: () => ({ isGuest }) }) }) as unknown as ExecutionContext;

describe("NoGuestGuard", () => {
  it("kayıtlı oyuncuyu geçirir", () => {
    expect(new NoGuestGuard().canActivate(context(false))).toBe(true);
  });

  it("misafiri 403 GUEST_NOT_ALLOWED ile reddeder", () => {
    try {
      new NoGuestGuard().canActivate(context(true));
      expect.unreachable();
    } catch (err) {
      expect(err).toBeInstanceOf(ForbiddenException);
      expect((err as ForbiddenException).getResponse()).toMatchObject({
        code: "GUEST_NOT_ALLOWED",
      });
    }
  });
});

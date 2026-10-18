import { BadRequestException } from "@nestjs/common";
import type { z } from "zod";

/**
 * İstek gövdesini şemaya göre doğrular. Hatalı alanlar `fields` içinde alan adıyla döner
 * (ör. `{ email: "invalid_format" }`); istemci bu kodları kendi diline çevirir.
 * Özel kurallarda (`code: "custom"`) kod olarak mesaj kullanılır (ör. `{ name: "tooShort" }`).
 */
export function parseBody<T extends z.ZodType>(schema: T, body: unknown): z.output<T> {
  const result = schema.safeParse(body ?? {});
  if (result.success) return result.data;
  const fields: Record<string, string> = {};
  for (const issue of result.error.issues) {
    const field = issue.path.join(".") || "_";
    fields[field] ??= issue.code === "custom" ? issue.message : issue.code;
  }
  throw new BadRequestException({
    statusCode: 400,
    code: "VALIDATION_FAILED",
    message: "İstek geçersiz.",
    fields,
  });
}

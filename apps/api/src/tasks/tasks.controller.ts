import {
  Body,
  Controller,
  Get,
  HttpCode,
  Inject,
  Param,
  ParseUUIDPipe,
  Post,
  Query,
  UseGuards,
} from "@nestjs/common";
import { DIFFICULTIES, TASK_CATEGORIES } from "@hayattasim/shared";
import { z } from "zod";
import { AuthGuard, CurrentAccountId } from "../auth/auth.guard.js";
import { parseBody } from "../common/validation.js";
import { TasksService } from "./tasks.service.js";

const choiceSchema = z.object({
  category: z.enum(TASK_CATEGORIES),
  difficulty: z.enum(DIFFICULTIES),
});
const startSchema = choiceSchema.extend({ templateId: z.string().min(1) });

/** Task adayları, başlatma ve çalışan tasklar (game-rules §8). */
@Controller("tasks")
@UseGuards(AuthGuard)
export class TasksController {
  constructor(@Inject(TasksService) private readonly tasks: TasksService) {}

  /** Ör. `GET /tasks/candidates?category=physical&difficulty=easy` → 3 aday kartı. */
  @Get("candidates")
  candidates(@CurrentAccountId() accountId: string, @Query() query: unknown) {
    const { category, difficulty } = parseBody(choiceSchema, query);
    return this.tasks.candidates(accountId, category, difficulty);
  }

  @Post("start")
  @HttpCode(201)
  start(@CurrentAccountId() accountId: string, @Body() body: unknown) {
    const { category, difficulty, templateId } = parseBody(startSchema, body);
    return this.tasks.start(accountId, category, difficulty, templateId);
  }

  @Get("active")
  active(@CurrentAccountId() accountId: string) {
    return this.tasks.active(accountId);
  }

  /** "Topla": biten taskın kazancı ya da kaybı bakiyelere uygulanır, slot boşalır. */
  @Post(":id/collect")
  @HttpCode(200)
  collect(@CurrentAccountId() accountId: string, @Param("id", ParseUUIDPipe) id: string) {
    return this.tasks.collect(accountId, id);
  }

  /** Süren taskı coinle hemen ve başarılı bitirir: kalan her tam saat 10 coin. */
  @Post(":id/speed-up")
  @HttpCode(200)
  speedUp(@CurrentAccountId() accountId: string, @Param("id", ParseUUIDPipe) id: string) {
    return this.tasks.speedUp(accountId, id);
  }
}

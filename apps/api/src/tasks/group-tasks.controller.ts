import {
  Body,
  Controller,
  Get,
  HttpCode,
  Inject,
  Param,
  ParseUUIDPipe,
  Post,
  UseGuards,
} from "@nestjs/common";
import { GROUP_TASK_MAX_MEMBERS } from "@hayattasim/shared";
import { z } from "zod";
import { AuthGuard, CurrentAccountId } from "../auth/auth.guard.js";
import { parseBody } from "../common/validation.js";
import { type GroupTasksOverview, GroupTasksService } from "./group-tasks.service.js";

const createSchema = z.object({
  templateId: z.string().min(1),
  playerIds: z
    .array(z.uuid())
    .min(1)
    .max(GROUP_TASK_MAX_MEMBERS - 1),
});
const uuid = new ParseUUIDPipe();

/**
 * Grup taskları (görev 6.5). Her istek güncel grup taskı sayfasını döner; kural ihlalleri 409 ve
 * `code` ile gelir (ör. SLOTS_FULL, ALREADY_IN_GROUP_TASK, GROUP_TOO_SMALL).
 */
@Controller("group-tasks")
@UseGuards(AuthGuard)
export class GroupTasksController {
  constructor(@Inject(GroupTasksService) private readonly groups: GroupTasksService) {}

  @Get()
  overview(@CurrentAccountId() accountId: string): Promise<GroupTasksOverview> {
    return this.groups.overview(accountId);
  }

  /** Şablonu seçip arkadaşlarını davet eder. */
  @Post()
  @HttpCode(200)
  create(
    @CurrentAccountId() accountId: string,
    @Body() body: unknown,
  ): Promise<GroupTasksOverview> {
    const { templateId, playerIds } = parseBody(createSchema, body);
    return this.groups.create(accountId, templateId, playerIds);
  }

  @Post(":id/join")
  @HttpCode(200)
  join(@CurrentAccountId() accountId: string, @Param("id", uuid) id: string) {
    return this.groups.join(accountId, id);
  }

  @Post(":id/decline")
  @HttpCode(200)
  decline(@CurrentAccountId() accountId: string, @Param("id", uuid) id: string) {
    return this.groups.decline(accountId, id);
  }

  /** Üye ayrılır; kuran ayrılırsa grup taskı iptal olur. */
  @Post(":id/leave")
  @HttpCode(200)
  leave(@CurrentAccountId() accountId: string, @Param("id", uuid) id: string) {
    return this.groups.leave(accountId, id);
  }

  @Post(":id/start")
  @HttpCode(200)
  start(@CurrentAccountId() accountId: string, @Param("id", uuid) id: string) {
    return this.groups.start(accountId, id);
  }
}

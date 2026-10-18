import { Module } from "@nestjs/common";
import { AuthModule } from "../auth/auth.module.js";
import { SeasonsModule } from "../seasons/seasons.module.js";
import { SkillsController } from "./skills.controller.js";
import { SkillsService } from "./skills.service.js";

@Module({
  imports: [AuthModule, SeasonsModule],
  controllers: [SkillsController],
  providers: [SkillsService],
})
export class SkillsModule {}

import { Module } from "@nestjs/common";
import { AuthModule } from "../auth/auth.module.js";
import { CharactersModule } from "../characters/characters.module.js";
import { DailyEventsModule } from "./daily-events.module.js";
import { PersonalEventsController } from "./personal-events.controller.js";
import { PersonalEventsService } from "./personal-events.service.js";

@Module({
  imports: [AuthModule, CharactersModule, DailyEventsModule],
  controllers: [PersonalEventsController],
  providers: [PersonalEventsService],
})
export class PersonalEventsModule {}

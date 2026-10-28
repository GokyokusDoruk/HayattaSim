import { Module } from "@nestjs/common";
import { AuthModule } from "../auth/auth.module.js";
import { CharactersModule } from "../characters/characters.module.js";
import { AccessoriesController } from "./accessories.controller.js";
import { AccessoriesService } from "./accessories.service.js";

@Module({
  imports: [AuthModule, CharactersModule],
  controllers: [AccessoriesController],
  providers: [AccessoriesService],
  exports: [AccessoriesService],
})
export class AccessoriesModule {}

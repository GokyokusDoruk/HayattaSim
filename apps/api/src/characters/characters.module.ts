import { Module } from "@nestjs/common";
import { AuthModule } from "../auth/auth.module.js";
import { SeasonsModule } from "../seasons/seasons.module.js";
import { CharactersController } from "./characters.controller.js";
import { CharactersService } from "./characters.service.js";

@Module({
  imports: [AuthModule, SeasonsModule],
  controllers: [CharactersController],
  providers: [CharactersService],
  exports: [CharactersService],
})
export class CharactersModule {}

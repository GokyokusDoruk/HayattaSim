import { Module } from "@nestjs/common";
import { AuthModule } from "../auth/auth.module.js";
import { CharactersModule } from "../characters/characters.module.js";
import { AccessoriesController } from "./accessories.controller.js";
import { AccessoriesService } from "./accessories.service.js";
import { ShopController } from "./shop.controller.js";
import { ShopService } from "./shop.service.js";

@Module({
  imports: [AuthModule, CharactersModule],
  controllers: [AccessoriesController, ShopController],
  providers: [AccessoriesService, ShopService],
  exports: [AccessoriesService],
})
export class AccessoriesModule {}

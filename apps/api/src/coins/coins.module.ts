import { Module } from "@nestjs/common";
import { AuthModule } from "../auth/auth.module.js";
import { CoinsController } from "./coins.controller.js";
import { CoinsService } from "./coins.service.js";

@Module({
  imports: [AuthModule],
  controllers: [CoinsController],
  providers: [CoinsService],
  exports: [CoinsService],
})
export class CoinsModule {}

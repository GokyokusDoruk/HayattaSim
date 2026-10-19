import { Module } from "@nestjs/common";
import { AuthModule } from "../auth/auth.module.js";
import { AccountDeletionService } from "./account-deletion.service.js";
import { AccountsController } from "./accounts.controller.js";

@Module({
  imports: [AuthModule],
  controllers: [AccountsController],
  providers: [AccountDeletionService],
})
export class AccountsModule {}

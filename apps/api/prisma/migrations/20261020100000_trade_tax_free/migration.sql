-- AlterEnum
ALTER TYPE "CoinReason" ADD VALUE 'trade_tax_free';

-- AlterTable
ALTER TABLE "accounts" ADD COLUMN     "trade_tax_free" BOOLEAN NOT NULL DEFAULT false;

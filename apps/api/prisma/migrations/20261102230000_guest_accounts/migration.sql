-- Misafir hesaplar: yalnızca karakter adıyla oynanır, çıkışta silinir.
ALTER TABLE "accounts" ADD COLUMN "is_guest" BOOLEAN NOT NULL DEFAULT false;

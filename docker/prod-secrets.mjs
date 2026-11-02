// Güvenli rastgele gizli değerler üretir ve docker/.env.prod dosyasına yazar (yoksa oluşturur).
// Var olan değerlerin üzerine yazmaz. Çalıştır: node docker/prod-secrets.mjs
import { randomBytes } from "node:crypto";
import { existsSync, readFileSync, writeFileSync } from "node:fs";

const file = new URL("./.env.prod", import.meta.url);
const text = existsSync(file)
  ? readFileSync(file, "utf8")
  : readFileSync(new URL("./env.prod.example", import.meta.url), "utf8");
const lines = text.split(/\r?\n/);
const secret = {
  POSTGRES_PASSWORD: () => randomBytes(24).toString("hex"),
  JWT_SECRET: () => randomBytes(48).toString("base64url"),
};
const out = lines.map((line) => {
  const [key, ...rest] = line.split("=");
  if (key in secret && rest.join("=").trim() === "") return `${key}=${secret[key]()}`;
  return line;
});
writeFileSync(file, out.join("\n"));
console.log("docker/.env.prod hazır (gizli değerler üretildi, değerler yazdırılmadı).");

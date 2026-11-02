import { ForbiddenException, Inject, Injectable, UnauthorizedException } from "@nestjs/common";
import { verifyPassword } from "../auth/password.js";
import { Clock } from "../clock/clock.js";
import { Database } from "../infra/infra.module.js";

/**
 * Hesap silme (görev 8.1, T33). Hesap ve ona bağlı her şey (karakterler, puanlar, tasklar,
 * arkadaşlıklar, mesajlar, oturumlar) kalıcı olarak silinir; geri alınamaz. Değişmez sıralama
 * arşivindeki satırlar (yalnızca karakter adı ve puan) kalır. Başkalarını etkileyen kayıtlar önce
 * kapatılır: kurduğu grup sohbeti dağılır, bekleyen grup taskları iptal olur, başlamış grup
 * taskında diğer üyelerin taskı sürer.
 */
@Injectable()
export class AccountDeletionService {
  constructor(
    @Inject(Database) private readonly db: Database,
    @Inject(Clock) private readonly clock: Clock,
  ) {}

  async delete(accountId: string, password: string): Promise<void> {
    const account = await this.db.account.findUnique({ where: { id: accountId } });
    if (!account) throw new UnauthorizedException({ statusCode: 401, code: "UNAUTHORIZED" });
    if (!(await verifyPassword(account.passwordHash, password))) {
      throw new ForbiddenException({
        statusCode: 403,
        code: "WRONG_PASSWORD",
        message: "WRONG_PASSWORD",
      });
    }
    await this.purge(accountId);
  }

  /** Şifre sorulmadan siler: hesap silme (şifre doğrulandıktan sonra) ve misafir temizliği kullanır. */
  async purge(accountId: string): Promise<void> {
    const now = this.clock.now();
    await this.db.$transaction(async (tx) => {
      const characters = await tx.character.findMany({
        where: { accountId },
        select: { id: true },
      });
      const mine = characters.map((c) => c.id);

      // Katıldığı ya da davet edildiği, henüz başlamamış grup taskları herkes için iptal olur
      // (bir üyenin ayrılması gibi).
      await tx.groupTask.updateMany({
        where: { status: "LOBBY", members: { some: { characterId: { in: mine } } } },
        data: { status: "CANCELLED" },
      });
      // Başlamış grup taskı kuranın karakterine bağlıdır: kuran silinirse kayıt başka bir üyeye
      // geçer ki diğer üyelerin taskı silinmesin.
      const started = await tx.groupTask.findMany({
        where: { status: "STARTED", creatorId: { in: mine } },
        select: {
          id: true,
          members: { where: { status: "JOINED", characterId: { notIn: mine } }, take: 1 },
        },
      });
      for (const group of started) {
        const [heir] = group.members;
        if (heir) {
          await tx.groupTask.update({
            where: { id: group.id },
            data: { creatorId: heir.characterId },
          });
        }
      }

      // Kurduğu grup sohbetleri dağılır (yöneticinin ayrılması gibi); bire bir sohbetler silinir.
      await tx.conversation.updateMany({
        where: { kind: "GROUP", ownerId: accountId, closedAt: null },
        data: { closedAt: now },
      });
      await tx.conversation.deleteMany({
        where: { kind: "DIRECT", members: { some: { accountId } } },
      });

      await tx.account.delete({ where: { id: accountId } });
    });
  }
}

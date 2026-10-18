/** Oyunun tüm zamanlanmış işleri tek kuyruktadır; işin türünü `name` belirler. */
export const GAME_QUEUE = "game";

/** İşlerin zaman dilimi (architecture §6): tekrarlayan işler İstanbul saatine göre çalışır. */
export const JOB_TIME_ZONE = "Europe/Istanbul";

/** Kuyruğa girecek bir iş: aynı `name` + `key` ikinci kez kuyruğa girmez (architecture §7). */
export interface ScheduledJob<T = unknown> {
  name: string;
  /** İşin benzersiz anahtarı, ör. task'ın id'si. `:` içeremez (BullMQ kuralı). */
  key: string;
  data: T;
  /** En erken çalışma zamanı; geçmişteyse hemen çalışır. */
  runAt: Date;
}

/**
 * Bir iş türünün işleyicisi. `process` aynı veriyle birden fazla kez çağrılabilir (yeniden deneme,
 * kurtarma); sonuç bir kez yazılmalıdır (koşullu durum geçişi + benzersiz defter anahtarı).
 */
export interface JobHandler<T = unknown> {
  readonly name: string;
  process(data: T): Promise<void>;
  /**
   * Kurtarma taraması: worker açılırken çağrılır, zamanı geçmiş ama bitmemiş işleri döner
   * (ör. `status = RUNNING AND endsAt < now`). Bunlar aynı anahtarlarla yeniden kuyruğa girer.
   */
  overdue?(now: Date): Promise<ScheduledJob<T>[]>;
  /** Tekrarlayan iş: cron deseni, İstanbul saatiyle (ör. her gün 00:00 için `0 0 * * *`). */
  readonly repeat?: { pattern: string };
}

/** Worker'ın çalıştırdığı işleyiciler (Nest sağlayıcı anahtarı). */
export const JOB_HANDLERS = Symbol("JOB_HANDLERS");

/** BullMQ iş kimliği: `task-resolve` + `42` → `task-resolve_42`. */
export function jobId(name: string, key: string): string {
  if (name.includes(":") || key.includes(":")) throw new Error(`İş kimliği ':' içeremez: ${key}`);
  return `${name}_${key}`;
}

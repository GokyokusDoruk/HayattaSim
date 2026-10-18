import { Controller, Get, Inject, ServiceUnavailableException } from "@nestjs/common";
import { Clock } from "../clock/clock.js";
import { Database, Redis } from "../infra/infra.module.js";

type CheckStatus = "up" | "down";

export interface HealthReport {
  status: "ok" | "error";
  checks: { database: CheckStatus; redis: CheckStatus };
  time: string;
  gameDate: string;
}

const CHECK_TIMEOUT_MS = 2000;

async function check(probe: () => Promise<unknown>): Promise<CheckStatus> {
  let timer: NodeJS.Timeout | undefined;
  const timeout = new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(new Error("timeout")), CHECK_TIMEOUT_MS);
  });
  try {
    await Promise.race([probe(), timeout]);
    return "up";
  } catch {
    return "down";
  } finally {
    clearTimeout(timer);
  }
}

@Controller("health")
export class HealthController {
  constructor(
    @Inject(Database) private readonly db: Database,
    @Inject(Redis) private readonly redis: Redis,
    @Inject(Clock) private readonly clock: Clock,
  ) {}

  /** PostgreSQL ve Redis'e erişilebiliyorsa 200, biri bile yoksa 503 döner. */
  @Get()
  async health(): Promise<HealthReport> {
    const [database, redis] = await Promise.all([
      check(() => this.db.$queryRaw`select 1`),
      check(() => this.redis.ping()),
    ]);
    const ok = database === "up" && redis === "up";
    const report: HealthReport = {
      status: ok ? "ok" : "error",
      checks: { database, redis },
      time: this.clock.now().toISOString(),
      gameDate: this.clock.today(),
    };
    if (!ok) throw new ServiceUnavailableException(report);
    return report;
  }
}

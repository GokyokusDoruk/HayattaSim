import { Controller, Get, Inject } from "@nestjs/common";
import { Clock } from "../clock/clock.js";
import { SeasonsService } from "./seasons.service.js";

export interface CurrentSeason {
  key: string;
  startsAt: string;
  endsAt: string;
  /** Sunucu saati; istemci geri sayımı kendi saatine değil buna göre kurar. */
  serverTime: string;
}

/** Herkese açık sezon bilgisi (giriş gerekmez). */
@Controller("seasons")
export class SeasonsController {
  constructor(
    @Inject(SeasonsService) private readonly seasons: SeasonsService,
    @Inject(Clock) private readonly clock: Clock,
  ) {}

  @Get("current")
  async current(): Promise<CurrentSeason> {
    const season = await this.seasons.current();
    return {
      key: season.key,
      startsAt: season.startsAt.toISOString(),
      endsAt: season.endsAt.toISOString(),
      serverTime: this.clock.now().toISOString(),
    };
  }
}

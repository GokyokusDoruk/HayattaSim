import { randomInt } from "node:crypto";
import { ConflictException, Inject, Injectable, NotFoundException } from "@nestjs/common";
import { fillTitle, type Localized } from "@hayattasim/content";
import {
  type EventOption,
  optionOutcome,
  type OptionPreview,
  pickPersonalEvent,
  type PersonalEventModifiers,
  type PointAmounts,
  previewOption,
  rollSucceeded,
} from "@hayattasim/game-engine";
import { gameDayAt } from "@hayattasim/shared";
import { CharactersService } from "../characters/characters.service.js";
import { type PlayerState, playerState } from "../characters/player-state.js";
import { Clock } from "../clock/clock.js";
import type {
  Character,
  DailyEvent,
  PersonalEvent,
  PersonalEventDay,
  Prisma,
} from "../generated/prisma/client.js";
import { Database } from "../infra/infra.module.js";
import { applyChange } from "../points/apply-change.js";
import { pointsEvent, recordQuestEvent } from "../quests/quest-progress.js";
import { DailyEventsService, type DailySpecial } from "./daily-events.service.js";

/** Seçenek kartı: bonuslar ve günün ortak eventi uygulanmış. */
export interface PersonalOptionView extends OptionPreview {
  label: Localized;
}

export interface TodayPersonalEvent {
  id: string;
  date: string;
  /** Hak bu anda (00:00 İstanbul) yanar, yeni event gelir. */
  endsAt: string;
  serverTime: string;
  eventId: string;
  situation: Localized;
  options: [PersonalOptionView, PersonalOptionView];
  /** Bugün bu eventin ilk gösterimi mi: gün değişince ilk açılışta event pencerede karşılar. */
  isNew: boolean;
  /** Seçildiyse seçilen seçenek ve sonuç; seçilmediyse null. */
  result: {
    choice: 0 | 1;
    /** Riskli seçenekte başarılı mı; güvenli seçenekte null. */
    succeeded: boolean | null;
    /** "Topla" ile bakiyelere gelecek değişim (başarısızlıkta eksi). */
    change: PointAmounts;
    /** Toplandıysa bakiyelere gerçekten uygulanan değişim; toplanmadıysa null. */
    collected: PointAmounts | null;
  } | null;
}

export type PersonalEventErrorCode =
  "START_PENDING" | "ALREADY_CHOSEN" | "EVENT_EXPIRED" | "NOT_CHOSEN" | "ALREADY_COLLECTED";

function conflict(code: PersonalEventErrorCode) {
  return new ConflictException({ statusCode: 409, code, message: code });
}

/** Zar 0–9999 arasında atılır; `roll / 100 < şans` ise başarılı (tasklarla aynı). */
const ROLL_SIDES = 10_000;

/** `@db.Date` sütunu için gün: "2026-10-19" → 2026-10-19T00:00:00Z. */
const dateColumn = (date: string) => new Date(`${date}T00:00:00Z`);

/** Günün ortak eventinin seçimli eventlere özel kuralları (Sakin Gün, Festival Ayı Açılışı). */
export function personalModifiers(event: DailyEvent): PersonalEventModifiers {
  const modifiers: PersonalEventModifiers = {};
  for (const special of event.specials as unknown as DailySpecial[]) {
    if (special.type === "safeOptionHappiness") {
      modifiers.safeOptionHappiness = (modifiers.safeOptionHappiness ?? 0) + Number(special.amount);
    } else if (special.type === "riskyOptionChance") {
      modifiers.riskyOptionChancePct = (modifiers.riskyOptionChancePct ?? 0) + Number(special.pct);
    }
  }
  return modifiers;
}

/**
 * Kişisel seçimli event (game-rules §9): oyuncuya günde bir event, dönemine ve mesleğine uygun.
 * Günün ilk isteği eventi seçer (gün başına tek satır). Oyuncu iki seçenekten birini bir kez seçer,
 * sonuç hemen görünür; puanlar "Topla" ile bakiyelere geçer (Doruk, T20). O gün seçilmeyen hak yanar:
 * ertesi gün yeni event gelir. Toplanmamış eski sonuç yeni günün eventi gelirken kendiliğinden toplanır.
 */
@Injectable()
export class PersonalEventsService {
  constructor(
    @Inject(Database) private readonly db: Database,
    @Inject(Clock) private readonly clock: Clock,
    @Inject(CharactersService) private readonly characters: CharactersService,
    @Inject(DailyEventsService) private readonly dailyEvents: DailyEventsService,
  ) {}

  /** Bugünün seçimli eventi; yoksa şimdi seçilir. Uygun event yoksa null. */
  async today(accountId: string): Promise<TodayPersonalEvent | null> {
    const character = await this.eligibleCharacter(accountId);
    const now = this.clock.now();
    const player = await playerState(this.db, character, now);
    const day = await this.todayRow(character, player);
    if (!day) return null;
    // İlk gösterim: aynı anda gelen iki istekten yalnızca biri "yeni" görür.
    const firstView = await this.db.personalEventDay.updateMany({
      where: { id: day.id, seenAt: null },
      data: { seenAt: now },
    });
    return this.view(
      day,
      { ...player, profession: character.profession },
      await this.modifiers(),
      firstView.count === 1,
    );
  }

  /** Seçeneği seçer: riskli seçenekte zar atılır, sonuç bakiyelere uygulanır. Bir kez seçilebilir. */
  async choose(accountId: string, dayId: string, choice: 0 | 1): Promise<TodayPersonalEvent> {
    const character = await this.eligibleCharacter(accountId);
    const now = this.clock.now();
    const [player, modifiers] = await Promise.all([
      playerState(this.db, character, now),
      this.modifiers(),
    ]);
    const updated = await this.db.$transaction(async (tx) => {
      await tx.$executeRaw`SELECT 1 FROM personal_event_days WHERE id = ${dayId}::uuid FOR UPDATE`;
      const day = await tx.personalEventDay.findFirst({
        where: { id: dayId, characterId: character.id },
        include: { event: true },
      });
      if (!day) {
        throw new NotFoundException({
          statusCode: 404,
          code: "EVENT_NOT_FOUND",
          message: "EVENT_NOT_FOUND",
        });
      }
      if (day.choice !== null) throw conflict("ALREADY_CHOSEN");
      // Gece yarısı geçtiyse dünkü hak yanmıştır.
      if (day.date.getTime() !== dateColumn(gameDayAt(now).date).getTime()) {
        throw conflict("EVENT_EXPIRED");
      }
      const option = (day.event.options as unknown as EventOption[])[choice] as EventOption;
      const preview = previewOption(option, {
        ...player,
        profession: character.profession,
        modifiers,
      });
      let roll: number | null = null;
      let succeeded: boolean | null = null;
      if (preview.kind === "risky") {
        roll = randomInt(ROLL_SIDES);
        succeeded = rollSucceeded(preview.chancePct ?? 0, roll / ROLL_SIDES);
      }
      const change = optionOutcome(preview, succeeded ?? true);
      await recordQuestEvent(
        tx,
        character.id,
        { kind: "personalEvent", risky: preview.kind === "risky", succeeded },
        now,
      );
      return tx.personalEventDay.update({
        where: { id: day.id },
        data: { choice, roll, succeeded, change, chosenAt: now },
        include: { event: true },
      });
    });
    return this.view(updated, { ...player, profession: character.profession }, modifiers, false);
  }

  /**
   * "Topla": seçimin kazancı bakiyelere eklenir ya da kaybı düşülür. Kayıp eldekinden fazlaysa
   * eldeki kadar düşer. Gece yarısından sonra da toplanabilir; ikinci kez toplanamaz.
   */
  async collect(accountId: string, dayId: string): Promise<TodayPersonalEvent> {
    const character = await this.eligibleCharacter(accountId);
    const now = this.clock.now();
    const [player, modifiers] = await Promise.all([
      playerState(this.db, character, now),
      this.modifiers(),
    ]);
    const updated = await this.db.$transaction(async (tx) => {
      await tx.$executeRaw`SELECT 1 FROM personal_event_days WHERE id = ${dayId}::uuid FOR UPDATE`;
      const day = await tx.personalEventDay.findFirst({
        where: { id: dayId, characterId: character.id },
      });
      if (!day) {
        throw new NotFoundException({
          statusCode: 404,
          code: "EVENT_NOT_FOUND",
          message: "EVENT_NOT_FOUND",
        });
      }
      if (day.choice === null) throw conflict("NOT_CHOSEN");
      if (day.collectedAt) throw conflict("ALREADY_COLLECTED");
      return collectDay(tx, day, now);
    });
    return this.view(updated, { ...player, profession: character.profession }, modifiers, false);
  }

  /** Meslek seçmemiş (13. gün ve sonrası) ya da başlangıç puanını dağıtmamış oyuncunun eventi yok. */
  private async eligibleCharacter(accountId: string): Promise<Character> {
    const { character } = await this.characters.characterForTaskStart(accountId);
    if (!character.startingPointsAt) throw conflict("START_PENDING");
    return character;
  }

  private async modifiers(): Promise<PersonalEventModifiers> {
    return personalModifiers((await this.dailyEvents.today()).event);
  }

  private async todayRow(
    character: Character,
    player: PlayerState,
  ): Promise<(PersonalEventDay & { event: PersonalEvent }) | null> {
    const where = {
      characterId_date: {
        characterId: character.id,
        date: dateColumn(gameDayAt(this.clock.now()).date),
      },
    };
    const existing = await this.db.personalEventDay.findUnique({ where, include: { event: true } });
    if (existing) return existing;
    const pool = await this.db.personalEvent.findMany({
      where: { retiredAt: null },
      orderBy: { id: "asc" },
    });
    // Yeni gün: toplanmamış eski sonuçlar kaybolmasın, kendiliğinden toplanır.
    await this.collectPending(character.id);
    const picked = pickPersonalEvent(pool, player.stage, character.profession, randomInt);
    if (!picked) return null;
    // Aynı anda gelen iki istekten yalnızca biri yazar; ikisi de yazılanı okur.
    await this.db.personalEventDay.createMany({
      data: [{ ...where.characterId_date, eventId: picked.id, createdAt: this.clock.now() }],
      skipDuplicates: true,
    });
    return this.db.personalEventDay.findUniqueOrThrow({ where, include: { event: true } });
  }

  private async collectPending(characterId: string): Promise<void> {
    const pending = await this.db.personalEventDay.findMany({
      where: { characterId, choice: { not: null }, collectedAt: null },
      select: { id: true },
    });
    for (const { id } of pending) {
      await this.db.$transaction(async (tx) => {
        await tx.$executeRaw`SELECT 1 FROM personal_event_days WHERE id = ${id}::uuid FOR UPDATE`;
        const day = await tx.personalEventDay.findUniqueOrThrow({ where: { id } });
        if (!day.collectedAt) await collectDay(tx, day, this.clock.now());
      });
    }
  }

  private view(
    day: PersonalEventDay & { event: PersonalEvent },
    player: PlayerState & { profession: Character["profession"] },
    modifiers: PersonalEventModifiers,
    isNew: boolean,
  ): TodayPersonalEvent {
    const now = this.clock.now();
    const { endsAt } = gameDayAt(day.date);
    const options = (day.event.options as unknown as (EventOption & { label: Localized })[]).map(
      (option) => ({
        label: fillTitle(option.label, player.groups),
        ...previewOption(option, { ...player, modifiers }),
      }),
    );
    return {
      id: day.id,
      date: day.date.toISOString().slice(0, 10),
      endsAt: endsAt.toISOString(),
      serverTime: now.toISOString(),
      eventId: day.eventId,
      situation: fillTitle(day.event.situation as Localized, player.groups),
      options: options as [PersonalOptionView, PersonalOptionView],
      isNew,
      result:
        day.choice === null
          ? null
          : {
              choice: day.choice as 0 | 1,
              succeeded: day.succeeded,
              change: (day.change as PointAmounts | null) ?? {},
              collected: (day.outcome as PointAmounts | null) ?? null,
            },
    };
  }
}

/** Seçimin değişimini bakiyelere uygular ve toplandı olarak işaretler (satır kilitli olmalı). */
async function collectDay(tx: Prisma.TransactionClient, day: PersonalEventDay, now: Date) {
  const outcome = await applyChange(tx, day.characterId, (day.change as PointAmounts) ?? {}, {
    reason: "personal_event",
    keyPrefix: `personal-event:${day.id}`,
  });
  await recordQuestEvent(tx, day.characterId, pointsEvent(outcome), now);
  return tx.personalEventDay.update({
    where: { id: day.id },
    data: { collectedAt: now, outcome },
    include: { event: true },
  });
}

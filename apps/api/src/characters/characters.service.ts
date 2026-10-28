import { ConflictException, Inject, Injectable, NotFoundException } from "@nestjs/common";
import { professionChoiceBlocker, taskStartBlocker } from "@hayattasim/game-engine";
import {
  type AvatarId,
  characterNameKey,
  DEFAULT_GENDER,
  DEFAULT_SKIN_TONE,
  type Gender,
  type SkinTone,
  normalizeCharacterName,
  type Profession,
  toGameDate,
} from "@hayattasim/shared";
import { Clock } from "../clock/clock.js";
import { type Character, Prisma, type Season } from "../generated/prisma/client.js";
import { Database } from "../infra/infra.module.js";
import { SeasonsService } from "../seasons/seasons.service.js";
import { recordQuestEvent } from "../quests/quest-progress.js";

/** Karakterin oyunculara gösterilebilen hâli; hesabın özel bilgilerini içermez. */
export interface PublicCharacter {
  id: string;
  name: string;
  avatarId: string;
  /** Görünüm: 3D profil karakteri bunlara göre çizilir. */
  gender: string;
  skinTone: string;
  seasonKey: string;
  /** 1. kişisel gün (İstanbul takvimi), `YYYY-MM-DD`. */
  birthDate: string;
  profession: Character["profession"];
  /** Başlangıç 1500 puanı henüz dağıtılmadıysa true; oyuncu önce bu adımı tamamlar. */
  startingPointsPending: boolean;
}

export function toPublicCharacter(
  character: Character,
  season: Pick<Season, "key">,
): PublicCharacter {
  return {
    id: character.id,
    name: character.displayName,
    avatarId: character.avatarId,
    gender: character.gender,
    skinTone: character.skinTone,
    seasonKey: season.key,
    birthDate: character.birthDate.toISOString().slice(0, 10),
    profession: character.profession,
    startingPointsPending: character.startingPointsAt === null,
  };
}

export type CharacterErrorCode =
  | "NAME_TAKEN"
  | "CHARACTER_EXISTS"
  | "PROFESSION_TOO_EARLY"
  | "PROFESSION_ALREADY_CHOSEN"
  | "PROFESSION_REQUIRED";

function conflict(code: CharacterErrorCode, message: string = code) {
  return new ConflictException({ statusCode: 409, code, message });
}

/** Hesabın aktif sezondaki karakteri (game-rules §2): sezonda tek karakter, ad sezonda benzersiz. */
@Injectable()
export class CharactersService {
  constructor(
    @Inject(Database) private readonly db: Database,
    @Inject(Clock) private readonly clock: Clock,
    @Inject(SeasonsService) private readonly seasons: SeasonsService,
  ) {}

  /** Hesabın bu sezondaki karakteri; henüz oluşturmadıysa null. */
  async current(accountId: string): Promise<PublicCharacter | null> {
    const season = await this.seasons.current();
    const character = await this.db.character.findUnique({
      where: { accountId_seasonId: { accountId, seasonId: season.id } },
    });
    return character && toPublicCharacter(character, season);
  }

  /**
   * Karakteri oluşturur; oluşturma günü 1. kişisel gündür. Ad ve avatar önceden doğrulanmış olmalı.
   * Benzersizliği veritabanı sağlar, böylece aynı anda gelen iki istekten yalnızca biri kazanır.
   * Başlangıç 1500 puanı sonra `POST /skills/start` ile dağıtılır.
   */
  async create(
    accountId: string,
    name: string,
    avatarId: AvatarId,
    appearance: { gender?: Gender; skinTone?: SkinTone } = {},
  ): Promise<PublicCharacter> {
    const season = await this.seasons.current();
    const displayName = normalizeCharacterName(name);
    const displayNameKey = characterNameKey(displayName);
    try {
      const character = await this.db.character.create({
        data: {
          accountId,
          seasonId: season.id,
          displayName,
          displayNameKey,
          avatarId,
          gender: appearance.gender ?? DEFAULT_GENDER,
          skinTone: appearance.skinTone ?? DEFAULT_SKIN_TONE,
          birthDate: new Date(`${toGameDate(this.clock.now())}T00:00:00Z`),
        },
      });
      return toPublicCharacter(character, season);
    } catch (err) {
      if (!(err instanceof Prisma.PrismaClientKnownRequestError) || err.code !== "P2002") throw err;
      // Hangi benzersizlik kuralının çiğnendiğini sorarak bul (hata ayrıntısı sürücüye göre değişir).
      const own = await this.db.character.count({ where: { accountId, seasonId: season.id } });
      if (own > 0) throw conflict("CHARACTER_EXISTS", "Bu sezon için zaten bir karakterin var.");
      throw conflict("NAME_TAKEN", "Bu ad bu sezon başka bir oyuncuda.");
    }
  }

  /** Cinsiyet ve ten rengini değiştirir (istenen kadar; oyuna etkisi yoktur). */
  async updateAppearance(
    accountId: string,
    appearance: { gender: Gender; skinTone: SkinTone },
  ): Promise<PublicCharacter> {
    const { character, season } = await this.own(accountId);
    const updated = await this.db.character.update({
      where: { id: character.id },
      data: appearance,
    });
    return toPublicCharacter(updated, season);
  }

  /**
   * Mesleği seçer (game-rules §7): 13. günden (yetişkinlik) önce seçilemez, seçildikten sonra sezon
   * sonuna kadar değişmez. Koşullu güncelleme, aynı anda gelen iki seçimden yalnızca birini yazar.
   */
  async chooseProfession(accountId: string, profession: Profession): Promise<PublicCharacter> {
    const { character, season } = await this.own(accountId);
    const now = this.clock.now();
    const blocker = professionChoiceBlocker(
      toPublicCharacter(character, season).birthDate,
      character.profession,
      now,
    );
    if (blocker) throw conflict(blocker);
    await this.db.$transaction(async (tx) => {
      const { count } = await tx.character.updateMany({
        where: { id: character.id, profession: null },
        data: { profession, professionChosenAt: now },
      });
      if (count === 0) throw conflict("PROFESSION_ALREADY_CHOSEN");
      await recordQuestEvent(tx, character.id, { kind: "professionChosen" }, now);
    });
    return toPublicCharacter({ ...character, profession, professionChosenAt: now }, season);
  }

  /**
   * Yeni task başlatmadan önce çağrılır (görev 4.2): 13. gün ve sonrasında meslek seçmemiş oyuncu
   * task başlatamaz (OD-34).
   */
  async characterForTaskStart(
    accountId: string,
  ): Promise<{ character: Character; season: Season }> {
    const { character, season } = await this.own(accountId);
    const blocker = taskStartBlocker(
      toPublicCharacter(character, season).birthDate,
      character.profession,
      this.clock.now(),
    );
    if (blocker) throw conflict(blocker);
    return { character, season };
  }

  /** Hesabın bu sezondaki karakteri ve sezon; karakter yoksa 404 NO_CHARACTER. */
  async own(accountId: string): Promise<{ character: Character; season: Season }> {
    const season = await this.seasons.current();
    const character = await this.db.character.findUnique({
      where: { accountId_seasonId: { accountId, seasonId: season.id } },
    });
    if (!character) {
      throw new NotFoundException({
        statusCode: 404,
        code: "NO_CHARACTER",
        message: "NO_CHARACTER",
      });
    }
    return { character, season };
  }
}

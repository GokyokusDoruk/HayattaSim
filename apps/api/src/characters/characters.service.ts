import { ConflictException, Inject, Injectable } from "@nestjs/common";
import {
  type AvatarId,
  characterNameKey,
  normalizeCharacterName,
  toGameDate,
} from "@hayattasim/shared";
import { Clock } from "../clock/clock.js";
import { type Character, Prisma, type Season } from "../generated/prisma/client.js";
import { Database } from "../infra/infra.module.js";
import { SeasonsService } from "../seasons/seasons.service.js";

/** Karakterin oyunculara gösterilebilen hâli; hesabın özel bilgilerini içermez. */
export interface PublicCharacter {
  id: string;
  name: string;
  avatarId: string;
  seasonKey: string;
  /** 1. kişisel gün (İstanbul takvimi), `YYYY-MM-DD`. */
  birthDate: string;
  profession: Character["profession"];
  /** Başlangıç 2000 puanı henüz dağıtılmadıysa true; oyuncu önce bu adımı tamamlar. */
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
    seasonKey: season.key,
    birthDate: character.birthDate.toISOString().slice(0, 10),
    profession: character.profession,
    startingPointsPending: character.startingPointsAt === null,
  };
}

function conflict(code: "NAME_TAKEN" | "CHARACTER_EXISTS", message: string) {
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
   * Başlangıç 2000 puanı sonra `POST /skills/start` ile dağıtılır.
   */
  async create(accountId: string, name: string, avatarId: AvatarId): Promise<PublicCharacter> {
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
}

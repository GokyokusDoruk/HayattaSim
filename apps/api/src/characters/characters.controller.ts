import { Body, Controller, Get, HttpCode, Inject, Patch, Post, UseGuards } from "@nestjs/common";
import {
  AVATAR_IDS,
  GENDERS,
  PROFESSIONS,
  SKIN_TONES,
  validateCharacterName,
} from "@hayattasim/shared";
import { z } from "zod";
import { AuthGuard, CurrentAccountId } from "../auth/auth.guard.js";
import { parseBody } from "../common/validation.js";
import { CharactersService, type PublicCharacter } from "./characters.service.js";

const createSchema = z.object({
  // Hata kodu istemcideki `character.errors.<kod>` metnine karşılık gelir.
  name: z.string().superRefine((name, ctx) => {
    const error = validateCharacterName(name);
    if (error) ctx.addIssue({ code: "custom", message: error });
  }),
  avatarId: z.enum(AVATAR_IDS),
  gender: z.enum(GENDERS).optional(),
  skinTone: z.enum(SKIN_TONES).optional(),
});

const appearanceSchema = z.object({ gender: z.enum(GENDERS), skinTone: z.enum(SKIN_TONES) });

const professionSchema = z.object({ profession: z.enum(PROFESSIONS) });

/** Giriş yapmış oyuncunun bu sezondaki karakteri. */
@Controller("characters")
@UseGuards(AuthGuard)
export class CharactersController {
  constructor(@Inject(CharactersService) private readonly characters: CharactersService) {}

  @Get("me")
  async me(@CurrentAccountId() accountId: string): Promise<{ character: PublicCharacter | null }> {
    return { character: await this.characters.current(accountId) };
  }

  @Post()
  @HttpCode(201)
  async create(
    @CurrentAccountId() accountId: string,
    @Body() body: unknown,
  ): Promise<PublicCharacter> {
    const { name, avatarId, gender, skinTone } = parseBody(createSchema, body);
    return this.characters.create(accountId, name, avatarId, {
      ...(gender ? { gender } : {}),
      ...(skinTone ? { skinTone } : {}),
    });
  }

  /** Görünümü (cinsiyet, ten rengi) değiştirir. */
  @Patch("me/appearance")
  async appearance(
    @CurrentAccountId() accountId: string,
    @Body() body: unknown,
  ): Promise<PublicCharacter> {
    return this.characters.updateAppearance(accountId, parseBody(appearanceSchema, body));
  }

  /** Yetişkinliğe geçen oyuncunun mesleği (bir kez, sezon sonuna kadar). */
  @Post("me/profession")
  @HttpCode(200)
  async chooseProfession(
    @CurrentAccountId() accountId: string,
    @Body() body: unknown,
  ): Promise<PublicCharacter> {
    const { profession } = parseBody(professionSchema, body);
    return this.characters.chooseProfession(accountId, profession);
  }
}

import type { Localized } from "@hayattasim/content";
import {
  type Affiliations,
  affiliation,
  lifeStatus,
  type OwnedSkill,
} from "@hayattasim/game-engine";
import {
  accessorySuccessBonus,
  type Equipped,
  IDENTITY_CATEGORIES,
  type IdentityCategory,
  type LifeStage,
  type SkillBranch,
  type SkillLevel,
  type TaskCategory,
} from "@hayattasim/shared";
import type { Character } from "../generated/prisma/client.js";
import type { Database } from "../infra/infra.module.js";

/** Tasklar ve seçimli eventler için oyuncunun durumu: dönem, beceriler, mensup olduğu gruplar. */
export interface PlayerState {
  stage: LifeStage;
  skills: OwnedSkill[];
  /** Mensup olunan grubun adı; başlıklardaki grup yer tutucularını doldurur. */
  groups: Partial<Record<IdentityCategory, Localized>>;
  /** Mensup olunan grubun kimliği; uyum yüzdesi bundan hesaplanır. */
  affiliations: Affiliations;
  /** Giyilen aksesuarların kategori başına başarı oranı artışı (yüzde puanı). */
  accessorySuccess: Partial<Record<TaskCategory, number>>;
}

export async function playerState(
  db: Database,
  character: Character,
  now: Date,
): Promise<PlayerState> {
  const [skills, investments] = await Promise.all([
    db.skillUnlock.findMany({ where: { characterId: character.id } }),
    db.identityInvestment.findMany({
      where: { characterId: character.id },
      include: { group: true },
    }),
  ]);
  const groups: Partial<Record<IdentityCategory, Localized>> = {};
  const affiliations: Affiliations = {};
  for (const category of IDENTITY_CATEGORIES) {
    const own = investments.filter((i) => i.group.category === category);
    const id = affiliation(own);
    affiliations[category] = id;
    const group = own.find((i) => i.groupId === id)?.group;
    if (group) groups[category] = group.name as Localized;
  }
  return {
    stage: lifeStatus(character.birthDate.toISOString().slice(0, 10), now).stage,
    skills: skills.map((s) => ({
      branch: s.branch as SkillBranch,
      level: s.level as SkillLevel,
      upgraded: s.upgradedAt !== null,
    })),
    groups,
    affiliations,
    accessorySuccess: accessorySuccessBonus(character.equipped as Equipped),
  };
}

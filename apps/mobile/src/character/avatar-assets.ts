/* eslint-disable @typescript-eslint/no-require-imports -- Metro 3B modelleri yalnız require ile bağlar */
import type { Gender, LifeStage } from "@hayattasim/shared";

/**
 * Karakter modelleri (tools/avatar/quaternius/fit.py üretir): her cinsiyet için tek dosyada Quaternius
 * Universal Base Characters (CC0) gövdesi, saçlar ve o gövdeye oturtulmuş kıyafetler; hepsi aynı
 * iskelete bağlı. Animasyonlar (Universal Animation Library, CC0) ayrı dosyadadır ve iki gövdede de
 * aynı kemik adlarıyla oynar.
 */
const AVATAR: Record<Gender, number> = {
  male: require("../../assets/avatars/avatar_male.glb") as number,
  female: require("../../assets/avatars/avatar_female.glb") as number,
};

const ANIMATIONS = require("../../assets/avatars/animations.glb") as number;

export function avatarAsset(gender: Gender): number {
  return AVATAR[gender];
}

export function animationsAsset(): number {
  return ANIMATIONS;
}

/** Saç ve sakal: dosyadaki `hair_<ad>` parçaları. */
export interface HairPlan {
  hair: string;
  beard?: boolean;
}

const HAIR: Record<Gender, Record<LifeStage, HairPlan>> = {
  male: {
    childhood: { hair: "buzzed" },
    youth: { hair: "simpleparted" },
    adulthood: { hair: "simpleparted" },
    middleAge: { hair: "simpleparted", beard: true },
    oldAge: { hair: "buzzed", beard: true },
  },
  female: {
    childhood: { hair: "buns" },
    youth: { hair: "long" },
    adulthood: { hair: "long" },
    middleAge: { hair: "buns" },
    oldAge: { hair: "buns" },
  },
};

export function hairFor(gender: Gender, stage: LifeStage): HairPlan {
  return HAIR[gender][stage];
}

/** Yumuşak şapka altında saç kısa kesilir (şapkadan taşmasın). */
export function shortHairFor(gender: Gender): string {
  return gender === "male" ? "buzzed" : "buzzedfemale";
}

/** Yaş dönemine göre kafa büyüklüğü (çocukta kafa gövdeye göre büyük) ve yaşlılıkta kambur. */
export const STAGE_SHAPE: Record<LifeStage, { head: number; stoop: number }> = {
  childhood: { head: 1.38, stoop: 0 },
  youth: { head: 1.14, stoop: 0 },
  adulthood: { head: 1, stoop: 0 },
  middleAge: { head: 1, stoop: 0.03 },
  oldAge: { head: 1, stoop: 0.14 },
};

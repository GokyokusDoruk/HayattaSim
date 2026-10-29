import type { TaskCategory } from "@hayattasim/shared";

/**
 * Aksesuarın verdiği özelliğe göre renk (Doruk, 2026-10-30): fiziksel mavi, zihinsel sarı, finansal
 * yeşil, din kahverengi, ideoloji beyaz, takım kırmızı. Oyuncu bir bakışta ayırt eder.
 */
export const CATEGORY_COLOR: Record<TaskCategory, string> = {
  physical: "#2f6fe4",
  mental: "#f2c200",
  financial: "#2f9e57",
  religion: "#8b5a2b",
  ideology: "#ffffff",
  team: "#e5484d",
};

/** Bu zeminde okunur yazı rengi: açık renklerde (sarı, beyaz) koyu, diğerlerinde beyaz. */
export function onCategoryColor(category: TaskCategory): string {
  return category === "mental" || category === "ideology" ? "#11181c" : "#ffffff";
}

/** Kartın hafif renkli zemini. */
export const CATEGORY_TINT: Record<TaskCategory, string> = {
  physical: "#eaf1fe",
  mental: "#fff8d6",
  financial: "#e6f6ec",
  religion: "#f3e9de",
  ideology: "#ffffff",
  team: "#fdeaea",
};

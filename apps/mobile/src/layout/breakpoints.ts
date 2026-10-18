/** Ekran genişliğine göre yerleşim sınıfı. */
export type Breakpoint = "phone" | "tablet" | "desktop";

/** Kırılım noktaları (piksel, mantıksal genişlik). */
export const BREAKPOINTS = {
  tablet: 768,
  desktop: 1200,
} as const;

/** İçeriğin masaüstünde uzayacağı en geniş değer. */
export const MAX_CONTENT_WIDTH = 1080;

export function breakpointFor(width: number): Breakpoint {
  if (width >= BREAKPOINTS.desktop) return "desktop";
  if (width >= BREAKPOINTS.tablet) return "tablet";
  return "phone";
}

/** Kenar boşluğu: telefonda dar, geniş ekranda daha ferah. */
export function gutterFor(breakpoint: Breakpoint): number {
  switch (breakpoint) {
    case "phone":
      return 16;
    case "tablet":
      return 24;
    case "desktop":
      return 32;
  }
}

/** Kart ızgarasında yan yana kaç sütun olacağı. */
export function columnsFor(breakpoint: Breakpoint): number {
  switch (breakpoint) {
    case "phone":
      return 1;
    case "tablet":
      return 2;
    case "desktop":
      return 3;
  }
}

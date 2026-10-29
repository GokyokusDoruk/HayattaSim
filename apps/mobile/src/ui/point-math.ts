/** Değeri [0, max] aralığında `step`'in katına yuvarlar. */
export function snapToStep(raw: number, max: number, step: number): number {
  const stepped = Math.round(raw / step) * step;
  return Math.min(Math.max(stepped, 0), max);
}

/** Boş alan 0 sayılır; tam sayı olmayan yazım NaN döner. */
export function parseAmount(text: string): number {
  const trimmed = text.trim();
  if (trimmed === "") return 0;
  return /^\d+$/.test(trimmed) ? Number(trimmed) : Number.NaN;
}

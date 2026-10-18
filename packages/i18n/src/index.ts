import type { Language } from "./languages.js";
import { en } from "./en.js";
import { tr, type Messages } from "./tr.js";

export * from "./languages.js";
export { en, tr, type Messages };

export const messages: Record<Language, Messages> = { tr, en };

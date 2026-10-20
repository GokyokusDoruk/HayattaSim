// Katalog dosyalarını okur ve şemaya göre ayrıştırır. Dosyalar: packages/content/catalog/*.json,
// her biri bir öğe dizisidir.

import { readFileSync } from "node:fs";
import { join } from "node:path";
import { z } from "zod";
import {
  dailyEventSchema,
  groupTaskTemplateSchema,
  identityGroupSchema,
  personalEventSchema,
  rareTaskTemplateSchema,
  taskTemplateSchema,
} from "./schema.js";

export const CATALOG_FILES = {
  tasks: { file: "tasks.json", schema: taskTemplateSchema },
  groupTasks: { file: "group-tasks.json", schema: groupTaskTemplateSchema },
  rareTasks: { file: "rare-tasks.json", schema: rareTaskTemplateSchema },
  dailyEvents: { file: "daily-events.json", schema: dailyEventSchema },
  personalEvents: { file: "personal-events.json", schema: personalEventSchema },
  identityGroups: { file: "identity-groups.json", schema: identityGroupSchema },
} as const;

export type CatalogName = keyof typeof CATALOG_FILES;
export const CATALOG_NAMES = Object.keys(CATALOG_FILES) as CatalogName[];

export type Catalog = {
  [K in CatalogName]: z.infer<(typeof CATALOG_FILES)[K]["schema"]>[];
};
/** Okunmuş ama henüz doğrulanmamış dosya içerikleri. */
export type RawCatalog = Record<CatalogName, unknown>;

/** Paketle gelen katalog klasörü (derlenmiş dist/ ya da src/ klasörünün bir üstü). */
export const DEFAULT_CATALOG_DIR = join(__dirname, "..", "catalog");

export interface CatalogIssue {
  level: "error" | "warning";
  /** Dosya adı, ör. "tasks.json". */
  file: string;
  /** Öğe kimliği ya da konum, ör. "task-walk/title/en". Boşsa dosyanın tamamı. */
  where: string;
  message: string;
}

export function readCatalogFiles(dir: string = DEFAULT_CATALOG_DIR): {
  raw: Partial<RawCatalog>;
  issues: CatalogIssue[];
} {
  const raw: Partial<RawCatalog> = {};
  const issues: CatalogIssue[] = [];
  for (const name of CATALOG_NAMES) {
    const { file } = CATALOG_FILES[name];
    try {
      raw[name] = JSON.parse(readFileSync(join(dir, file), "utf8"));
    } catch (err) {
      issues.push({ level: "error", file, where: "", message: (err as Error).message });
    }
  }
  return { raw, issues };
}

/** Her dosyayı şemaya göre ayrıştırır; geçersiz öğeler sonuca alınmaz, sorun olarak döner. */
export function parseCatalog(raw: Partial<RawCatalog>): {
  catalog: Catalog;
  issues: CatalogIssue[];
} {
  const issues: CatalogIssue[] = [];
  const catalog = {} as Record<CatalogName, unknown[]>;
  for (const name of CATALOG_NAMES) {
    const { file, schema } = CATALOG_FILES[name];
    catalog[name] = [];
    const items = raw[name];
    if (items === undefined) continue;
    if (!Array.isArray(items)) {
      issues.push({ level: "error", file, where: "", message: "dosya bir dizi olmalı" });
      continue;
    }
    items.forEach((item: unknown, index) => {
      const result = schema.safeParse(item);
      if (result.success) {
        catalog[name].push(result.data);
        return;
      }
      const id = (item as { id?: unknown } | null)?.id;
      const label = typeof id === "string" ? id : `#${index}`;
      for (const issue of result.error.issues) {
        issues.push({
          level: "error",
          file,
          where: [label, ...issue.path.map(String)].join("/"),
          message: issue.message,
        });
      }
    });
  }
  return { catalog: catalog as Catalog, issues };
}

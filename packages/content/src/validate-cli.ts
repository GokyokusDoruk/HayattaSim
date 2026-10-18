// `pnpm content:validate`: katalogları doğrular, sorunları yazar; hata varsa çıkış kodu 1.

import { CATALOG_NAMES } from "./catalog.js";
import { formatIssue, validateCatalogDir } from "./validate.js";

const result = validateCatalogDir(process.argv[2]);
for (const issue of result.issues) console.log(formatIssue(issue));
const counts = CATALOG_NAMES.map((name) => `${name}: ${result.catalog[name].length}`).join(", ");
console.log(`\nKatalog: ${counts}`);
console.log(`${result.errors} hata, ${result.warnings} uyarı`);
if (result.errors > 0) process.exitCode = 1;

// Android paketine girecek web dosyalarını www/ klasörüne kopyalar: npm run build:www
// (Testler, node_modules, android/ gibi klasörler pakete girmez. sw.js gerekmez.)
import { cpSync, rmSync, mkdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const OUT = join(ROOT, "www");
const ITEMS = ["index.html", "manifest.webmanifest", "css", "js", "icons", "sounds"];

rmSync(OUT, { recursive: true, force: true });
mkdirSync(OUT);
for (const item of ITEMS) cpSync(join(ROOT, item), join(OUT, item), { recursive: true });
console.log("www/ hazır:", ITEMS.join(", "));

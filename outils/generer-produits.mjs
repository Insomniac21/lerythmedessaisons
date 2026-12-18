import { mkdirSync, readdirSync, readFileSync, unlinkSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import {
  applyProduits,
  loadCatalogue,
  renderCataloguePage,
  renderProductPage,
} from "./produits.js";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const dir = join(root, "produits");
const products = loadCatalogue(readFileSync(join(dir, "catalogue.json"), "utf8"));
mkdirSync(dir, { recursive: true });

const expected = new Set(["index.html", ...products.map((product) => `${product.slug}.html`)]);
writeFileSync(join(dir, "index.html"), renderCataloguePage(products));
for (const product of products) {
  writeFileSync(join(dir, `${product.slug}.html`), renderProductPage(product));
}
for (const name of readdirSync(dir)) {
  if (name.endsWith(".html") && !expected.has(name)) unlinkSync(join(dir, name));
}

const indexPath = join(root, "index.html");
writeFileSync(indexPath, applyProduits(readFileSync(indexPath, "utf8"), products));
console.log(`Pages produits : ${products.map((product) => product.slug).join(", ")}`);

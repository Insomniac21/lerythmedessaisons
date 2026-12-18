import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import {
  CHAINE_YOUTUBE,
  applyChainePage,
  parseYoutubeFeed,
  serializeFil,
  videosPourEcriture,
} from "./youtube.js";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const jsonPath = join(root, "videos", "fil.json");
const pages = [
  { path: join(root, "index.html"), insert: false },
  { path: join(root, "articles", "index.html"), insert: true },
  { path: join(root, "articles", "auteur.html"), insert: true },
];

function readPrevious() {
  try {
    const data = JSON.parse(readFileSync(jsonPath, "utf8"));
    return Array.isArray(data.videos) ? data.videos : [];
  } catch (error) {
    if (error && error.code === "ENOENT") return [];
    throw error;
  }
}

try {
  const previous = readPrevious();
  const response = await fetch(CHAINE_YOUTUBE.flux, {
    headers: { "user-agent": "LeRythmeDesSaisons/1.0 (+https://lerythmedessaisons.ca)" },
    signal: AbortSignal.timeout(20000),
  });
  if (!response.ok) throw new Error(`fil YouTube ${response.status}`);
  const xml = await response.text();
  if (!xml.includes("<feed") || !xml.includes(CHAINE_YOUTUBE.id)) throw new Error("fil YouTube illisible");
  const videos = videosPourEcriture(previous, parseYoutubeFeed(xml));
  if (!videos) {
    console.error("Le fil est vide alors que le site a déjà des vidéos. Rien n'est modifié.");
    process.exit(1);
  }
  const nextJson = serializeFil(videos);
  const currentJson = (() => {
    try {
      return readFileSync(jsonPath, "utf8");
    } catch (error) {
      if (error && error.code === "ENOENT") return "";
      throw error;
    }
  })();
  const updates = [];
  for (const page of pages) {
    const html = readFileSync(page.path, "utf8");
    const nextHtml = applyChainePage(html, videos, { insert: page.insert });
    if (nextHtml !== html) updates.push({ path: page.path, html: nextHtml });
  }
  if (updates.length === 0 && nextJson === currentJson) {
    console.log(`Fil inchangé (${videos.length} vidéo${videos.length > 1 ? "s" : ""}).`);
  } else {
    mkdirSync(dirname(jsonPath), { recursive: true });
    if (nextJson !== currentJson) writeFileSync(jsonPath, nextJson);
    for (const update of updates) writeFileSync(update.path, update.html);
    console.log(`Fil mis à jour (${videos.length} vidéo${videos.length > 1 ? "s" : ""}).`);
  }
} catch (error) {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
}

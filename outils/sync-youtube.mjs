import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import {
  CHAINES,
  applyAccueilVideos,
  applyChainePage,
  parseYoutubeFeed,
  serializeFil,
  videosPourEcriture,
} from "./youtube.js";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const miniatureDir = join(root, "videos", "miniatures");

const pages = [
  { path: join(root, "index.html"), accueil: true },
  { path: join(root, "carnet", "index.html"), chaine: "fermier", insert: true },
  { path: join(root, "carnet", "auteur.html"), chaine: "fermier", insert: true },
  { path: join(root, "articles", "index.html"), chaine: "zackary", insert: true },
  { path: join(root, "articles", "auteur.html"), chaine: "zackary", insert: true },
];

function readPrevious(chaine) {
  try {
    const data = JSON.parse(readFileSync(join(root, chaine.fichier), "utf8"));
    return Array.isArray(data.videos) ? data.videos : [];
  } catch (error) {
    if (error && error.code === "ENOENT") return [];
    throw error;
  }
}

async function lireFil(chaine) {
  const response = await fetch(chaine.flux, {
    headers: { "user-agent": "LeRythmeDesSaisons/1.0 (+https://lerythmedessaisons.ca)" },
    signal: AbortSignal.timeout(20000),
  });
  if (!response.ok) throw new Error(`fil YouTube ${chaine.cle} ${response.status}`);
  const xml = await response.text();
  if (!xml.includes("<feed") || !xml.includes(chaine.id)) {
    throw new Error(`fil YouTube illisible (${chaine.cle})`);
  }
  return parseYoutubeFeed(xml);
}

async function enregistrerMiniature(id) {
  const dest = join(miniatureDir, `${id}.jpg`);
  const urls = [
    `https://i.ytimg.com/vi/${id}/hqdefault.jpg`,
    `https://i.ytimg.com/vi/${id}/mqdefault.jpg`,
  ];
  for (const url of urls) {
    const response = await fetch(url, {
      headers: { "user-agent": "LeRythmeDesSaisons/1.0 (+https://lerythmedessaisons.ca)" },
      signal: AbortSignal.timeout(20000),
    });
    if (!response.ok) continue;
    const bytes = Buffer.from(await response.arrayBuffer());
    if (bytes.length < 2000 || bytes[0] !== 0xff || bytes[1] !== 0xd8) continue;
    mkdirSync(miniatureDir, { recursive: true });
    const current = existsSync(dest) ? readFileSync(dest) : null;
    if (!current || !current.equals(bytes)) writeFileSync(dest, bytes);
    return;
  }
  throw new Error(`miniature ${id}`);
}

try {
  const fils = {};
  for (const chaine of CHAINES) {
    const previous = readPrevious(chaine);
    const parsed = await lireFil(chaine);
    let videos = videosPourEcriture(previous, parsed, chaine.maximum);
    if (!videos) {
      console.error(`Fil vide pour ${chaine.cle}, la liste actuelle est conservée.`);
      videos = previous;
    }
    for (const video of videos) await enregistrerMiniature(video.id);
    fils[chaine.cle] = videos;
  }

  const updates = [];
  for (const page of pages) {
    const html = readFileSync(page.path, "utf8");
    const nextHtml = page.accueil
      ? applyAccueilVideos(html, fils.fermier, fils.zackary)
      : applyChainePage(html, fils[page.chaine], CHAINES.find((chaine) => chaine.cle === page.chaine), { insert: page.insert, depth: 1 });
    if (nextHtml !== html) updates.push({ path: page.path, html: nextHtml });
  }

  let jsonChanged = false;
  const jsonWrites = [];
  for (const chaine of CHAINES) {
    const nextJson = serializeFil(chaine, fils[chaine.cle]);
    const jsonPath = join(root, chaine.fichier);
    const currentJson = existsSync(jsonPath) ? readFileSync(jsonPath, "utf8") : "";
    if (nextJson !== currentJson) {
      jsonChanged = true;
      jsonWrites.push({ path: jsonPath, json: nextJson });
    }
  }

  if (updates.length === 0 && !jsonChanged) {
    const total = fils.fermier.length + fils.zackary.length;
    console.log(`Fils inchangés (${total} vidéo${total > 1 ? "s" : ""}).`);
  } else {
    for (const write of jsonWrites) {
      mkdirSync(dirname(write.path), { recursive: true });
      writeFileSync(write.path, write.json);
    }
    for (const update of updates) writeFileSync(update.path, update.html);
    console.log(`Fils mis à jour (fermier : ${fils.fermier.length}, Zackary : ${fils.zackary.length}).`);
  }
} catch (error) {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
}

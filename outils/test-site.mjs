import assert from "node:assert/strict";
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { dirname, join, normalize } from "node:path";
import test from "node:test";
import { loadCatalogue, renderCataloguePage, renderProductPage, applyProduits } from "./produits.js";
import {
  CHAINE_YOUTUBE,
  applyChainePage,
  applyVideoGrid,
  dateVideo,
  parseYoutubeFeed,
  preserveVideoGrid,
  renderChaineZackary,
  renderVideoGrid,
  videosPourEcriture,
} from "./youtube.js";
import { renderListPage } from "../ecrire/generer.js";

function read(path) {
  return readFileSync(path, "utf8");
}

function htmlFiles(dir) {
  const found = [];
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    if (entry.name === "node_modules" || entry.name.startsWith(".")) continue;
    const path = join(dir, entry.name);
    if (entry.isDirectory()) found.push(...htmlFiles(path));
    else if (entry.name.endsWith(".html")) found.push(path);
  }
  return found;
}

function localRef(fromFile, ref) {
  if (!ref || ref.startsWith("#") || /^(?:[a-z][a-z0-9+.-]*:|\/\/)/i.test(ref)) return null;
  const pathOnly = ref.split("#")[0].split("?")[0];
  if (!pathOnly) return null;
  const relative = pathOnly.startsWith("/")
    ? pathOnly.slice(1)
    : normalize(join(dirname(fromFile), pathOnly));
  return relative === "." ? null : relative;
}

function refs(html) {
  const found = [];
  for (const match of html.matchAll(/\b(?:href|src|poster)=["']([^"']+)["']/g)) found.push(match[1]);
  for (const match of html.matchAll(/\bsrcset=["']([^"']+)["']/g)) {
    for (const part of match[1].split(",")) {
      const url = part.trim().split(/\s+/)[0];
      if (url) found.push(url);
    }
  }
  return found;
}

const FEED = `<?xml version="1.0" encoding="UTF-8"?>
<feed>
 <title>Le Rythme des Saisons</title>
 <entry>
  <yt:videoId>r2QHnhs3dnE</yt:videoId>
  <title>Une nouvelle porté de 48 oeufs !</title>
  <link rel="alternate" href="https://www.youtube.com/watch?v=r2QHnhs3dnE"/>
  <published>2026-12-17T17:53:01+00:00</published>
  <media:group><media:title>Une nouvelle porté de 48 oeufs !</media:title></media:group>
 </entry>
 <entry>
  <yt:videoId>AAAAAAAAAAA</yt:videoId>
  <title>Caille &amp; foin</title>
  <link rel="alternate" href="https://www.youtube.com/watch?v=AAAAAAAAAAA"/>
  <published>2026-12-18T03:30:00+00:00</published>
 </entry>
</feed>`;

test("le fil YouTube devient des cartes, avec un repli si le fil est vide", () => {
  const videos = parseYoutubeFeed(FEED);
  assert.equal(videos.length, 2);
  assert.equal(videos[0].title, "Une nouvelle porté de 48 oeufs !");
  assert.equal(videos[1].title, "Caille & foin");
  assert.equal(dateVideo(videos[0].published).label, "17 décembre 2026");
  assert.equal(dateVideo("2026-12-18T03:30:00Z").iso, "2026-12-17");
  const cards = renderVideoGrid(videos);
  assert.match(cards, /watch\?v=r2QHnhs3dnE/);
  assert.match(cards, /i\.ytimg\.com\/vi\/r2QHnhs3dnE\/hqdefault\.jpg/);
  assert.match(cards, /17 décembre 2026/);
  assert.match(cards, /Caille &amp; foin/);
  assert.match(renderVideoGrid([]), /Première vidéo à venir/);
  assert.equal(videosPourEcriture([{ id: "r2QHnhs3dnE" }], []), null);
  assert.equal(videosPourEcriture([], []).length, 0);
  const workflow = read(".github/workflows/youtube.yml");
  assert.match(workflow, /sync-youtube\.mjs/);
  assert.match(workflow, /contents: write/);
  assert.match(workflow, /articles\/index\.html/);
  assert.match(workflow, /articles\/auteur\.html/);
  assert.doesNotMatch(workflow, /secrets\./);
  assert.equal(CHAINE_YOUTUBE.flux.includes(CHAINE_YOUTUBE.id), true);
  assert.match(read("outils/sync-youtube.mjs"), /articles", "index.html"/);
  assert.match(read("outils/sync-youtube.mjs"), /articles", "auteur.html"/);
});

test("les pages produits suivent le catalogue et les liens internes existent", () => {
  const products = loadCatalogue(read("produits/catalogue.json"));
  assert.equal(products[0].slug, "oeufs-de-caille");
  assert.equal(products[0].officiel, true);
  assert.equal(read("produits/index.html"), renderCataloguePage(products));
  for (const product of products) {
    assert.equal(read(`produits/${product.slug}.html`), renderProductPage(product), product.slug);
  }
  const home = read("index.html");
  assert.equal(applyProduits(home, products), home);
  const fil = JSON.parse(read("videos/fil.json"));
  assert.equal(fil.channelId, CHAINE_YOUTUBE.id);
  assert.equal(applyVideoGrid(home, fil.videos), home);
  assert.equal(applyChainePage(home, fil.videos), home);
  const videos = home.slice(home.indexOf('id="videos"'), home.indexOf("<!-- 5. PRODUITS"));
  assert.match(videos, /Vidéos réalisées par Zackary/);
  assert.match(videos, /La chaîne YouTube de Zackary/);
  assert.match(videos, /href="articles\/auteur\.html"/);
  assert.match(videos, /href="articles\/index\.html#chaine"/);
  assert.match(videos, /sub_confirmation=1/);
  assert.match(home, /La chaîne YouTube de Zackary/);
  const chaine = renderChaineZackary(fil.videos);
  const journal = read("articles/index.html");
  const author = read("articles/auteur.html");
  assert.equal(journal.includes(chaine), true);
  assert.equal(author.includes(chaine), true);
  assert.equal(applyChainePage(journal, fil.videos, { insert: true }), journal);
  assert.equal(applyChainePage(author, fil.videos, { insert: true }), author);
  assert.match(chaine, /Vidéos réalisées par Zackary/);
  assert.match(chaine, /La chaîne YouTube de Zackary/);
  assert.match(chaine, /S'abonner à la chaîne/);
  const stripped = journal.replace(/\n {2}<section id="chaine"[\s\S]*?<\/section>/, "");
  assert.equal(stripped.includes("youtube:debut"), false);
  const healed = applyChainePage(stripped, fil.videos, { insert: true });
  assert.equal(healed.includes(chaine), true);
  assert.equal((healed.match(/id="chaine"/g) || []).length, 1);
  const placeholders = renderListPage(JSON.parse(read("articles/journal.json")).articles);
  assert.match(placeholders, /Première vidéo à venir/);
  assert.equal(preserveVideoGrid(journal, placeholders), journal);
  assert.equal(preserveVideoGrid("sans balise", placeholders), placeholders);
  if (fil.videos.length > 0) {
    assert.doesNotMatch(home, /Première vidéo à venir/);
    for (const video of fil.videos) {
      assert.match(home, new RegExp(video.id));
      assert.match(journal, new RegExp(video.id));
      assert.match(author, new RegExp(video.id));
    }
  }

  const eggs = read("produits/oeufs-de-caille.html");
  assert.match(eggs, /Paquets de 12 œufs pour 4 \$/);
  assert.match(eggs, /12 œufs pour 4 \$/);
  assert.match(eggs, /Cueillette près de Saint-Jean-sur-Richelieu et livraison possible à Saint-Jean-sur-Richelieu/);
  assert.match(eggs, /Comptant ou virement Interac/);
  assert.match(eggs, new RegExp(`sujet=${encodeURIComponent("Œufs de caille")}`));
  assert.match(eggs, /Réserver des œufs/);
  assert.match(home, /12 œufs pour 4 \$/);
  assert.match(home, /href="produits\/oeufs-de-caille\.html"/);
  assert.match(home, /sujet=/);
  assert.match(home, /get\("sujet"\)/);
  for (const file of ["produits/cailleteaux.html", "produits/cailles-adultes.html"]) {
    const html = read(file);
    assert.match(html, /Bientôt/);
    assert.match(html, /pas encore/);
    assert.doesNotMatch(html, /4 \$/);
  }
  for (const file of htmlFiles("produits")) {
    assert.doesNotMatch(read(file), /Marc-André|Zackary|Mathilda|Jannie/, file);
  }
  const section = home.slice(home.indexOf("<!-- produits:debut -->"), home.indexOf("<!-- produits:fin -->"));
  assert.doesNotMatch(section, /Marc-André|Zackary|Mathilda|Jannie/);
  assert.doesNotMatch(read("ecrire/generer.js"), /cailles\/index\.html/);
  assert.equal(existsSync("assets/cailles.webp"), true);
  assert.equal(existsSync("cailles/index.html"), false);
  assert.equal(existsSync("cailles/mathilda.html"), false);
  assert.equal(existsSync("assets/cailles/mathilda.jpg"), false);

  for (const file of htmlFiles(".")) {
    const html = read(file);
    assert.doesNotMatch(html, /href="[^"]*cailles\//, file);
    assert.doesNotMatch(html, /mathilda\.html|jannie\.html|ron\.html/, file);
    for (const ref of refs(html)) {
      const target = localRef(file, ref);
      if (!target) continue;
      const candidate = existsSync(target) ? target : join(target, "index.html");
      assert.equal(existsSync(candidate), true, `${file} → ${ref}`);
    }
  }
});

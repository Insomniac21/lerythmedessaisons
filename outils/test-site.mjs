import assert from "node:assert/strict";
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { dirname, join, normalize } from "node:path";
import test from "node:test";
import { loadCatalogue, renderCataloguePage, renderProductPage, applyProduits } from "./produits.js";
import {
  CHAINE_FERMIER,
  CHAINE_ZACKARY,
  applyAccueilVideos,
  applyChainePage,
  applyVideoGrid,
  dateVideo,
  parseYoutubeFeed,
  preserveVideoGrid,
  renderChaine,
  renderVideoGrid,
  videosPourEcriture,
} from "./youtube.js";
import { renderListPage } from "../ecrire/generer.js";
import { PAGE_FACEBOOK, facebookAnchor, renderFooter } from "./pied.js";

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
  assert.match(cards, /videos\/miniatures\/r2QHnhs3dnE\.jpg/);
  assert.match(cards, /i\.ytimg\.com\/vi\/r2QHnhs3dnE\/hqdefault\.jpg/);
  assert.match(cards, /referrerpolicy="no-referrer"/);
  assert.match(cards, /17 décembre 2026/);
  assert.match(cards, /Caille &amp; foin/);
  assert.match(renderVideoGrid([]), /Première vidéo à venir/);
  assert.match(renderChaine(CHAINE_ZACKARY, []), /Première vidéo à venir/);
  assert.equal(videosPourEcriture([{ id: "r2QHnhs3dnE" }], []), null);
  assert.equal(videosPourEcriture([], []).length, 0);
  const workflow = read(".github/workflows/youtube.yml");
  assert.match(workflow, /sync-youtube\.mjs/);
  assert.match(workflow, /contents: write/);
  assert.match(workflow, /videos\/fermier\.json/);
  assert.match(workflow, /videos\/zackary\.json/);
  assert.match(workflow, /videos\/miniatures/);
  assert.match(workflow, /articles\/index\.html/);
  assert.match(workflow, /articles\/auteur\.html/);
  assert.match(workflow, /carnet\/index\.html/);
  assert.match(workflow, /carnet\/auteur\.html/);
  assert.doesNotMatch(workflow, /secrets\./);
  assert.doesNotMatch(workflow, /fil\.json/);
  assert.equal(CHAINE_FERMIER.id, "UCkst4ZkgFju8tzMn85gcdLg");
  assert.equal(CHAINE_ZACKARY.id, "UCA6AfC6m4NaZUiE27zNUigQ");
  assert.equal(CHAINE_FERMIER.flux.includes(CHAINE_FERMIER.id), true);
  assert.equal(CHAINE_ZACKARY.flux.includes(CHAINE_ZACKARY.id), true);
  assert.equal(CHAINE_FERMIER.url.includes("@lerythmedessaisons"), true);
  assert.equal(CHAINE_ZACKARY.url.includes("@LeRythmedesSaisons-Zackary"), true);
  const sync = read("outils/sync-youtube.mjs");
  assert.match(sync, /articles", "index.html"/);
  assert.match(sync, /articles", "auteur.html"/);
  assert.match(sync, /carnet", "index.html"/);
  assert.match(sync, /carnet", "auteur.html"/);
  assert.match(sync, /hqdefault\.jpg/);
  assert.match(sync, /mqdefault\.jpg/);
  const css = read("styles.css");
  assert.match(css, /\.video-credit\{[^}]*justify-content:center/);
  assert.match(css, /\.chaine-bloc\{[^}]*text-align:center/);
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
  const fermier = JSON.parse(read("videos/fermier.json"));
  const zackary = JSON.parse(read("videos/zackary.json"));
  assert.equal(fermier.channelId, CHAINE_FERMIER.id);
  assert.equal(zackary.channelId, CHAINE_ZACKARY.id);
  assert.equal(applyAccueilVideos(home, fermier.videos, zackary.videos), home);
  assert.equal(applyVideoGrid(home, fermier.videos, CHAINE_FERMIER, 0), home);
  assert.equal(applyVideoGrid(home, zackary.videos, CHAINE_ZACKARY, 0), home);
  const videos = home.slice(home.indexOf('id="videos"'), home.indexOf("<!-- 5. PRODUITS"));
  const fermierBloc = videos.slice(videos.indexOf('id="videos-fermier"'), videos.indexOf('id="videos-zackary"'));
  const zackaryBloc = videos.slice(videos.indexOf('id="videos-zackary"'), videos.indexOf("videos-accueil:fin"));
  assert.match(fermierBloc, /Les vidéos de la fermette/);
  assert.match(fermierBloc, /Vidéos de Marc-André/);
  assert.match(fermierBloc, /le carnet du fermier/);
  assert.match(fermierBloc, /@lerythmedessaisons/);
  assert.doesNotMatch(fermierBloc, /LeRythmedesSaisons-Zackary|Vidéos réalisées par Zackary/);
  assert.match(zackaryBloc, /La chaîne YouTube de Zackary/);
  assert.match(zackaryBloc, /Vidéos réalisées par Zackary/);
  assert.match(zackaryBloc, /href="articles\/auteur\.html"/);
  assert.match(zackaryBloc, /href="articles\/index\.html#chaine"/);
  assert.match(zackaryBloc, /@LeRythmedesSaisons-Zackary/);
  assert.doesNotMatch(zackaryBloc, /@lerythmedessaisons/);
  assert.match(videos, /sub_confirmation=1/);
  assert.doesNotMatch(home, /Zackary filme la fermette sur <a href="https:\/\/www\.youtube\.com\/@lerythmedessaisons"/);
  const chaine = renderChaine(CHAINE_ZACKARY, zackary.videos);
  const fermierChaine = renderChaine(CHAINE_FERMIER, fermier.videos);
  const journal = read("articles/index.html");
  const author = read("articles/auteur.html");
  const carnet = read("carnet/index.html");
  const carnetAuteur = read("carnet/auteur.html");
  assert.equal(journal.includes(chaine), true);
  assert.equal(author.includes(chaine), true);
  assert.equal(carnet.includes(fermierChaine), true);
  assert.equal(carnetAuteur.includes(fermierChaine), true);
  assert.doesNotMatch(journal, /@lerythmedessaisons\?sub_confirmation|youtube-fermier/);
  assert.doesNotMatch(carnet, /La chaîne YouTube de Zackary|LeRythmedesSaisons-Zackary/);
  assert.equal(applyChainePage(journal, zackary.videos, CHAINE_ZACKARY, { insert: true }), journal);
  assert.equal(applyChainePage(author, zackary.videos, CHAINE_ZACKARY, { insert: true }), author);
  assert.equal(applyChainePage(carnet, fermier.videos, CHAINE_FERMIER, { insert: true }), carnet);
  assert.match(chaine, /Vidéos réalisées par Zackary/);
  assert.match(chaine, /La chaîne YouTube de Zackary/);
  assert.match(chaine, /S'abonner à la chaîne/);
  assert.match(fermierChaine, /Les vidéos de la fermette/);
  assert.match(fermierChaine, /Vidéos de Marc-André/);
  const stripped = journal.replace(/\n {2}<section id="chaine"[\s\S]*?<\/section>/, "");
  assert.equal(stripped.includes("youtube-zackary:debut"), false);
  const healed = applyChainePage(stripped, zackary.videos, CHAINE_ZACKARY, { insert: true });
  assert.equal(healed.includes(chaine), true);
  assert.equal((healed.match(/id="chaine"/g) || []).length, 1);
  const placeholders = renderListPage(JSON.parse(read("articles/journal.json")).articles);
  assert.match(placeholders, /Première vidéo à venir/);
  assert.equal(preserveVideoGrid(journal, placeholders), journal);
  assert.equal(preserveVideoGrid("sans balise", placeholders), placeholders);
  const carnetVide = renderChaine(CHAINE_FERMIER, []);
  assert.match(preserveVideoGrid(fermierChaine, carnetVide), new RegExp(fermier.videos[0].id));
  assert.doesNotMatch(preserveVideoGrid(fermierChaine, carnetVide), /Première vidéo à venir/);
  if (fermier.videos.length > 0 && zackary.videos.length > 0) {
    assert.doesNotMatch(home, /Première vidéo à venir/);
    for (const video of fermier.videos) {
      assert.match(fermierBloc, new RegExp(video.id));
      assert.doesNotMatch(zackaryBloc, new RegExp(video.id));
      assert.match(carnet, new RegExp(video.id));
      assert.equal(existsSync(`videos/miniatures/${video.id}.jpg`), true);
    }
    for (const video of zackary.videos) {
      assert.match(zackaryBloc, new RegExp(video.id));
      assert.doesNotMatch(fermierBloc, new RegExp(video.id));
      assert.match(journal, new RegExp(video.id));
      assert.match(author, new RegExp(video.id));
      assert.equal(existsSync(`videos/miniatures/${video.id}.jpg`), true);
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

test("la page Facebook est liée dans le pied de page et au contact", () => {
  const lien = facebookAnchor();
  assert.match(lien, /Suivez-nous sur Facebook/);
  assert.match(lien, /target="_blank" rel="noopener noreferrer"/);
  assert.match(lien, /aria-hidden="true"/);
  assert.equal(lien.includes(PAGE_FACEBOOK), true);
  const footer = renderFooter("assets/logo-256.webp");
  assert.equal(footer.includes(lien), true);
  assert.match(footer, /https:\/\/www\.youtube\.com\/@lerythmedessaisons/);
  assert.match(footer, /aria-label="Réseaux sociaux"/);
  const home = read("index.html");
  const contact = home.slice(home.indexOf('id="contact"'), home.indexOf("</main>"));
  assert.equal(contact.includes(lien), true);
  assert.match(contact, /https:\/\/www\.youtube\.com\/@lerythmedessaisons/);
  assert.match(contact, /https:\/\/www\.youtube\.com\/@LeRythmedesSaisons-Zackary/);
  assert.match(contact, /formspree\.io\/f\/xeagrqjz/);
  assert.equal(home.includes(renderFooter("assets/logo-256.webp")), true);
  assert.match(read("styles.css"), /\.footer-social a\{[^}]*color:var\(--cream\)/);
  assert.match(read("styles.css"), /\.social-links a\{[^}]*color:var\(--sage-d\)/);
  for (const file of htmlFiles(".")) {
    const html = read(file);
    const logo = html.includes('src="assets/logo-256.webp" alt="" width="56"')
      ? "assets/logo-256.webp"
      : "../assets/logo-256.webp";
    assert.equal(html.includes(renderFooter(logo)), true, file);
    assert.equal(html.includes(PAGE_FACEBOOK), true, file);
    assert.match(html, /https:\/\/www\.youtube\.com\/@lerythmedessaisons/, file);
  }
});

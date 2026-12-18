import { escapeHtml, labelFromIso } from "../ecrire/generer.js";

export const CHAINE_FERMIER = {
  cle: "fermier",
  id: "UCkst4ZkgFju8tzMn85gcdLg",
  nom: "Le Rythme des Saisons",
  titre: "Les vidéos de la fermette",
  credit: "Vidéos de Marc-André",
  avatar: "assets/marc-andre-avatar.jpg",
  url: "https://www.youtube.com/@lerythmedessaisons",
  abonnement: "https://www.youtube.com/@lerythmedessaisons?sub_confirmation=1",
  flux: "https://www.youtube.com/feeds/videos.xml?channel_id=UCkst4ZkgFju8tzMn85gcdLg",
  maximum: 6,
  fichier: "videos/fermier.json",
  marqueur: "youtube-fermier",
};

export const CHAINE_ZACKARY = {
  cle: "zackary",
  id: "UCA6AfC6m4NaZUiE27zNUigQ",
  nom: "Le Rythme des Saisons - Zackary",
  titre: "La chaîne YouTube de Zackary",
  credit: "Vidéos réalisées par Zackary",
  avatar: "assets/zackary-avatar.jpg",
  url: "https://www.youtube.com/@LeRythmedesSaisons-Zackary",
  abonnement: "https://www.youtube.com/@LeRythmedesSaisons-Zackary?sub_confirmation=1",
  flux: "https://www.youtube.com/feeds/videos.xml?channel_id=UCA6AfC6m4NaZUiE27zNUigQ",
  maximum: 6,
  fichier: "videos/zackary.json",
  marqueur: "youtube-zackary",
};

export const CHAINES = [CHAINE_FERMIER, CHAINE_ZACKARY];

export const ACCUEIL_VIDEOS_START = "<!-- videos-accueil:debut -->";
export const ACCUEIL_VIDEOS_END = "<!-- videos-accueil:fin -->";

export function baliseDebut(chaine) {
  return `<!-- ${chaine.marqueur}:debut -->`;
}

export function baliseFin(chaine) {
  return `<!-- ${chaine.marqueur}:fin -->`;
}

export function decodeXml(value) {
  return String(value)
    .replace(/&#(\d+);/g, (_, code) => String.fromCodePoint(Number(code)))
    .replace(/&#x([0-9a-f]+);/gi, (_, code) => String.fromCodePoint(parseInt(code, 16)))
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&amp;/g, "&");
}

function tagText(entry, name) {
  const escaped = name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const cdata = entry.match(new RegExp(`<${escaped}[^>]*><!\\[CDATA\\[([\\s\\S]*?)\\]\\]><\\/${escaped}>`));
  if (cdata) return cdata[1].trim();
  const plain = entry.match(new RegExp(`<${escaped}[^>]*>([\\s\\S]*?)<\\/${escaped}>`));
  return plain ? decodeXml(plain[1].trim()) : "";
}

function watchUrl(entry, id) {
  for (const link of entry.matchAll(/<link\b([^>]*)\/?>/g)) {
    const rel = /rel="([^"]*)"/.exec(link[1]);
    const href = /href="([^"]*)"/.exec(link[1]);
    if (href && (!rel || rel[1] === "alternate")) return decodeXml(href[1]);
  }
  return id ? `https://www.youtube.com/watch?v=${id}` : "";
}

export function parseYoutubeFeed(xml) {
  if (!String(xml).includes("<feed")) return [];
  return String(xml).split("<entry>").slice(1).map((entry) => {
    const id = tagText(entry, "yt:videoId");
    const title = tagText(entry, "title");
    const published = tagText(entry, "published");
    const url = watchUrl(entry, id);
    if (!/^[A-Za-z0-9_-]{11}$/.test(id) || !title || !published || !url) return null;
    return { id, title, published, url };
  }).filter(Boolean);
}

export function dateVideo(iso) {
  const day = new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/Toronto",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date(iso));
  return { iso: day, label: labelFromIso(day) };
}

export function miniatureLocale(id, depth = 0) {
  const prefix = depth > 0 ? "../".repeat(depth) : "";
  return `${prefix}videos/miniatures/${id}.jpg`;
}

export function miniatureDistante(id) {
  return `https://i.ytimg.com/vi/${id}/hqdefault.jpg`;
}

export function videosPourEcriture(previous, next, maximum = CHAINE_FERMIER.maximum) {
  const incoming = Array.isArray(next) ? next : [];
  const current = Array.isArray(previous) ? previous : [];
  if (incoming.length === 0 && current.length > 0) return null;
  return incoming.slice(0, maximum);
}

const YOUTUBE_ICON = `<svg aria-hidden="true" viewBox="0 0 24 24" width="22" height="22"><path fill="currentColor" d="M23.5 6.2a3 3 0 0 0-2.1-2.1C19.5 3.6 12 3.6 12 3.6s-7.5 0-9.4.5A3 3 0 0 0 .5 6.2 31 31 0 0 0 0 12a31 31 0 0 0 .5 5.8 3 3 0 0 0 2.1 2.1c1.9.5 9.4.5 9.4.5s7.5 0 9.4-.5a3 3 0 0 0 2.1-2.1A31 31 0 0 0 24 12a31 31 0 0 0-.5-5.8zM9.6 15.6V8.4l6.3 3.6-6.3 3.6z"/></svg>`;

function renderVideoCard(video, depth) {
  const date = dateVideo(video.published);
  return `        <article class="card video-card">
          <a class="card-hit" href="${escapeHtml(video.url)}" target="_blank" rel="noopener">
            <span class="video-thumb">
              <img src="${escapeHtml(miniatureLocale(video.id, depth))}" width="480" height="360" alt="" referrerpolicy="no-referrer" onerror="this.onerror=null;this.src='${miniatureDistante(video.id)}'">
            </span>
            <div class="card-body">
              <p class="journal-date"><time datetime="${escapeHtml(date.iso)}">${escapeHtml(date.label)}</time></p>
              <h3 class="video-title">${escapeHtml(video.title)}</h3>
              <span class="card-more">Regarder la vidéo →</span>
            </div>
          </a>
        </article>`;
}

export function renderVideoGrid(videos, chaine = CHAINE_FERMIER, depth = 0) {
  const list = (Array.isArray(videos) ? videos : []).slice(0, chaine.maximum);
  if (list.length === 0) {
    return `        <div class="video-slot"><span>Première vidéo à venir</span></div>
        <div class="video-slot"><span>Vidéo à venir</span></div>
        <div class="video-slot"><span>Vidéo à venir</span></div>`;
  }
  return list.map((video) => renderVideoCard(video, depth)).join("\n");
}

export function replaceMarked(html, start, end, inner) {
  const at = html.indexOf(start);
  const to = html.indexOf(end);
  if (at < 0 || to < at) throw new Error(start);
  const lineStart = html.lastIndexOf("\n", at) + 1;
  const indent = html.slice(lineStart, at).match(/^[ \t]*/)?.[0] ?? "";
  const block = String(inner).replace(/^\n+|\n+$/g, "");
  return `${html.slice(0, at + start.length)}\n${block}\n${indent}${html.slice(to)}`;
}

export function applyVideoGrid(html, videos, chaine = CHAINE_FERMIER, depth = 0) {
  return replaceMarked(html, baliseDebut(chaine), baliseFin(chaine), renderVideoGrid(videos, chaine, depth));
}

function boutonAbonnement(chaine) {
  return `<a class="btn btn-youtube" href="${chaine.abonnement}" target="_blank" rel="noopener">
        ${YOUTUBE_ICON}
        S'abonner à la chaîne</a>`;
}

function creditChaine(chaine, href, prefix) {
  return `<p class="journal-byline video-credit"><a href="${href}"><img src="${prefix}${chaine.avatar}" alt="" width="40" height="40"><span>${escapeHtml(chaine.credit)}</span></a></p>`;
}

function texteChaine(chaine, contexte) {
  const lien = `<a href="${chaine.url}" target="_blank" rel="noopener">${escapeHtml(chaine.nom)}</a>`;
  if (chaine.cle === "zackary" && contexte === "accueil") {
    return `Ces vidéos sont de Zackary, sur <a href="${chaine.url}" target="_blank" rel="noopener">${escapeHtml(chaine.nom)}</a>. Ses histoires écrites sont dans <a href="articles/index.html#chaine">le journal de Zackary</a>.`;
  }
  if (chaine.cle === "zackary") {
    return `Ces vidéos sont de Zackary, sur sa chaîne ${lien}.`;
  }
  if (contexte === "accueil") {
    return `Marc-André filme la fermette sur ${lien}. Ses notes sont dans <a href="carnet/index.html">le carnet du fermier</a>.`;
  }
  return `Marc-André filme la fermette sur ${lien}.`;
}

function grille(chaine, videos, depth) {
  return `      <div class="video-grid" id="liste-videos-${chaine.cle}">
        ${baliseDebut(chaine)}
${renderVideoGrid(videos, chaine, depth)}
        ${baliseFin(chaine)}
      </div>`;
}

export function renderChaine(chaine, videos = null) {
  const id = chaine.cle === "zackary" ? "chaine" : "fermier";
  return `  <section id="${id}" class="section section-alt chaine-${chaine.cle}">
    <div class="wrap narrow chaine-entete">
      <h2>${escapeHtml(chaine.titre)}</h2>
      ${creditChaine(chaine, "auteur.html", "../")}
      <p class="center">${texteChaine(chaine, "page")}</p>
      <p class="center">${boutonAbonnement(chaine)}</p>
    </div>
    <div class="wrap">
      <!-- Cartes tenues à jour par outils/sync-youtube.mjs, à partir du fil public de la chaîne. -->
${grille(chaine, videos, 1)}
    </div>
  </section>`;
}

function blocAccueil(chaine, videos) {
  const auteur = chaine.cle === "zackary" ? "articles/auteur.html" : "carnet/auteur.html";
  return `      <div class="chaine-bloc chaine-bloc-${chaine.cle}" id="videos-${chaine.cle}">
        <h3>${escapeHtml(chaine.titre)}</h3>
        ${creditChaine(chaine, auteur, "")}
        <p class="center">${texteChaine(chaine, "accueil")}</p>
        <p class="center">${boutonAbonnement(chaine)}</p>
${grille(chaine, videos, 0)}
      </div>`;
}

export function renderAccueilVideos(videosFermier, videosZackary) {
  return `${blocAccueil(CHAINE_FERMIER, videosFermier)}
${blocAccueil(CHAINE_ZACKARY, videosZackary)}`;
}

export function applyAccueilVideos(html, videosFermier, videosZackary) {
  return replaceMarked(html, ACCUEIL_VIDEOS_START, ACCUEIL_VIDEOS_END, renderAccueilVideos(videosFermier, videosZackary));
}

export function applyChainePage(html, videos, chaine, options = {}) {
  const source = String(html);
  const start = baliseDebut(chaine);
  const end = baliseFin(chaine);
  if (source.includes(start) && source.includes(end)) {
    return applyVideoGrid(source, videos, chaine, options.depth ?? 1);
  }
  if (!options.insert) throw new Error(start);
  const main = source.lastIndexOf("</main>");
  if (main < 0) throw new Error("main");
  return `${source.slice(0, main)}${renderChaine(chaine, videos)}\n${source.slice(main)}`;
}

export function preserveVideoGrid(previousHtml, nextHtml) {
  if (!previousHtml || !nextHtml) return nextHtml;
  let result = nextHtml;
  for (const chaine of CHAINES) {
    const start = baliseDebut(chaine);
    const end = baliseFin(chaine);
    const prevAt = previousHtml.indexOf(start);
    const prevTo = previousHtml.indexOf(end);
    const nextAt = result.indexOf(start);
    const nextTo = result.indexOf(end);
    if (prevAt < 0 || prevTo < prevAt || nextAt < 0 || nextTo < nextAt) continue;
    result = `${result.slice(0, nextAt)}${previousHtml.slice(prevAt, prevTo + end.length)}${result.slice(nextTo + end.length)}`;
  }
  return result;
}

export function serializeFil(chaine, videos) {
  return `${JSON.stringify({ channelId: chaine.id, videos }, null, 2)}\n`;
}

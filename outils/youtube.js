import { escapeHtml, labelFromIso } from "../ecrire/generer.js";

export const CHAINE_YOUTUBE = {
  id: "UCkst4ZkgFju8tzMn85gcdLg",
  nom: "Le Rythme des Saisons",
  url: "https://www.youtube.com/@lerythmedessaisons",
  abonnement: "https://www.youtube.com/@lerythmedessaisons?sub_confirmation=1",
  flux: "https://www.youtube.com/feeds/videos.xml?channel_id=UCkst4ZkgFju8tzMn85gcdLg",
  maximum: 6,
};

export const VIDEO_START = "<!-- youtube:debut -->";
export const VIDEO_END = "<!-- youtube:fin -->";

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

export function thumbnailUrl(id) {
  return `https://i.ytimg.com/vi/${id}/hqdefault.jpg`;
}

export function videosPourEcriture(previous, next) {
  const incoming = Array.isArray(next) ? next : [];
  const current = Array.isArray(previous) ? previous : [];
  if (incoming.length === 0 && current.length > 0) return null;
  return incoming.slice(0, CHAINE_YOUTUBE.maximum);
}

function renderVideoCard(video) {
  const date = dateVideo(video.published);
  return `        <article class="card video-card">
          <a class="card-hit" href="${escapeHtml(video.url)}" target="_blank" rel="noopener">
            <span class="video-thumb">
              <img src="${escapeHtml(thumbnailUrl(video.id))}" width="480" height="360" alt="">
            </span>
            <div class="card-body">
              <p class="journal-date"><time datetime="${escapeHtml(date.iso)}">${escapeHtml(date.label)}</time></p>
              <h3 class="video-title">${escapeHtml(video.title)}</h3>
              <span class="card-more">Regarder la vidéo →</span>
            </div>
          </a>
        </article>`;
}

export function renderVideoGrid(videos) {
  const list = (Array.isArray(videos) ? videos : []).slice(0, CHAINE_YOUTUBE.maximum);
  if (list.length === 0) {
    return `        <div class="video-slot"><span>Première vidéo à venir</span></div>
        <div class="video-slot"><span>Vidéo à venir</span></div>
        <div class="video-slot"><span>Vidéo à venir</span></div>`;
  }
  return list.map(renderVideoCard).join("\n");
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

export function applyVideoGrid(html, videos) {
  return replaceMarked(html, VIDEO_START, VIDEO_END, renderVideoGrid(videos));
}

const YOUTUBE_ICON = `<svg aria-hidden="true" viewBox="0 0 24 24" width="22" height="22"><path fill="currentColor" d="M23.5 6.2a3 3 0 0 0-2.1-2.1C19.5 3.6 12 3.6 12 3.6s-7.5 0-9.4.5A3 3 0 0 0 .5 6.2 31 31 0 0 0 0 12a31 31 0 0 0 .5 5.8 3 3 0 0 0 2.1 2.1c1.9.5 9.4.5 9.4.5s7.5 0 9.4-.5a3 3 0 0 0 2.1-2.1A31 31 0 0 0 24 12a31 31 0 0 0-.5-5.8zM9.6 15.6V8.4l6.3 3.6-6.3 3.6z"/></svg>`;

export function renderChaineZackary(videos = null) {
  const cards = renderVideoGrid(videos);
  return `  <section id="chaine" class="section section-alt chaine-zackary">
    <div class="wrap narrow">
      <h2>La chaîne YouTube de Zackary</h2>
      <p class="journal-byline video-credit"><a href="auteur.html"><img src="../assets/zackary-avatar.jpg" alt="" width="40" height="40"><span>Vidéos réalisées par Zackary</span></a></p>
      <p class="center">Sur sa chaîne <a href="${CHAINE_YOUTUBE.url}" target="_blank" rel="noopener">${escapeHtml(CHAINE_YOUTUBE.nom)}</a>, Zackary filme la fermette au fil des saisons.</p>
      <p class="center"><a class="btn btn-youtube" href="${CHAINE_YOUTUBE.abonnement}" target="_blank" rel="noopener">
        ${YOUTUBE_ICON}
        S'abonner à la chaîne</a></p>
    </div>
    <div class="wrap">
      <!-- Cartes tenues à jour par outils/sync-youtube.mjs, à partir du fil public de la chaîne. -->
      <div class="video-grid" id="liste-videos-zackary">
        <!-- youtube:debut -->
${cards}
        <!-- youtube:fin -->
      </div>
    </div>
  </section>`;
}

export function applyChainePage(html, videos, options = {}) {
  const source = String(html);
  const at = source.indexOf(VIDEO_START);
  const to = source.indexOf(VIDEO_END);
  if (at >= 0 && to > at) return applyVideoGrid(source, videos);
  if (!options.insert) throw new Error(VIDEO_START);
  const main = source.lastIndexOf("</main>");
  if (main < 0) throw new Error("main");
  return `${source.slice(0, main)}${renderChaineZackary(videos)}\n${source.slice(main)}`;
}

export function preserveVideoGrid(previousHtml, nextHtml) {
  if (!previousHtml || !nextHtml) return nextHtml;
  const prevAt = previousHtml.indexOf(VIDEO_START);
  const prevTo = previousHtml.indexOf(VIDEO_END);
  const nextAt = nextHtml.indexOf(VIDEO_START);
  const nextTo = nextHtml.indexOf(VIDEO_END);
  if (prevAt < 0 || prevTo < prevAt || nextAt < 0 || nextTo < nextAt) return nextHtml;
  return `${nextHtml.slice(0, nextAt)}${previousHtml.slice(prevAt, prevTo + VIDEO_END.length)}${nextHtml.slice(nextTo + VIDEO_END.length)}`;
}

export function serializeFil(videos) {
  return `${JSON.stringify({ channelId: CHAINE_YOUTUBE.id, videos }, null, 2)}\n`;
}

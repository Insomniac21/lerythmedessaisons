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

export function serializeFil(videos) {
  return `${JSON.stringify({ channelId: CHAINE_YOUTUBE.id, videos }, null, 2)}\n`;
}

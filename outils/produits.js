import { escapeHtml } from "../ecrire/generer.js";
import { replaceMarked } from "./youtube.js";

const ORIGIN = "https://lerythmedessaisons.ca";
const FONT_HREF = "https://fonts.googleapis.com/css2?family=Cormorant+Garamond:ital,wght@0,500;0,600;0,700;1,500&family=Nunito+Sans:wght@400;600;700&display=swap";
const BEACON = `<script type='module' src='https://static.cloudflareinsights.com/beacon.min.js' data-cf-beacon='{"token": "6b90ef3797f9465cb8a06733ff3b28a1"}'></script>`;

export const PRODUITS_START = "<!-- produits:debut -->";
export const PRODUITS_END = "<!-- produits:fin -->";
export const SUJETS_START = "<!-- sujets:debut -->";
export const SUJETS_END = "<!-- sujets:fin -->";
const AUTRE_SUJET = "Autre question";

export function loadCatalogue(raw) {
  const data = typeof raw === "string" ? JSON.parse(raw) : raw;
  if (!data || !Array.isArray(data.produits) || data.produits.length === 0) throw new Error("catalogue");
  const slugs = new Set();
  const sujets = new Set();
  for (const product of data.produits) {
    if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(product.slug || "")) throw new Error("slug");
    if (slugs.has(product.slug)) throw new Error("slug");
    slugs.add(product.slug);
    for (const field of ["nom", "resume", "sujet", "bouton", "kicker"]) {
      if (!String(product[field] || "").trim()) throw new Error("champ");
    }
    if (!Array.isArray(product.texte) || product.texte.length === 0 || product.texte.some((line) => !String(line).trim())) {
      throw new Error("texte");
    }
    if (!Array.isArray(product.faits)) throw new Error("faits");
    if (product.officiel === true && product.faits.length === 0) throw new Error("faits");
    if (product.faits.some((fact) => !fact || !String(fact.label || "").trim() || !String(fact.valeur || "").trim())) {
      throw new Error("faits");
    }
    if (sujets.has(product.sujet) || product.sujet === AUTRE_SUJET) throw new Error("sujet");
    sujets.add(product.sujet);
  }
  return data.produits;
}

function sentence(value) {
  const text = String(value).trim();
  return /[.!?…]$/.test(text) ? text : `${text}.`;
}

function continuation(value) {
  const text = sentence(value);
  return text.slice(0, 1).toLowerCase() + text.slice(1);
}

function contactHref(sujet, home) {
  if (!sujet) return home ? "#contact" : "../index.html#contact";
  const query = `sujet=${encodeURIComponent(sujet)}`;
  return home ? `?${query}#contact` : `../index.html?${query}#contact`;
}

function oneOfficial(products) {
  return products.filter((product) => product.officiel === true).length === 1;
}

function renderCard(product, { prefix, featured }) {
  const href = `${prefix}${product.slug}.html`;
  const kind = featured ? " product-featured" : product.officiel === true ? "" : " product-soon";
  const price = product.prixCarte
    ? `\n            <p class="product-price">${escapeHtml(product.prixCarte)}</p>`
    : "";
  const more = product.officiel === true ? "Voir la fiche →" : "En savoir plus →";
  return `        <article class="product${kind}">
          <a class="card-hit" href="${escapeHtml(href)}">
            <p class="product-kicker">${escapeHtml(product.kicker)}</p>
            <h3>${escapeHtml(product.nom)}</h3>${price}
            <p>${escapeHtml(product.resume)}</p>
            <span class="card-more">${more}</span>
          </a>
        </article>`;
}

function renderInfoBox(products, { home }) {
  const officiels = products.filter((product) => product.officiel === true);
  if (officiels.length !== 1) {
    return `      <div class="info-box">
        <p>Disponibilité selon la saison, sur réservation.</p>
        <p><a class="btn btn-primary" href="${contactHref("", home)}">Réserver ou poser une question</a></p>
      </div>`;
  }
  const product = officiels[0];
  const lines = product.faits
    .map((fact) => `        <p><strong>${escapeHtml(fact.label)} :</strong> ${escapeHtml(continuation(fact.valeur))}</p>`)
    .join("\n");
  return `      <div class="info-box">
${lines}
        <p><a class="btn btn-primary" href="${contactHref(product.sujet, home)}">Réserver ou poser une question</a></p>
      </div>`;
}

function renderCards(products, prefix) {
  const featured = oneOfficial(products);
  return products.map((product) => renderCard(product, {
    prefix,
    featured: featured && product.officiel === true,
  })).join("\n");
}

export function renderHomeProduits(products) {
  const grid = oneOfficial(products) ? "products products-home" : "products";
  return `  <section id="produits" class="section section-alt">
    <div class="wrap">
      <h2>Produits</h2>
      <p class="center note">Disponibilité selon la saison, sur réservation.</p>
      <div class="${grid}">
${renderCards(products, "produits/")}
      </div>
${renderInfoBox(products, { home: true })}
    </div>
  </section>`;
}

export function renderSujets(products) {
  return [...products.map((product) => product.sujet), AUTRE_SUJET]
    .map((sujet) => `          <option value="${escapeHtml(sujet)}">${escapeHtml(sujet)}</option>`)
    .join("\n");
}

export function applyProduits(html, products) {
  return replaceMarked(
    replaceMarked(html, PRODUITS_START, PRODUITS_END, renderHomeProduits(products)),
    SUJETS_START,
    SUJETS_END,
    renderSujets(products),
  );
}

function page({ title, description, canonicalPath, main }) {
  const canonical = `${ORIGIN}${canonicalPath}`;
  return `<!doctype html>
<html lang="fr-CA">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${escapeHtml(title)}</title>
<meta name="description" content="${escapeHtml(description)}">
<link rel="canonical" href="${canonical}">
<meta property="og:type" content="website">
<meta property="og:locale" content="fr_CA">
<meta property="og:title" content="${escapeHtml(title)}">
<meta property="og:description" content="${escapeHtml(description)}">
<meta property="og:url" content="${canonical}">
<meta property="og:image" content="${ORIGIN}/assets/og-image.jpg">
<meta property="og:image:width" content="1200"><meta property="og:image:height" content="630">
<meta name="twitter:card" content="summary_large_image">
<meta name="theme-color" content="#7d9471">
<link rel="icon" href="../favicon.ico" sizes="any">
<link rel="icon" type="image/png" sizes="32x32" href="../assets/favicon-32.png">
<link rel="apple-touch-icon" href="../assets/apple-touch-icon.png">
<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="${FONT_HREF}" rel="stylesheet">
<link rel="stylesheet" href="../styles.css">
</head>
<body>
<a class="skip" href="#contenu">Aller au contenu</a>

<header class="site-header">
  <div class="wrap nav-bar">
    <a class="brand" href="../index.html"><img src="../assets/logo-256.webp" alt="" width="44" height="44"><span>Le Rythme des Saisons</span></a>
    <button class="nav-toggle" aria-expanded="false" aria-controls="menu" aria-label="Ouvrir le menu"><span></span><span></span><span></span></button>
    <nav id="menu" aria-label="Navigation principale">
      <a href="../index.html#a-propos">À propos</a>
      <a href="../index.html#animaux">Nos animaux</a>
      <a href="../articles/index.html">Le journal</a>
      <a href="../carnet/index.html">Le carnet</a>
      <a href="../index.html#videos">Vidéos</a>
      <a href="index.html" aria-current="page">Produits</a>
      <a href="../index.html#contact">Contact</a>
    </nav>
  </div>
</header>

<main id="contenu">
${main}
</main>

<footer class="site-footer">
  <div class="wrap">
    <img src="../assets/logo-256.webp" alt="" width="56" height="56" loading="lazy">
    <p>© 2026 Le Rythme des Saisons · <a href="https://www.youtube.com/@lerythmedessaisons" target="_blank" rel="noopener">YouTube</a></p>
  </div>
</footer>

<script>
  const t=document.querySelector('.nav-toggle'),m=document.getElementById('menu');
  t.addEventListener('click',()=>{const o=t.getAttribute('aria-expanded')==='true';t.setAttribute('aria-expanded',!o);m.classList.toggle('open',!o);});
  m.querySelectorAll('a').forEach(a=>a.addEventListener('click',()=>{t.setAttribute('aria-expanded','false');m.classList.remove('open');}));
</script>
${BEACON}
</body>
</html>
`;
}

function productDescription(product) {
  if (product.officiel !== true) return `${product.nom}. ${product.resume} Pas encore offert.`;
  const facts = product.faits.slice(0, 2).map((fact) => sentence(fact.valeur));
  return [`${product.nom}.`, ...facts].join(" ");
}

export function renderProductPage(product) {
  const paragraphs = product.texte.map((line) => `      <p>${escapeHtml(line)}</p>`).join("\n");
  const facts = product.faits.length
    ? `
      <div class="fact-box">
        <dl>
${product.faits.map((fact) => `          <div><dt>${escapeHtml(fact.label)}</dt><dd>${escapeHtml(fact.valeur)}</dd></div>`).join("\n")}
        </dl>
      </div>`
    : "";
  const price = product.prixCarte ? `\n      <p class="product-price">${escapeHtml(product.prixCarte)}</p>` : "";
  const kicker = product.officiel === true ? "product-kicker center" : "product-kicker center soon";
  const main = `  <section class="section product-page">
    <div class="wrap narrow">
      <p class="back-link"><a href="index.html">← Produits</a></p>
      <p class="${kicker}">${escapeHtml(product.kicker)}</p>
      <h1>${escapeHtml(product.nom)}</h1>
      <p class="lead">${escapeHtml(product.resume)}</p>${price}
${paragraphs}${facts}
      <p class="center"><a class="btn btn-primary" href="${contactHref(product.sujet, false)}">${escapeHtml(product.bouton)}</a></p>
    </div>
  </section>`;
  return page({
    title: `${product.nom} · Produits · Le Rythme des Saisons`,
    description: productDescription(product),
    canonicalPath: `/produits/${product.slug}.html`,
    main,
  });
}

export function renderCataloguePage(products) {
  const grid = oneOfficial(products) ? "products products-home" : "products";
  const main = `  <section class="section">
    <div class="wrap narrow">
      <p class="back-link"><a href="../index.html#produits">← Accueil</a></p>
      <h1>Produits</h1>
      <p class="lead">Les produits de la fermette Le Rythme des Saisons.</p>
      <p class="center">Disponibilité selon la saison, sur réservation.</p>
    </div>
    <div class="wrap">
      <div class="${grid}">
${renderCards(products, "")}
      </div>
${renderInfoBox(products, { home: false })}
    </div>
  </section>`;
  const official = products.find((product) => product.officiel === true);
  const description = official
    ? productDescription(official)
    : "Les produits de la fermette Le Rythme des Saisons. Disponibilité selon la saison, sur réservation.";
  return page({
    title: "Produits · Le Rythme des Saisons",
    description,
    canonicalPath: "/produits/",
    main,
  });
}

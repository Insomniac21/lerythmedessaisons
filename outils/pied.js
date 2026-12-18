export const PAGE_FACEBOOK = "https://www.facebook.com/profile.php?id=61597621656354";
const CHAINE_FERMIER = "https://www.youtube.com/@lerythmedessaisons";

const FACEBOOK_ICON = `<svg class="social-icon" viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" focusable="false"><path d="M24 12.073c0-6.627-5.373-12-12-12s-12 5.373-12 12c0 5.99 4.388 10.954 10.125 11.854v-8.385H7.078v-3.47h3.047V9.43c0-3.007 1.792-4.669 4.533-4.669 1.312 0 2.686.235 2.686.235v2.953H15.83c-1.491 0-1.956.925-1.956 1.874v2.25h3.328l-.532 3.47h-2.796v8.385C19.612 23.027 24 18.062 24 12.073z"/></svg>`;

export function facebookAnchor() {
  return `<a href="${PAGE_FACEBOOK}" target="_blank" rel="noopener noreferrer">${FACEBOOK_ICON}Suivez-nous sur Facebook</a>`;
}

export function renderFooter(logoSrc) {
  return `<footer class="site-footer">
  <div class="wrap">
    <img src="${logoSrc}" alt="" width="56" height="56" loading="lazy">
    <nav class="footer-social" aria-label="Réseaux sociaux">
      ${facebookAnchor()}
      <a href="${CHAINE_FERMIER}" target="_blank" rel="noopener">YouTube</a>
    </nav>
    <p>© 2026 Le Rythme des Saisons</p>
  </div>
</footer>`;
}

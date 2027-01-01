// Genera _site/: la web tal cual + una página real por texto (p/<id>/), feed.xml y sitemap.xml.
// Sin dependencias. Uso: node scripts/build.mjs
import { readFileSync, writeFileSync, mkdirSync, rmSync, copyFileSync, existsSync, readdirSync } from 'node:fs';

const SITE = (process.env.SITE_URL || 'https://mmh17007.github.io/6AM.../').replace(/\/?$/, '/');
const OUT = '_site';

const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const fmt = d => new Date(d + 'T12:00:00').toLocaleDateString('es-ES', { day: 'numeric', month: 'long', year: 'numeric' });
const mins = p => Math.max(1, Math.round(p.body.join(' ').split(/\s+/).length / 200)) + ' min de lectura';
const rich = t => /^\s*(\*\s*){3}$/.test(t) ? '<p class="sep" aria-hidden="true">* * *</p>'
  : '<p>' + esc(t).replace(/\*\*([^*]+?)\*\*/g, '<strong>$1</strong>').replace(/\*([^*\n]+?)\*/g, '<em>$1</em>').replace(/\n/g, '<br>') + '</p>';
const plain = t => t.replace(/\*+/g, '').replace(/\s+/g, ' ').trim();
const CSP = `<meta http-equiv="Content-Security-Policy" content="default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src https://fonts.gstatic.com; img-src 'self' data:; connect-src 'self' https://api.github.com; object-src 'none'; base-uri 'none'; form-action 'self'; upgrade-insecure-requests">
<meta name="referrer" content="strict-origin-when-cross-origin">`;
const desc = p => {
  const t = plain((p.excerpt && p.excerpt.trim()) || p.body.join(' '));
  return t.length > 160 ? t.slice(0, 157).replace(/\s+\S*$/, '') + '…' : t;
};
const okId = id => /^[a-z0-9][a-z0-9-]*$/i.test(id);

const index = readFileSync('index.html', 'utf8');
const db = JSON.parse(readFileSync('posts.json', 'utf8'));
const brand = db.brand || '6AM...';
const brandBase = brand.replace(/\s*(\.{3}|…)\s*$/, '');
const hasDots = brandBase !== brand;
const posts = (db.posts || []).filter(p => p && okId(p.id) && Array.isArray(p.body))
  .sort((a, b) => b.date.localeCompare(a.date));
const skipped = (db.posts || []).length - posts.length;
if (skipped) console.warn(`Aviso: ${skipped} texto(s) sin id válido no tienen página propia.`);

const css = (index.match(/<style>([\s\S]*?)<\/style>/) || [, ''])[1];
const fonts = (index.match(/<link href="https:\/\/fonts\.googleapis\.com[^>]*>/) || [''])[0];
const dots = (id) => `<svg class="dots" viewBox="0 0 118 30" aria-hidden="true"><clipPath id="${id}"><rect x="0" y="0" width="118" height="28.5"/></clipPath><circle cx="11" cy="19" r="9" fill="currentColor"/><circle cx="49" cy="19" r="9" fill="currentColor"/><g clip-path="url(#${id})"><circle class="sun" cx="88" cy="28.5" r="12"/></g><line class="hz" x1="0" y1="28.5" x2="118" y2="28.5" stroke-width="1.5"/></svg>`;
const wordmark = id => esc(brandBase) + (hasDots ? dots(id) : '');

rmSync(OUT, { recursive: true, force: true });
mkdirSync(OUT, { recursive: true });

// 1) Portada: misma web, con el índice ya escrito en el HTML para que Google vea los enlaces.
const cats = ['Todo', ...(db.cats || [])];
const rows = posts.map(p => `<li><a class="row" href="p/${p.id}/"><div class="meta"><b>${esc(p.cat)}</b><span>${fmt(p.date)}</span></div><div><h2>${esc(p.title)}</h2><p>${esc(p.excerpt)}</p></div></a></li>`).join('');
const pre = `<section class="hero"><h1><span class="rv" style="--n:0"><span>${esc(db.h1)}</span></span><span class="rv" style="--n:1"><span><em>${esc(db.h2)}</em></span></span></h1><p>${esc(db.sub)}</p><div class="intro-rule"></div></section><section aria-label="Textos"><div class="filters" role="group" aria-label="Filtrar por tipo">${cats.map(c => `<button data-f="${esc(c)}" aria-pressed="${c === 'Todo'}">${esc(c)}</button>`).join('')}</div><ul class="list" id="list">${rows}</ul></section>`;
const home = index.replace('<main id="view" class="wrap"></main>', `<main id="view" class="wrap">${pre}</main>`);
if (home === index) throw new Error('No encuentro <main id="view" class="wrap"></main> en index.html');
writeFileSync(`${OUT}/index.html`, home);

for (const f of ['posts.json', 'app.js', 'reader.js', 'static.js', 'sky.js', 'theme.js', 'favicon.svg', 'apple-touch-icon.png', 'og.png',...readdirSync('.').filter(f => /^google[\w]+\.html$/.test(f))])
  if (existsSync(f)) copyFileSync(f, `${OUT}/${f}`);

// 2) Una página por texto, legible sin JavaScript y con vista previa al compartir.
posts.forEach((p, i) => {
  const link = (x, l) => x ? `<div><small>${l}</small><a href="../${x.id}/">${esc(x.title)}</a></div>` : '';
  const url = `${SITE}p/${p.id}/`;
  const d = desc(p);
  const ld = JSON.stringify({ '@context': 'https://schema.org', '@type': 'BlogPosting', headline: p.title, datePublished: p.date, inLanguage: 'es', url, image: SITE + 'og.png', description: d, isPartOf: { '@type': 'Blog', name: brand, url: SITE } }).replace(/</g, '\\u003c');
  const html = `<!DOCTYPE html>
<html lang="es" data-sky="stars">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
${CSP}
<script src="../../theme.js"></script>
<title>${esc(p.title)} · ${esc(brand)}</title>
<meta name="description" content="${esc(d)}">
<link rel="canonical" href="${esc(url)}">
<meta name="theme-color" content="#0E1013">
<link rel="icon" href="../../favicon.svg" type="image/svg+xml">
<link rel="apple-touch-icon" href="../../apple-touch-icon.png">
<link rel="alternate" type="application/rss+xml" title="${esc(brand)}" href="../../feed.xml">
<meta property="og:type" content="article">
<meta property="og:locale" content="es_ES">
<meta property="og:site_name" content="${esc(brand)}">
<meta property="og:title" content="${esc(p.title)}">
<meta property="og:description" content="${esc(d)}">
<meta property="og:url" content="${esc(url)}">
<meta property="og:image" content="${SITE}og.png">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta property="article:published_time" content="${esc(p.date)}">
<meta property="article:section" content="${esc(p.cat)}">
<meta name="twitter:card" content="summary_large_image">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
${fonts}
<script type="application/ld+json">${ld}</script>
<style>${css}</style>
</head>
<body>
<header>
  <div class="wrap bar">
    <a class="brand" href="../../" aria-label="${esc(brand)}, inicio">${wordmark('hz1')}</a>
    <nav aria-label="Principal">
      <a class="lnk" href="../../">Inicio</a>
      <a class="lnk" href="../../#/sobre">Sobre mí</a>
      <button class="theme" id="theme" aria-label="Cambiar entre modo claro y oscuro"><i></i></button>
    </nav>
  </div>
</header>
<main class="wrap">
<article class="post" data-id="${esc(p.id)}">
<a class="back" href="../../">Volver a todos los textos</a>
<div class="meta"><b>${esc(p.cat)}</b><span>${fmt(p.date)}</span><span>${mins(p)}</span></div>
<h1>${esc(p.title)}</h1>
<div class="body">${p.body.map(rich).join('')}</div>
${posts.length > 1 ? `<div class="next">${link(posts[i - 1], 'Texto anterior')}${link(posts[i + 1], 'Siguiente texto')}</div>` : ''}
</article>
</main>
<footer><div class="wrap"><span>© ${new Date().getFullYear()} ${esc(brand)}. Todos los textos son propios.</span><span><a class="lnk" href="../../">Inicio</a> &nbsp; <a class="lnk" href="../../feed.xml">RSS</a></span></div></footer>
<script src="../../sky.js"></script>
<script src="../../reader.js"></script>
<script src="../../static.js"></script>
</body>
</html>
`;
  mkdirSync(`${OUT}/p/${p.id}`, { recursive: true });
  writeFileSync(`${OUT}/p/${p.id}/index.html`, html);
});

// 3) RSS
const rfc = d => new Date(d + 'T06:00:00Z').toUTCString();
const feed = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">
<channel>
<title>${esc(brand)}</title>
<link>${SITE}</link>
<description>${esc(db.sub || '')}</description>
<language>es</language>
<atom:link href="${SITE}feed.xml" rel="self" type="application/rss+xml"/>
${posts.slice(0, 30).map(p => `<item>
<title>${esc(p.title)}</title>
<link>${SITE}p/${p.id}/</link>
<guid isPermaLink="true">${SITE}p/${p.id}/</guid>
<pubDate>${rfc(p.date)}</pubDate>
<category>${esc(p.cat)}</category>
<description>${esc(p.body.map(rich).join(''))}</description>
</item>`).join('\n')}
</channel>
</rss>
`;
writeFileSync(`${OUT}/feed.xml`, feed);

// 4) Sitemap
const latest = posts[0] ? posts[0].date : new Date().toISOString().slice(0, 10);
const sitemap = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
<url><loc>${SITE}</loc><lastmod>${latest}</lastmod></url>
${posts.map(p => `<url><loc>${SITE}p/${p.id}/</loc><lastmod>${p.date}</lastmod></url>`).join('\n')}
</urlset>
`;
writeFileSync(`${OUT}/sitemap.xml`, sitemap);

console.log(`Listo: ${posts.length} páginas de texto, feed.xml y sitemap.xml en ${OUT}/`);

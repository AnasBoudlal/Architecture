import { resolveRouteSeo } from '@/seo/seoConfig';

function upsertMeta(attr: 'name' | 'property', key: string, content: string): void {
  let el = document.head.querySelector<HTMLMetaElement>(`meta[${attr}="${key}"]`);
  if (!el) {
    el = document.createElement('meta');
    el.setAttribute(attr, key);
    document.head.appendChild(el);
  }
  el.setAttribute('content', content);
}

function upsertCanonical(href: string): void {
  let link = document.head.querySelector<HTMLLinkElement>('link[rel="canonical"]');
  if (!link) {
    link = document.createElement('link');
    link.setAttribute('rel', 'canonical');
    document.head.appendChild(link);
  }
  link.setAttribute('href', href);
}

function upsertJsonLd(jsonLd: string): void {
  let script = document.getElementById('seo-jsonld') as HTMLScriptElement | null;
  if (!script) {
    script = document.createElement('script');
    script.id = 'seo-jsonld';
    script.type = 'application/ld+json';
    document.head.appendChild(script);
  }
  script.textContent = jsonLd;
}

/**
 * Synchronizes `<title>`, `<meta name="description">`, `<meta name="robots">`,
 * `<link rel="canonical">`, Open Graph, Twitter Card, and JSON-LD structured
 * data on every client-side SPA route navigation.
 */
export function applyDocumentSeo(pathname: string): void {
  if (typeof document === 'undefined' || typeof window === 'undefined') return;

  const baseUrl = window.location.origin || 'http://localhost:40001';
  const seo = resolveRouteSeo(pathname, baseUrl);

  document.title = seo.title;
  upsertMeta('name', 'description', seo.description);
  upsertMeta('name', 'robots', seo.robots);
  upsertMeta('property', 'og:title', seo.title);
  upsertMeta('property', 'og:description', seo.description);
  upsertMeta('property', 'og:url', seo.canonicalUrl);
  upsertMeta('property', 'og:image', seo.ogImageUrl);
  upsertMeta('name', 'twitter:title', seo.title);
  upsertMeta('name', 'twitter:description', seo.description);
  upsertMeta('name', 'twitter:image', seo.ogImageUrl);
  upsertCanonical(seo.canonicalUrl);
  upsertJsonLd(seo.jsonLd);
}

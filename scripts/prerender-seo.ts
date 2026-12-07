import fs from 'fs';
import path from 'path';
import 'dotenv/config';
import {
  SEO_ROUTES,
  buildLlmsTxt,
  buildRobotsTxt,
  buildSitemapXml,
  injectSeoIntoHtml,
  normalizeBaseUrl,
} from '../src/seo/seoConfig';

// ============================================================================
// Build-Time Static SEO Prerenderer (`dist/`)
//
// Runs immediately after `vite build` to emit:
//   1. Route-specific pre-rendered HTML shells (`dist/index.html`,
//      `dist/login/index.html`, `dist/register/index.html`, etc.) with exact
//      `<title>`, `<meta>`, `canonical`, Open Graph, Twitter Card, JSON-LD,
//      and crawlable semantic `#root` HTML for non-JS crawlers & social bots.
//   2. Static `dist/robots.txt`, `dist/sitemap.xml`, and `dist/llms.txt`
//      for zero-latency CDN edge serving (Vercel / Cloudflare / S3).
// ============================================================================

function resolveBuildBaseUrl(): string {
  const configured = process.env.APP_URL?.trim();
  const isLocalhost = configured ? /localhost|127\.0\.0\.1/.test(configured) : true;
  if (configured && !(process.env.VERCEL && isLocalhost)) {
    return normalizeBaseUrl(configured);
  }
  if (process.env.VERCEL_PROJECT_PRODUCTION_URL?.trim()) {
    return normalizeBaseUrl(`https://${process.env.VERCEL_PROJECT_PRODUCTION_URL.trim()}`);
  }
  if (configured) {
    return normalizeBaseUrl(configured);
  }
  return 'https://architecture-topaz-gamma.vercel.app';
}

function run(): void {
  const distDir = path.resolve(process.cwd(), 'dist');
  const baseIndexPath = path.join(distDir, 'index.html');

  if (!fs.existsSync(baseIndexPath)) {
    throw new Error(`[prerender-seo] Missing ${baseIndexPath}. Run "vite build" first.`);
  }

  const baseUrl = resolveBuildBaseUrl();
  const templateHtml = fs.readFileSync(baseIndexPath, 'utf8');

  let prerenderedCount = 0;
  for (const route of SEO_ROUTES) {
    const renderedHtml = injectSeoIntoHtml(templateHtml, route.path, baseUrl);
    const outPath =
      route.path === '/'
        ? baseIndexPath
        : path.join(distDir, route.path.replace(/^\//, ''), 'index.html');

    fs.mkdirSync(path.dirname(outPath), { recursive: true });
    fs.writeFileSync(outPath, renderedHtml, 'utf8');
    prerenderedCount++;
  }

  fs.writeFileSync(path.join(distDir, 'robots.txt'), buildRobotsTxt(baseUrl), 'utf8');
  fs.writeFileSync(path.join(distDir, 'sitemap.xml'), buildSitemapXml(baseUrl), 'utf8');
  fs.writeFileSync(path.join(distDir, 'llms.txt'), buildLlmsTxt(baseUrl), 'utf8');

  console.log(
    `[prerender-seo] Generated ${prerenderedCount} route HTML shells + robots.txt + sitemap.xml + llms.txt (base: ${baseUrl})`
  );
}

run();

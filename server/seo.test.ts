// @vitest-environment jsdom
import { describe, it, expect } from 'vitest';
import fs from 'fs';
import os from 'os';
import path from 'path';
import express from 'express';
import request from 'supertest';
import { app } from './app';
import {
  injectSeoIntoHtml,
  resolveRouteSeo,
} from '../src/seo/seoConfig';
import { applyDocumentSeo } from '../src/lib/seo';
import {
  createSeoSpaFallbackHandler,
  registerDynamicSitemapEntries,
} from './infrastructure/seo/seoMiddleware';

const SAMPLE_TEMPLATE = `<!doctype html>
<html lang="en">
<head>
  <title>Clean Architecture</title>
  <meta name="description" content="placeholder" />
  <meta name="robots" content="index, follow" />
  <link rel="canonical" href="http://localhost:40001/" />
  <script id="seo-jsonld" type="application/ld+json">{}</script>
</head>
<body>
  <div id="root"></div>
</body>
</html>`;

describe('Hybrid SEO, Discovery Endpoints & Crawler Guardrails', () => {
  it('GET /robots.txt returns 200 text/plain with public allowances, private disallows, and Sitemap URL', async () => {
    const res = await request(app).get('/robots.txt');
    expect(res.status).toBe(200);
    expect(res.headers['content-type']).toContain('text/plain');
    expect(res.text).toContain('User-agent: *');
    expect(res.text).toContain('Allow: /');
    expect(res.text).toContain('Disallow: /api/');
    expect(res.text).toContain('Disallow: /admin/');
    expect(res.text).toContain('Disallow: /reset-password');
    expect(res.text).toMatch(/Sitemap:\s+https?:\/\/.+\/sitemap\.xml/);
  });

  it('GET /sitemap.xml returns valid XML indexing public routes only and never leaking private/token paths', async () => {
    const res = await request(app).get('/sitemap.xml');
    expect(res.status).toBe(200);
    expect(res.headers['content-type']).toContain('application/xml');
    expect(res.text).toContain('<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">');
    expect(res.text).toContain('/login</loc>');
    expect(res.text).toContain('/register</loc>');

    // Private & token routes must NEVER appear in sitemap.xml
    expect(res.text).not.toContain('/admin/audit-logs');
    expect(res.text).not.toContain('/billing');
    expect(res.text).not.toContain('/workspaces');
    expect(res.text).not.toContain('/api-keys');
    expect(res.text).not.toContain('/reset-password');
    expect(res.text).not.toContain('/invite');
  });

  it('supports dynamic DB-backed sitemap extension via registerDynamicSitemapEntries', async () => {
    registerDynamicSitemapEntries(async () => [
      { loc: 'https://example.com/blog/clean-architecture-guide', priority: '0.7' },
    ]);
    try {
      const res = await request(app).get('/sitemap.xml');
      expect(res.status).toBe(200);
      expect(res.text).toContain('https://example.com/blog/clean-architecture-guide');
    } finally {
      registerDynamicSitemapEntries(() => []);
    }
  });

  it('GET /llms.txt returns 200 text/plain structured AI search summary', async () => {
    const res = await request(app).get('/llms.txt');
    expect(res.status).toBe(200);
    expect(res.headers['content-type']).toContain('text/plain');
    expect(res.text).toContain('# Clean Architecture');
    expect(res.text).toContain('/sitemap.xml');
  });

  it('attaches X-Robots-Tag: noindex, nofollow on API endpoints', async () => {
    const res = await request(app).get('/api/v1/health/live');
    expect(res.status).toBe(200);
    expect(res.headers['x-robots-tag']).toBe('noindex, nofollow');
  });

  it('injects route-accurate Open Graph, Twitter Card, JSON-LD, and crawlable #root HTML idempotently', () => {
    const once = injectSeoIntoHtml(SAMPLE_TEMPLATE, '/login', 'https://saas.example.com');
    const twice = injectSeoIntoHtml(once, '/register', 'https://saas.example.com');

    expect(once).toContain('<title>Sign in — Clean Architecture</title>');
    expect(once).toContain('<link rel="canonical" href="https://saas.example.com/login" />');
    expect(once).toContain('<meta property="og:image" content="https://saas.example.com/og-image.png" />');
    expect(once).toContain('<meta name="twitter:card" content="summary_large_image" />');
    expect(once).toContain('<h1 class="text-3xl font-bold tracking-tight text-slate-900">Sign in to Clean Architecture</h1>');

    // Second pass cleanly replaces #root and head tags without duplication
    expect(twice).toContain('<title>Create account — Clean Architecture</title>');
    expect(twice).toContain('<link rel="canonical" href="https://saas.example.com/register" />');
    expect(twice).not.toContain('Sign in to Clean Architecture');
    expect(twice.match(/rel="canonical"/g)?.length).toBe(1);
  });

  it('enforces noindex, strips secret query tokens from canonical URLs, and sends X-Robots-Tag on private routes', async () => {
    const seo = resolveRouteSeo('/password-reset?token=super-secret-reset-token', 'https://saas.example.com');
    expect(seo.indexable).toBe(false);
    expect(seo.robots).toBe('noindex, nofollow');
    expect(seo.canonicalUrl).toBe('https://saas.example.com/reset-password');
    expect(seo.canonicalUrl).not.toContain('super-secret-reset-token');

    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'seo-fallback-'));
    const indexPath = path.join(tmpDir, 'index.html');
    fs.writeFileSync(indexPath, SAMPLE_TEMPLATE, 'utf8');

    const testServer = express();
    testServer.get('*', createSeoSpaFallbackHandler(indexPath, 'https://saas.example.com'));

    const privateRes = await request(testServer).get('/admin/audit-logs');
    expect(privateRes.status).toBe(200);
    expect(privateRes.headers['x-robots-tag']).toBe('noindex, nofollow');
    expect(privateRes.text).toContain('<meta name="robots" content="noindex, nofollow" />');

    const publicRes = await request(testServer).get('/login');
    expect(publicRes.status).toBe(200);
    expect(publicRes.headers['x-robots-tag']).toBeUndefined();
    expect(publicRes.text).toContain('<meta name="robots" content="index, follow" />');

    fs.rmSync(tmpDir, { recursive: true, force: true });
  });

  it('synchronizes document head metadata on client-side SPA navigation', () => {
    document.head.innerHTML = '';
    applyDocumentSeo('/register');

    expect(document.title).toBe('Create account — Clean Architecture');
    expect(document.head.querySelector('meta[name="robots"]')?.getAttribute('content')).toBe('index, follow');
    expect(document.head.querySelector('link[rel="canonical"]')?.getAttribute('href')).toContain('/register');
    expect(document.getElementById('seo-jsonld')?.textContent).toContain('SoftwareApplication');

    applyDocumentSeo('/billing');
    expect(document.title).toBe('Billing — Clean Architecture');
    expect(document.head.querySelector('meta[name="robots"]')?.getAttribute('content')).toBe('noindex, nofollow');
  });
});

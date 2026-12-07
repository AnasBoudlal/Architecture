import express from 'express';
import fs from 'fs';
import {
  buildLlmsTxt,
  buildRobotsTxt,
  buildSitemapXml,
  injectSeoIntoHtml,
  resolveRouteSeo,
  ExtraSitemapEntry,
} from '../../../src/seo/seoConfig';
import { APP_URL } from '../../config/index';

export type DynamicSitemapProvider = () => Promise<ExtraSitemapEntry[]> | ExtraSitemapEntry[];

let dynamicSitemapProvider: DynamicSitemapProvider | null = null;

/**
 * Optional extension hook for SaaS projects that add public DB-backed pages
 * (e.g. `/blog/:slug`, `/changelog/:slug`, `/p/:orgSlug`) to include them
 * automatically in `/sitemap.xml`.
 */
export function registerDynamicSitemapEntries(provider: DynamicSitemapProvider): void {
  dynamicSitemapProvider = provider;
}

/**
 * Mounts `/robots.txt`, `/sitemap.xml`, and `/llms.txt` routes with proper
 * MIME types and cache headers. Uses centralized `APP_URL` config.
 */
export function createSeoDiscoveryRouter(baseUrl: string = APP_URL): express.Router {
  const router = express.Router();

  router.get('/robots.txt', (_req, res) => {
    res
      .status(200)
      .type('text/plain; charset=utf-8')
      .setHeader('Cache-Control', 'public, max-age=3600')
      .send(buildRobotsTxt(baseUrl));
  });

  router.get('/sitemap.xml', async (_req, res, next) => {
    try {
      const extra = dynamicSitemapProvider ? await dynamicSitemapProvider() : [];
      res
        .status(200)
        .type('application/xml; charset=utf-8')
        .setHeader('Cache-Control', 'public, max-age=3600')
        .send(buildSitemapXml(baseUrl, extra));
    } catch (err) {
      next(err);
    }
  });

  router.get('/llms.txt', (_req, res) => {
    res
      .status(200)
      .type('text/plain; charset=utf-8')
      .setHeader('Cache-Control', 'public, max-age=3600')
      .send(buildLlmsTxt(baseUrl));
  });

  return router;
}

/**
 * Serves `index.html` with server-injected `<title>`, `<meta>`, `canonical`,
 * Open Graph, Twitter Card, JSON-LD, semantic crawler HTML, and `X-Robots-Tag`
 * headers on non-indexable routes.
 */
export function createSeoSpaFallbackHandler(
  indexHtmlPath: string,
  baseUrl: string = APP_URL
): express.RequestHandler {
  let cachedTemplate: string | null = null;

  return (req, res, next) => {
    try {
      if (!cachedTemplate) {
        cachedTemplate = fs.readFileSync(indexHtmlPath, 'utf8');
      }
      const seo = resolveRouteSeo(req.path, baseUrl);
      if (!seo.indexable) {
        res.setHeader('X-Robots-Tag', 'noindex, nofollow');
      }
      const html = injectSeoIntoHtml(cachedTemplate, req.path, baseUrl);
      res.status(200).type('text/html; charset=utf-8').send(html);
    } catch (err) {
      next(err);
    }
  };
}

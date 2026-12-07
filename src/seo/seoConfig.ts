// ============================================================================
// Universal SEO & Crawlability Registry (Shared across Client, Server & Build)
//
// Zero Node or DOM globals: safe to import from React (`src/`), Express
// (`server/`), and the build-time static prerenderer (`scripts/`).
// ============================================================================

export const SITE_NAME = 'Clean Architecture';
export const DEFAULT_OG_IMAGE_PATH = '/og-image.png';

export interface PrerenderSection {
  badge: string;
  heading: string;
  summary: string;
  highlights: string[];
  links: { label: string; href: string }[];
}

export interface SeoRouteDefinition {
  path: string;
  canonicalPath: string;
  title: string;
  description: string;
  indexable: boolean;
  changefreq?: 'daily' | 'weekly' | 'monthly';
  priority?: string;
  prerender?: PrerenderSection;
}

export interface ExtraSitemapEntry {
  loc: string;
  lastmod?: string;
  changefreq?: 'daily' | 'weekly' | 'monthly';
  priority?: string;
}

export const SEO_ROUTES: readonly SeoRouteDefinition[] = [
  {
    path: '/',
    canonicalPath: '/',
    title: 'Clean Architecture — Production Multi-Tenant SaaS Kit',
    description:
      'Production-grade TypeScript Multi-Tenant SaaS foundation with Domain-Driven Design, automated tenancy & architecture tripwires, TOTP 2FA, Passkeys, Stripe billing, and SQLite-to-PostgreSQL parity.',
    indexable: true,
    changefreq: 'weekly',
    priority: '1.0',
    prerender: {
      badge: 'Production B2B SaaS Foundation',
      heading: 'Clean Architecture Multi-Tenant SaaS Kit',
      summary:
        'Ship real B2B SaaS products faster without architectural drift. Strict Domain-Driven Design boundaries, mechanical tenancy isolation tests, enterprise authentication, and $0 local development.',
      highlights: [
        'Strict DDD layers enforced by automated CI architecture and tenancy tripwires',
        'Enterprise identity: short-lived JWT + rotating refresh tokens, TOTP 2FA, Passkeys, and OAuth',
        'Multi-tenant workspaces, RBAC roles, API keys, webhooks, and Stripe seat/subscription billing',
        'Offline local SQLite development with seamless production parity on PostgreSQL, Redis, and S3',
      ],
      links: [
        { label: 'Sign in to Demo Workspace', href: '/login' },
        { label: 'Create a Workspace Account', href: '/register' },
      ],
    },
  },
  {
    path: '/login',
    canonicalPath: '/login',
    title: 'Sign in — Clean Architecture',
    description:
      'Sign in to your Clean Architecture SaaS workspace using email & password, FIDO2 Passkeys, OAuth, or try the instant 1-click Demo Admin account.',
    indexable: true,
    changefreq: 'monthly',
    priority: '0.8',
    prerender: {
      badge: 'Enterprise Authentication',
      heading: 'Sign in to Clean Architecture',
      summary:
        'Access your multi-tenant workspace with rotating session security, TOTP two-factor authentication, WebAuthn Passkeys, or explore the live demo workspace.',
      highlights: [
        '1-click Demo Admin access for instant live evaluation',
        'Phishing-resistant WebAuthn / FIDO2 Passkey sign-in',
        'Google & GitHub OAuth with CSRF state protection and MFA enforcement',
      ],
      links: [
        { label: 'Create an Account', href: '/register' },
        { label: 'Platform Overview', href: '/' },
      ],
    },
  },
  {
    path: '/register',
    canonicalPath: '/register',
    title: 'Create account — Clean Architecture',
    description:
      'Create a new multi-tenant workspace on Clean Architecture and start building production B2B SaaS features on strict Domain-Driven Design boundaries.',
    indexable: true,
    changefreq: 'monthly',
    priority: '0.8',
    prerender: {
      badge: 'Workspace Onboarding',
      heading: 'Create Your SaaS Workspace',
      summary:
        'Provision an isolated organization workspace with role-based access control, audit logging, API keys, and built-in billing foundations.',
      highlights: [
        'Automatic organization & owner membership provisioning',
        'Bcrypt password hashing and email verification workflow',
        'Ready for team invitations, API keys, and Stripe plan upgrades',
      ],
      links: [
        { label: 'Already have an account? Sign in', href: '/login' },
        { label: 'Platform Overview', href: '/' },
      ],
    },
  },
  // Authenticated workspace & security-token routes: explicit noindex, nofollow
  {
    path: '/docs',
    canonicalPath: '/docs',
    title: 'Documentation — Clean Architecture',
    description:
      'Interactive architecture guide, C4 & request-lifecycle diagrams, security model, and vertical-slice SaaS playbook.',
    indexable: false,
  },
  {
    path: '/pricing',
    canonicalPath: '/pricing',
    title: 'Pricing — Clean Architecture',
    description: 'Workspace subscription tiers from Free to Pro and Enterprise.',
    indexable: false,
  },
  {
    path: '/billing',
    canonicalPath: '/billing',
    title: 'Billing — Clean Architecture',
    description: 'Manage workspace subscription plans, seats, and billing portal.',
    indexable: false,
  },
  {
    path: '/profile',
    canonicalPath: '/profile',
    title: 'Settings — Clean Architecture',
    description: 'Manage account profile, two-factor authentication, passkeys, and GDPR data controls.',
    indexable: false,
  },
  {
    path: '/workspaces',
    canonicalPath: '/workspaces',
    title: 'Workspaces — Clean Architecture',
    description: 'Switch organizations, manage team members, and send workspace invitations.',
    indexable: false,
  },
  {
    path: '/api-keys',
    canonicalPath: '/api-keys',
    title: 'API Keys — Clean Architecture',
    description: 'Create and revoke scoped programmatic API keys for your workspace.',
    indexable: false,
  },
  {
    path: '/admin/audit-logs',
    canonicalPath: '/admin/audit-logs',
    title: 'Audit Logs — Clean Architecture',
    description: 'Inspect immutable security and compliance audit events across your workspace.',
    indexable: false,
  },
  {
    path: '/invite',
    canonicalPath: '/invite',
    title: 'Accept invite — Clean Architecture',
    description: 'Accept your team invitation to join a Clean Architecture workspace.',
    indexable: false,
  },
  {
    path: '/forgot-password',
    canonicalPath: '/forgot-password',
    title: 'Forgot password — Clean Architecture',
    description: 'Request a secure password reset link for your Clean Architecture account.',
    indexable: false,
  },
  {
    path: '/reset-password',
    canonicalPath: '/reset-password',
    title: 'Reset password — Clean Architecture',
    description: 'Set a new password for your Clean Architecture account.',
    indexable: false,
  },
  {
    path: '/password-reset',
    canonicalPath: '/reset-password',
    title: 'Reset password — Clean Architecture',
    description: 'Set a new password for your Clean Architecture account.',
    indexable: false,
  },
] as const;

const ROUTE_BY_PATH = new Map<string, SeoRouteDefinition>(
  SEO_ROUTES.map((route) => [route.path, route])
);

export function normalizeBaseUrl(baseUrl: string): string {
  const trimmed = (baseUrl || 'http://localhost:40001').trim();
  return trimmed.endsWith('/') ? trimmed.slice(0, -1) : trimmed;
}

export function normalizePathname(rawPath: string): string {
  const withoutQuery = (rawPath || '/').split('?')[0]?.split('#')[0] || '/';
  const withLeading = withoutQuery.startsWith('/') ? withoutQuery : `/${withoutQuery}`;
  if (withLeading.length > 1 && withLeading.endsWith('/')) {
    return withLeading.slice(0, -1);
  }
  return withLeading;
}

export function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export interface ResolvedSeoMetadata {
  pathname: string;
  title: string;
  description: string;
  robots: 'index, follow' | 'noindex, nofollow';
  indexable: boolean;
  canonicalUrl: string;
  ogImageUrl: string;
  jsonLd: string;
  prerenderHtml: string;
}

export function resolveRouteSeo(rawPath: string, baseUrl: string): ResolvedSeoMetadata {
  const cleanBase = normalizeBaseUrl(baseUrl);
  const pathname = normalizePathname(rawPath);
  const matched = ROUTE_BY_PATH.get(pathname);

  const title = matched?.title ?? SITE_NAME;
  const description =
    matched?.description ??
    SEO_ROUTES[0]!.description;
  const indexable = matched ? matched.indexable : false;
  const robots = indexable ? 'index, follow' : 'noindex, nofollow';
  const canonicalPath = matched?.canonicalPath ?? pathname;
  const canonicalUrl = `${cleanBase}${canonicalPath === '/' ? '/' : canonicalPath}`;
  const ogImageUrl = `${cleanBase}${DEFAULT_OG_IMAGE_PATH}`;

  const structuredGraph = {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'WebSite',
        '@id': `${cleanBase}/#website`,
        name: SITE_NAME,
        url: `${cleanBase}/`,
        description: SEO_ROUTES[0]!.description,
        inLanguage: ['en', 'fr', 'ar'],
      },
      {
        '@type': 'SoftwareApplication',
        '@id': `${cleanBase}/#software`,
        name: 'Clean Architecture Multi-Tenant SaaS Kit',
        applicationCategory: 'DeveloperApplication',
        operatingSystem: 'Web, Linux, macOS, Windows',
        url: `${cleanBase}/`,
        image: ogImageUrl,
        description: SEO_ROUTES[0]!.description,
        offers: {
          '@type': 'Offer',
          price: '0',
          priceCurrency: 'USD',
        },
      },
      {
        '@type': 'WebPage',
        '@id': `${canonicalUrl}#webpage`,
        url: canonicalUrl,
        name: title,
        description,
        isPartOf: { '@id': `${cleanBase}/#website` },
      },
    ],
  };

  // Escape `<` inside JSON-LD to prevent `</script>` breakout
  const jsonLd = JSON.stringify(structuredGraph).replace(/</g, '\\u003c');

  const prerenderHtml = matched?.prerender
    ? renderPrerenderSectionHtml(matched.prerender)
    : '<div class="min-h-screen bg-background flex items-center justify-center"><p class="text-foreground font-medium">Loading...</p></div>';

  return {
    pathname,
    title,
    description,
    robots,
    indexable,
    canonicalUrl,
    ogImageUrl,
    jsonLd,
    prerenderHtml,
  };
}

function renderPrerenderSectionHtml(section: PrerenderSection): string {
  const highlightsHtml = section.highlights
    .map((item) => `<li class="text-sm text-slate-600">${escapeHtml(item)}</li>`)
    .join('');

  const linksHtml = section.links
    .map(
      (link) =>
        `<a href="${escapeHtml(link.href)}" class="text-sm font-medium text-slate-900 underline underline-offset-4">${escapeHtml(link.label)}</a>`
    )
    .join(' ');

  return [
    '<main class="min-h-screen bg-white text-slate-900 flex flex-col items-center justify-center px-6 py-16">',
    '  <article class="max-w-2xl mx-auto text-center space-y-4">',
    `    <p class="text-xs font-semibold uppercase tracking-wider text-slate-500">${escapeHtml(section.badge)}</p>`,
    `    <h1 class="text-3xl font-bold tracking-tight text-slate-900">${escapeHtml(section.heading)}</h1>`,
    `    <p class="text-base text-slate-600">${escapeHtml(section.summary)}</p>`,
    `    <ul class="mt-6 space-y-2 text-left list-disc list-inside">${highlightsHtml}</ul>`,
    `    <nav aria-label="Primary links" class="pt-4 flex flex-wrap items-center justify-center gap-6">${linksHtml}</nav>`,
    '  </article>',
    '</main>',
  ].join('\n');
}

/**
 * Injects route-accurate `<head>` metadata, Open Graph, Twitter Card,
 * canonical URL, JSON-LD structured data, and crawlable semantic HTML into
 * the base `index.html` template.
 */
export function injectSeoIntoHtml(templateHtml: string, rawPath: string, baseUrl: string): string {
  const seo = resolveRouteSeo(rawPath, baseUrl);
  const safeTitle = escapeHtml(seo.title);
  const safeDesc = escapeHtml(seo.description);
  const safeCanonical = escapeHtml(seo.canonicalUrl);
  const safeOgImage = escapeHtml(seo.ogImageUrl);

  let html = templateHtml;

  html = html.replace(/<title>[\s\S]*?<\/title>/i, `<title>${safeTitle}</title>`);

  const replaceMetaByName = (name: string, content: string) => {
    const pattern = new RegExp(`<meta\\s+name=["']${name}["'][^>]*>`, 'i');
    const tag = `<meta name="${name}" content="${content}" />`;
    if (pattern.test(html)) {
      html = html.replace(pattern, tag);
    } else {
      html = html.replace('</head>', `  ${tag}\n</head>`);
    }
  };

  const replaceMetaByProperty = (property: string, content: string) => {
    const pattern = new RegExp(`<meta\\s+property=["']${property}["'][^>]*>`, 'i');
    const tag = `<meta property="${property}" content="${content}" />`;
    if (pattern.test(html)) {
      html = html.replace(pattern, tag);
    } else {
      html = html.replace('</head>', `  ${tag}\n</head>`);
    }
  };

  replaceMetaByName('description', safeDesc);
  replaceMetaByName('robots', seo.robots);
  replaceMetaByProperty('og:type', 'website');
  replaceMetaByProperty('og:site_name', escapeHtml(SITE_NAME));
  replaceMetaByProperty('og:title', safeTitle);
  replaceMetaByProperty('og:description', safeDesc);
  replaceMetaByProperty('og:url', safeCanonical);
  replaceMetaByProperty('og:image', safeOgImage);
  replaceMetaByProperty('og:image:width', '1200');
  replaceMetaByProperty('og:image:height', '630');
  replaceMetaByProperty('og:image:alt', 'Clean Architecture Multi-Tenant SaaS Kit');
  replaceMetaByName('twitter:card', 'summary_large_image');
  replaceMetaByName('twitter:title', safeTitle);
  replaceMetaByName('twitter:description', safeDesc);
  replaceMetaByName('twitter:image', safeOgImage);

  // Canonical link
  const canonicalPattern = /<link\s+rel=["']canonical["'][^>]*>/i;
  const canonicalTag = `<link rel="canonical" href="${safeCanonical}" />`;
  if (canonicalPattern.test(html)) {
    html = html.replace(canonicalPattern, canonicalTag);
  } else {
    html = html.replace('</head>', `  ${canonicalTag}\n</head>`);
  }

  // JSON-LD Structured Data
  const jsonLdPattern = /<script\s+id=["']seo-jsonld["'][^>]*>[\s\S]*?<\/script>/i;
  const jsonLdTag = `<script id="seo-jsonld" type="application/ld+json">${seo.jsonLd}</script>`;
  if (jsonLdPattern.test(html)) {
    html = html.replace(jsonLdPattern, jsonLdTag);
  } else {
    html = html.replace('</head>', `  ${jsonLdTag}\n</head>`);
  }

  // Pre-rendered crawlable HTML inside #root (idempotent across repeated transforms;
  // replaced cleanly by React `createRoot` on client mount)
  html = html.replace(
    /<div\s+id=["']root["']\s*>(?:<!--seo-prerender-start-->[\s\S]*?<!--seo-prerender-end-->)?\s*<\/div>/i,
    `<div id="root"><!--seo-prerender-start-->${seo.prerenderHtml}<!--seo-prerender-end--></div>`
  );

  return html;
}

export function buildRobotsTxt(baseUrl: string): string {
  const cleanBase = normalizeBaseUrl(baseUrl);
  const disallowed = [
    '/api/',
    '/uploads/',
    '/admin/',
    '/billing',
    '/pricing',
    '/profile',
    '/workspaces',
    '/api-keys',
    '/docs',
    '/invite',
    '/forgot-password',
    '/reset-password',
    '/password-reset',
  ];

  return [
    'User-agent: *',
    'Allow: /',
    'Allow: /login',
    'Allow: /register',
    ...disallowed.map((p) => `Disallow: ${p}`),
    '',
    `Sitemap: ${cleanBase}/sitemap.xml`,
    '',
  ].join('\n');
}

export function buildSitemapXml(
  baseUrl: string,
  extraEntries: readonly ExtraSitemapEntry[] = []
): string {
  const cleanBase = normalizeBaseUrl(baseUrl);
  const today = new Date().toISOString().slice(0, 10);

  const staticEntries: ExtraSitemapEntry[] = SEO_ROUTES.filter((r) => r.indexable).map((r) => ({
    loc: `${cleanBase}${r.canonicalPath === '/' ? '/' : r.canonicalPath}`,
    lastmod: today,
    changefreq: r.changefreq ?? 'weekly',
    priority: r.priority ?? '0.7',
  }));

  const allEntries = [...staticEntries, ...extraEntries];

  const urlNodes = allEntries
    .map(
      (entry) =>
        [
          '  <url>',
          `    <loc>${escapeHtml(entry.loc)}</loc>`,
          entry.lastmod ? `    <lastmod>${escapeHtml(entry.lastmod)}</lastmod>` : '',
          entry.changefreq ? `    <changefreq>${escapeHtml(entry.changefreq)}</changefreq>` : '',
          entry.priority ? `    <priority>${escapeHtml(entry.priority)}</priority>` : '',
          '  </url>',
        ]
          .filter(Boolean)
          .join('\n')
    )
    .join('\n');

  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
    urlNodes,
    '</urlset>',
    '',
  ].join('\n');
}

export function buildLlmsTxt(baseUrl: string): string {
  const cleanBase = normalizeBaseUrl(baseUrl);
  return [
    '# Clean Architecture — Production Multi-Tenant SaaS Kit',
    '',
    '> Full-stack TypeScript Multi-Tenant SaaS boilerplate enforcing strict Domain-Driven Design (DDD), mechanical architecture & tenancy CI tripwires, enterprise authentication (JWT rotation, TOTP 2FA, WebAuthn Passkeys, OAuth), Stripe billing, Transactional Outbox, and $0 SQLite-to-PostgreSQL parity.',
    '',
    '## Canonical Entry Points',
    `- [Platform Home](${cleanBase}/): Overview of the Clean Architecture SaaS starter.`,
    `- [Live Demo Sign-In](${cleanBase}/login): Sign in or use 1-click Demo Admin access.`,
    `- [Create Workspace](${cleanBase}/register): Provision a multi-tenant workspace.`,
    `- [Sitemap](${cleanBase}/sitemap.xml): Machine-readable XML index of public pages.`,
    '',
    '## Architectural Highlights',
    '- **Pure Domain Core (`server/domain/`)**: Zero framework, ORM, HTTP, or database driver imports, verified on every test run by `architecture-guard.test.ts`.',
    '- **Mechanical Multi-Tenancy (`server/tenancy-guard.test.ts`)**: Introspects tenant-scoped SQL queries to prevent cross-organization data leaks (`org_id` isolation).',
    '- **Enterprise Identity & Immediate Revocation**: Short-lived access tokens, rotating hashed refresh tokens with reuse chain revocation, live active-user/membership checks, TOTP 2FA, and Passkeys.',
    '- **Durable Async Side Effects**: Transactional Outbox (`outbox_events`) + lease-based background `JobQueue` + SSRF-hardened webhook delivery.',
    '- **Hybrid SEO & Prerendering**: Route-aware Open Graph, Twitter Cards, JSON-LD structured data, dynamic `sitemap.xml` / `robots.txt`, and pre-rendered semantic HTML.',
    '',
  ].join('\n');
}

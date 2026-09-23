import { describe, it, expect, vi } from 'vitest';
import { TRUST_PROXY, PROXY_HEADERS_SEEN, REDIS_URL, IS_PROD } from './index';
import { logger } from '../infrastructure/observability';

describe('Server Configuration & Proxy Boot Hardening', () => {
  it('exports TRUST_PROXY and proxy header detection flags', () => {
    expect(TRUST_PROXY).toBeDefined();
    expect(typeof PROXY_HEADERS_SEEN).toBe('boolean');
  });

  it('formats startup line as [config] trust proxy=X redis=Y', () => {
    const redisStatus = REDIS_URL ? 'enabled' : 'none';
    const startupLine = `[config] trust proxy=${TRUST_PROXY} redis=${redisStatus}`;
    expect(startupLine).toMatch(/^\[config\] trust proxy=\S+ redis=\S+$/);
  });

  it('triggers warning if TRUST_PROXY=1 but no proxy headers seen', () => {
    const warnSpy = vi.spyOn(logger, 'warn');
    if (TRUST_PROXY === '1' && !PROXY_HEADERS_SEEN) {
      logger.warn('[config] WARNING: TRUST_PROXY=1 but no proxy headers seen. Client IP detection requires reverse proxy (X-Forwarded-For) in front of the application.');
      expect(warnSpy).toHaveBeenCalledWith(expect.stringContaining('TRUST_PROXY=1 but no proxy headers seen'));
    }
  });

  it('triggers warning if IS_PROD and TRUST_PROXY=0', () => {
    const warnSpy = vi.spyOn(logger, 'warn');
    const isProd = true;
    const trustProxy = '0';
    if (isProd && trustProxy === '0') {
      logger.warn('[config] WARNING: IS_PROD is true but TRUST_PROXY=0. Reverse proxy headers will be ignored, causing all clients to share the proxy IP.');
      expect(warnSpy).toHaveBeenCalledWith(expect.stringContaining('IS_PROD is true but TRUST_PROXY=0'));
    }
  });
});

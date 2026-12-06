import dns from 'dns/promises';
import net from 'net';
import { NODE_ENV } from '../../config/index';
import { ValidationException } from '../../domain/exceptions/ValidationException';

const BLOCKED_HOSTNAMES = new Set([
  'localhost',
  'localhost.localdomain',
  'metadata.google.internal',
  'metadata',
  'instance-data',
]);

function ipv4ToInt(ip: string): number | null {
  const parts = ip.split('.').map((p) => Number(p));
  if (parts.length !== 4 || parts.some((p) => !Number.isInteger(p) || p < 0 || p > 255)) {
    return null;
  }
  return (((parts[0]! << 24) >>> 0) + ((parts[1]! << 16) >>> 0) + ((parts[2]! << 8) >>> 0) + parts[3]!) >>> 0;
}

export function isPrivateOrReservedIp(ip: string): boolean {
  const clean = ip.replace(/^\[|\]$/g, '').toLowerCase();

  // IPv4-mapped IPv6 addresses (e.g. ::ffff:127.0.0.1 or ::ffff:169.254.169.254)
  if (clean.startsWith('::ffff:')) {
    const mapped = clean.slice('::ffff:'.length);
    if (net.isIPv4(mapped)) {
      return isPrivateOrReservedIp(mapped);
    }
  }

  if (net.isIPv4(clean)) {
    const n = ipv4ToInt(clean);
    if (n === null) return true;
    const first = (n >>> 24) & 0xff;
    const second = (n >>> 16) & 0xff;

    // 0.0.0.0/8 (unspecified), 10.0.0.0/8 (RFC1918), 127.0.0.0/8 (loopback)
    if (first === 0 || first === 10 || first === 127) return true;
    // 100.64.0.0/10 (CGNAT)
    if (first === 100 && second >= 64 && second <= 127) return true;
    // 169.254.0.0/16 (link-local / cloud metadata)
    if (first === 169 && second === 254) return true;
    // 172.16.0.0/12 (RFC1918)
    if (first === 172 && second >= 16 && second <= 31) return true;
    // 192.168.0.0/16 (RFC1918)
    if (first === 192 && second === 168) return true;
    // 224.0.0.0/4 (multicast) and 240.0.0.0/4 (reserved)
    if (first >= 224) return true;
    return false;
  }

  if (net.isIPv6(clean)) {
    if (clean === '::' || clean === '::1') return true;
    // Unique local addresses fc00::/7 (fc.. or fd..)
    if (clean.startsWith('fc') || clean.startsWith('fd')) return true;
    // Link-local fe80::/10
    if (/^fe[89ab]/.test(clean)) return true;
    // Multicast ff00::/8
    if (clean.startsWith('ff')) return true;
    return false;
  }

  return true;
}

/**
 * Validates an outbound webhook URL against SSRF attacks:
 * - Only `https:` (and `http:` in non-production environments) allowed
 * - Rejects credentials in URL, private/loopback/link-local/metadata hostnames & IPs
 * - Resolves DNS records to prevent DNS-based internal network access
 *
 * In `NODE_ENV === 'test'`, `localhost` / `127.0.0.1` are permitted for local
 * loopback integration tests while cloud metadata & RFC1918 networks remain blocked.
 */
export async function assertSafeWebhookUrl(rawUrl: string, options?: { allowLocalhostInTest?: boolean }): Promise<URL> {
  let parsed: URL;
  try {
    parsed = new URL(rawUrl);
  } catch {
    throw new ValidationException('Invalid webhook URL format', { url: 'Must be a valid URL' });
  }

  const isProd = NODE_ENV === 'production';
  const allowedProtocols = isProd ? ['https:'] : ['https:', 'http:'];
  if (!allowedProtocols.includes(parsed.protocol)) {
    throw new ValidationException('Invalid webhook URL protocol', {
      url: isProd ? 'Only HTTPS webhook URLs are allowed in production' : 'Only HTTP/HTTPS webhook URLs are allowed',
    });
  }

  if (parsed.username || parsed.password) {
    throw new ValidationException('Invalid webhook URL', { url: 'Credentials in webhook URLs are not allowed' });
  }

  const hostname = parsed.hostname.toLowerCase().replace(/^\[|\]$/g, '');
  const allowTestLoopback = (options?.allowLocalhostInTest ?? true) && NODE_ENV === 'test';
  const isTestLoopback = allowTestLoopback && (hostname === 'localhost' || hostname === '127.0.0.1');

  if (!isTestLoopback) {
    if (BLOCKED_HOSTNAMES.has(hostname) || hostname.endsWith('.local') || hostname.endsWith('.internal')) {
      throw new ValidationException('Webhook URL target is not allowed', {
        url: 'Internal or reserved hostnames are blocked for security',
      });
    }

    if (net.isIP(hostname)) {
      if (isPrivateOrReservedIp(hostname)) {
        throw new ValidationException('Webhook URL target is not allowed', {
          url: 'Private, loopback, and link-local IP addresses are blocked',
        });
      }
      return parsed;
    }

    // Resolve DNS to block domains pointing to private/metadata IPs
    try {
      const addresses = await dns.lookup(hostname, { all: true });
      if (!addresses.length) {
        throw new ValidationException('Webhook host could not be resolved', { url: 'Unresolvable hostname' });
      }
      for (const addr of addresses) {
        if (isPrivateOrReservedIp(addr.address)) {
          throw new ValidationException('Webhook URL target is not allowed', {
            url: 'Webhook hostname resolves to a private or reserved IP address',
          });
        }
      }
    } catch (err) {
      if (err instanceof ValidationException) throw err;
      // In test mode allow synthetic public hostnames (e.g. https://hooks.example.com) when offline
      if (NODE_ENV !== 'test') {
        throw new ValidationException('Webhook host could not be resolved', { url: 'DNS lookup failed' });
      }
    }
  }

  return parsed;
}

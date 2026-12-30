import { lookup } from "node:dns/promises";
import { isIP } from "node:net";

const BLOCKED_HOSTNAME_EXACT = new Set([
  "localhost",
  "localhost.localdomain",
  "metadata",
  "metadata.google.internal",
  "metadata.goog",
  "instance-data",
]);

const BLOCKED_HOSTNAME_SUFFIXES = [
  ".localhost",
  ".local",
  ".localdomain",
  ".internal",
  ".home.arpa",
];

function parseIpv4Octets(ip: string): [number, number, number, number] | null {
  const parts = ip.split(".");
  if (parts.length !== 4) return null;
  const nums: number[] = [];
  for (const part of parts) {
    if (!/^\d{1,3}$/.test(part)) return null;
    const n = Number(part);
    if (!Number.isInteger(n) || n < 0 || n > 255) return null;
    nums.push(n);
  }
  return [nums[0], nums[1], nums[2], nums[3]];
}

/**
 * Parses alternate IPv4 encodings attackers use to bypass naive string checks:
 * decimal (2130706433), hex (0x7f000001), octal (0177.0.0.1), or shorthand (127.1).
 * Returns canonical dotted-quad IPv4 if matched, or null for normal domain names.
 */
export function normalizeAlternateIpv4(hostname: string): string | null {
  const h = hostname.trim().toLowerCase().replace(/\.+$/, "");
  if (!h) return null;

  // Reject bare numeric, hex, or dotted-numeric/hex/octal hostnames (e.g. 127.1, 0x7f000001, 0177.0.0.1)
  if (!/^[\dxXa-fA-F.]+$/.test(h)) return null;

  const parts = h.split(".");
  if (parts.length < 1 || parts.length > 4) return null;

  const parseAtom = (atom: string): number | null => {
    if (/^0x[0-9a-f]+$/i.test(atom)) return parseInt(atom, 16);
    if (/^0[0-7]+$/.test(atom)) return parseInt(atom, 8);
    if (/^\d+$/.test(atom)) return parseInt(atom, 10);
    return null;
  };

  const vals: number[] = [];
  for (const p of parts) {
    const v = parseAtom(p);
    if (v === null || !Number.isFinite(v) || v < 0) return null;
    vals.push(v);
  }

  let addr = 0;
  if (vals.length === 1) {
    if (vals[0] > 0xffffffff) return null;
    addr = vals[0];
  } else if (vals.length === 2) {
    if (vals[0] > 0xff || vals[1] > 0xffffff) return null;
    addr = (vals[0] << 24) | vals[1];
  } else if (vals.length === 3) {
    if (vals[0] > 0xff || vals[1] > 0xff || vals[2] > 0xffff) return null;
    addr = (vals[0] << 24) | (vals[1] << 16) | vals[2];
  } else {
    if (vals.some((v) => v > 0xff)) return null;
    addr = (vals[0] << 24) | (vals[1] << 16) | (vals[2] << 8) | vals[3];
  }

  const u = addr >>> 0;
  return `${(u >>> 24) & 255}.${(u >>> 16) & 255}.${(u >>> 8) & 255}.${u & 255}`;
}

export function isBlockedIpv4(ip: string): boolean {
  const octets = parseIpv4Octets(ip);
  if (!octets) return true;
  const [a, b, c] = octets;

  if (a === 0) return true; // 0.0.0.0/8 ("this network")
  if (a === 10) return true; // 10.0.0.0/8 (RFC-1918 private)
  if (a === 100 && b >= 64 && b <= 127) return true; // 100.64.0.0/10 (CGNAT)
  if (a === 127) return true; // 127.0.0.0/8 (loopback)
  if (a === 169 && b === 254) return true; // 169.254.0.0/16 (link-local & cloud metadata)
  if (a === 172 && b >= 16 && b <= 31) return true; // 172.16.0.0/12 (RFC-1918 private)
  if (a === 192 && b === 0 && c === 0) return true; // 192.0.0.0/24 (IETF protocol)
  if (a === 192 && b === 0 && c === 2) return true; // 192.0.2.0/24 (TEST-NET-1)
  if (a === 192 && b === 168) return true; // 192.168.0.0/16 (RFC-1918 private)
  if (a === 198 && (b === 18 || b === 19)) return true; // 198.18.0.0/15 (benchmarking)
  if (a === 198 && b === 51 && c === 100) return true; // 198.51.100.0/24 (TEST-NET-2)
  if (a === 203 && b === 0 && c === 113) return true; // 203.0.113.0/24 (TEST-NET-3)
  if (a >= 224) return true; // 224.0.0.0/4 multicast + 240.0.0.0/4 reserved/broadcast

  return false;
}

function expandIpv6(raw: string): number[] | null {
  const addr = raw.toLowerCase().split("%")[0];
  if (!addr) return null;

  // Handle dotted-quad tail in IPv4-mapped IPv6 (e.g. ::ffff:127.0.0.1)
  let work = addr;
  const lastColon = work.lastIndexOf(":");
  if (lastColon >= 0 && work.slice(lastColon + 1).includes(".")) {
    const octets = parseIpv4Octets(work.slice(lastColon + 1));
    if (!octets) return null;
    const high = ((octets[0] << 8) | octets[1]).toString(16);
    const low = ((octets[2] << 8) | octets[3]).toString(16);
    work = `${work.slice(0, lastColon + 1)}${high}:${low}`;
  }

  const halves = work.split("::");
  if (halves.length > 2) return null;

  const left = halves[0] ? halves[0].split(":").filter(Boolean) : [];
  const right = halves[1] ? halves[1].split(":").filter(Boolean) : [];
  const missing = halves.length === 2 ? 8 - (left.length + right.length) : 0;
  if (missing < 0 || (halves.length === 1 && left.length !== 8)) return null;

  const groups = [...left, ...Array(missing).fill("0"), ...right];
  if (groups.length !== 8) return null;

  const parsed: number[] = [];
  for (const g of groups) {
    if (!/^[0-9a-f]{1,4}$/.test(g)) return null;
    parsed.push(parseInt(g, 16));
  }
  return parsed;
}

export function isBlockedIpAddress(ip: string): boolean {
  const clean = ip.trim().replace(/^\[|\]$/g, "");
  const version = isIP(clean);
  if (version === 4) return isBlockedIpv4(clean);
  if (version === 6) {
    const groups = expandIpv6(clean);
    if (!groups) return true;

    const allZeroPrefix = groups.slice(0, 7).every((g) => g === 0);
    if (allZeroPrefix && (groups[7] === 0 || groups[7] === 1)) return true; // :: or ::1

    // IPv4-mapped IPv6 (::ffff:a.b.c.d or ::ffff:7f00:1)
    if (groups.slice(0, 5).every((g) => g === 0) && groups[5] === 0xffff) {
      const a = (groups[6] >>> 8) & 255;
      const b = groups[6] & 255;
      const c = (groups[7] >>> 8) & 255;
      const d = groups[7] & 255;
      return isBlockedIpv4(`${a}.${b}.${c}.${d}`);
    }

    // IPv4-compatible legacy (::a.b.c.d)
    if (groups.slice(0, 6).every((g) => g === 0)) {
      const a = (groups[6] >>> 8) & 255;
      const b = groups[6] & 255;
      const c = (groups[7] >>> 8) & 255;
      const d = groups[7] & 255;
      return isBlockedIpv4(`${a}.${b}.${c}.${d}`);
    }

    const first = groups[0];
    if ((first & 0xfe00) === 0xfc00) return true; // fc00::/7 (Unique Local)
    if ((first & 0xffc0) === 0xfe80) return true; // fe80::/10 (Link-Local)
    if ((first & 0xff00) === 0xff00) return true; // ff00::/8 (Multicast)
    if (groups[0] === 0x2001 && groups[1] === 0x0db8) return true; // Documentation

    return false;
  }
  return true;
}

export function isBlockedHostname(hostname: string): boolean {
  const clean = hostname.trim().toLowerCase().replace(/^\[|\]$/g, "").replace(/\.+$/, "");
  if (!clean) return true;

  if (BLOCKED_HOSTNAME_EXACT.has(clean)) return true;
  if (BLOCKED_HOSTNAME_SUFFIXES.some((s) => clean.endsWith(s))) return true;

  const ipVersion = isIP(clean);
  if (ipVersion !== 0) return isBlockedIpAddress(clean);

  // Catch decimal / hex / octal / shorthand IPv4 encodings
  const altIpv4 = normalizeAlternateIpv4(clean);
  if (altIpv4) return isBlockedIpv4(altIpv4);

  // Reject single-label hostnames (e.g. "redis", "internal", "db")
  if (!clean.includes(".")) return true;

  return false;
}

/**
 * Validates that a URL is strictly public http(s) with no credentials
 * and no private, loopback, link-local, or alternate-encoded IP hostname.
 */
export function validatePublicHttpUrl(raw: string | null | undefined): URL | null {
  if (!raw || typeof raw !== "string") return null;
  const trimmed = raw.trim();
  if (!trimmed || trimmed.length > 2048) return null;

  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return null;
  }

  if (parsed.protocol !== "http:" && parsed.protocol !== "https:") return null;
  if (parsed.username || parsed.password) return null;
  if (isBlockedHostname(parsed.hostname)) return null;

  return parsed;
}

export type HostResolver = (hostname: string) => Promise<Array<{ address: string }>>;

const defaultResolver: HostResolver = async (hostname) => {
  return lookup(hostname, { all: true, verbatim: true });
};

/**
 * Checks a live URL safely against SSRF:
 * - Strict http/https validation & hostname/alternate-IP blocking
 * - DNS lookup verification on every hop (blocks domains resolving to internal IPs)
 * - Manual redirect handling (max 3 redirects), revalidating each Location target
 */
export async function safeCheckLiveUrl(
  raw: string | null | undefined,
  options: {
    fetchImpl?: typeof fetch;
    resolveHost?: HostResolver;
    timeoutMs?: number;
    maxRedirects?: number;
  } = {},
): Promise<boolean | null> {
  const fetchImpl = options.fetchImpl ?? fetch;
  const resolveHost = options.resolveHost ?? defaultResolver;
  const timeoutMs = options.timeoutMs ?? 3000;
  const maxRedirects = options.maxRedirects ?? 3;

  let currentUrl = validatePublicHttpUrl(raw);
  if (!currentUrl) return null;

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  try {
    for (let hop = 0; hop <= maxRedirects; hop++) {
      const host = currentUrl.hostname.replace(/^\[|\]$/g, "");
      if (isIP(host) === 0) {
        let records: Array<{ address: string }>;
        try {
          records = await resolveHost(host);
        } catch {
          return null;
        }
        if (!records || records.length === 0) return null;
        if (records.some((r) => isBlockedIpAddress(r.address))) {
          return null;
        }
      } else if (isBlockedIpAddress(host)) {
        return null;
      }

      const res = await fetchImpl(currentUrl.toString(), {
        method: "HEAD",
        signal: controller.signal,
        redirect: "manual",
      });

      if (res.status >= 300 && res.status < 400) {
        const location = res.headers.get("location");
        if (!location || hop === maxRedirects) return false;
        let resolved: string;
        try {
          resolved = new URL(location, currentUrl).toString();
        } catch {
          return null;
        }
        const nextUrl = validatePublicHttpUrl(resolved);
        if (!nextUrl) return null;
        currentUrl = nextUrl;
        continue;
      }

      return res.status >= 200 && res.status < 400;
    }
    return false;
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

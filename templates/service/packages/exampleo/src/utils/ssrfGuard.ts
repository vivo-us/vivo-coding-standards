import { request as httpRequest, type IncomingMessage } from "node:http";
import { request as httpsRequest } from "node:https";
import type { LookupFunction } from "node:net";
import { lookup } from "node:dns/promises";
import net from "node:net";

// Special-purpose ranges (RFC 6890 and successors) a user-supplied URL has no
// business reaching: private, loopback, link-local (cloud metadata included),
// CGNAT, documentation, benchmarking, multicast and reserved.
const BLOCKED_V4: [string, number][] = [
  ["0.0.0.0", 8],
  ["10.0.0.0", 8],
  ["100.64.0.0", 10],
  ["127.0.0.0", 8],
  ["169.254.0.0", 16],
  ["172.16.0.0", 12],
  ["192.0.0.0", 24],
  ["192.0.2.0", 24],
  ["192.88.99.0", 24],
  ["192.168.0.0", 16],
  ["198.18.0.0", 15],
  ["198.51.100.0", 24],
  ["203.0.113.0", 24],
  ["224.0.0.0", 3],
];
const BLOCKED_V6: [string, number][] = [
  ["::", 96],
  ["::ffff:0:0:0", 96],
  ["64:ff9b::", 96],
  ["64:ff9b:1::", 48],
  ["100::", 64],
  ["2001::", 23],
  ["2001:db8::", 32],
  ["2002::", 16],
  ["fc00::", 7],
  ["fe80::", 10],
  ["fec0::", 10],
  ["ff00::", 8],
];

const BLOCKED = new net.BlockList();
for (const [address, prefix] of BLOCKED_V4)
  BLOCKED.addSubnet(address, prefix, "ipv4");
for (const [address, prefix] of BLOCKED_V6)
  BLOCKED.addSubnet(address, prefix, "ipv6");

/** True for an address in a blocked range; anything that is not an IP counts as blocked. */
export const isBlockedAddress = (ip: string): boolean => {
  const family = net.isIP(ip);
  if (family === 4) return BLOCKED.check(ip, "ipv4");
  if (family === 6) return BLOCKED.check(ip.replace(/%.*$/, ""), "ipv6");
  return true;
};

export class BlockedUrlError extends Error {}

/** Structural checks, no DNS: for validating a URL when it is saved. */
export const assertSafeUrlShape = (raw: string): URL => {
  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    throw new BlockedUrlError("Not a URL");
  }
  if (url.protocol !== "http:" && url.protocol !== "https:") {
    throw new BlockedUrlError("Only http and https URLs are allowed");
  }
  if (url.username || url.password) {
    throw new BlockedUrlError("URLs may not carry credentials");
  }
  const host = url.hostname.replace(/^\[|\]$/g, "");
  if (net.isIP(host) && isBlockedAddress(host)) {
    throw new BlockedUrlError(`Address ${host} is not allowed`);
  }
  if (host === "localhost" || host.endsWith(".localhost")) {
    throw new BlockedUrlError("localhost is not allowed");
  }
  return url;
};

export type Resolver = (
  host: string
) => Promise<{ address: string; family: number }[]>;

const systemResolver: Resolver = (host) => lookup(host, { all: true });

/** Every address the host resolves to, refused if any one is blocked. */
const resolveSafe = async (
  host: string,
  resolve: Resolver
): Promise<{ address: string; family: number }[]> => {
  if (net.isIP(host)) {
    if (isBlockedAddress(host))
      throw new BlockedUrlError(`Address ${host} is not allowed`);
    return [{ address: host, family: net.isIP(host) }];
  }
  const records = await resolve(host);
  for (const r of records) {
    if (isBlockedAddress(r.address)) {
      throw new BlockedUrlError(
        `${host} resolves to ${r.address}, which is not allowed`
      );
    }
  }
  return records;
};

// The connection goes to the addresses already checked, never a second
// lookup a hostile DNS server could answer differently.
const pinnedLookup =
  (addresses: { address: string; family: number }[]): LookupFunction =>
  (_hostname, options, callback) => {
    if (options.all) callback(null, addresses);
    else callback(null, addresses[0].address, addresses[0].family);
  };

const MAX_REDIRECTS = 3;

/**
 * The status a HEAD request to `raw` ends with, following up to three
 * redirects, each target checked as the first: blocked ranges refused before
 * connecting, after DNS resolution as well as in the URL.
 */
export const safeHeadStatus = async (
  raw: string,
  { timeoutMs = 5000, resolve = systemResolver } = {}
): Promise<number> => {
  let url = assertSafeUrlShape(raw);
  for (let hop = 0; ; hop++) {
    const addresses = await resolveSafe(
      url.hostname.replace(/^\[|\]$/g, ""),
      resolve
    );
    const response = await new Promise<IncomingMessage>((resolve, reject) => {
      const send = url.protocol === "https:" ? httpsRequest : httpRequest;
      const req = send(url, {
        method: "HEAD",
        lookup: pinnedLookup(addresses),
        timeout: timeoutMs,
        headers: { "User-Agent": "exampleo-homepage-check" },
      });
      req.on("response", resolve);
      req.on("timeout", () => req.destroy(new Error("Timed out")));
      req.on("error", reject);
      req.end();
    });
    response.resume();
    const status = response.statusCode ?? 0;
    const location = response.headers.location;
    if (status < 300 || status >= 400 || !location) return status;
    if (hop >= MAX_REDIRECTS) throw new Error("Too many redirects");
    url = assertSafeUrlShape(new URL(location, url).toString());
  }
};

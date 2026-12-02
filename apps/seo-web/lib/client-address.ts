import { BlockList, isIP } from "node:net";
import { TRUSTED_PROXY_RANGES } from "./trusted-proxies.generated";

function blockListOf(ranges: readonly string[]): BlockList {
  const list = new BlockList();
  for (const range of ranges) {
    const [address = "", prefix] = range.split("/");
    list.addSubnet(address, Number(prefix), isIP(address) === 6 ? "ipv6" : "ipv4");
  }
  return list;
}

/** M30 · Docker private ranges (Traefik, the server's own gateway) + Cloudflare edges, from deploy/cloudflare-ips.txt. */
const TRUSTED_PROXIES = blockListOf(TRUSTED_PROXY_RANGES);

/** True when `address` is a proxy whose X-Forwarded-For entry is believed (private Docker range or Cloudflare edge). */
export function isTrustedProxy(address: string): boolean {
  const family = isIP(address);
  return family !== 0 && TRUSTED_PROXIES.check(address, family === 6 ? "ipv6" : "ipv4");
}

/**
 * B1/M30 · Address of the visitor. seo-web is reachable only through Coolify's Traefik, which appends to X-Forwarded-For
 * the address it accepted the connection from (and, when that peer is not Cloudflare or the server itself, first drops
 * whatever list the client sent). That right-most entry is the anchor; `trustedHops` is the number of our own proxies in
 * front of this process (Traefik = 1), so the anchor is the `trustedHops`-th entry from the right.
 * From the anchor leftwards, every entry that belongs to a trusted proxy (private range or Cloudflare edge, the same list as
 * the web app's nginx and Kong) is skipped: the first other one is the visitor. On an orange host (visitor -> Cloudflare ->
 * Traefik) that is the address Cloudflare appended, never something the client wrote further left; on a grey host it is the
 * client Traefik saw. CF-Connecting-IP and X-Real-IP are never read: a client reaching a grey host can set them.
 * `null` when there is no proxy (trustedHops 0), not enough entries, or the candidate is not an IP address.
 */
export function clientAddressOf(headers: Headers, trustedHops = 1): string | null {
  if (trustedHops < 1) return null;
  const entries = (headers.get("x-forwarded-for") ?? "").split(",").map((entry) => entry.trim()).filter(Boolean);
  let index = entries.length - trustedHops;
  if (index < 0) return null;
  // Every entry trusted down to the left-most: that one is the answer, as in nginx and Kong (real_ip_recursive).
  while (index > 0 && isTrustedProxy(entries[index] ?? "")) index -= 1;
  const candidate = entries[index];
  return candidate && isIP(candidate) ? candidate : null;
}

/** Number of our own proxies in front of seo-web, from SEO_WEB_TRUSTED_PROXY_HOPS (default 1 = Traefik; 0 disables forwarding). */
export function trustedProxyHops(value = process.env.SEO_WEB_TRUSTED_PROXY_HOPS): number {
  const hops = Number(value ?? 1);
  return Number.isInteger(hops) && hops >= 0 && hops <= 5 ? hops : 1;
}

/**
 * Headers that tell the gateway who the visitor is when seo-web calls it server-side. Without them Kong
 * would count every /r click against seo-web's own address: one rate-limit budget for all visitors.
 */
export function forwardedFor(clientAddress: string | null | undefined): Record<string, string> {
  return clientAddress && isIP(clientAddress) ? { "x-forwarded-for": clientAddress, "x-real-ip": clientAddress } : {};
}

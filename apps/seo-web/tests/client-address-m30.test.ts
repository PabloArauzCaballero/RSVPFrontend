import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { clientAddressOf, isTrustedProxy } from "../lib/client-address";
import { TRUSTED_PROXY_RANGES } from "../lib/trusted-proxies.generated";

/**
 * M30 (FE follow-up of BE #217) · invita-dev.doneapp.events is orange: visitor -> Cloudflare -> Traefik -> seo-web. Traefik
 * trusts Cloudflare, so it keeps the list Cloudflare sent (`<whatever the client wrote>, <visitor>`) and appends the edge.
 * The header values below have the shape captured in TEST for BE #217 (edges 104.22.10.152, 172.69.39.156, 172.70.247.242),
 * with documentation addresses in place of the real visitors.
 */
const xff = (value: string) => new Headers({ "x-forwarded-for": value });

describe("M30 · trusted proxy ranges come from deploy/cloudflare-ips.txt", () => {
  it("the generated list is the private ranges plus every pinned Cloudflare range, nothing wider", () => {
    const pinned = readFileSync(new URL("../../../deploy/cloudflare-ips.txt", import.meta.url), "utf8")
      .split("\n").map((line) => line.trim()).filter((line) => line && !line.startsWith("#"));
    expect(pinned.length).toBeGreaterThan(10);
    expect([...TRUSTED_PROXY_RANGES]).toEqual(["10.0.0.0/8", "172.16.0.0/12", "192.168.0.0/16", ...pinned]);
    for (const range of TRUSTED_PROXY_RANGES) expect(Number(range.split("/")[1])).toBeGreaterThanOrEqual(8);
  });

  it("Cloudflare edges (IPv4, IPv6) and private hops are trusted; their neighbours and public addresses are not", () => {
    for (const address of ["104.22.10.152", "172.69.39.156", "172.70.247.242", "2a06:98c0:3600::103", "2606:4700::1", "10.0.1.1", "172.16.0.1", "192.168.1.1"]) {
      expect(isTrustedProxy(address), address).toBe(true);
    }
    for (const address of ["104.15.255.255", "104.32.0.1", "2a06:98c8::1", "8.8.8.8", "198.51.100.7", "2001:db8::7", "not-an-ip", "", "104.22.10.152:443"]) {
      expect(isTrustedProxy(address), address).toBe(false);
    }
  });
});

describe("M30 · clientAddressOf behind Cloudflare, direct and forged", () => {
  it("orange host: the visitor Cloudflare appended, not the edge (one budget per visitor, not per Cloudflare PoP)", () => {
    expect(clientAddressOf(xff("198.51.100.3, 104.22.10.152"))).toBe("198.51.100.3");
    expect(clientAddressOf(xff("198.51.100.4, 104.22.10.152"))).toBe("198.51.100.4");
    expect(clientAddressOf(xff("198.51.100.3, 172.70.247.242"))).toBe("198.51.100.3");
  });

  it("orange host, IPv6 visitor or IPv6 edge", () => {
    expect(clientAddressOf(xff("2001:db8::7, 172.69.39.156"))).toBe("2001:db8::7");
    expect(clientAddressOf(xff("198.51.100.8, 2a06:98c0:3600::103"))).toBe("198.51.100.8");
  });

  it("orange host, forged entries to the left of the visitor are ignored", () => {
    expect(clientAddressOf(xff("203.0.113.99, 198.51.100.3, 172.69.39.156"))).toBe("198.51.100.3");
    // A client claiming to be a Cloudflare edge or a private hop to the left changes nothing either.
    expect(clientAddressOf(xff("104.16.0.1, 10.0.0.5, 198.51.100.3, 104.22.10.152"))).toBe("198.51.100.3");
  });

  it("grey host (direct to Traefik): Traefik replaced the client's list with the client", () => {
    expect(clientAddressOf(xff("198.51.100.9"))).toBe("198.51.100.9");
    expect(clientAddressOf(xff("2001:db8::9"))).toBe("2001:db8::9");
  });

  it("CF-Connecting-IP and X-Real-IP are never read, with or without X-Forwarded-For", () => {
    const forged = { "cf-connecting-ip": "203.0.113.10", "x-real-ip": "203.0.113.11", "true-client-ip": "203.0.113.12" };
    expect(clientAddressOf(new Headers({ ...forged, "x-forwarded-for": "198.51.100.9" }))).toBe("198.51.100.9");
    expect(clientAddressOf(new Headers({ ...forged, "x-forwarded-for": "198.51.100.3, 104.22.10.152" }))).toBe("198.51.100.3");
    expect(clientAddressOf(new Headers(forged))).toBeNull();
  });

  it("a public address that is not Cloudflare is never skipped: it is the visitor", () => {
    expect(clientAddressOf(xff("203.0.113.99, 8.8.8.8"))).toBe("8.8.8.8");
    expect(clientAddressOf(xff("203.0.113.99, 104.15.255.255"))).toBe("104.15.255.255");
    expect(clientAddressOf(xff("203.0.113.99, 2a06:98c8::1"))).toBe("2a06:98c8::1");
  });

  it("the server's own gateway (10.0.1.1) is skipped like any private hop", () => {
    expect(clientAddressOf(xff("198.51.100.3, 10.0.1.1"))).toBe("198.51.100.3");
  });

  it("a non-address where the visitor should be gives null, never a guess further left", () => {
    expect(clientAddressOf(xff("198.51.100.3, not-an-ip, 104.22.10.152"))).toBeNull();
    expect(clientAddressOf(xff("198.51.100.3, 198.51.100.4:443"))).toBeNull();
  });

  it("only trusted proxies all the way: the left-most one, as nginx and Kong do", () => {
    expect(clientAddressOf(xff("104.22.10.152"))).toBe("104.22.10.152");
    expect(clientAddressOf(xff("10.0.1.1"))).toBe("10.0.1.1");
  });

  it("without a proxy in front (hops 0) or without the header, nothing is invented", () => {
    expect(clientAddressOf(xff("198.51.100.3, 104.22.10.152"), 0)).toBeNull();
    expect(clientAddressOf(new Headers())).toBeNull();
  });
});

import type { MetadataRoute } from "next";
import { siteUrl } from "../lib/metadata";

/**
 * Private surfaces and guest magic links are never crawled; the redirector (/r/) only records clicks; partner microsites (/p/) stay crawlable.
 * The guest's old providers address under each celebration is no longer a page (the guest's marketplace is gone; it redirects to the
 * invitation): it stays disallowed so crawlers that learnt it do not hit the redirect, and the sitemap never listed it.
 */
export default function robots(): MetadataRoute.Robots {
  const base = siteUrl();
  return {
    rules: [{ userAgent: "*", allow: ["/"], disallow: ["/admin", "/api", "/panel", "/catalogo", "/r/", "/c/*/rsvp", "/rsvp/", "/proveedores/buscar", "/c/*/proveedores", "/vista-previa", "/mapa/incrustado"] }],
    sitemap: `${base}/sitemap.xml`,
    host: base
  };
}

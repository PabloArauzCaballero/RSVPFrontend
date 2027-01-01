import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { formatMinor } from "@rsvp/i18n/server";
import { zoneName } from "@rsvp/query-hooks";
import { siteI18n } from "../../../../lib/site-locale";
import { Breadcrumbs } from "../../../../components/provider-directory";
import { ProviderImage } from "../../../../components/brand/provider-image";
import "../../../../components/provider/provider.css";
import { loadPartner } from "../../../../lib/partner";
import { isSupported } from "../../../../lib/locale-negotiation";
import { routeMetadata } from "../../../../lib/seo";
import { OffersArt } from "../../../../components/brand/illustrations";

/** B6 · Catalog of services and products with the price in the partner's currency. */
export const revalidate = 300;
interface Props { readonly params: Promise<{ readonly slug: string }> }

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { t, locale } = await siteI18n();
  const { slug } = await params;
  const lookup = await loadPartner(slug);
  if (lookup.state !== "ok") return { title: t("partner.notFound.title"), robots: { index: false, follow: false } };
  const metadata = routeMetadata({ path: `/p/${encodeURIComponent(slug)}/catalogo`, locale: isSupported(locale) ? locale : "es-BO", title: t("catalog.title", { name: lookup.partner.name }), description: t("catalog.meta", { name: lookup.partner.name }) });
  // An empty catalogue is a thin page: it stays reachable but is not offered to search engines.
  return lookup.partner.listings.length === 0 ? { ...metadata, robots: { index: false, follow: true } } : metadata;
}

export default async function CatalogPage({ params }: Props) {
  const { t, locale } = await siteI18n();
  const { slug } = await params;
  const lookup = await loadPartner(slug);
  if (lookup.state === "not-found") notFound();
  if (lookup.state === "unavailable") return <main className="directory partner"><h1>{t("partner.unavailable.title")}</h1><p role="status">{t("partner.unavailable.body")}</p></main>;
  const { partner } = lookup;
  const base = `/p/${encodeURIComponent(slug)}/catalogo`;
  return (
    <main className="directory partner">
      <Breadcrumbs t={t} items={[{ label: partner.name, href: `/p/${encodeURIComponent(slug)}` }, { label: t("partner.services") }]} />
      <div className="top__head"><h1>{t("catalog.title", { name: partner.name })}</h1><OffersArt className="top__art" /></div>
      <p>{t("catalog.intro")}</p>
      {partner.listings.length === 0 ? <p role="status" className="directory-status">{t("catalog.empty")}</p> : (
        <ul className="catalog-list">
          {partner.listings.map((listing) => {
            const responsible = listing.fulfillment
              ? t(`fulfillment.responsibleValue.${listing.fulfillment.responsible === "CUSTOMER" ? "CUSTOMER" : "PROVIDER"}`)
              : null;
            const coverage = listing.fulfillment?.coverageZones.map(zoneName).filter(Boolean).join(", ");
            const openLabel = `${t("catalog.open")}: ${listing.name}`;
            return (
              <li key={listing.listingId} className="catalog-row">
                <div className="catalog-row__media">
                  <ProviderImage src={listing.imageUrl} alt="" name={listing.name} width={160} height={160} loading="lazy" />
                </div>
                <div className="catalog-row__body">
                  <h2 className="catalog-row__title">{listing.name}</h2>
                  {listing.summary ? <p className="catalog-row__summary">{listing.summary}</p> : null}
                  {responsible ? (
                    <p className="catalog-row__meta">
                      {coverage ? `${responsible} · ${coverage}` : responsible}
                    </p>
                  ) : null}
                </div>
                <div className="catalog-row__side">
                  {listing.priceFrom ? (
                    <p className="catalog-row__price">
                      {t("detail.priceFrom", { price: formatMinor(listing.priceFrom.amountMinor, listing.priceFrom.currency, locale) })}
                    </p>
                  ) : null}
                  <a className="rsvp-button rsvp-button--secondary catalog-row__action" href={`${base}/${encodeURIComponent(listing.listingId)}`} aria-label={openLabel}>
                    {t("catalog.open")}
                  </a>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </main>
  );
}

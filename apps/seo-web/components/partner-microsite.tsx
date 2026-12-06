import type { Translate } from "@rsvp/i18n/server";
import { localBusinessJsonLd, jsonLdScript } from "../lib/json-ld";
import { siteUrl } from "../lib/metadata";
import { PartnerLink, type PartnerDestination } from "@rsvp/ui-web";
import type { Partner } from "../lib/partner";
import { CheckMark } from "./brand/check-mark";
import { OfflineArt } from "./brand/illustrations";
import { categoryLabel, FACT_LEAD_KEY, hoursLines, offerKind, zoneName, type OfferCategory } from "@rsvp/query-hooks";
import { LocationView, locationLabels } from "@rsvp/celebration-theme";
import { guestApiBase } from "../lib/guest-client";
import { categoryNamesOf, PROVIDER_CATEGORIES } from "../lib/providers";
import { Breadcrumbs } from "./provider-directory";
import { BackToInvitation } from "./marketplace/back-to-invitation";
import { OriginLinks } from "./marketplace/origin-links";
import { ProviderGallery, ProviderImage } from "./brand/provider-image";
import { WhatsappContact } from "./whatsapp/message-choice";
import { isGuestLocale } from "@rsvp/i18n/server";

const MINOR_UNIT_DIGITS = 2;

function money(amountMinor: number, currency: string, locale: string): string {
  const digits = Math.abs(amountMinor).toString().padStart(MINOR_UNIT_DIGITS + 1, "0");
  const decimal = `${amountMinor < 0 ? "-" : ""}${digits.slice(0, -MINOR_UNIT_DIGITS)}.${digits.slice(-MINOR_UNIT_DIGITS)}`;
  return new Intl.NumberFormat(locale, { style: "currency", currency }).format(decimal as unknown as number);
}

/**
 * B5 · Partner microsite. Order is the order of a decision: who they are and the one action (ask for a quote), what they offer
 * and for how much, where they work, and last the contact buttons after the platform disclaimer (REQ-F25-05).
 */
export function PartnerMicrosite({ partner, t, locale, categories = [] }: { readonly partner: Partner; readonly t: Translate; readonly locale: string; /** What the catalogue publishes (`loadCategories`). */ readonly categories?: readonly OfferCategory[] }) {
  const category = categoryLabel(partner.category, t, categoryNamesOf(categories));
  const base = `/p/${encodeURIComponent(partner.slug)}`;
  const categorySlug = PROVIDER_CATEGORIES.find((entry) => entry.code === partner.category)?.slug;
  const facts = { name: partner.name, category: category.toLocaleLowerCase(locale), city: partner.city };
  // V70 · the days in the page's language (`partner.hours` is es-BO text, kept for the JSON-LD and older callers).
  const hours = hoursLines(partner.businessHours ?? partner.hours, locale);
  const heroAlt = partner.logoUrl ? t("partner.logoAlt", { name: partner.name }) : t("partner.imageAlt", { name: partner.name, category, city: partner.city });
  const jsonLd = {
    ...localBusinessJsonLd({ name: partner.name, url: `${siteUrl()}${base}`, category, offers: partner.listings.map((listing) => ({ name: listing.name, description: listing.summary, priceFrom: listing.priceFrom })) }),
    ...(partner.imageUrl ? { image: partner.imageUrl } : {}),
    ...(partner.summary ? { description: partner.summary } : {}),
    address: { "@type": "PostalAddress", ...(partner.address ? { streetAddress: partner.address } : {}), addressLocality: partner.city, addressRegion: partner.department, addressCountry: "BO" },
    ...(partner.point ? { geo: { "@type": "GeoCoordinates", latitude: partner.point.lat, longitude: partner.point.lng } } : {}),
    ...(partner.hours.length ? { openingHours: partner.hours } : {}),
    ...(partner.coverage.length ? { areaServed: partner.coverage.map((zone) => ({ "@type": "City", name: zoneName(zone) })) } : {})
  };
  return (
    <main className="partner-page">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLdScript(jsonLd) }} />
      <header className="top partner-top">
        <div className="top__inner">
          <BackToInvitation label={t("partner.backToInvitation")} lang={locale} />
          <Breadcrumbs t={t} items={[...(categorySlug ? [{ label: category, href: `/proveedores/${categorySlug}` }] : []), { label: partner.name }]} />
          <div className="partner-hero">
            <div className="partner-hero__media">
              <ProviderImage src={partner.logoUrl ?? partner.imageUrl} alt={heroAlt} name={partner.name} width={960} height={540} fetchPriority="high" {...(partner.logoUrl ? { className: "partner-logo" } : {})} />
            </div>
            <div className="partner-hero__text">
              <h1>{partner.name}</h1>
              <p className="partner-eyebrow">{category} · {partner.city}</p>
              <p className="directory-verified" title={t("partner.verifiedHint")}><CheckMark size={16} />{t("directory.verified")}</p>
              <div className="partner-cta">
                <a className="btn btn--solid" href={`${base}/cotizar`}>{t("detail.quote")}</a>
                <a className="textlink" href={`${base}/agenda`}>{t("detail.agenda")}</a>
              </div>
            </div>
          </div>
        </div>
      </header>

      <div className="partner-body">
        <section aria-labelledby="partner-services" className="partner-section">
          <h2 id="partner-services">{t("partner.services")}</h2>
          {partner.listings.length ? (
            <>
              <ul className="directory-results">
                {partner.listings.map((listing) => (
                  <li key={listing.listingId}>
                    <div className="result__body">
                      <h3><a href={`${base}/catalogo/${encodeURIComponent(listing.listingId)}`}>{listing.name}</a></h3>
                      {listing.summary ? <p className="result__summary">{listing.summary}</p> : null}
                    </div>
                    <div className="result__side">
                      {listing.priceFrom ? <p className="result__price">{t("directory.priceFrom", { price: money(listing.priceFrom.amountMinor, listing.priceFrom.currency, locale) })}</p> : null}
                    </div>
                  </li>
                ))}
              </ul>
              <a className="textlink" href={`${base}/catalogo`}>{t("partner.catalogLink")}</a>
            </>
          ) : (
            <div role="status" className="directory-status state">
              <OfflineArt className="state__art" />
              <p>{t("partner.noServices")}</p>
            </div>
          )}
        </section>

        <div className="partner-twin">
          <section aria-labelledby="partner-about" className="partner-section">
            <h2 id="partner-about">{t("partner.about")}</h2>
            <p>{partner.listings.length ? t(FACT_LEAD_KEY[offerKind(partner.listings, categories)], { ...facts, count: partner.listings.length }) : t("partner.factLeadNone", facts)}</p>
            <p>{partner.summary ?? t("partner.noSummary")}</p>
          </section>

          <section aria-labelledby="partner-coverage" className="partner-section">
            <h2 id="partner-coverage">{t("partner.coverage")}</h2>
            {partner.coverage.length ? <ul className="directory-links directory-links--cities">{partner.coverage.map((area) => <li key={area}><span>{zoneName(area)}</span></li>)}</ul> : <p>{t("partner.noCoverage", { city: partner.city })}</p>}
            {partner.point ? (
              <div className="partner-location">
              <LocationView name={partner.name} lines={partner.address ? [partner.address] : []} location={{ lat: partner.point.lat, lng: partner.point.lng, source: "pin" }} labels={locationLabels(t, partner.name)} mapConfigUrl={`${guestApiBase().replace(/\/$/, "")}/providers/geo/map-config`} />
              </div>
            ) : partner.address ? <p>{partner.address}</p> : null}
          </section>
        </div>

        {/* V70 · the hours are not coverage: their own section and heading. */}
        {hours.length ? (
          <section aria-labelledby="partner-hours" className="partner-section" data-testid="partner-hours">
            <h2 id="partner-hours">{t("partner.hours")}</h2>
            <ul className="partner-hours">{hours.map((line) => <li key={line}>{line}</li>)}</ul>
          </section>
        ) : null}

        {partner.gallery?.length ? <ProviderGallery pictures={partner.gallery} name={partner.name} heading={t("partner.gallery")} headingId="partner-gallery" /> : null}

        <section aria-labelledby="partner-contact" className="partner-section partner-contact" data-origin-links="">
          <h2 id="partner-contact">{t("partner.contact")}</h2>
          <p className="partner-disclaimer" data-testid="partner-disclaimer"><strong>{t("partner.fineprint")}.</strong> {t("partner.disclaimer", { name: partner.name })}</p>
          {partner.destinations.length ? (
            <ul className="partner-actions">
              {partner.destinations.map((destination) => destination === "WHATSAPP" ? (
                // W5-1: the microsite is the provider's card, not one offer: PROVIDER_INBOUND_GENERAL, the visitor's language, and the message picked first.
                <li key={destination} className="partner-actions__wide">
                  <WhatsappContact locale={isGuestLocale(locale) ? locale : "es-BO"} provider={{ slug: partner.slug }} preview={{ providerName: partner.name }} label={t("partner.destination.WHATSAPP", { name: partner.name })}
                    link={{ listingId: partner.primaryListingId, destination: "WHATSAPP", surface: "PUBLIC_SITE", locale, messageCase: "PROVIDER_INBOUND_GENERAL" }} testId="partner-whatsapp" />
                </li>
              ) : (
                <li key={destination}><PartnerLink listingId={partner.primaryListingId} destination={destination as PartnerDestination} surface="PUBLIC_SITE" locale={locale} disclaimer={false}>{t(`partner.destination.${destination}`, { name: partner.name })}</PartnerLink></li>
              ))}
            </ul>
          ) : <p role="status" className="directory-status">{t("partner.noContact")}</p>}
        </section>
      </div>
      <OriginLinks />
    </main>
  );
}

export function PartnerUnavailable({ t }: { readonly t: Translate }) {
  return (
    <main className="directory partner state-page">
      <OfflineArt className="state__art" />
      <h1>{t("partner.unavailable.title")}</h1>
      <p role="status" className="directory-status">{t("partner.unavailable.body")}</p>
      <a className="rsvp-button" href="/proveedores">{t("partner.backToDirectory")}</a>
    </main>
  );
}

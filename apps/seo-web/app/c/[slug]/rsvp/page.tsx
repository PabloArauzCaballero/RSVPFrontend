import type { Metadata } from 'next';
import { headers } from 'next/headers';
import { createTranslator } from '@rsvp/i18n/server';
import { guestPageLocale } from '../../../../lib/request-locale';
import { RsvpExperience } from '../../../../components/rsvp/rsvp-experience';
import { requestedLanguage, uiLocale } from '../../../../lib/locale';
import { marketplacePath } from '@rsvp/query-hooks';
import { showMarketplaceEntry } from '../../../../lib/marketplace';
import { siteUrl } from '../../../../lib/metadata';

/** A13 · RSVP of a person without a personal link; the backend decides (AUTO_ACCEPT registers, RESTRICTED answers 403). */
export async function generateMetadata({ searchParams }: Props): Promise<Metadata> {
  const t = createTranslator(await guestPageLocale(searchParams));
  return { title: t('rsvp.page.title'), robots: { index: false, follow: false, nocache: true }, referrer: 'no-referrer' };
}
export const dynamic = 'force-dynamic';

interface Props { readonly params: Promise<{ slug: string }>; readonly searchParams: Promise<{ lang?: string | string[] }> }

export default async function RsvpEntryPage({ params, searchParams }: Props) {
  const [{ slug }, { lang }, requestHeaders] = await Promise.all([params, searchParams, headers()]);
  const locale = uiLocale(requestedLanguage(lang, requestHeaders.get('accept-language')));
  return <main className="rsvp-shell"><RsvpExperience slug={slug} locale={locale} siteOrigin={siteUrl()} {...((await showMarketplaceEntry()) ? { providersHref: marketplacePath(slug) } : {})} /></main>;
}

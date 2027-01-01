'use client';

import { useState } from 'react';
import type { Translate } from '@rsvp/i18n/server';
import { publicGiftPhotoUrl, type GiftItem } from '@rsvp/query-hooks';
import { guestApiBase } from '../../lib/guest-client';

/** Photos are optional public data: the partner product's, or the host's own (a file of the celebration behind the API). Their failure never prevents viewing or reserving the gift. */
export function GiftPhoto({ item, url, t }: { readonly item: GiftItem; readonly url: string | undefined; readonly t: Translate }) {
  const [failedUrl, setFailedUrl] = useState<string | null>(null);
  const shown = item.photoAssetId ? publicGiftPhotoUrl(guestApiBase(), item.photoAssetId) : url && safeImage(url) ? url : null;
  if (!shown || shown === failedUrl) return null;
  return <img className="gift-card__photo" src={shown} alt={t('gifts.card.photo', { title: item.title })} width={480} height={320} loading="lazy" decoding="async" referrerPolicy="no-referrer" onError={() => setFailedUrl(shown)} />;
}

function safeImage(value: string): boolean {
  try { const url = new URL(value); return url.protocol === 'https:' && !url.username && !url.password; } catch { return false; }
}

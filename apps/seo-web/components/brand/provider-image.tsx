"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { Monogram } from "./monogram";

/**
 * A provider's picture (its photo, its logo, a card thumbnail) on a public page. What the catalogue may publish about a provider is the backend's decision
 * (a logo or a photo only exists for the public once DOne approved it): this page never assumes it. An address that is not a plain web address, or a file that does
 * not load (not approved yet, taken down, a lost connection), shows the provider's initial instead, on the same box, so no broken-image icon or alt text ever
 * stands in for a picture and the layout keeps its place. The initial is decorative: the provider's name is always written next to it.
 * An image that failed before the page was hydrated is caught by checking `complete` once mounted: `error` is not replayed.
 */
export function publicImageUrl(value: string | undefined | null): string | undefined {
  if (!value || value !== value.trim() || value.startsWith("//")) return undefined;
  if (value.startsWith("/")) return value;
  try {
    const url = new URL(value);
    return url.protocol === "https:" || url.protocol === "http:" ? value : undefined;
  } catch { return undefined; }
}

export interface ProviderImageProps {
  readonly src: string | undefined | null;
  readonly alt: string;
  /** The provider's name: the initial shown in place of a picture that is missing or does not load. */
  readonly name: string;
  readonly width: number;
  readonly height: number;
  readonly className?: string;
  /** Class of the stand-in (it is a `.monogram`). */
  readonly placeholderClassName?: string;
  readonly loading?: "lazy" | "eager";
  readonly fetchPriority?: "high" | "low" | "auto";
  /** `none` leaves nothing in place of a picture that does not load (a gallery tile that would only be a blank cell). Default: the initial. */
  readonly fallback?: "initial" | "none";
  /** Told once when the picture could not be used (a gallery drops the tile). */
  readonly onUnusable?: () => void;
}

export function ProviderImage({ src, alt, name, width, height, className, placeholderClassName, loading, fetchPriority, fallback = "initial", onUnusable }: ProviderImageProps): ReactNode {
  const usable = publicImageUrl(src);
  const [failed, setFailed] = useState(false);
  const ref = useRef<HTMLImageElement>(null);
  const unusable = usable === undefined || failed;
  useEffect(() => {
    setFailed(false);
    const image = ref.current;
    if (image && image.complete && image.naturalWidth === 0 && image.currentSrc !== "") setFailed(true);
  }, [usable]);
  useEffect(() => { if (unusable) onUnusable?.(); }, [unusable, onUnusable]);
  if (unusable) return fallback === "none" ? null : <Monogram name={name} {...(placeholderClassName ? { className: placeholderClassName } : {})} />;
  return <img ref={ref} src={usable} alt={alt} width={width} height={height} {...(className ? { className } : {})} {...(loading ? { loading } : {})} {...(fetchPriority ? { fetchPriority } : {})} decoding="async" data-provider-image="" onError={() => setFailed(true)} />;
}

/** The gallery a provider uploaded for its page: a picture that does not load leaves no blank cell, and the section disappears when none is left. */
export function ProviderGallery({ pictures, name, heading, headingId }: { readonly pictures: readonly { readonly url: string; readonly alt: string }[]; readonly name: string; readonly heading: string; readonly headingId: string }): ReactNode {
  const [dropped, setDropped] = useState<readonly string[]>([]);
  const shown = pictures.filter((picture) => publicImageUrl(picture.url) !== undefined && !dropped.includes(picture.url));
  if (!shown.length) return null;
  return (
    <section aria-labelledby={headingId} className="partner-section">
      <h2 id={headingId}>{heading}</h2>
      <ul className="partner-gallery">
        {shown.map((picture) => (
          <li key={picture.url}>
            <ProviderImage src={picture.url} alt={picture.alt} name={name} width={480} height={360} loading="lazy" fallback="none" onUnusable={() => setDropped((current) => current.includes(picture.url) ? current : [...current, picture.url])} />
          </li>
        ))}
      </ul>
    </section>
  );
}

import type { Metadata, Viewport } from "next";
import { Fraunces, Geist, Geist_Mono } from "next/font/google";
import "@rsvp/design-tokens/tokens.css";
import "@rsvp/celebration-theme/styles.css";
import "./globals.css";
import { siteUrl } from "../lib/metadata";
import { siteDocument, siteI18n, siteRequestPath } from "../lib/site-locale";
import { SiteFooter, SiteHeader } from "../components/site-chrome";

/** Invitation paper: one sans (Geist) for headlines and the interface, a mono for metadata. */
const text = Geist({ subsets: ["latin"], variable: "--font-text", display: "swap", fallback: ["system-ui", "Helvetica Neue", "sans-serif"] });
const mono = Geist_Mono({ subsets: ["latin"], variable: "--font-mono-face", display: "swap", fallback: ["ui-monospace", "SF Mono", "monospace"] });
/** The serif of the sample invitations on the home page (names and dates), roman and italic. */
const serif = Fraunces({ subsets: ["latin"], style: ["normal", "italic"], variable: "--font-serif-face", display: "swap", fallback: ["Iowan Old Style", "Georgia", "serif"] });

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await siteI18n();
  return {
    metadataBase: new URL(siteUrl()),
    title: { default: t("celebration.site.title"), template: "%s · DOne" },
    description: t("celebration.site.description"),
    applicationName: "DOne",
    // Declared explicitly so the 404 page (which gets no file-based icon links) does not make browsers ask for /favicon.ico.
    icons: { icon: [{ url: "/icon.svg", type: "image/svg+xml" }], apple: [{ url: "/apple-icon.png", sizes: "180x180" }] },
    formatDetection: { telephone: false }
  };
}

/**
 * V34 · `viewport-fit=cover`: without it iOS reports every `env(safe-area-inset-*)` as 0, so the fixed dock of the invitation and the pinned
 * RSVP buttons could sit on the home indicator. With it the page draws edge to edge and globals.css keeps the frame inside the safe area.
 */
export const viewport: Viewport = { width: "device-width", initialScale: 1, viewportFit: "cover", colorScheme: "light dark" };

export default async function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  const { t, lang } = await siteDocument();
  const path = await siteRequestPath();
  return (
    <html lang={lang} className={`${text.variable} ${mono.variable} ${serif.variable}`}>
      <body>
        <SiteHeader t={t} />
        <div id="contenido">{children}</div>
        <SiteFooter t={t} locale={lang} path={path} />
      </body>
    </html>
  );
}

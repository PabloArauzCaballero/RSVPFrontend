import { headers } from "next/headers";
import { createTranslator, resolveLocale } from "@rsvp/i18n/server";
import { LostArt } from "../../../components/brand/illustrations";

/**
 * A21 · Not published, archived or mistyped: the same answer for all three, revealing nothing.
 * V36 · The way back is the same solid button as the site's 404 (`app/not-found.tsx`): one dead end, one look.
 */
export default async function CelebrationNotFound() {
  const accept = (await headers()).get("accept-language") ?? "";
  const t = createTranslator(resolveLocale(null, accept.split(",").map((part) => part.split(";")[0]?.trim() ?? "")));
  return (
    <main className="state-page">
      <LostArt className="state__art" />
      <h1>{t("celebration.notFound.title")}</h1>
      <p>{t("celebration.notFound.body")}</p>
      <a className="btn btn--solid" href="/">{t("celebration.notFound.home")}</a>
    </main>
  );
}

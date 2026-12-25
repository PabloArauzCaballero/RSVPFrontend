import { useState, type ReactNode } from "react";
import { Platform, Share, Text, View } from "react-native";
import { spacing } from "@rsvp/design-tokens";
import type { Celebration } from "@rsvp/query-hooks";
import { useT } from "../platform/providers";
import { asText } from "./content-draft";
import { publicUrl } from "./device-preview";
import { ActionButton, Notice, useStyles } from "./ui";

export type LinkShared = "copied" | "failed" | null;

/** The public link of the invitation: copied in a browser, the system's share sheet on a phone. A clipboard that refuses is told, with the link to copy by hand. */
export function useShareLink(celebration: Pick<Celebration, "slug" | "content">): { readonly url: string; readonly result: LinkShared; readonly share: () => Promise<void> } {
  const [result, setResult] = useState<LinkShared>(null);
  const url = publicUrl(celebration.slug);
  const share = async (): Promise<void> => {
    try {
      const clipboard = Platform.OS === "web" ? globalThis.navigator?.clipboard : undefined;
      if (clipboard) { await clipboard.writeText(url); setResult("copied"); return; }
      await Share.share({ message: `${asText(celebration.content["title"])} ${url}`.trim(), url });
      setResult(null);
    } catch { setResult("failed"); }
  };
  return { url, result, share };
}

export function LinkResult({ result, url }: { readonly result: "copied" | "failed"; readonly url: string }): ReactNode {
  const t = useT();
  const styles = useStyles();
  return <Notice kind={result === "copied" ? "success" : "error"} testID="share-link-result"><Text style={styles.body} selectable>{result === "copied" ? t("host.publish.copied") : t("host.publish.copyFailed", { url })}</Text></Notice>;
}

/** AN-9 · «Compartir enlace» on Inicio once the invitation is published. What came of it is said right under the button that was pressed. */
export function ShareLink({ celebration }: { readonly celebration: Celebration }): ReactNode {
  const t = useT();
  const { url, result, share } = useShareLink(celebration);
  return (
    <View style={{ gap: spacing[2], alignSelf: "stretch" }}>
      <View style={{ alignSelf: "flex-start" }}><ActionButton icon="share" variant="secondary" label={t("guests.summary.shareLink")} onPress={() => { void share(); }} testID="share-link" /></View>
      {result ? <LinkResult result={result} url={url} /> : null}
    </View>
  );
}

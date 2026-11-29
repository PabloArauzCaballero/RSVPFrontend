import { useEffect, type ReactNode } from "react";
import { Text, View } from "react-native";
import { useMyCelebrations } from "@rsvp/query-hooks";
import { AvatarMark, Chip, PressFeedback, SkeletonList, Stagger, useColors } from "@rsvp/ui";
import { useApiClient, useClaims, useLocale, useT } from "../platform/providers";
import { canUseHostWorkspace } from "./gate";
import { asText } from "./content-draft";
import { editorPath, HOST_ROUTES, hostNav, withCelebration } from "./routes";
import { CelebrationErrorNotice } from "./celebration-errors";
import { formatDate } from "@rsvp/celebration-theme/model";
import { spacing } from "@rsvp/design-tokens";
import { RowList } from "./gifts/offer-row";
import { ActionButton, EmptyState, Notice, Screen, useStyles } from "./ui";

/** C2 · Choose a celebration or create a new one. */
/** The person this tab already opened a celebration for on arrival: a list of one is skipped once per sign-in, never when they come back to the list on purpose. */
let autoOpenedFor: string | null = null;
export const forgetAutoOpen = (): void => { autoOpenedFor = null; };

export function CelebrationsScreen({ onNavigate, autoOpen = true }: { readonly onNavigate: (href: string) => void; readonly autoOpen?: boolean }): ReactNode {
  const styles = useStyles();
  const palette = useColors();
  const t = useT();
  const locale = useLocale();
  const client = useApiClient();
  const claims = useClaims();
  const query = useMyCelebrations(client);
  // Arriving (sign-in, first load) with exactly one celebration opens its Inicio instead of a list of one; going back to the list later shows it.
  const userId = claims.userId;
  const only = autoOpen && userId !== null && autoOpenedFor !== userId && query.isSuccess && query.data.items.length === 1 ? query.data.items[0]?.id : undefined;
  useEffect(() => { if (only && userId) { autoOpenedFor = userId; onNavigate(withCelebration(HOST_ROUTES.summary, only)); } }, [only, userId, onNavigate]);
  useEffect(() => { if (userId && query.isSuccess && autoOpenedFor !== userId) autoOpenedFor = userId; }, [userId, query.isSuccess]);
  if (!canUseHostWorkspace(claims)) return <Screen title={t("host.picker.title")}><Notice kind="error">{t("host.common.accessDenied")}</Notice></Screen>;
  const items = query.data?.items ?? [];
  const nav = hostNav(t, undefined);
  const create = <ActionButton icon="plus" label={t("host.picker.create")} onPress={() => onNavigate(`${HOST_ROUTES.onboarding}/1`)} testID="create-celebration" />;
  const empty = query.isSuccess && !items.length;
  return (
    <Screen title={t("host.picker.title")} intro={t("host.picker.intro")} nav={nav} current="celebrations" onNavigate={onNavigate} actions={create}>
      {empty ? <EmptyState illustration="welcomeHost" title={t("host.picker.emptyTitle")} body={t("host.picker.emptyBody")} /> : null}
      {query.isPending ? <SkeletonList count={3} row={{ minHeight: 72, trailing: true }} label={t("host.common.loading")} /> : null}
      {query.isError ? <><CelebrationErrorNotice error={query.error} /><ActionButton icon="refresh" variant="secondary" label={t("host.common.retry")} onPress={() => { void query.refetch(); }} testID="retry-list" /></> : null}
      {items.length ? (
        <RowList>
          <Stagger>{items.map((celebration, index) => {
            const title = asText(celebration.content["title"]) || t("host.picker.untitled");
            const eventDate = asText(celebration.content["eventDate"]);
            return (
              <PressFeedback key={celebration.id} accessibilityRole="link" testID={`celebration-${celebration.id}`} accessibilityLabel={t("host.picker.open", { title })} onPress={() => onNavigate(withCelebration(editorPath("general"), celebration.id))}>
                <View style={{ flexDirection: "row", alignItems: "center", gap: spacing[4], minHeight: 72, paddingVertical: spacing[3], paddingHorizontal: spacing[4], borderTopWidth: index === 0 ? 0 : 1, borderTopColor: palette.border }}>
                  <AvatarMark name={title} size={48} />
                  <View style={{ flex: 1, gap: 2 }}>
                    <Text style={styles.itemTitle}>{title}</Text>
                    <Text style={styles.muted}>{eventDate ? formatDate(eventDate, celebration.timeZone, locale) : t("host.picker.noDate")}</Text>
                    <View style={{ alignSelf: "flex-start", marginTop: spacing[1] }}>
                      <Chip tone={celebration.status === "PUBLISHED" ? "yes" : celebration.status === "DRAFT" ? "maybe" : "wait"}>{t(`host.picker.status.${celebration.status}`)}</Chip>
                    </View>
                  </View>
                </View>
              </PressFeedback>
            );
          })}</Stagger>
        </RowList>
      ) : null}
    </Screen>
  );
}

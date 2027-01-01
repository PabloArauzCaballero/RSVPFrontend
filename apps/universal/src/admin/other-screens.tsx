import { useState, type ReactNode } from "react";
import { Linking, Text, View } from "react-native";
import { useMutation, useQuery } from "@tanstack/react-query";
import { celebrationApi, useAdminEventTypes, useAdminTemplates } from "@rsvp/query-hooks";
import { useIdentitySummary, useProviderSummary } from "@rsvp/query-hooks/admin";
import { spacing } from "@rsvp/design-tokens";
import { Illustration, Stagger, useColors } from "@rsvp/ui";
import { useApiClient, useT } from "../platform/providers";
import { ActionButton, ConfirmDialog, Notice, OverflowMenu, PageIntro, Section, useStyles } from "../host/ui";
import { Figure, FigureGroup } from "../host/figures";
import { AdminScreen } from "./admin-screen";
import { observabilityLinks } from "./observability-links";
import { AdminErrorNotice, Stack, useRoleName } from "./shared";
import { useSingleMutation } from "../platform/single-flight";
import { RowsSkeleton } from "../provider/parts";

type Nav = { readonly onNavigate: (href: string) => void };

/** Dot plus the word: the state never rests on colour alone. */
function StateRow({ text, ok }: { readonly text: string; readonly ok: boolean }): ReactNode {
  const styles = useStyles();
  const palette = useColors();
  return (
    <View style={[styles.row, { flexWrap: "nowrap", paddingVertical: spacing[2], borderTopWidth: 1, borderTopColor: palette.border }]}>
      <View aria-hidden style={{ width: 10, height: 10, borderRadius: 5, backgroundColor: ok ? palette.success : palette.danger }} />
      <Text style={styles.body}>{text}</Text>
    </View>
  );
}

/** E2 · What the platform holds right now, from the live APIs. */
export function DashboardScreen({ onNavigate }: Nav): ReactNode {
  const t = useT();
  const client = useApiClient();
  const types = useAdminEventTypes(client);
  const templates = useAdminTemplates(client);
  return (
    <AdminScreen title={t("admin.dashboard.title")} current="dashboard" onNavigate={onNavigate}>
      <Stack>
      <PageIntro>{t("admin.dashboard.intro")}</PageIntro>
      {types.isPending || templates.isPending ? <RowsSkeleton count={2} minHeight={64} trailing={false} /> : null}
      <FigureGroup title={t("admin.nav.eventTypes")}>{types.error ? <AdminErrorNotice error={types.error} onRetry={() => { void types.refetch(); }} /> : <Figure testID="fig-event-types" label={t("admin.dashboard.eventTypes")} value={types.data?.items.filter((item) => item.status === "ACTIVE").length ?? 0} />}</FigureGroup>
      <FigureGroup title={t("admin.nav.templates")}>
        {templates.error ? <Notice>{t("admin.dashboard.templatesDown")}</Notice> : (
          <>
            <Figure testID="fig-templates" label={t("admin.dashboard.templates")} value={templates.data?.items.filter((item) => item.status === "PUBLISHED").length ?? 0} />
            <Figure testID="fig-drafts" label={t("admin.dashboard.drafts")} value={templates.data?.items.filter((item) => item.status === "DRAFT").length ?? 0} />
          </>
        )}
      </FigureGroup>
      <PlatformSummary />
      </Stack>
    </AdminScreen>
  );
}

/** E1 · Platform summary: one read per service (provider-catalog and identity). Each group fails on its own, so a missing service never blanks the page. */
function PlatformSummary(): ReactNode {
  const t = useT();
  const roleName = useRoleName();
  const client = useApiClient();
  const palette = useColors();
  const providers = useProviderSummary(client);
  const identity = useIdentitySummary(client);
  const statusDot: Readonly<Record<string, string>> = { VERIFIED: palette.success, PENDING_VERIFICATION: palette.warning, REJECTED: palette.danger, SUSPENDED: palette.danger, DRAFT: palette.textMuted };
  return (
    <>
      <FigureGroup title={`${t("admin.dashboard.platform")} · ${t("admin.dashboard.providersTitle")}`}>
        {providers.isPending ? <RowsSkeleton count={3} minHeight={40} trailing={false} /> : null}
        {providers.error ? <AdminErrorNotice error={providers.error} /> : null}
        {providers.data ? (
          <>
            {Object.entries(providers.data.providersByStatus).map(([status, count]) => <Figure key={status} label={t(`admin.dashboard.statuses.${status}`)} value={count} {...(statusDot[status] ? { dot: statusDot[status] } : {})} />)}
          </>
        ) : null}
      </FigureGroup>
      {providers.data ? (
        <FigureGroup title={t("admin.dashboard.activityTitle")}>
          <Figure label={t("admin.dashboard.listingsPublished")} value={providers.data.listingsPublished} />
          <Figure label={t("admin.dashboard.leadsValid")} value={providers.data.leads.valid} />
          <Figure label={t("admin.dashboard.leadsInvalid")} value={providers.data.leads.invalid} />
          <Figure label={t("admin.dashboard.leadsRecent")} value={providers.data.leads.last30Days} />
          <Figure label={t("admin.dashboard.quotes")} value={providers.data.quotes} />
          <Figure label={t("admin.dashboard.bookings")} value={providers.data.bookingsConfirmed} />
        </FigureGroup>
      ) : null}
      <FigureGroup title={`${t("admin.dashboard.platform")} · ${t("admin.dashboard.accountsTitle")}`}>
        {identity.isPending ? <RowsSkeleton count={3} minHeight={40} trailing={false} /> : null}
        {identity.error ? <AdminErrorNotice error={identity.error} /> : null}
        {identity.data ? (
          <>
            <Figure label={t("admin.dashboard.users")} value={identity.data.users.total} />
            {Object.entries(identity.data.users.byRole).map(([role, count]) => <Figure key={role} label={t("admin.dashboard.usersByRole", { role: roleName(role) })} value={count} />)}
            <Figure label={t("admin.dashboard.organizations")} value={identity.data.organizations.total} />
          </>
        ) : null}
      </FigureGroup>
    </>
  );
}

/** V91 · each service is named by what it serves, not by its container name. */
const SERVICES = [{ key: "celebrations", path: "/celebrations/health" }, { key: "media", path: "/media/health" }] as const;

/** E12 · Live health of lane B's services, the public-projection replay, and links to the observability stack. */
export function OperationsScreen({ onNavigate }: Nav): ReactNode {
  const t = useT();
  const styles = useStyles();
  const client = useApiClient();
  const health = useQuery({
    queryKey: ["admin", "health"],
    queryFn: async () => Promise.all(SERVICES.map(async (service) => {
      try {
        await client.request<{ readonly status: string }>(service.path, { auth: false });
        return { ...service, up: true };
      } catch {
        // An unreachable service is exactly what this screen reports.
        return { ...service, up: false };
      }
    })),
    refetchInterval: 15_000
  });
  const replay = useMutation({ mutationFn: () => celebrationApi(client).replayPublicProjection() });
  const replayOnce = useSingleMutation(replay);
  const [confirm, setConfirm] = useState(false);
  const links = observabilityLinks();
  return (
    <AdminScreen title={t("admin.operations.title")} current="operations" onNavigate={onNavigate}
      actions={<ActionButton label={t("admin.operations.replay")} busy={replay.isPending} onPress={() => setConfirm(true)} testID="replay" />}
      menu={links.length ? <OverflowMenu label={t("admin.dashboard.more")} items={links.map((link) => ({ key: link.key, label: t(`admin.operations.${link.key}`), onPress: () => { void Linking.openURL(link.url); } }))} /> : undefined}>
      <Stack>
      <PageIntro>{t("admin.operations.intro")}</PageIntro>
      <Section title={t("admin.operations.services")}>
        {health.isPending ? <RowsSkeleton count={2} minHeight={40} trailing={false} /> : null}
        {health.data ? (
          <View style={[styles.row, { flexWrap: "nowrap", gap: spacing[4] }]} testID="ops-summary">
            <Illustration name={health.data.every((service) => service.up) ? "success" : "serverError"} tone="auto" size="md" />
            <View style={{ flex: 1, gap: spacing[1] }}>
              <Text accessibilityRole="header" style={styles.subtitle}>{t(health.data.every((service) => service.up) ? "admin.operations.allUpTitle" : "admin.operations.someDownTitle")}</Text>
              <Text style={styles.muted}>{t(health.data.every((service) => service.up) ? "admin.operations.allUpBody" : "admin.operations.someDownBody")}</Text>
            </View>
          </View>
        ) : null}
        <Stagger>{(health.data ?? []).map((service) => <StateRow key={service.key} ok={service.up} text={t("admin.operations.service", { name: t(`admin.operations.serviceNames.${service.key}`), state: service.up ? t("admin.operations.healthy") : t("admin.operations.down") })} />)}</Stagger>
      </Section>
      {replay.data ? <Notice kind="success">{t("admin.operations.replayDone", { count: replay.data.applied })}</Notice> : null}
      <AdminErrorNotice error={replay.error} onRetry={() => replayOnce()} />
      <ConfirmDialog visible={confirm} title={t("admin.operations.replay")} body={t("admin.operations.replayConfirm")} confirmLabel={t("host.common.confirm")} onCancel={() => setConfirm(false)} onConfirm={() => { setConfirm(false); replayOnce(); }} />
      </Stack>
    </AdminScreen>
  );
}

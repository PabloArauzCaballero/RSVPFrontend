import { useState, type ReactNode } from "react";
import { Text, View } from "react-native";
import { PLATFORM_ROLES, USERS_PAGE_SIZE, useAdminOrganizations, useAdminUsers, useGrantRole, useLeadMetrics, type AdminUser, type LeadGrouping, type Organization, type PlatformRole } from "@rsvp/query-hooks/admin";
import { spacing } from "@rsvp/design-tokens";
import { AvatarMark, Chip, Stagger, useColors } from "@rsvp/ui";
import { useApiClient, useT } from "../platform/providers";
import { ActionButton, ChoiceGroup, ConfirmDialog, DateInput, Field, Notice, OverflowMenu, PageIntro, useStyles } from "../host/ui";
import { AdminScreen, adminOnly } from "./admin-screen";
import { AdminErrorNotice, QueryBoundary, useDay, Stack, useRoleName } from "./shared";
import { AdminLeadReportSection } from "./lead-report";
import { useSingleMutation } from "../platform/single-flight";

/** E9 users, E10 organizations, E11 lead metrics (REQ-F14-05). */

type Nav = { readonly onNavigate: (href: string) => void };
const TABLE_ROW = { flexDirection: "row", alignItems: "flex-start", gap: 4, paddingVertical: 6 } as const;
const NAME_CELL = { flex: 1, minWidth: 0 } as const;
const NUMBER_CELL = { width: 56 } as const;
const ISO_DAY = /^\d{4}-\d{2}-\d{2}$/;

const peak = (items: readonly { readonly leads: number }[]): number => Math.max(1, ...items.map((row) => row.leads));
const utcDay = (offsetDays: number): string => new Date(Date.now() + offsetDays * 86_400_000).toISOString().slice(0, 10);

function MetricsScreenContent({ onNavigate }: Nav): ReactNode {
  const t = useT();
  const styles = useStyles();
  const palette = useColors();
  const [groupBy, setGroupBy] = useState<LeadGrouping>("partner");
  const [from, setFrom] = useState(() => utcDay(-30));
  const [to, setTo] = useState(() => utcDay(0));
  const valid = ISO_DAY.test(from) && ISO_DAY.test(to) && from <= to;
  const metrics = useLeadMetrics(useApiClient(), { groupBy, from, to, enabled: valid });
  return (
    <AdminScreen title={t("admin.metrics.title")} current="metrics" onNavigate={onNavigate}>
      <Stack>
      <PageIntro>{t("admin.metrics.intro")}</PageIntro>
      <ChoiceGroup fill label={t("admin.metrics.groupBy")} value={groupBy} onChange={setGroupBy} choices={(["partner", "category"] as const).map((value) => ({ value, label: t(`admin.metrics.groups.${value}`) }))} />
      <View style={styles.row}>
        <View style={{ flexGrow: 1, minWidth: 180 }}><DateInput label={t("admin.metrics.from")} help={t("admin.metrics.dateHelp")} value={from} onChange={setFrom} testID="metrics-from" /></View>
        <View style={{ flexGrow: 1, minWidth: 180 }}><DateInput label={t("admin.metrics.to")} value={to} onChange={setTo} testID="metrics-to" /></View>
      </View>
      {valid ? (
        <QueryBoundary query={metrics} empty={t("admin.metrics.empty")}>
          {(data) => (
            <View style={{ maxWidth: 720, gap: spacing[2] }}>
              <Text accessibilityRole="header" style={styles.subtitle}>{t("admin.metrics.total", { count: data.total })}</Text>
              <View role="table" aria-label={t("admin.metrics.groups." + groupBy)}>
                <View role="row" style={TABLE_ROW}>
                  {(["name", "leads", "quotes", "bookings"] as const).map((column) => <Text key={column} role="columnheader" style={[styles.muted, { fontWeight: "600" }, column === "name" ? NAME_CELL : NUMBER_CELL]}>{t(`admin.metrics.columns.${column}`)}</Text>)}
                </View>
                <Stagger>
                  {data.items.map((row) => (
                    <View key={row.key} role="row" style={[TABLE_ROW, { borderTopWidth: 1, borderTopColor: palette.border, paddingVertical: spacing[3] }]}>
                      <View style={[NAME_CELL, { gap: spacing[2] }]}>
                        <Text role="cell" style={styles.body}>{row.label}</Text>
                        <View aria-hidden style={{ height: 6, borderRadius: 999, backgroundColor: palette.primaryMuted, overflow: "hidden" }}><View style={{ height: 6, borderRadius: 999, width: `${Math.max(row.leads > 0 ? 2 : 0, Math.round((row.leads / peak(data.items)) * 100))}%`, backgroundColor: palette.primary }} /></View>
                      </View>
                      <Text role="cell" style={[styles.body, NUMBER_CELL, { fontVariant: ["tabular-nums"] }]}>{String(row.leads)}</Text>
                      <Text role="cell" style={[styles.body, NUMBER_CELL, { fontVariant: ["tabular-nums"] }]}>{String(row.quotes)}</Text>
                      <Text role="cell" style={[styles.body, NUMBER_CELL, { fontVariant: ["tabular-nums"] }]}>{String(row.bookings)}</Text>
                    </View>
                  ))}
                </Stagger>
              </View>
            </View>
          )}
        </QueryBoundary>
      ) : <Notice kind="error">{t("admin.metrics.invalidRange")}</Notice>}
      <AdminLeadReportSection />
      </Stack>
    </AdminScreen>
  );
}

const MAX_SEARCH = 120;

function UserCard({ user, busy, onGrant }: { readonly user: AdminUser; readonly busy: boolean; readonly onGrant: (role: PlatformRole) => void }): ReactNode {
  const t = useT();
  const day = useDay();
  const styles = useStyles();
  const palette = useColors();
  const roleName = useRoleName();
  return (
    <View style={{ gap: spacing[3], paddingVertical: spacing[4], borderTopWidth: 1, borderTopColor: palette.border }} accessibilityLabel={user.email} testID={`user-${user.id}`}>
      <View style={[styles.row, { flexWrap: "nowrap", alignItems: "flex-start", gap: spacing[3] }]}>
        <View style={{ flexShrink: 0 }}><AvatarMark name={user.email.split("@")[0] ?? user.email} size={40} /></View>
        <View style={{ flex: 1, gap: 2 }}>
          <Text accessibilityRole="header" style={[styles.subtitle, { flexShrink: 1, overflowWrap: "anywhere" } as object]}>{user.email}</Text>
          <View style={[styles.row, { gap: spacing[2] }]}>
            {user.roles.length ? user.roles.map((role) => <Chip key={role} tone="wait">{roleName(role)}</Chip>) : <Text style={styles.muted}>{t("admin.users.noRoles")}</Text>}
            {user.status === "ACTIVE" ? null : <Chip tone="no">{t(`admin.users.statuses.${user.status}`)}</Chip>}
          </View>
          <Text style={styles.muted}>{day(user.createdAt)}</Text>
        </View>
        <OverflowMenu label={t("admin.dashboard.more")} items={PLATFORM_ROLES.filter((role) => !user.roles.includes(role)).map((role) => ({ key: role, label: t("admin.users.grant", { role: roleName(role) }), testID: `grant-${role}-${user.id}`, disabled: busy, onPress: () => onGrant(role) }))} />
      </View>
    </View>
  );
}

function UsersScreenContent({ onNavigate }: Nav): ReactNode {
  const t = useT();
  const styles = useStyles();
  const client = useApiClient();
  const [search, setSearch] = useState("");
  const [applied, setApplied] = useState("");
  const [page, setPage] = useState(0);
  const [tooLong, setTooLong] = useState(false);
  const [asking, setAsking] = useState<{ readonly user: AdminUser; readonly role: PlatformRole } | null>(null);
  const users = useAdminUsers(client, applied, page);
  const grant = useGrantRole(client);
  const grantOnce = useSingleMutation(grant);
  const roleName = useRoleName();
  const pages = Math.max(1, Math.ceil((users.data?.total ?? 0) / USERS_PAGE_SIZE));
  const run = (): void => {
    if (search.trim().length > MAX_SEARCH) return setTooLong(true);
    setTooLong(false); setPage(0); setApplied(search.trim());
  };
  return (
    <AdminScreen title={t("admin.users.title")} current="users" onNavigate={onNavigate}>
      <Stack>
      <PageIntro>{t("admin.users.intro")}</PageIntro>
      <Field label={t("admin.users.search")} help={t("admin.users.searchHelp")} value={search} onChange={setSearch} {...(tooLong ? { error: t("admin.errors.invalid") } : {})} testID="users-search" />
      <ActionButton icon="search" variant="secondary" label={t("admin.users.searchAction")} onPress={run} testID="users-search-go" />
      {grant.isSuccess ? <Notice kind="success">{t("admin.users.granted")}</Notice> : null}
      <AdminErrorNotice error={grant.error} onRetry={() => { if (grant.variables) grantOnce(grant.variables); }} />
      <QueryBoundary query={users} avatar empty={t("admin.users.empty")}>
        {(data) => (
          <>
            <Text style={styles.muted} testID="users-total">{t("admin.users.total", { count: data.total ?? data.items.length })}</Text>
            <Stagger>{data.items.map((user) => <UserCard key={user.id} user={user} busy={grant.isPending && grant.variables?.userId === user.id} onGrant={(role) => { grant.reset(); setAsking({ user, role }); }} />)}</Stagger>
            <View style={styles.row}>
              <ActionButton icon="back" variant="secondary" label={t("admin.users.prev")} disabled={page === 0} onPress={() => setPage((current) => Math.max(0, current - 1))} testID="users-prev" />
              <Text style={styles.body} testID="users-page">{t("admin.users.page", { page: page + 1, pages })}</Text>
              <ActionButton icon="arrow" variant="secondary" label={t("admin.users.next")} disabled={page + 1 >= pages} onPress={() => setPage((current) => current + 1)} testID="users-next" />
            </View>
          </>
        )}
      </QueryBoundary>
      <ConfirmDialog visible={asking !== null} danger title={asking ? t("admin.users.grantTitle", { role: roleName(asking.role), email: asking.user.email }) : ""} body={t("admin.users.grantBody")} confirmLabel={asking ? t("admin.users.grant", { role: roleName(asking.role) }) : ""}
        confirmTestID="grant-confirm" cancelTestID="grant-cancel" onCancel={() => setAsking(null)} onConfirm={() => { if (asking) grantOnce({ userId: asking.user.id, role: asking.role }); setAsking(null); }} />
      </Stack>
    </AdminScreen>
  );
}

/** Organization roles (HOST, PLANNER) in words; a role the contract adds later shows as it comes rather than breaking the card. */
const ORGANIZATION_ROLES: readonly string[] = ["HOST", "PLANNER"];

/**
 * V82 · people are named by their e-mail, never by their id. Identity's admin list carries each member's e-mail, and the owner is always a
 * member (the organization is created with its owner inside and the owner cannot leave), so the owner's e-mail comes from the same list.
 */
function OrganizationCard({ organization }: { readonly organization: Organization }): ReactNode {
  const t = useT();
  const styles = useStyles();
  const palette = useColors();
  // The owner is always a member by contract; if the list ever lacks them, say the data is missing rather than blame the account's e-mail.
  const ownerLine = (userId: string): string => { const owner = organization.members.find((member) => member.userId === userId); return owner ? t("admin.organizations.owner", { email: owner.email || t("admin.organizations.noEmail") }) : t("admin.organizations.ownerMissing"); };
  const roleOf = (role: string | undefined): string => (role && ORGANIZATION_ROLES.includes(role) ? t(`admin.organizations.memberRoles.${role}`) : role ?? "");
  return (
    <View style={{ gap: spacing[2], paddingVertical: spacing[6], borderTopWidth: 1, borderTopColor: palette.border }} accessibilityLabel={organization.name} testID={`organization-${organization.id}`}>
      <Text accessibilityRole="header" style={styles.subtitle}>{organization.name}</Text>
      <Text style={[styles.muted, { overflowWrap: "anywhere" } as object]}>{`${ownerLine(organization.ownerUserId)} · ${t("admin.organizations.members", { count: organization.members.length })}`}</Text>
      {organization.members.map((member) => {
        const email = member.email || t("admin.organizations.noEmail");
        return <Text key={member.userId} style={[styles.body, { overflowWrap: "anywhere" } as object]}>{member.role ? t("admin.organizations.member", { email, role: roleOf(member.role) }) : email}</Text>;
      })}
    </View>
  );
}

/** The platform list (GET /identity/admin/organizations) already holds every organization with its members: there is nothing to look up by id. */
function OrganizationsScreenContent({ onNavigate }: Nav): ReactNode {
  const t = useT();
  const list = useAdminOrganizations(useApiClient());
  return (
    <AdminScreen title={t("admin.organizations.title")} current="organizations" onNavigate={onNavigate}>
      <Stack>
      <PageIntro>{t("admin.organizations.intro")}</PageIntro>
      <QueryBoundary query={list} empty={t("admin.organizations.empty")}>
        {(data) => <Stagger>{data.items.map((organization) => <OrganizationCard key={organization.id} organization={organization} />)}</Stagger>}
      </QueryBoundary>
      </Stack>
    </AdminScreen>
  );
}

export const MetricsScreen = adminOnly(MetricsScreenContent);

export const UsersScreen = adminOnly(UsersScreenContent);

export const OrganizationsScreen = adminOnly(OrganizationsScreenContent);

import { useState, type ReactNode } from "react";
import { Linking, StyleSheet, Text, View } from "react-native";
import { radius, spacing, typography } from "@rsvp/design-tokens";
import type { AppLocale } from "@rsvp/i18n";
import { useHostNotifications, useMe, useMyCelebrations, type Me } from "@rsvp/query-hooks";
import { CheckMark, fonts, useThemedStyles, type Palette } from "@rsvp/ui";
import { useAuth } from "../../auth/auth-context";
import { useConfirmSignOut } from "../../auth/sign-out";
import { appVersion } from "../../platform/app-version";
import { useApiClient, useLocalePreference, useT } from "../../platform/providers";
import { EmailVerificationDialog } from "../email-verification";
import { CELEBRATION_LIST, HOST_ROUTES, hostNav, withCelebration } from "../routes";
import { ThemeChoice } from "../theme-choice";
import { ActionButton, ChoiceGroup, Loading, Notice, Screen } from "../ui";
import { SettingsBlock, SettingsGroup, SettingsRow } from "./rows";

/**
 * M3 · Profile: the last tab of the host's bottom bar (it replaced «Más»). Who you are on top (name, e-mail, whether it is
 * verified, with the way to verify it), then every setting grouped: account, preferences of this app, the open celebration,
 * help and legal; sign-out apart and in red, the version at the foot. Every route that existed keeps working: the rows only
 * link to them, and the celebration rows carry `?c=` like the rest of the workspace.
 */

export { CONTACT_EMAIL } from "../../platform/contact";
import { CONTACT_EMAIL } from "../../platform/contact";

const AVATAR = 56;

const createProfileStyles = (palette: Palette) => StyleSheet.create({
  identity: { flexDirection: "row", alignItems: "center", gap: spacing[4], backgroundColor: palette.surface, borderWidth: 1, borderColor: palette.border, borderRadius: radius.lg, padding: spacing[4] },
  avatar: { width: AVATAR, height: AVATAR, borderRadius: AVATAR / 2, backgroundColor: palette.primaryMuted, alignItems: "center", justifyContent: "center", borderWidth: 1, borderColor: palette.border },
  initial: { color: palette.text, fontSize: 24, lineHeight: 28, fontWeight: "500", fontFamily: fonts.display },
  who: { flex: 1, minWidth: 0, gap: 2 },
  name: { color: palette.text, fontSize: typography.fontSize.xl, lineHeight: typography.lineHeight.xl, fontWeight: "500", letterSpacing: -0.4, fontFamily: fonts.display },
  email: { color: palette.textMuted, fontSize: typography.fontSize.sm, lineHeight: typography.lineHeight.sm, fontFamily: fonts.sans },
  status: { flexDirection: "row", alignItems: "center", gap: spacing[1], marginTop: spacing[1] },
  statusText: { color: palette.text, fontSize: typography.fontSize.sm, fontWeight: "600", fontFamily: fonts.sans },
  statusWarn: { color: palette.warning },
  dot: { width: 8, height: 8, borderRadius: 4, backgroundColor: palette.warning },
  version: { color: palette.textMuted, fontSize: typography.fontSize.sm, textAlign: "center", fontFamily: fonts.sans, paddingVertical: spacing[2] },
  column: { gap: spacing[6], width: "100%", maxWidth: 640 }
});

/** The name to show: given + family name, else the part of the e-mail before the @. */
export function displayName(me: Pick<Me, "email" | "profile"> | undefined): string | null {
  if (!me) return null;
  const full = [me.profile.givenName, me.profile.familyName].filter((part): part is string => Boolean(part?.trim())).join(" ").trim();
  return full || me.email.split("@")[0] || null;
}

function Identity({ me, loading, failed, verified, onVerify }: { readonly me: Me | undefined; readonly loading: boolean; readonly failed: boolean; readonly verified: boolean | null; readonly onVerify: () => void }): ReactNode {
  const s = useThemedStyles(createProfileStyles);
  const t = useT();
  if (loading) return <Loading kind="field" />;
  const name = displayName(me) ?? t("host.profile.nameMissing");
  const initial = (name.trim()[0] ?? "?").toLocaleUpperCase();
  return (
    <View style={{ gap: spacing[3] }}>
      <View style={s.identity} testID="profile-identity" accessibilityLabel={t("host.profile.identityLabel")}>
        <View aria-hidden style={s.avatar}><Text style={s.initial}>{initial}</Text></View>
        <View style={s.who}>
          <Text style={s.name} numberOfLines={2} testID="profile-name">{name}</Text>
          {me ? <Text style={s.email} numberOfLines={1} testID="profile-email">{me.email}</Text> : null}
          {verified === null ? null : verified ? (
            <View style={s.status} testID="profile-verified"><CheckMark size={18} tone="success" ground={false} play={false} /><Text style={s.statusText}>{t("host.profile.verified")}</Text></View>
          ) : (
            <View style={s.status} testID="profile-unverified"><View aria-hidden style={s.dot} /><Text style={[s.statusText, s.statusWarn]}>{t("host.profile.unverified")}</Text></View>
          )}
          {verified === false ? <View style={{ alignSelf: "flex-start", marginTop: spacing[2] }}><ActionButton variant="secondary" icon="check" label={t("host.profile.verify")} onPress={onVerify} testID="profile-verify" /></View> : null}
        </View>
      </View>
      {failed ? <Notice kind="error">{t("host.profile.loadError")}</Notice> : null}
    </View>
  );
}

function LanguageChoice(): ReactNode {
  const t = useT();
  const { locale, setLocale, options } = useLocalePreference();
  return <ChoiceGroup<AppLocale> label={t("host.profile.rows.language")} value={locale} onChange={setLocale} choices={options.map((value) => ({ value, label: t(`language.${value}`), testID: `language-${value}` }))} />;
}

export function ProfileScreen({ celebrationId: chosen, onNavigate }: { readonly celebrationId?: string; readonly onNavigate: (href: string) => void }): ReactNode {
  const t = useT();
  const s = useThemedStyles(createProfileStyles);
  const auth = useAuth();
  const confirmSignOut = useConfirmSignOut();
  const client = useApiClient();
  const me = useMe(client);
  // Like every host screen: with no celebration in the address, a person with exactly one open celebration gets its rows.
  const mine = useMyCelebrations(client, { enabled: !chosen });
  const celebrationId = chosen ?? (mine.data?.items.length === 1 ? mine.data.items[0]?.id : undefined);
  const [verifying, setVerifying] = useState(false);
  const [justVerified, setJustVerified] = useState(false);
  // The API is the source of truth; the token's claim answers while it loads (and when it cannot be read).
  const verified = me.data ? me.data.emailVerified : (auth.state.session?.emailVerified ?? null);
  const scoped = (path: string): string => withCelebration(path, celebrationId);
  // The inbox is not a preference: it gets its own row on top, with what is still unread (same query and cache as the inbox screen).
  const inbox = useHostNotifications(client, celebrationId ?? "");
  const unread = inbox.data?.items.filter((item) => !item.readAt).length ?? 0;
  const { version, build } = appVersion();
  return (
    <Screen title={t("host.profile.title")} intro={t("host.profile.intro")} nav={hostNav(t, celebrationId)} current="profile" onNavigate={onNavigate}>
      <View style={s.column}>
        <Identity me={me.data} loading={me.isPending} failed={me.isError} verified={justVerified ? true : verified} onVerify={() => setVerifying(true)} />
        {justVerified ? <Notice kind="success">{t("host.profile.verifyDone")}</Notice> : null}

        {celebrationId ? (
          <SettingsGroup testID="profile-inbox">
            <SettingsRow icon="archive" label={t("host.profile.rows.inbox")} hint={unread ? t("host.profile.rows.unread", { count: unread }) : undefined} onPress={() => onNavigate(scoped(HOST_ROUTES.notifications))} testID="row-inbox" />
          </SettingsGroup>
        ) : null}

        <SettingsGroup title={t("host.profile.sections.account")} testID="profile-account">
          <SettingsRow icon="profile" label={t("host.profile.rows.details")} hint={t("host.profile.rows.detailsHint")} onPress={() => onNavigate(scoped(HOST_ROUTES.profileDetails))} testID="row-details" />
          <SettingsRow icon="key" label={t("host.profile.rows.password")} hint={t("host.profile.rows.passwordHint")} onPress={() => onNavigate(scoped(HOST_ROUTES.profilePassword))} testID="row-password" />
          <SettingsRow icon="review" label={t("host.profile.rows.devices")} hint={t("host.profile.rows.devicesHint")} onPress={() => onNavigate(scoped(HOST_ROUTES.profileDevices))} testID="row-devices" />
          <SettingsRow icon="people" label={t("host.profile.rows.organizations")} onPress={() => onNavigate(HOST_ROUTES.organizations)} testID="row-organizations" />
          <SettingsRow icon="invitation" label={t("host.profile.rows.invitations")} onPress={() => onNavigate(HOST_ROUTES.invitations)} testID="row-invitations" />
          <SettingsRow kind="link" tone="danger" icon="trash" label={t("host.profile.rows.deleteAccount")} onPress={() => onNavigate(scoped(HOST_ROUTES.profileDelete))} testID="row-delete-account" />
        </SettingsGroup>

        <SettingsGroup title={t("host.profile.sections.preferences")} testID="profile-preferences">
          <SettingsBlock testID="profile-theme"><ThemeChoice /></SettingsBlock>
          <SettingsBlock testID="profile-language"><LanguageChoice /></SettingsBlock>
          {celebrationId ? <SettingsRow icon="alerts" label={t("host.profile.rows.channels")} hint={t("host.profile.rows.channelsHint")} onPress={() => onNavigate(scoped(HOST_ROUTES.preferences))} testID="row-channels" /> : null}
          {celebrationId ? <SettingsRow icon="device" label={t("host.profile.rows.push")} onPress={() => onNavigate(scoped(HOST_ROUTES.push))} testID="row-push" /> : null}
        </SettingsGroup>

        <SettingsGroup title={t("host.profile.sections.celebrations")} testID="profile-celebrations">
          <SettingsRow icon="agenda" label={t("host.profile.rows.celebrations")} onPress={() => onNavigate(CELEBRATION_LIST)} testID="row-celebrations" />
          {celebrationId ? <SettingsRow icon="settings" label={t("host.profile.rows.settings")} hint={t("host.profile.rows.settingsHint")} onPress={() => onNavigate(scoped(HOST_ROUTES.settings))} testID="row-settings" /> : null}
          {celebrationId ? <SettingsRow icon="check" label={t("host.profile.rows.modes")} onPress={() => onNavigate(scoped(HOST_ROUTES.modes))} testID="row-modes" /> : null}
          {celebrationId ? <SettingsRow icon="upload" label={t("host.profile.rows.publish")} onPress={() => onNavigate(scoped(HOST_ROUTES.publish))} testID="row-publish" /> : null}
          {celebrationId ? null : <SettingsRow label={t("host.profile.rows.noCelebration")} testID="row-no-celebration" />}
        </SettingsGroup>

        <SettingsGroup title={t("host.profile.sections.help")} testID="profile-help">
          <SettingsRow label={t("host.profile.rows.terms")} onPress={() => onNavigate("/terminos")} testID="row-terms" />
          <SettingsRow label={t("host.profile.rows.privacy")} onPress={() => onNavigate("/privacidad")} testID="row-privacy" />
          <SettingsRow kind="action" label={t("host.profile.rows.contact")} hint={CONTACT_EMAIL} onPress={() => { void Linking.openURL(`mailto:${CONTACT_EMAIL}`).catch(() => undefined); }} testID="row-contact" />
        </SettingsGroup>

        <SettingsGroup testID="profile-exit">
          <SettingsRow kind="action" tone="danger" icon="logout" label={t("host.profile.signOut")} onPress={() => confirmSignOut()} testID="profile-sign-out" />
        </SettingsGroup>

        {version ? <Text style={s.version} testID="profile-version">{build ? t("host.profile.versionBuild", { version, build }) : t("host.profile.version", { version })}</Text> : null}
      </View>
      <EmailVerificationDialog visible={verifying} onClose={() => setVerifying(false)} onVerified={() => { setVerifying(false); setJustVerified(true); void me.refetch(); }} />
    </Screen>
  );
}

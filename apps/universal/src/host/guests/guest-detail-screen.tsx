import { useEffect, useRef, useState, type ReactNode } from "react";
import { Text, View } from "react-native";
import { spacing } from "@rsvp/design-tokens";
import { Avatar, fonts } from "@rsvp/ui";
import { formatCelebrationDate, type Translate } from "@rsvp/i18n";
import { personalLinkPath } from "@rsvp/auth";
import { ApiError } from "@rsvp/api-client";
import { isEmailVerificationRequired } from "@rsvp/auth";
import { useEmailGate } from "../email-verification";
import { loadFailed, maskSecret, retryTransient, useCelebration, useChangeGuestGroup, useEraseGuest, useGuestDetail, useGuestGroups, useGuestLinkStatus, useGuestList, useIssueGuestToken, useRevokeGuestToken, type Celebration } from "@rsvp/query-hooks";
import { copyText } from "../../platform/clipboard";
import { useApiClient, useLocale, useT } from "../../platform/providers";
import { shareText } from "../../platform/share";
import { siteOrigin } from "../../platform/site-origin";
import { useUnreachable } from "../../offline/offline-context";
import { ConnectionNeeded } from "../connection-needed";
import { CelebrationScreen, type ScreenProps } from "../gate";
import { HOST_ROUTES, withCelebration } from "../routes";
import { ActionButton, Celebrate, FilterSelect, ConfirmDialog, Notice, OverflowMenu, useStyles } from "../ui";
import { FailureNotice, RetryNotice, StatusBadge, BlockSkeleton, useGuestsBack } from "./parts";
import { useSingleFlightGate } from "../../platform/single-flight";
import { GuestPhoneEditor } from "./guest-phone-editor";
import { GuestWhatsappPicker, WhatsappStatusLine, useSendProblemText, type SendProblem } from "./whatsapp-queue";
import type { GuestListItem, HostMessageCase } from "@rsvp/query-hooks";

/**
 * V51 · «Español», not «es-BO»: a guest's language is one of the languages of the site (the import and the form only take those), said by
 * its own name. Anything else stays as it came: Hermes has no Intl.DisplayNames to name it (guard in packages/i18n/test/list.test.ts).
 */
const KNOWN_LANGUAGES: readonly string[] = ["es-BO", "en-US", "pt-BR"];
export function languageName(code: string, t: Translate): string {
  return KNOWN_LANGUAGES.includes(code) ? t(`celebration.language.${code}`) : code;
}

/**
 * C23 · Guest detail and personal link. The secret exists only in this component's state, once, and is never
 * rendered whole: the screen shows `abcd…wxyz`, and the full URL goes to the clipboard or the share sheet (REQ-F16-05/06).
 */

interface Issued { readonly url: string; readonly masked: string; readonly expiresAt: string }

/** State and actions of the guest's link, shared by the link block (copy, share) and the "Más opciones" block (reissue, revoke). */
function useGuestLink(celebration: Celebration | undefined, guestId: string) {
  const t = useT();
  // Decision 15: handing a guest their link needs a verified e-mail only when the server says so (403); the sheet explains it and the action repeats after the code.
  const gate = useEmailGate();
  const client = useApiClient();
  const issue = useIssueGuestToken(client, celebration?.id ?? "");
  const revoke = useRevokeGuestToken(client, celebration?.id ?? "");
  // A11: whether the guest already has a working link. The link itself cannot be shown again (only its hash is stored),
  // so a working link is replaced only after the host confirms that the one already sent will stop working.
  const status = useGuestLinkStatus(client, celebration?.id ?? "", guestId);
  const hasWorkingLink = status.data?.active === true;
  const [issued, setIssued] = useState<Issued | null>(null);
  const [confirm, setConfirm] = useState<"revoke" | "reissue" | null>(null);
  const [message, setMessage] = useState("");
  const flight = useSingleFlightGate();

  const origin = siteOrigin();
  const generate = (rotate: boolean): void => {
    if (!celebration || !flight.begin()) return;
    setMessage("");
    issue.mutate({ guestId, rotate }, {
      onSettled: flight.end,
      onError: (error) => { gate.intercept(error, () => generate(rotate)); },
      // The backend's canonical URL when it sent one; otherwise the same format built here from the configured origin.
      onSuccess: (token) => {
        const slug = celebration?.slug ?? "";
        const url = token.url ?? `${origin}${personalLinkPath(slug, token.token)}`;
        setIssued({ url, masked: `${origin}/c/${slug}/rsvp/${maskSecret(token.token)}`, expiresAt: token.expiresAt });
        // One tap: the link is on the clipboard as soon as it exists. If the platform refuses, "Copiar enlace" is right there.
        void copyText(url).then((copied) => { if (copied) setMessage(t("guests.detail.link.copied")); });
      }
    });
  };
  const copy = async (): Promise<void> => { if (issued) setMessage((await copyText(issued.url)) ? t("guests.detail.link.copied") : t("guests.detail.link.copyFailed")); };
  const share = async (): Promise<void> => {
    if (!issued) return;
    const title = celebration?.content["title"];
    const outcome = await shareText({ title: t("guests.detail.link.shareTitle"), message: `${t("guests.detail.link.shareText", { title: typeof title === "string" ? title : celebration?.slug ?? "" })} ${issued.url}` });
    if (outcome === "unsupported") setMessage((await copyText(issued.url)) ? t("guests.detail.link.copied") : t("guests.detail.link.copyFailed"));
  };
  const confirmed = (): void => {
    const action = confirm;
    setConfirm(null);
    if (action === "reissue") generate(true);
    if (action === "revoke" && flight.begin()) { setMessage(""); revoke.mutate(guestId, { onSuccess: () => { setIssued(null); setMessage(t("guests.detail.link.revoked")); }, onSettled: flight.end }); }
  };
  /** The primary action: a first link is generated at once; replacing a working one always asks first. */
  const start = (): void => { if (hasWorkingLink) setConfirm("reissue"); else generate(false); };
  return { gate, issue, revoke, issued, status, hasWorkingLink, confirm, setConfirm, message, generate, start, copy, share, confirmed, timeZone: celebration?.timeZone ?? "UTC" };
}
type GuestLink = ReturnType<typeof useGuestLink>;

/** The link itself. Its one primary action ("Generar y copiar enlace", then "Copiar enlace") lives in the header; here the link is explained, masked and can be shared. */
function LinkSection({ link, name }: { readonly link: GuestLink; readonly name: string }): ReactNode {
  const styles = useStyles();
  const t = useT();
  const locale = useLocale();
  const { issued, issue, revoke, confirm, message } = link;
  return (
    <View style={[styles.card, { maxWidth: 720 }]}>
      <Text accessibilityRole="header" style={styles.subtitle}>{t("guests.detail.link.title")}</Text>
      <Text style={styles.body}>{t("guests.detail.link.intro")}</Text>
      {issued ? (
        <Celebrate title={t("guests.detail.link.readyTitle", { name })} body={t("guests.detail.link.readyBody")}>
          <Text selectable={false} testID="masked-link" style={[styles.body, { fontFamily: fonts.mono }]}>{t("guests.detail.link.masked", { value: issued.masked })}</Text>
          <Text style={styles.muted}>{t("guests.detail.link.expires", { date: formatCelebrationDate(issued.expiresAt, { locale, timeZone: link.timeZone }) })}</Text>
          <Text style={styles.muted}>{t("guests.detail.link.once")}</Text>
          <View style={styles.row}>
            <ActionButton icon="share" variant="secondary" label={t("guests.detail.link.share")} onPress={() => { void link.share(); }} testID="share-link" />
          </View>
        </Celebrate>
      ) : link.hasWorkingLink && link.status.data?.expiresAt ? (
        <Text style={styles.body} testID="link-active">{t("guests.detail.link.active", { date: formatCelebrationDate(link.status.data.expiresAt, { locale, timeZone: link.timeZone }) })}</Text>
      ) : link.status.isSuccess ? <Text style={styles.muted}>{t("guests.detail.link.none")}</Text>
        : link.status.isError ? <Text style={styles.muted}>{t("guests.detail.link.unknown")}</Text> : null}
      {message ? <Notice kind="success">{message}</Notice> : null}
      <FailureNotice error={isEmailVerificationRequired(issue.error) ? revoke.error : issue.error ?? revoke.error} />
      {link.gate.dialog}
      <ConfirmDialog visible={confirm !== null} danger title={confirm === "reissue" ? t("guests.detail.link.reissueTitle") : t("guests.detail.link.revokeTitle")} body={confirm === "reissue" ? t("guests.detail.link.reissueBody") : t("guests.detail.link.revokeBody")}
        confirmLabel={confirm === "reissue" ? t("guests.detail.link.reissue") : t("guests.detail.link.revoke")} onConfirm={link.confirmed} onCancel={() => link.setConfirm(null)} />
    </View>
  );
}

function GroupSection({ celebrationId, guestId, groupId }: { readonly celebrationId: string; readonly guestId: string; readonly groupId: string | null }): ReactNode {
  const styles = useStyles();
  const t = useT();
  const client = useApiClient();
  const groups = useGuestGroups(client, celebrationId);
  const change = useChangeGuestGroup(client, celebrationId);
  const [current, setCurrent] = useState<string | null>(groupId);
  if (!groups.data || groups.data.items.length === 0) return null;
  return (
    <View style={[styles.card, { maxWidth: 720 }]}>
      <Text style={styles.label}>{t("guests.detail.groupTitle")}</Text>
      <FilterSelect testID="guest-group" label={t("guests.detail.groupTitle")} value={current ?? ""}
        onChange={(value) => { if (change.isPending || value === (current ?? "")) return; change.mutate({ guestId, groupId: value || null }, { onSuccess: () => setCurrent(value || null) }); }}
        options={[{ value: "", label: t("guests.detail.groupNone") }, ...groups.data.items.map((group) => ({ value: group.id, label: group.name, count: group.memberCount }))]} />
      {change.isSuccess ? <Notice kind="success">{t("guests.detail.groupSaved")}</Notice> : null}
      <FailureNotice error={change.error} />
    </View>
  );
}

/** Irreversible removal of a guest and their data (the backend's `erasure`); there is no soft delete, so the dialog says so. Opened from the header menu. */
function useEraseFlow(celebration: Celebration | undefined, guestId: string, onDone: () => void) {
  const client = useApiClient();
  const erase = useEraseGuest(client, celebration?.id ?? "");
  const flight = useSingleFlightGate();
  const [confirm, setConfirm] = useState(false);
  const run = (): void => {
    setConfirm(false);
    if (!celebration || !flight.begin()) return;
    erase.mutate(guestId, { onSuccess: onDone, onSettled: flight.end });
  };
  return { erase, confirm, setConfirm, run };
}
type EraseFlow = ReturnType<typeof useEraseFlow>;

/**
 * W6-1 and W6-6 · «Invitar por WhatsApp» and «Recordar por WhatsApp» from the host's own WhatsApp, with the guest's personal link, and the
 * last chat opened («Abierto en WhatsApp el …», never «Enviado»). W6-8 (guest-rsvp 1.17.0): without a number the reason is said and
 * «Agregar número» opens the phone field; with one, «Cambiar número» does. The result is announced (a success status) and the focus comes
 * back to the button that opened the field, which is then «Cambiar número». READ collaborators see neither (contacts hidden; the server
 * answers 403 anyway, PF-3).
 */
function WhatsappSection({ celebration, guest, row, onPublish }: { readonly celebration: Celebration; readonly guest: { readonly id: string; readonly name: string; readonly phone: string | null; readonly locale: string | null; readonly contactsHidden?: boolean }; readonly row: GuestListItem | undefined; readonly onPublish: () => void }): ReactNode {
  const styles = useStyles();
  const t = useT();
  const [open, setOpen] = useState<HostMessageCase | null>(null);
  const [problem, setProblem] = useState<SendProblem | null>(null);
  const [editing, setEditing] = useState(false);
  const [saved, setSaved] = useState<"added" | "changed" | null>(null);
  const [returnFocus, setReturnFocus] = useState<"add" | "change" | null>(null);
  const phoneButton = useRef<View>(null);
  const problemText = useSendProblemText();
  const answered = row && row.status !== "PENDING";
  // Closing the field puts the focus back on the phone button, once the right one is on screen: after a save the detail with the new number
  // arrives a tick later (React Query notifies observers asynchronously), so «Agregar número» would get the focus and then disappear.
  const hasPhone = Boolean(guest.phone);
  useEffect(() => {
    if (!returnFocus || editing || (returnFocus === "change") !== hasPhone) return;
    setReturnFocus(null);
    phoneButton.current?.focus();
  }, [returnFocus, editing, hasPhone]);
  const close = (outcome: "added" | "changed" | null): void => { setEditing(false); setSaved(outcome); setReturnFocus(outcome || hasPhone ? "change" : "add"); };
  const phoneAction = guest.contactsHidden || editing ? null : (
    <ActionButton buttonRef={phoneButton} icon={guest.phone ? "text" : "plus"} variant="secondary" label={t(guest.phone ? "hostMessages.phone.change" : "hostMessages.phone.add")}
      accessibilityLabel={t(guest.phone ? "hostMessages.phone.changeFor" : "hostMessages.phone.addFor", { name: guest.name })}
      onPress={() => { setSaved(null); setEditing(true); }} testID={guest.phone ? "whatsapp-change-phone" : "whatsapp-add-phone"} />
  );
  return (
    <View style={[styles.card, { maxWidth: 720 }]} testID="guest-whatsapp">
      <Text accessibilityRole="header" style={styles.subtitle}>{t("hostMessages.detail.title")}</Text>
      {guest.contactsHidden ? <Text style={styles.body}>{t("hostMessages.detail.hidden")}</Text>
        : !guest.phone ? (
          <>
            <Text style={styles.body} testID="guest-whatsapp-no-phone">{t("hostMessages.detail.noPhone", { name: guest.name })}</Text>
            {phoneAction ? <View style={styles.row}>{phoneAction}</View> : null}
          </>
        )
        : (
          <>
            <Text style={styles.body}>{t("hostMessages.detail.intro", { name: guest.name })}</Text>
            {answered ? <Text style={styles.muted}>{t("hostMessages.detail.answered", { name: guest.name })}</Text> : null}
            <View style={styles.row}>
              <ActionButton icon="share" variant={answered ? "secondary" : "primary"} label={t("hostMessages.detail.invite")} onPress={() => setOpen("HOST_INVITATION")} testID="whatsapp-invite" />
              {answered ? null : <ActionButton icon="share" variant="secondary" label={t("hostMessages.detail.remind")} onPress={() => setOpen("HOST_REMINDER")} testID="whatsapp-remind" />}
              {phoneAction}
            </View>
          </>
        )}
      {editing ? (
        <GuestPhoneEditor celebrationId={celebration.id} guest={guest} onSaved={(added) => close(added ? "added" : "changed")} onCancel={() => close(null)} />
      ) : null}
      {saved ? <Notice kind="success"><Text style={styles.body} testID="guest-phone-saved">{t(saved === "added" ? "hostMessages.phone.added" : "hostMessages.phone.changed", { name: guest.name })}</Text></Notice> : null}
      <WhatsappStatusLine status={row?.whatsappStatus} timeZone={celebration.timeZone} testID="guest-whatsapp-status" />
      {problem ? (
        <Notice kind="error">
          <Text accessibilityRole="alert" style={styles.body} testID="guest-whatsapp-problem">{problemText(problem)}</Text>
          {problem === "notPublished" ? <ActionButton icon="arrow" variant="secondary" label={t("hostMessages.errors.goPublish")} onPress={onPublish} testID="guest-whatsapp-publish" /> : null}
        </Notice>
      ) : null}
      {open && guest.phone ? <GuestWhatsappPicker celebrationId={celebration.id} guest={{ guestId: guest.id, name: guest.name, locale: guest.locale }} messageCase={open} visible onClose={() => setOpen(null)} onProblem={setProblem} /> : null}
    </View>
  );
}

function DetailBody({ celebration, guestId, guest, link, eraser, onPublish }: { readonly celebration: Celebration; readonly guestId: string; readonly guest: ReturnType<typeof useGuestDetail>; readonly link: GuestLink; readonly eraser: EraseFlow; readonly onPublish: () => void }): ReactNode {
  const styles = useStyles();
  const t = useT();
  const locale = useLocale();
  const client = useApiClient();
  const unreachable = useUnreachable();
  const status = useGuestList(client, celebration.id, { search: guest.data?.name ?? "", limit: 100 });
  if (guest.isPending) return <BlockSkeleton />;
  if (guest.isError && guest.error instanceof ApiError && guest.error.status === 404) {
    return <Notice kind="error">{t("guests.detail.missing")}</Notice>;
  }
  if (loadFailed(guest) && unreachable && retryTransient(0, guest.error)) return <ConnectionNeeded error={guest.error} needs="guest" onRetry={() => { void guest.refetch(); }} />;
  // With the detail on screen a passing failure is told by the frame: a phone half written in it stays.
  if (loadFailed(guest) || !guest.data) return <RetryNotice error={guest.error} onRetry={() => { void guest.refetch(); }} />;
  const data = guest.data;
  const row = status.data?.items.find((item) => item.guestId === guestId);
  return (
    <View style={{ gap: spacing[4] }}>
      <View style={[styles.card, { maxWidth: 720, flexDirection: "row", alignItems: "center", gap: spacing[4] }]}>
        <Avatar name={data.name} size={64} />
        <View style={{ flex: 1, minWidth: 0, gap: spacing[1] }}>
          <Text accessibilityRole="header" aria-level={2} style={[styles.title, { fontSize: 28, lineHeight: 32 }]}>{data.name}</Text>
          {row ? <View style={{ alignSelf: "flex-start" }}><StatusBadge status={row.status} /></View> : null}
          {data.email ? <Text style={styles.body}>{t("guests.detail.email")}: {data.email}</Text> : null}
          {data.phone ? <Text style={styles.body}>{t("guests.detail.phone")}: {data.phone}</Text> : null}
          <Text style={styles.muted}>{t("guests.detail.companions")}: {data.allowedCompanions} · {t("guests.detail.locale")}: {languageName(data.locale, t)}</Text>
          <Text style={styles.muted}>{t("guests.detail.consent", { date: formatCelebrationDate(data.consentGivenAt, { locale, timeZone: celebration.timeZone }) })}</Text>
        </View>
      </View>
      <WhatsappSection celebration={celebration} guest={{ id: data.id, name: data.name, phone: data.phone, locale: data.preferredLocale ?? data.locale, ...(data.contactsHidden ? { contactsHidden: true } : {}) }} row={row} onPublish={onPublish} />
      <LinkSection link={link} name={data.name} />
      <GroupSection celebrationId={celebration.id} guestId={guestId} groupId={data.groupId} />
      <FailureNotice error={eraser.erase.error} onRetry={() => eraser.setConfirm(true)} />
      <ConfirmDialog visible={eraser.confirm} danger title={t("guests.detail.erase.confirmTitle", { name: data.name })} body={t("guests.detail.erase.confirmBody")} confirmLabel={t("guests.detail.erase.confirm")} onConfirm={eraser.run} onCancel={() => eraser.setConfirm(false)} />
    </View>
  );
}

/** The link and the removal are lifted here so the header can carry the one primary action and the "⋯" menu while the body explains the result. One tree for every state: the frame never remounts when the celebration arrives. */
export function GuestDetailScreen(props: ScreenProps & { readonly guestId?: string }): ReactNode {
  const t = useT();
  const client = useApiClient();
  const guestId = props.guestId ?? "";
  const celebration = useCelebration(client, props.celebrationId ?? "").data;
  const guest = useGuestDetail(client, celebration?.id ?? "", guestId);
  const link = useGuestLink(celebration, guestId);
  const eraser = useEraseFlow(celebration, guestId, () => props.onNavigate(withCelebration(HOST_ROUTES.guests, props.celebrationId)));
  const ready = Boolean(guest.data);
  const back = useGuestsBack(props.celebrationId, props.onNavigate);
  const primary = link.issued
    ? <ActionButton icon="copy" label={t("guests.detail.link.copy")} onPress={() => { void link.copy(); }} testID="copy-link" />
    : <ActionButton icon="check" label={t(link.hasWorkingLink ? "guests.detail.link.issueNew" : "guests.detail.link.issue")} busy={link.issue.isPending || link.status.isPending} disabled={link.status.isPending} onPress={link.start} testID="issue-link" />;
  return (
    <CelebrationScreen {...props} back={back} needs="guest" current="guests" art="hostGuestCard" title={t("guests.detail.title")} intro={t("guests.detail.intro")}
      actions={ready ? primary : undefined}
      menu={ready ? (
        <OverflowMenu label={t("guests.more")} testID="guest-more" items={[
          ...(link.issued || link.hasWorkingLink ? [{ key: "reissue", label: t("guests.detail.link.reissue"), onPress: () => link.setConfirm("reissue") }] : []),
          { key: "revoke", label: t("guests.detail.link.revoke"), testID: "revoke-link", destructive: true, disabled: link.revoke.isPending, onPress: () => link.setConfirm("revoke") },
          { key: "erase", label: t("guests.detail.erase.action"), testID: "erase-guest", destructive: true, disabled: eraser.erase.isPending, onPress: () => eraser.setConfirm(true) }
        ]} />
      ) : undefined}>
      {({ celebration: loaded }) => (props.guestId ? <DetailBody celebration={loaded} guestId={guestId} guest={guest} link={link} eraser={eraser} onPublish={() => props.onNavigate(withCelebration(HOST_ROUTES.publish, props.celebrationId))} /> : <Notice kind="error">{t("guests.detail.missing")}</Notice>)}
    </CelebrationScreen>
  );
}

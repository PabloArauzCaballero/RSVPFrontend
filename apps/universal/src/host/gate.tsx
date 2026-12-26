import { createContext, useContext, useEffect, useState, useSyncExternalStore, type ReactNode } from "react";
import { usePathname } from "expo-router";
import { View } from "react-native";
import { spacing } from "@rsvp/design-tokens";
import type { IllustrationName } from "@rsvp/ui";
import { useQueryClient } from "@tanstack/react-query";
import { isSavedCopy, loadFailed, queryKeys, retryTransient, useCelebration, useEventTypes, type Celebration, type TranslatedEventType } from "@rsvp/query-hooks";
import { LoadingContent } from "../platform/loading-content";
import { HOST_LOADING, loadingProfile } from "../platform/loading-profiles";
import { useApiClient, useClaims, useLocale, useT } from "../platform/providers";
import type { SessionClaims } from "../platform/session";
import { ActionButton, EmptyState, ErrorNotice, Notice, Screen, type ScreenBack } from "./ui";
import { CELEBRATION_LIST, HOST_ROUTES, choosesOnArrival, hostNav, routePath, withCelebration, type HostRoute } from "./routes";
import { useActiveCelebration, type ActiveCelebration } from "./active-celebration";
import { CelebrationChooser, CelebrationSwitcher } from "./celebration-switcher";
import { ConnectionNeeded, type ConnectionNeed } from "./connection-needed";
import { useSilentPushRegistration } from "../push/lifecycle";

/** Who may open the host workspace: hosts and planners only (REQ-F13-05). The API re-checks everything. */
const HOST_ROLES: readonly string[] = ["HOST", "PLANNER"];

/**
 * Anonymous visitors and platform admins without a host role do not reach these screens; an ADMIN is not
 * implicitly a host (the admin area is separate). A signed-in identity whose token carries no roles is a
 * plain host, exactly as the Celebration API treats it.
 */
export function canUseHostWorkspace(claims: Pick<SessionClaims, "userId" | "roles">): boolean {
  if (claims.userId === null) return false;
  return !claims.roles.length || claims.roles.some((role) => HOST_ROLES.includes(role));
}


/**
 * The header of a screen (primary action, «⋯» menu, status line) is owned by `Screen`, but the state that decides what it
 * shows (dirty, busy, the chosen origin) lives in the screen's body. The body publishes its parts with
 * `useScreenHeader`; they are held in an external store so publishing never re-renders the frame or loops.
 */
interface HeaderParts { readonly actions: ReactNode; readonly menu: ReactNode; readonly status: ReactNode }
const NO_PARTS: HeaderParts = { actions: null, menu: null, status: null };

class HeaderStore {
  parts: HeaderParts = NO_PARTS;
  private readonly listeners = new Set<() => void>();
  subscribe = (listener: () => void): (() => void) => { this.listeners.add(listener); return () => { this.listeners.delete(listener); }; };
  snapshot = (): HeaderParts => this.parts;
  presence = (): string => `${this.parts.actions ? "a" : "-"}${this.parts.menu ? "m" : "-"}${this.parts.status ? "s" : "-"}`;
  set(parts: HeaderParts): void { this.parts = parts; this.listeners.forEach((listener) => listener()); }
}
const HeaderContext = createContext<HeaderStore | null>(null);

/** Publish the header parts of the screen this component is in; removed again when it unmounts. */
export function useScreenHeader({ actions = null, menu = null, status = null }: { readonly actions?: ReactNode; readonly menu?: ReactNode; readonly status?: ReactNode }): void {
  const store = useContext(HeaderContext);
  useEffect(() => { store?.set({ actions, menu, status }); });
  useEffect(() => () => { store?.set(NO_PARTS); }, [store]);
}

function HeaderOutlet({ store, part }: { readonly store: HeaderStore; readonly part: keyof HeaderParts }): ReactNode {
  const parts = useSyncExternalStore(store.subscribe, store.snapshot, store.snapshot);
  return <>{parts[part]}</>;
}

export interface ScreenProps {
  readonly celebrationId?: string;
  readonly onNavigate: (href: string) => void;
  /**
   * The route's own in-place choice (`useHostRoute().onChooseCelebration`). A route of a destination that asks first («Mi invitación»,
   * «Regalos») passes it, so the celebration chosen on arrival is the one this screen shows and its address keeps.
   */
  readonly onChooseCelebration?: (celebrationId: string) => void;
}

export interface Loaded {
  readonly celebration: Celebration;
  readonly eventType: TranslatedEventType | undefined;
  readonly refetch: () => void;
}

/**
 * AN-3 · the two moments a host screen needs the app's current path live in their own components. `usePathname` changes for EVERY mounted
 * screen on every navigation, so reading it in `CelebrationScreen` drew again, whole, each screen the stack keeps behind the one in front.
 */
function HostLoading({ current }: { readonly current: HostRoute }): ReactNode {
  const profile = loadingProfile(usePathname());
  return <LoadingContent kind={profile?.area === "host" && profile.current === current ? profile.kind : HOST_LOADING[current].kind} />;
}

/**
 * Chosen in place: the person stays in this section. In the frame the choice becomes the active celebration (the route writes it into
 * its address); alone, the same section opens with it. A destination that asks first («Mi invitación», «Regalos») hands its route's own
 * choice: the screen takes it at once. The active celebration (if any) is marked «La que estabas viendo» and listed first.
 */
function ChooseHere({ active, onNavigate, onChooseCelebration }: { readonly active: ActiveCelebration } & Pick<ScreenProps, "onNavigate" | "onChooseCelebration">): ReactNode {
  const pathname = usePathname();
  const choose = (id: string): void => {
    if (!active.scoped) onNavigate(withCelebration(pathname, id));
    else if (onChooseCelebration) onChooseCelebration(id);
    else active.remember(id);
  };
  return <CelebrationChooser choices={active.choices} previous={active.celebrationId} failed={active.failed} onRetry={active.retry} onChoose={choose} onCreate={() => onNavigate(`${HOST_ROUTES.onboarding}/1`)} />;
}

/**
 * Loads the celebration (and its event type) for a host screen and handles every state the
 * screen would otherwise repeat: no celebration chosen, loading, not found, read-only. `editable` screens
 * (content, gallery, translations, templates, settings, modes) are replaced by a notice once archived.
 */
export function CelebrationScreen({ celebrationId, onNavigate, onChooseCelebration, current, title, heading, intro, art, back, manage = true, editable = false, savedCopy = false, needs, actions, menu, children }: ScreenProps & { readonly current: HostRoute; readonly title: string; /** A drill-down screen (a form or a detail under a list): the way back to its parent, above the title. */ readonly back?: ScreenBack; /** Replaces `title` once the celebration has loaded (Inicio shows the celebration's own name). */ readonly heading?: (loaded: Loaded) => string; readonly intro?: string; /** The screen's one small decorative drawing, beside the title (`ScreenArt` of C2; the host scenes are C1's). */ readonly art?: IllustrationName; /** The screen's single primary action (top right of the header; a sticky bar below 768 px). Shown only once the celebration has loaded. */ readonly actions?: ReactNode | ((loaded: Loaded) => ReactNode); /** Secondary actions (`OverflowMenu`), top right next to the primary one. */ readonly menu?: ReactNode | ((loaded: Loaded) => ReactNode); readonly manage?: boolean; readonly editable?: boolean; /** The screen only shows data, so it may open on the phone's copy (trimmed, maybe old). Every other one waits for the server's answer: a form must not start from a copy. */ readonly savedCopy?: boolean; /** What this screen says when it cannot open on a copy, if «changes» is not it. */ readonly needs?: ConnectionNeed; readonly children: (loaded: Loaded) => ReactNode }): ReactNode {
  const t = useT();
  const client = useApiClient();
  const locale = useLocale();
  const claims = useClaims();
  const query = useCelebration(client, celebrationId ?? "", { fromList: savedCopy });
  const types = useEventTypes(client, locale);
  // `dataUpdatedAt` is read so the screen is drawn again when the answer replaces the copy, even if they are equal.
  const queryClient = useQueryClient();
  const onCopy = query.dataUpdatedAt > 0 && isSavedCopy(queryClient, queryKeys.celebration.detail(celebrationId ?? ""));
  // F12: with push already allowed on this phone, each celebration the host opens gets its notices too (no prompt).
  useSilentPushRegistration(client, query.data?.access === "READ" ? undefined : query.data?.id);
  // The host's active celebration (host/active-celebration.tsx). Inside the host frame the route already resolved `celebrationId` from it;
  // a screen rendered alone (no frame) with exactly one open celebration still goes straight to it instead of a dead-end "choose one".
  const active = useActiveCelebration({ whenAlone: !celebrationId });
  const onlyOne = !celebrationId && !active.scoped && !active.resolving ? active.celebrationId : undefined;
  useEffect(() => { if (onlyOne) onNavigate(withCelebration(routePath(current), onlyOne)); }, [onlyOne, current, onNavigate]);
  const nav = hostNav(t, celebrationId);
  const [store] = useState(() => new HeaderStore());
  const slotted = useSyncExternalStore(store.subscribe, store.presence, store.presence);
  const frame = (body: ReactNode, header?: { readonly actions?: ReactNode; readonly menu?: ReactNode; readonly context?: ReactNode }, screenTitle: string = title): ReactNode => {
    const actions = header?.actions ?? (slotted.includes("a") ? <HeaderOutlet store={store} part="actions" /> : null);
    const menu = header?.menu ?? (slotted.includes("m") ? <HeaderOutlet store={store} part="menu" /> : null);
    const status = slotted.includes("s") ? <HeaderOutlet store={store} part="status" /> : null;
    return <Screen title={screenTitle} {...(header?.context ? { context: header.context } : {})} {...(intro ? { intro } : {})} {...(art ? { art } : {})} {...(back ? { back } : {})} nav={nav} current={current} onNavigate={onNavigate} {...(actions ? { actions } : {})} {...(menu ? { menu } : {})} {...(status ? { status } : {})}>{body}</Screen>;
  };
  if (!canUseHostWorkspace(claims)) return frame(<Notice kind="error">{t("host.common.accessDenied")}</Notice>);
  if (!celebrationId && (active.resolving || onlyOne)) return frame(<HostLoading current={current} />);
  if (!celebrationId) return frame(<ChooseHere active={active} onNavigate={onNavigate} {...(onChooseCelebration ? { onChooseCelebration } : {})} />);
  // A re-read keeps the previous failure until it answers: the message stays still, and the skeleton is only for the first load.
  if (query.isPending || (onCopy && !savedCopy && query.isFetching && !query.isError)) return frame(<HostLoading current={current} />);
  if (onCopy && !savedCopy && !loadFailed(query)) return frame(<ConnectionNeeded error={query.error} {...(needs ? { needs } : {})} onRetry={() => { void query.refetch(); }} />);
  // M1: a load that failed for a passing reason (no answer within the deadline, offline, 5xx, 429) offers to try again; before, every
  // host screen stayed on the message with no way out but leaving. A 403/404 is final, so it keeps the message alone.
  // With the celebration on screen a passing failure is told by the frame: replacing the screen would throw away what the person is typing.
  if (loadFailed(query) || !query.data) {
    return frame(
      <View style={{ gap: spacing[2] }}>
        <ErrorNotice error={query.error} />
        {retryTransient(0, query.error) ? <ActionButton icon="refresh" variant="secondary" label={t("host.common.retry")} onPress={() => { void query.refetch(); }} testID="celebration-load-retry" /> : null}
      </View>
    );
  }
  const celebration = query.data;
  if (manage && celebration.access === "READ") return frame(<Notice kind="error">{t("host.common.forbidden")}</Notice>);
  // An archived celebration is read-only for the API (409 CELEBRATION_ARCHIVED): editing screens say so instead of offering buttons that cannot work.
  if (editable && celebration.status === "ARCHIVED") return frame(<EmptyState illustration="invitation" tone="auto" title={t("host.common.archivedTitle")} body={t("host.common.archivedBody")} action={<ActionButton icon="plus" label={t("host.common.chooseCelebration")} onPress={() => onNavigate(CELEBRATION_LIST)} />} />);
  const eventType = types.data?.items.find((type) => type.code === celebration.eventTypeCode);
  const loaded: Loaded = { celebration, eventType, refetch: () => { void query.refetch(); } };
  const resolve = (slot: ReactNode | ((loaded: Loaded) => ReactNode)): ReactNode => (typeof slot === "function" ? slot(loaded) : slot);
  // Which celebration this is, and the way to switch it, in the header of every celebration screen (only with two or more to choose from).
  // Switching opens the same section for the other one: a fresh screen, so no form keeps the previous celebration's data.
  // «Mi invitación» and «Regalos» (and every screen under them) show it as a full-width bar with «Cambiar», not a chip (owner, 2026-12-08).
  const switcher = active.choices.length > 1 ? <CelebrationSwitcher variant={choosesOnArrival(current) ? "bar" : "chip"} current={celebration} choices={active.choices} onChoose={(id) => onNavigate(withCelebration(routePath(current), id))} onSeeAll={() => onNavigate(CELEBRATION_LIST)} /> : null;
  // The celebration's name is not repeated under the title: the side menu and Inicio already say which one this is.
  return frame(<HeaderContext.Provider value={store}>{children(loaded)}</HeaderContext.Provider>, { actions: resolve(actions), menu: resolve(menu), context: switcher }, heading?.(loaded) || title);
}

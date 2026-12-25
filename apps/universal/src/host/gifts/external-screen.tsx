import { useRef, useState, type ReactNode } from "react";
import { Text, View } from "react-native";
import { radius, spacing } from "@rsvp/design-tokens";
import { useColors } from "@rsvp/ui";
import { isGiftRemovedSince, newIdempotencyKey, useAddGift, useGiftCatalog, useGiftList, type Celebration } from "@rsvp/query-hooks";
import { useApiClient, useLocale, useT } from "../../platform/providers";
import { useSingleFlightGate } from "../../platform/single-flight";
import { useDebounced } from "../../platform/use-debounced";
import { CelebrationScreen, useScreenHeader, type ScreenProps } from "../gate";
import { MoreOptions } from "../guests/parts";
import { useUnsavedChangesGuard } from "../leave-guard";
import { HOST_ROUTES, giftDetailPath, withCelebration } from "../routes";
import { ActionButton, Notice, useStyles } from "../ui";
import { GiftErrorNotice } from "./gift-errors";
import { TITLE_MAX, formatBs } from "./money";
import { OwnGiftDetails, OwnGiftName, useOwnGiftFields, useOwnGiftProblem } from "./own-gift-fields";
import { EMPTY_OWN_GIFT, ownGiftInput, ownGiftProblems, type OwnGiftDraft } from "./own-gift";
import { useQuickAdd } from "./use-quick-add";

const SIMILAR = 3;
const SIMILAR_FROM = 3;

/**
 * Partner products like what the host is writing (D-11: still suggested before a gift of their own, and never in the way). It reads the public catalog
 * by itself, says nothing when there is nothing similar or the read fails, and saving never waits for it.
 */
function Similar({ celebration, name, onOpen }: { readonly celebration: Celebration; readonly name: string; readonly onOpen: (giftId: string) => void }): ReactNode {
  const styles = useStyles();
  const palette = useColors();
  const t = useT();
  const locale = useLocale();
  const client = useApiClient();
  const q = useDebounced(name.trim(), 400);
  const catalog = useGiftCatalog(client, { q, limit: SIMILAR, locale }, q.length >= SIMILAR_FROM);
  const list = useGiftList(client, celebration.id);
  const quick = useQuickAdd({ celebrationId: celebration.id, listed: list.data?.items ?? [], listReadAt: list.dataUpdatedAt });
  const products = q.length >= SIMILAR_FROM ? catalog.data?.pages[0]?.items ?? [] : [];
  if (products.length === 0) return null;
  return (
    <View role="region" accessibilityLabel={t("gifts.host.free.own.similar")} testID="own-similar" style={{ gap: spacing[3] }}>
      <View style={{ gap: spacing[1] }}>
        <Text accessibilityRole="header" aria-level={2} style={styles.itemTitle}>{t("gifts.host.free.own.similar")}</Text>
        <Text style={styles.muted}>{t("gifts.host.free.own.similarHelp")}</Text>
      </View>
      {products.map((product) => {
        const state = quick.stateOf(product.listingId);
        const price = formatBs(product.price.amountMinor, locale);
        return (
          <View key={product.listingId} testID={`similar-${product.listingId}`} style={{ flexDirection: "row", flexWrap: "wrap", alignItems: "center", gap: spacing[3], paddingVertical: spacing[2], borderTopWidth: 1, borderTopColor: palette.border, borderRadius: radius.sm }}>
            <View style={{ flex: 1, minWidth: 140, gap: spacing[1] }}>
              <Text style={styles.body} numberOfLines={2}>{product.title}</Text>
              <Text style={styles.muted}>{price}</Text>
              {state.kind === "failed" ? <Text role="alert" accessibilityRole="alert" style={[styles.muted, { color: palette.danger }]}>{state.text}</Text> : null}
            </View>
            {state.kind === "listed"
              ? <ActionButton icon="check" variant="secondary" label={t("gifts.host.free.catalog.listed")} accessibilityLabel={t("gifts.host.free.catalog.openFor", { title: product.title })} onPress={() => onOpen(state.giftId)} />
              : <ActionButton icon={state.kind === "failed" ? "refresh" : "plus"} variant="secondary" busy={state.kind === "adding"} label={t(state.kind === "failed" ? "gifts.host.free.catalog.retry" : "gifts.host.free.catalog.add")} accessibilityLabel={t("gifts.host.free.catalog.addFor", { title: product.title, price })} onPress={() => quick.add(product)} testID={`similar-add-${product.listingId}`} />}
          </View>
        );
      })}
    </View>
  );
}

function OwnGift({ celebration, initialName, onNavigate }: { readonly celebration: Celebration; readonly initialName: string; readonly onNavigate: (href: string) => void }): ReactNode {
  const styles = useStyles();
  const t = useT();
  const client = useApiClient();
  const add = useAddGift(client, celebration.id);
  const flight = useSingleFlightGate();
  /** What the screen opened with: a name brought from the search is not «sin guardar» until the host touches it. */
  const [blank, setBlank] = useState<OwnGiftDraft>(() => ({ ...EMPTY_OWN_GIFT, title: initialName }));
  const [draft, setDraft] = useState<OwnGiftDraft>(blank);
  const { fields, focusFirst } = useOwnGiftFields();
  const [tried, setTried] = useState(false);
  const [photoBusy, setPhotoBusy] = useState(false);
  const [saved, setSaved] = useState<string | null>(null);
  // One key per gift as it was written: a retry of the same one never adds it twice, another gift is another request.
  const key = useRef<{ readonly body: string; readonly key: string } | null>(null);
  const [round, setRound] = useState(0);
  const problems = tried ? ownGiftProblems(draft, celebration.currency) : {};
  const wrong = useOwnGiftProblem(problems, celebration.currency);

  useUnsavedChangesGuard(JSON.stringify(draft) !== JSON.stringify(blank));

  const save = (): void => {
    setTried(true);
    setSaved(null);
    const found = ownGiftProblems(draft, celebration.currency);
    if (Object.keys(found).length > 0) { focusFirst(found); return; }
    if (photoBusy || !flight.begin()) return;
    const input = ownGiftInput(draft, celebration.currency);
    const body = JSON.stringify(input);
    if (key.current?.body !== body) key.current = { body, key: newIdempotencyKey() };
    add.mutate({ input, idempotencyKey: key.current.key }, {
      // A new round remounts the details, so the next gift starts with them folded and without the last photo.
      onSuccess: () => { key.current = null; setSaved(input.title); setBlank(EMPTY_OWN_GIFT); setDraft(EMPTY_OWN_GIFT); setTried(false); setRound((n) => n + 1); },
      // It was added by a try whose answer was lost, and removed since: the next «Guardar» is a new request.
      onError: (error) => { if (isGiftRemovedSince(error)) key.current = null; },
      onSettled: flight.end
    });
  };
  const seeList = (): void => onNavigate(withCelebration(HOST_ROUTES.gifts, celebration.id));

  useScreenHeader({
    actions: <ActionButton icon="check" label={t("gifts.host.free.own.save")} busy={add.isPending} disabled={photoBusy} onPress={save} testID="own-save" />,
    // «Guardar» is always in sight, so what came of it is said beside it: the form may be scrolled anywhere.
    status: wrong ? <Notice kind="error"><Text style={styles.body} testID="own-problem">{wrong}</Text></Notice> : add.error ? <GiftErrorNotice typed creates error={add.error} /> : null
  });
  return (
    <View style={{ gap: spacing[5], maxWidth: 720 }}>
      {saved ? (
        <Notice kind="success">
          <Text style={styles.body} testID="own-saved">{t("gifts.host.free.own.added", { title: saved })} {t("gifts.host.free.own.addedMore")}</Text>
          <ActionButton icon="gifts" variant="secondary" label={t("gifts.host.free.catalog.seeList")} onPress={seeList} testID="see-list" />
        </Notice>
      ) : null}
      <OwnGiftName draft={draft} problems={problems} onChange={(next) => { setDraft(next); add.reset(); }} onSubmit={save} disabled={add.isPending} fields={fields} />
      <MoreOptions key={round} label={t("gifts.host.free.own.more")} testID="own-more">
        <OwnGiftDetails celebration={celebration} draft={draft} problems={problems} onChange={(next) => { setDraft(next); if (add.isError) add.reset(); }} onPhotoBusy={setPhotoBusy} disabled={add.isPending} fields={fields} />
      </MoreOptions>
      {photoBusy ? <Text style={styles.muted}>{t("gifts.host.free.own.photoWait")}</Text> : null}
      {celebration.settings.partnerPriorityEnabled ? <Similar celebration={celebration} name={draft.title} onOpen={(giftId) => onNavigate(withCelebration(giftDetailPath(giftId), celebration.id))} /> : null}
    </View>
  );
}

/** /regalos/externo · «Agregar algo mío» (D-11): the name and «Guardar»; the link, the price, the photo and the rest are optional and folded. */
export function ExternalScreen({ initialName = "", ...props }: ScreenProps & { /** What the host was looking for in the catalog (`?nombre=`), so they do not type it twice. */ readonly initialName?: string | undefined }): ReactNode {
  const t = useT();
  return (
    <CelebrationScreen {...props} back={{ label: t("gifts.host.free.own.backLabel"), accessibilityLabel: t("gifts.host.free.own.back"), onPress: () => props.onNavigate(withCelebration(HOST_ROUTES.giftCatalog, props.celebrationId)) }} current="gifts" editable title={t("gifts.host.free.own.title")}>
      {({ celebration }) => <OwnGift celebration={celebration} initialName={initialName.trim().slice(0, TITLE_MAX)} onNavigate={props.onNavigate} />}
    </CelebrationScreen>
  );
}

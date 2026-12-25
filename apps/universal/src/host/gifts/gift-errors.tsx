import type { ReactNode } from "react";
import { problemCode } from "@rsvp/query-hooks";
import { useT } from "../../platform/providers";
import { CreationInDoubt, creationInDoubt } from "../creation-notice";
import { ErrorNotice, Notice } from "../ui";

/**
 * The gift service answers with a stable problem `code` and an English title. The person reads their own language and what to do next,
 * so the known codes are worded here (es-BO / en-US) and anything else falls back to the shared notice by HTTP status.
 */
const CODE_KEY: Readonly<Record<string, string>> = {
  GIFT_NOT_AVAILABLE: "notAvailable", INVALID_GIFT_TRANSITION: "alreadyAnswered", INVALID_TRANSITION: "alreadyAnswered", RESERVATION_NOT_PENDING: "reservationAnswered",
  IDEMPOTENCY_KEY_REUSED: "requestReused", VALIDATION_FAILED: "validation", INVALID_EXTERNAL_URL: "invalidUrl", INVALID_MONEY: "invalidMoney", INVALID_TITLE: "invalidTitle",
  INVALID_CURRENCY: "invalidCurrency", GIFT_NOT_FOUND: "giftGone", GIFT_LIST_NOT_FOUND: "listMissing", RESERVATION_NOT_FOUND: "reservationGone", RESERVATION_NOT_ACTIVE: "reservationNotActive", HOST_REQUIRED: "forbidden",
  // 1.14.0 (R1): a CATALOGED listing that is a SERVICE cannot be a gift.
  GIFT_LISTING_NOT_PRODUCT: "notProduct",
  // 1.20.0 (R7): taking an unavailable gift off the list.
  GIFT_NOT_REMOVABLE: "notRemovable", GIFT_HAS_RESERVATIONS: "hasReservations"
};

export function GiftErrorNotice({ error, onReload, typed = false, creates = false }: { /** The form adds a gift: after a lost answer it may be on the list already. */ readonly creates?: boolean; /** The failed action was a form with something written in it. */ readonly typed?: boolean; readonly error: unknown; readonly onReload?: () => void }): ReactNode {
  const t = useT();
  const key = CODE_KEY[problemCode(error) ?? ""];
  if (!error) return null;
  const doubt = creates ? creationInDoubt(error) : null;
  if (doubt) return <CreationInDoubt error={error} state={doubt} createdIn="gifts" />;
  if (key) return <Notice kind="error">{t(`gifts.host.errors.codes.${key}`)}</Notice>;
  return <ErrorNotice error={error} typed={typed} {...(onReload ? { onReload } : {})} />;
}

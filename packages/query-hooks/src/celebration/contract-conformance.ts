import type { CelebrationComponents, TemplateMediaComponents } from "@rsvp/contracts";
import type {
  AccessLevel, ApprovalMode, AuditEntry, Celebration, CelebrationSettings, CelebrationStatus, Collaborator, CreateCelebrationInput,
  LocalDateTime, MediaAsset, PublicPageStatus, PublishCheck, Template, TemplateInput, TranslatedEventType, UploadIntent
} from "./types.js";

/**
 * Compile-time conformance of the hand-written domain types with the generated contract
 * (REQ-F04-01). Nothing here runs: if the backend contract renames or drops a field, or changes
 * an enum, `tsc` fails here. Remaining gaps are listed as exceptions, not hidden.
 */
type C = CelebrationComponents["schemas"];
type T = TemplateMediaComponents["schemas"];

type Equal<A, B> = (<X>() => X extends A ? 1 : 2) extends (<X>() => X extends B ? 1 : 2) ? true : false;
type Expect<V extends true> = V;
/** Every field the UI reads must exist in the contract schema. */
type FieldsExist<Hand, Contract, Except extends PropertyKey = never> = Exclude<keyof Hand, keyof Contract | Except> extends never ? true : Exclude<keyof Hand, keyof Contract | Except>;

/**
 * Exception (L3/L7): `TranslationStatus`, `AutoTranslatedLocale` and `CelebrationAutoTranslations` are hand-written from Celebration
 * 1.15.0 (BE #207) while the lock stays on the deployed contract, which does not have them yet. This is a tripwire, not a waiver: the
 * day the lock brings any of these schemas, `NotInContractYet` fails and the checks below (`PendingL3Checks`) replace it.
 */
type PendingL3 = "TranslationStatus" | "AutoTranslatedLocale" | "CelebrationAutoTranslations";
type NotInContractYet = [Extract<keyof C, PendingL3>] extends [never] ? true : Extract<keyof C, PendingL3>;
/*
 * What replaces the tripwire once the lock has 1.15.0:
 *   Expect<Equal<TranslationStatus, C["TranslationStatus"]>>,
 *   Expect<FieldsExist<AutoTranslatedLocale, C["AutoTranslatedLocale"]>>,
 *   Expect<FieldsExist<CelebrationAutoTranslations, C["CelebrationAutoTranslations"]>>
 */

export type ContractChecks = [
  Expect<Equal<CelebrationStatus, C["Celebration"]["status"]>>,
  Expect<Equal<ApprovalMode, C["CelebrationSettings"]["giftReservationMode"]>>,
  Expect<Equal<AccessLevel, NonNullable<C["Celebration"]["access"]>>>,
  Expect<Equal<Collaborator["role"], C["Collaborator"]["role"]>>,
  Expect<FieldsExist<Celebration, C["Celebration"]>>,
  Expect<FieldsExist<CelebrationSettings, C["CelebrationSettings"]>>,
  Expect<FieldsExist<LocalDateTime, C["LocalDateTime"]>>,
  Expect<FieldsExist<CreateCelebrationInput, C["CreateCelebration"]>>,
  Expect<FieldsExist<PublishCheck, C["PublishCheck"]>>,
  Expect<FieldsExist<PublicPageStatus, C["PublicPageStatus"]>>,
  Expect<Equal<PublicPageStatus["state"], C["PublicPageStatus"]["state"]>>,
  Expect<FieldsExist<AuditEntry, C["AuditEntry"]>>,
  Expect<FieldsExist<TranslatedEventType, C["TranslatedEventType"]>>,
  Expect<FieldsExist<Template, T["Template"]>>,
  Expect<FieldsExist<TemplateInput, T["TemplateInput"]>>,
  Expect<FieldsExist<UploadIntent, T["UploadIntent"]>>,
  Expect<Equal<MediaAsset["status"], NonNullable<T["MediaAsset"]["status"]>>>,
  Expect<FieldsExist<MediaAsset, T["MediaAsset"]>>,
  Expect<NotInContractYet>
];

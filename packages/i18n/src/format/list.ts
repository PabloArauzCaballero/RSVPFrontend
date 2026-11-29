/**
 * «a, b y c». Hermes (the engine of iOS and Android) has no `Intl.ListFormat`, and `new undefined()` takes the whole screen
 * down, so the app must never construct it directly. The fallback covers our two languages, with «e» before an «i» sound.
 */
export function joinList(items: readonly string[], locale: string): string {
  const ListFormat = (Intl as { ListFormat?: new (locale: string, options: object) => { format(list: readonly string[]): string } }).ListFormat;
  if (typeof ListFormat === "function") return new ListFormat(locale, { style: "long", type: "conjunction" }).format(items);
  if (items.length < 2) return items[0] ?? "";
  const last = items[items.length - 1]!;
  const head = items.slice(0, -1);
  if (locale.toLowerCase().startsWith("es")) return `${head.join(", ")} ${/^h?[ií](?![aeouáéó])/i.test(last) ? "e" : "y"} ${last}`;
  return `${head.join(", ")}${head.length > 1 ? "," : ""} and ${last}`;
}

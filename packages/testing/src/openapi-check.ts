import fixture from "./fixtures/invitation-email.openapi.json" with { type: "json" };

/**
 * A small OpenAPI 3.1 checker (types, enums, required, additionalProperties, bounds, patterns, uuid/date-time, $ref) for the vendored operations of
 * the real guest-rsvp contract. It exists so that the client and the contract mock are held to the PUBLISHED shapes instead of to each other.
 */
type Schema = Record<string, unknown>;
export const invitationEmailSpec = fixture as unknown as { info: { version: string }; paths: Record<string, Record<string, { requestBody?: { content: Record<string, { schema: Schema }> }; responses: Record<string, Schema> }>>; components: { schemas: Record<string, Schema>; responses: Record<string, Schema> } };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const resolve = (schema: Schema): Schema => {
  const ref = schema["$ref"];
  if (typeof ref !== "string") return schema;
  const name = ref.split("/").pop() ?? "";
  const found = invitationEmailSpec.components.schemas[name];
  if (!found) throw new Error(`unresolved ${ref}`);
  return found;
};

/** Returns the list of violations of `value` against `schema` (empty = valid). */
export function violations(schema: Schema, value: unknown, at = "$"): string[] {
  const s = resolve(schema);
  const out: string[] = [];
  const types = ([] as unknown[]).concat(s["type"] ?? []) as string[];
  const kind = value === null ? "null" : Array.isArray(value) ? "array" : Number.isInteger(value) ? "integer" : typeof value;
  if (types.length && !types.includes(kind) && !(kind === "integer" && types.includes("number"))) return [`${at}: expected ${types.join("|")}, got ${kind}`];
  if (Array.isArray(s["enum"]) && !s["enum"].includes(value)) out.push(`${at}: ${String(value)} not in enum`);
  if (typeof value === "string") {
    if (typeof s["minLength"] === "number" && value.length < s["minLength"]) out.push(`${at}: shorter than ${s["minLength"]}`);
    if (typeof s["maxLength"] === "number" && value.length > s["maxLength"]) out.push(`${at}: longer than ${s["maxLength"]}`);
    if (typeof s["pattern"] === "string" && !new RegExp(s["pattern"]).test(value)) out.push(`${at}: does not match ${s["pattern"]}`);
    if (s["format"] === "uuid" && !UUID.test(value)) out.push(`${at}: not a uuid`);
    if (s["format"] === "date-time" && Number.isNaN(Date.parse(value))) out.push(`${at}: not a date-time`);
  }
  if (typeof value === "number") {
    if (typeof s["minimum"] === "number" && value < s["minimum"]) out.push(`${at}: below ${s["minimum"]}`);
    if (typeof s["maximum"] === "number" && value > s["maximum"]) out.push(`${at}: above ${s["maximum"]}`);
  }
  if (Array.isArray(value)) {
    if (typeof s["minItems"] === "number" && value.length < s["minItems"]) out.push(`${at}: fewer than ${s["minItems"]} items`);
    if (typeof s["maxItems"] === "number" && value.length > s["maxItems"]) out.push(`${at}: more than ${s["maxItems"]} items`);
    if (s["uniqueItems"] === true && new Set(value).size !== value.length) out.push(`${at}: items not unique`);
    if (s["items"]) value.forEach((item, index) => out.push(...violations(s["items"] as Schema, item, `${at}[${index}]`)));
  }
  if (kind === "object") {
    const record = value as Record<string, unknown>;
    const props = (s["properties"] ?? {}) as Record<string, Schema>;
    for (const key of (s["required"] ?? []) as string[]) if (!(key in record)) out.push(`${at}.${key}: required`);
    for (const [key, item] of Object.entries(record)) {
      if (props[key]) out.push(...violations(props[key], item, `${at}.${key}`));
      else if (s["additionalProperties"] === false) out.push(`${at}.${key}: not allowed`);
    }
  }
  return out;
}

/** The request schema and the schema of one response of an operation, by path (without the gateway prefix) and method. */
export function operation(path: string, method: "get" | "post") {
  const op = invitationEmailSpec.paths[path]?.[method];
  if (!op) throw new Error(`${method.toUpperCase()} ${path} is not in the published contract`);
  const answer = (status: number): Schema | undefined => (op.responses[String(status)]?.["content"] as Record<string, { schema: Schema }> | undefined)?.["application/json"]?.schema;
  return { request: op.requestBody?.content["application/json"]?.schema, response: answer, statuses: Object.keys(op.responses).map(Number) };
}

/**
 * The three invitation e-mail operations (and what they reference) cut out of a FULL guest-rsvp OpenAPI document: how the vendored fixture is made and how
 * the contract test detects that it fell behind the published spec.
 */
export function extractInvitationEmailSpec(full: { openapi: string; info: { version: string }; paths: Record<string, unknown>; components: Record<string, Record<string, unknown>> }, source: string): unknown {
  const prefix = "/celebrations/{celebrationId}/invitations/email/";
  const paths = Object.fromEntries(["preview", "send", "status"].map((name) => [prefix + name, full.paths[prefix + name]]));
  const comp: Record<string, Record<string, unknown>> = { schemas: {}, parameters: {}, responses: {} };
  const add = (kind: string, name: string): void => {
    if (comp[kind]?.[name] !== undefined) return;
    const found = full.components[kind]?.[name];
    comp[kind]![name] = found;
    for (const match of JSON.stringify(found).matchAll(/#\/components\/(\w+)\/(\w+)/g)) add(match[1] as string, match[2] as string);
  };
  for (const match of JSON.stringify(paths).matchAll(/#\/components\/(\w+)\/(\w+)/g)) add(match[1]!, match[2]!);
  const sortKeys = (value: unknown): unknown => (Array.isArray(value) ? value.map(sortKeys) : value && typeof value === "object" ? Object.fromEntries(Object.keys(value).sort().map((key) => [key, sortKeys((value as Record<string, unknown>)[key])])) : value);
  return sortKeys({ openapi: full.openapi, info: { title: "guest-rsvp (invitation e-mail operations only)", version: full.info.version, "x-source": source }, paths, components: comp });
}

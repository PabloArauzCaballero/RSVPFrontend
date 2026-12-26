import { describe, expect, it } from "vitest";
import { ApiError } from "@rsvp/api-client";
import { isHttpUrl, isOtherCurrency, MAX_MINOR, parseMinor, TITLE_MAX } from "../src/host/gifts/money";
import { isReserveRetryable, MESSAGE_MAX, NAME_MAX, reserveFailureKind, reserveFieldErrors } from "@rsvp/query-hooks";

const failure = (status: number, code?: string): ApiError => new ApiError(status, "corr", code ? { type: "t", title: "x", status, code } : undefined);

describe("host money and external gift limits", () => {
  it("parses decimals and rejects negatives, floats with 3 decimals and text", () => {
    expect(parseMinor("0,01")).toBe(1);
    expect(parseMinor("150.5")).toBe(15050);
    // The way the app itself writes an amount, in either language: three digits after a mark are thousands.
    for (const [text, minor] of [["1.500", 150_000], ["1,500", 150_000], ["1.500,50", 150_050], ["1,500.5", 150_050], ["Bs 1.215", 121_500], ["Bs150", 15_000], ["Bs. 12.345.678,90", 1_234_567_890]] as const) expect(parseMinor(text), text).toBe(minor);
    for (const bad of ["", "-5", "abc", "1e3", "0.123", "1.2345", "12.34.56", "1.500,500", "1,5,0", "1500 Bs x"]) expect(parseMinor(bad)).toBeNull();
  });
  it("takes the mark of its own currency only: an amount in another one is told, never read as this one", () => {
    for (const [text, currency, minor] of [["Bs 1.500,50", "BOB", 150_050], ["BOB 20", "BOB", 2_000], ["US$ 100", "USD", 10_000], ["usd 1,500.50", "USD", 150_050], ["$ 20", "USD", 2_000], ["$us 100", "USD", 10_000], ["$US. 1.500,50", "USD", 150_050], ["MX$100", "MXN", 10_000], ["mx$ 1,500.50", "MXN", 150_050], ["$ 20", "MXN", 2_000], ["€20", "EUR", 2_000], ["R$ 20", "BRL", 2_000], ["S/. 20", "PEN", 2_000]] as const) {
      expect(parseMinor(text, currency), text).toBe(minor);
      expect(isOtherCurrency(text, currency), text).toBe(false);
    }
    for (const [text, currency] of [["US$ 100", "BOB"], ["USD 100", "BOB"], ["$ 100", "BOB"], ["$us 100", "BOB"], ["$us100", "MXN"], ["MX$ 100", "BOB"], ["MX$100", "USD"], ["€ 100", "BOB"], ["Bs 460", "USD"], ["Bs. 460", "USD"], ["BOB460", "USD"], ["US$ 5", "ARS"], ["R$ 5", "USD"]] as const) {
      expect(parseMinor(text, currency), text).toBeNull();
      expect(isOtherCurrency(text, currency), text).toBe(true);
    }
    for (const text of ["mucho", "", "150", "-5", "abc 5", ".5"]) expect(isOtherCurrency(text, "BOB"), text).toBe(false);
    for (const text of ["abc 5", ".5", "Bs", "Bs -5"]) expect(parseMinor(text), text).toBeNull();
  });
  it("accepts the maximum and rejects one unit above it", () => {
    expect(parseMinor("99999999.99")).toBe(MAX_MINOR);
    expect(parseMinor("100000000")).toBeNull();
    expect(parseMinor("9007199254740993")).toBeNull();
  });
  it("keeps the contract title and url limits", () => {
    expect(TITLE_MAX).toBe(200);
    expect(isHttpUrl("https://a.example/x")).toBe(true);
    expect(isHttpUrl("ftp://a.example")).toBe(false);
    expect(isHttpUrl(`https://a.example/${"x".repeat(2048)}`)).toBe(false);
  });
});

describe("guest reservation rules", () => {
  it("flags only values over 120 / 500 characters (trimmed)", () => {
    expect(NAME_MAX).toBe(120); expect(MESSAGE_MAX).toBe(500);
    expect(reserveFieldErrors({ name: "", message: "" })).toEqual({});
    expect(reserveFieldErrors({ name: "n".repeat(120), message: "m".repeat(500) })).toEqual({});
    expect(reserveFieldErrors({ name: ` ${"n".repeat(120)} `, message: "" })).toEqual({});
    expect(reserveFieldErrors({ name: "n".repeat(121), message: "m".repeat(501) })).toEqual({ name: "tooLong", message: "tooLong" });
  });
  it("maps every failure to one actionable kind", () => {
    expect(reserveFailureKind(failure(409, "GIFT_NOT_AVAILABLE"))).toBe("taken");
    expect(reserveFailureKind(failure(422, "RESERVATION_LIMIT_REACHED"))).toBe("limit");
    expect(reserveFailureKind(failure(422, "VALIDATION"))).toBe("validation");
    expect(reserveFailureKind(failure(401))).toBe("expired");
    expect(reserveFailureKind(failure(403))).toBe("forbidden");
    expect(reserveFailureKind(failure(404))).toBe("notFound");
    expect(reserveFailureKind(failure(429))).toBe("busy");
    expect(reserveFailureKind(failure(503))).toBe("generic");
    expect(reserveFailureKind(new TypeError("Failed to fetch"))).toBe("offline");
  });
  it("offers a retry only where the same tap can succeed", () => {
    expect(["busy", "offline", "generic"].every((kind) => isReserveRetryable(kind as never))).toBe(true);
    expect(["taken", "limit", "expired", "forbidden", "notFound", "validation"].some((kind) => isReserveRetryable(kind as never))).toBe(false);
  });
});

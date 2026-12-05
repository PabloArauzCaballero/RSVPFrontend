import { forwardRef, type ComponentProps, type ElementRef } from "react";
import { screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import * as ReactNative from "react-native";
import { SummaryScreen } from "../src/host/guests/summary-screen";
import { baseHandlers, CELEBRATION, fakeClient, renderApp } from "./support";

/**
 * V17 on iOS/Android: VoiceOver and TalkBack read `accessibilityHint` of the element that has focus, so the hint has to be on each card (a hint on the list,
 * which is not an accessible element, is never read). The screen still renders with react-native-web, which drops `accessibilityHint` from the DOM: here
 * `Pressable` is wrapped to show the prop it was given, so the test checks what the native component receives. Nothing runs on a device; the iPhone check
 * is in the PR's steps.
 */
vi.mock("react-native", async (original) => {
  const actual = await original<typeof ReactNative>();
  type Props = ComponentProps<typeof actual.Pressable>;
  const Pressable = forwardRef<ElementRef<typeof actual.Pressable>, Props>(function HintPressable(props, ref) {
    const hint = (props as { accessibilityHint?: string }).accessibilityHint;
    return <actual.Pressable ref={ref} {...props} {...(hint ? { dataSet: { nativeHint: hint } } : {})} />;
  });
  return { ...actual, Pressable };
});

const IN_COCHABAMBA = { ...CELEBRATION, status: "PUBLISHED" as const, publishedAt: "2026-10-18T00:00:00Z", content: { ...CELEBRATION.content, locations: { main: { address: "Av. América 123, Cochabamba, Bolivia" } } } };
const SUMMARY = { celebrationId: "c-1", total: 3, confirmed: 1, declined: 0, pending: 2, companions: 0, openCompanionRequests: 0, freshness: { pendingEvents: 0 } };
const CATEGORIES = { items: [{ code: "VENUE", slug: "salones", name: "Salones", order: 1, count: 3 }, { code: "PHOTOGRAPHY", slug: "fotografia", name: "Fotografía", order: 2, count: 1 }] };
const CARD = { listingId: "22222222-2222-4222-8222-222222222222", providerSlug: "foto-andina", providerName: "Foto Andina", name: "Cobertura", category: "PHOTOGRAPHY", city: "Cochabamba", department: "Cochabamba", verified: true, sponsored: true, imageUrl: "https://media.test/foto.webp" };

describe("V17 · native: the swipe hint is on every card", () => {
  const os = ReactNative.Platform.OS;
  beforeEach(() => { ReactNative.Platform.OS = "ios"; });
  afterEach(() => { ReactNative.Platform.OS = os; });

  it("each category card and each «Destacados» card gets accessibilityHint «Desliza para ver más»", async () => {
    const { client } = fakeClient({
      ...baseHandlers(IN_COCHABAMBA),
      "GET /guests/celebrations/c-1/guest-summary": () => SUMMARY,
      "GET /providers/categories": () => CATEGORIES,
      "GET /providers": () => ({ items: [CARD], total: 1, page: 1, pageSize: 12 })
    });
    renderApp(<SummaryScreen celebrationId="c-1" onNavigate={vi.fn()} />, client);
    const featured = await screen.findByTestId("home-featured-row");
    const categories = screen.getByTestId("home-providers-row");
    const cards = [...within(categories).getAllByRole("button"), ...within(featured).getAllByRole("button")];
    expect(cards).toHaveLength(3);
    for (const card of cards) expect(card.getAttribute("data-native-hint")).toBe("Desliza para ver más");
    // The rows themselves carry no hint (it would not be read on a device, and it would be read twice on the web).
    expect(categories.getAttribute("data-native-hint")).toBeNull();
    expect(featured.getAttribute("data-native-hint")).toBeNull();
  });
});

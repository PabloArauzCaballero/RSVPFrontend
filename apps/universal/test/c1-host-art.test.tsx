import { cleanup, screen, waitFor } from "@testing-library/react";
import type { ReactNode } from "react";
import { tones } from "@rsvp/design-tokens";
import { LIBRARY, caseVariables, renderMessage, whatsappLink } from "@rsvp/forms/whatsapp";
import { createContractMock, type ContractMock } from "@rsvp/testing/contract-mock";
import { ILLUSTRATION_GROUPS, ILLUSTRATION_NAMES, ILLUSTRATION_PASTEL, type IllustrationName } from "@rsvp/ui";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { GiftsScreen } from "../src/host/gifts/gifts-screen";
import { GuestDetailScreen } from "../src/host/guests/guest-detail-screen";
import { GuestListScreen } from "../src/host/guests/guest-list-screen";
import { HostMessagesScreen } from "../src/host/guests/messages-screen";
import { SummaryScreen } from "../src/host/guests/summary-screen";
import { ProfileScreen } from "../src/host/profile/profile-screen";
import { HostProvidersScreen } from "../src/host/providers/providers-screen";
import { PublishScreen } from "../src/host/publish-checklist";
import { SettingsScreen } from "../src/host/settings-screen";
import { resetSecureStore } from "./stubs/expo-secure-store";
import { baseHandlers, CELEBRATION, contractClient, fakeClient, renderApp } from "./support";

/**
 * C1 · «dibujitos» del anfitrión (pedido de Pablo del 7-12). Cada pantalla del anfitrión lleva UNA escena junto a su título (el `ScreenArt` único de C2): decorativa
 * (oculta a lectores de pantalla y sin foco), nunca amarilla, y se aparta cuando la pantalla muestra cualquier otra ilustración (estado vacío, error), que ya trae la suya.
 */
const NOW = new Date("2026-12-04T12:00:00Z");
const navigate = vi.fn();

const ENGINE = { library: LIBRARY, variables: caseVariables as never, render: renderMessage as never, link: whatsappLink };

function world(setup?: (mock: ContractMock) => void, whatsapp = false) {
  const mock = createContractMock({ now: () => NOW, ...(whatsapp ? { whatsapp: ENGINE } : {}) });
  setup?.(mock);
  const { client } = contractClient(mock);
  return { mock, client, id: mock.celebrationId };
}

/** The header drawing: present once, inside the decorative wrapper, and the only drawing on the screen. */
async function expectScreenArt(name: IllustrationName): Promise<void> {
  const wrapper = await screen.findByTestId("screen-art");
  const svg = wrapper.querySelector(`svg[data-illustration="${name}"]`);
  expect(svg).not.toBeNull();
  expect(wrapper.getAttribute("aria-hidden")).toBe("true");
  expect(svg?.getAttribute("aria-hidden")).toBe("true");
  expect(wrapper.querySelector("[tabindex], a, button, [role=button]")).toBeNull();
  expect(wrapper.getAttribute("tabindex")).toBeNull();
  expect(screen.getAllByTestId("screen-art")).toHaveLength(1);
  await waitFor(() => expect(document.querySelectorAll("svg[data-illustration]")).toHaveLength(1));
}

beforeEach(() => { navigate.mockClear(); resetSecureStore(); vi.useFakeTimers({ toFake: ["Date"] }); vi.setSystemTime(NOW); });
afterEach(() => { cleanup(); vi.useRealTimers(); });

describe("C1 · una escena por pantalla del anfitrión", () => {
  const withGuests = (mock: ContractMock): void => { mock.addGuest({ name: "Ana Pérez", status: "CONFIRMED" }); mock.addGuest({ name: "Beto Ramos" }); };
  const cases: readonly (readonly [string, IllustrationName, (id: string, mock: ContractMock) => ReactNode])[] = [
    ["Inicio", "hostHome", (id) => <SummaryScreen celebrationId={id} onNavigate={navigate} />],
    ["Lista de invitados", "hostGuests", (id) => <GuestListScreen celebrationId={id} onNavigate={navigate} />],
    ["Detalle del invitado", "hostGuestCard", (id, mock) => <GuestDetailScreen celebrationId={id} guestId={[...mock.state.guests.keys()][0] ?? ""} onNavigate={navigate} />],
    ["Regalos", "hostGifts", (id) => <GiftsScreen celebrationId={id} onNavigate={navigate} />],
    ["Publicar", "hostChecklist", (id) => <PublishScreen celebrationId={id} onNavigate={navigate} />],
    ["Configuración", "hostSettings", (id) => <SettingsScreen celebrationId={id} onNavigate={navigate} />],
    ["Perfil", "hostAccount", (id) => <ProfileScreen celebrationId={id} onNavigate={navigate} />]
  ];

  it.each(cases)("%s muestra %s, decorativa y sola", async (_label, name, ui) => {
    const { mock, client, id } = world(withGuests);
    renderApp(ui(id, mock), client);
    await expectScreenArt(name);
  });

  it("Mis mensajes: con plantillas propias la escena va arriba; sin ninguna, el estado vacío la usa y la de arriba se aparta", async () => {
    const own = (mock: ContractMock): void => { mock.state.whatsapp.templates.set("00000000-0000-4000-8000-000000003001", { id: "00000000-0000-4000-8000-000000003001", case: "HOST_INVITATION", name: "Mía", texts: { "es-BO": "Hola {nombre}" }, version: 1, createdAt: NOW.toISOString(), updatedAt: NOW.toISOString() }); };
    const withOwn = world(own, true);
    renderApp(<HostMessagesScreen celebrationId={withOwn.id} onNavigate={navigate} />, withOwn.client);
    await screen.findByTestId("own-00000000-0000-4000-8000-000000003001-edit");
    await expectScreenArt("hostMessages");
    cleanup();
    const none = world(undefined, true);
    renderApp(<HostMessagesScreen celebrationId={none.id} onNavigate={navigate} />, none.client);
    await waitFor(() => expect(screen.queryByTestId("screen-art")).toBeNull());
    // The empty «own templates» block draws the same messages scene (it used to borrow the guest list's table).
    expect(document.querySelector('svg[data-illustration="hostMessages"]')).not.toBeNull();
    expect(document.querySelectorAll("svg[data-illustration]")).toHaveLength(1);
  });

  it("Proveedores para mi evento muestra hostVendors con catálogo y la cede al estado vacío sin él", async () => {
    const card = { listingId: "22222222-2222-4222-8222-222222222222", providerId: "11111111-1111-4111-8111-111111111111", providerSlug: "foto-andina", providerName: "Foto Andina", name: "Cobertura completa", category: "PHOTOGRAPHY", city: "La Paz", department: "La Paz", verified: true, sponsored: false, summary: "Fotos y video", priceFrom: { amountMinor: 350_000, currency: "BOB" }, imageUrl: null };
    const catalogue = (items: readonly unknown[]) => fakeClient({
      ...baseHandlers(CELEBRATION),
      "GET /providers/categories": () => ({ items: [{ code: "PHOTOGRAPHY", slug: "fotografia", name: "Fotografía", order: 1, count: items.length }] }),
      "GET /providers": () => ({ items, total: items.length, page: 1, pageSize: 12 })
    }).client;
    renderApp(<HostProvidersScreen celebrationId="c-1" onNavigate={navigate} />, catalogue([card]));
    await screen.findByText("Foto Andina");
    await expectScreenArt("hostVendors");
    cleanup();
    renderApp(<HostProvidersScreen celebrationId="c-1" onNavigate={navigate} />, catalogue([]));
    await screen.findByTestId("host-providers-empty");
    await waitFor(() => expect(screen.queryByTestId("screen-art")).toBeNull());
    expect(document.querySelectorAll("svg[data-illustration]")).toHaveLength(1);
  });

  it("lista vacía: el estado vacío trae su dibujo (en el azul del grupo del anfitrión, nunca amarillo) y la escena de arriba se aparta", async () => {
    const { client, id } = world();
    renderApp(<GuestListScreen celebrationId={id} onNavigate={navigate} />, client);
    await waitFor(() => expect(document.querySelector('svg[data-illustration="guestsEmpty"]')).not.toBeNull());
    expect(screen.queryByTestId("screen-art")).toBeNull();
    // The empty state's own drawing keeps one pastel piece, the host group's blue (never yellow).
    const soft = document.querySelector('svg[data-illustration="guestsEmpty"] path[stroke-width="1.25"]');
    expect(soft?.getAttribute("fill")).toBe(tones.light.blue.bg);
    expect(document.querySelectorAll("svg[data-illustration]")).toHaveLength(1);
  });
});

describe("C1 · ninguna escena es amarilla", () => {
  it("ningún grupo de dibujos tiene el pastel amarillo (el del anfitrión es azul)", () => {
    expect(Object.values(ILLUSTRATION_PASTEL)).not.toContain("yellow");
    expect(ILLUSTRATION_PASTEL.host).toBe("blue");
  });

  it.each(ILLUSTRATION_NAMES)("%s usa un pastel de DOne que no es el amarillo", (name) => {
    expect(ILLUSTRATION_PASTEL[ILLUSTRATION_GROUPS[name]]).not.toBe("yellow");
  });
});

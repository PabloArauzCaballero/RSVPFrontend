/** One line icon set for the whole product: 24-unit box, 1.75 stroke, round caps and joins, no fills. Data only (like `logo.ts`), so the app (`NavIcon` in `@rsvp/ui`), the public site and the invitation renderer (`@rsvp/celebration-theme`) draw the same shapes. Keys are the destination keys of the host, provider and admin menus plus the action icons of buttons. */
export type NavShape =
  | { readonly t: 'path'; readonly d: string }
  | { readonly t: 'circle'; readonly cx: number; readonly cy: number; readonly r: number }
  | { readonly t: 'rect'; readonly x: number; readonly y: number; readonly w: number; readonly h: number; readonly rx: number };

const home: readonly NavShape[] = [{ t: 'path', d: 'M4 11 L12 4 L20 11 V19 A1 1 0 0 1 19 20 H15 V14 H9 V20 H5 A1 1 0 0 1 4 19 Z' }];
const people: readonly NavShape[] = [
  { t: 'circle', cx: 9, cy: 8, r: 3 }, { t: 'path', d: 'M3.5 19.5 C3.5 16 6 14 9 14 C12 14 14.5 16 14.5 19.5' },
  { t: 'circle', cx: 17, cy: 9, r: 2.4 }, { t: 'path', d: 'M16.5 14 C19.3 14 20.8 15.8 20.8 18.5' }
];
const gift: readonly NavShape[] = [
  { t: 'rect', x: 3.5, y: 8, w: 17, h: 4, rx: 1 }, { t: 'path', d: 'M5 12 V19 A1 1 0 0 0 6 20 H18 A1 1 0 0 0 19 19 V12' }, { t: 'path', d: 'M12 8 V20' },
  { t: 'path', d: 'M12 8 C10 8 8 7.2 8 5.8 C8 4.6 9.2 4.2 10.2 4.8 C11.2 5.4 12 8 12 8 C12 8 12.8 5.4 13.8 4.8 C14.8 4.2 16 4.6 16 5.8 C16 7.2 14 8 12 8' }
];
const envelope: readonly NavShape[] = [{ t: 'rect', x: 3, y: 5.5, w: 18, h: 13, rx: 2 }, { t: 'path', d: 'M3.5 7.5 L12 13.5 L20.5 7.5' }];
const bell: readonly NavShape[] = [{ t: 'path', d: 'M6 17 V11 A6 6 0 0 1 18 11 V17 L19.5 18.5 H4.5 Z' }, { t: 'path', d: 'M10 21 H14' }];
const sliders: readonly NavShape[] = [
  { t: 'path', d: 'M4 7 H8 M14 7 H20' }, { t: 'circle', cx: 11, cy: 7, r: 2.2 },
  { t: 'path', d: 'M4 12 H14 M19 12 H20' }, { t: 'circle', cx: 16.5, cy: 12, r: 2.2 },
  { t: 'path', d: 'M4 17 H6 M12 17 H20' }, { t: 'circle', cx: 9, cy: 17, r: 2.2 }
];
const tag: readonly NavShape[] = [{ t: 'path', d: 'M4 12.5 V5 A1 1 0 0 1 5 4 H12.5 L20 11.5 L12.5 19 Z' }, { t: 'circle', cx: 8.5, cy: 8.5, r: 1.3 }];
const calendar: readonly NavShape[] = [{ t: 'rect', x: 4, y: 5.5, w: 16, h: 14.5, rx: 2 }, { t: 'path', d: 'M4 10 H20 M8.5 3.5 V7.5 M15.5 3.5 V7.5' }];
const user: readonly NavShape[] = [{ t: 'circle', cx: 12, cy: 8.5, r: 3.5 }, { t: 'path', d: 'M5 20 C5 16 8 14 12 14 C16 14 19 16 19 20' }];
const shield: readonly NavShape[] = [{ t: 'path', d: 'M12 3.5 L19 6 V11.5 C19 15.6 16 18.8 12 20.5 C8 18.8 5 15.6 5 11.5 V6 Z' }, { t: 'path', d: 'M9 12 L11.2 14.2 L15.2 10' }];
const grid: readonly NavShape[] = [
  { t: 'rect', x: 4, y: 4, w: 7, h: 7, rx: 1.5 }, { t: 'rect', x: 13, y: 4, w: 7, h: 7, rx: 1.5 },
  { t: 'rect', x: 4, y: 13, w: 7, h: 7, rx: 1.5 }, { t: 'rect', x: 13, y: 13, w: 7, h: 7, rx: 1.5 }
];

const key: readonly NavShape[] = [{ t: 'circle', cx: 8, cy: 15, r: 3.5 }, { t: 'path', d: 'M10.5 12.5 L19 4 M15.5 7.5 L18 10 M17.5 5.5 L20 8' }];
const device: readonly NavShape[] = [{ t: 'rect', x: 7, y: 3.5, w: 10, h: 17, rx: 2 }, { t: 'path', d: 'M11 17.5 H13' }];
/** A computer (a trusted browser in the device list, E7). */
const laptop: readonly NavShape[] = [{ t: 'rect', x: 4.5, y: 5, w: 15, h: 10.5, rx: 1.5 }, { t: 'path', d: 'M2.5 19 H21.5' }];
/** Show / hide a password (E9): an open eye, and the same eye struck through. */
const eyeOutline = 'M2.5 12 C4.8 7.6 8.2 5.5 12 5.5 C15.8 5.5 19.2 7.6 21.5 12 C19.2 16.4 15.8 18.5 12 18.5 C8.2 18.5 4.8 16.4 2.5 12 Z';
const eye: readonly NavShape[] = [{ t: 'path', d: eyeOutline }, { t: 'circle', cx: 12, cy: 12, r: 3 }];
const eyeOff: readonly NavShape[] = [{ t: 'path', d: eyeOutline }, { t: 'circle', cx: 12, cy: 12, r: 3 }, { t: 'path', d: 'M4 4 L20 20' }];

const more: readonly NavShape[] = [{ t: 'circle', cx: 5.5, cy: 12, r: 1.4 }, { t: 'circle', cx: 12, cy: 12, r: 1.4 }, { t: 'circle', cx: 18.5, cy: 12, r: 1.4 }];

const plus: readonly NavShape[] = [{ t: 'path', d: 'M12 5 V19 M5 12 H19' }];
const check: readonly NavShape[] = [{ t: 'path', d: 'M5 12.5 L10 17.5 L19 7' }];
const close: readonly NavShape[] = [{ t: 'path', d: 'M6 6 L18 18 M18 6 L6 18' }];
const trash: readonly NavShape[] = [{ t: 'path', d: 'M4.5 7 H19.5 M9.5 7 V4.5 H14.5 V7' }, { t: 'path', d: 'M6.5 7 L7.5 19 A1 1 0 0 0 8.5 20 H15.5 A1 1 0 0 0 16.5 19 L17.5 7' }];
const arrow: readonly NavShape[] = [{ t: 'path', d: 'M5 12 H19 M13 6 L19 12 L13 18' }];
const back: readonly NavShape[] = [{ t: 'path', d: 'M19 12 H5 M11 6 L5 12 L11 18' }];
const refresh: readonly NavShape[] = [{ t: 'path', d: 'M19.5 12 A7.5 7.5 0 1 1 17 6.4' }, { t: 'path', d: 'M19 3.5 V7.5 H15' }];
const copy: readonly NavShape[] = [{ t: 'rect', x: 8.5, y: 8.5, w: 11, h: 11, rx: 2 }, { t: 'path', d: 'M15.5 8.5 V6.5 A2 2 0 0 0 13.5 4.5 H6.5 A2 2 0 0 0 4.5 6.5 V13.5 A2 2 0 0 0 6.5 15.5 H8.5' }];
const brush: readonly NavShape[] = [{ t: 'path', d: 'M18.5 4.5 L10.5 12.5 M10.5 12.5 C8 12 6 13.5 6 16 C6 18 5 19 4.5 19.5 C8 20.5 11.5 19 12 16.5 Z' }, { t: 'path', d: 'M17 6 L18.5 4.5 A1.4 1.4 0 0 1 20.5 6.5 L19 8' }];
const archive: readonly NavShape[] = [{ t: 'rect', x: 4, y: 4.5, w: 16, h: 4.5, rx: 1 }, { t: 'path', d: 'M5.5 9 V18 A1.5 1.5 0 0 0 7 19.5 H17 A1.5 1.5 0 0 0 18.5 18 V9 M10 13 H14' }];
const logout: readonly NavShape[] = [{ t: 'path', d: 'M10 4.5 H6.5 A2 2 0 0 0 4.5 6.5 V17.5 A2 2 0 0 0 6.5 19.5 H10' }, { t: 'path', d: 'M10 12 H20 M16 8 L20 12 L16 16' }];
const moon: readonly NavShape[] = [{ t: 'path', d: 'M19.5 14.5 A8 8 0 1 1 9.5 4.5 A6.5 6.5 0 0 0 19.5 14.5 Z' }];
const search: readonly NavShape[] = [{ t: 'circle', cx: 11, cy: 11, r: 6.5 }, { t: 'path', d: 'M16 16 L20 20' }];
const share: readonly NavShape[] = [{ t: 'path', d: 'M12 15 V4.5 M8 8.5 L12 4.5 L16 8.5' }, { t: 'path', d: 'M5 13 V18 A1.5 1.5 0 0 0 6.5 19.5 H17.5 A1.5 1.5 0 0 0 19 18 V13' }];
const upload: readonly NavShape[] = [{ t: 'path', d: 'M12 16 V5 M8 9 L12 5 L16 9 M5 19.5 H19' }];
const pin: readonly NavShape[] = [{ t: 'path', d: 'M12 21 C8 16.5 5.5 13.6 5.5 10 A6.5 6.5 0 0 1 18.5 10 C18.5 13.6 16 16.5 12 21 Z' }, { t: 'circle', cx: 12, cy: 10, r: 2.3 }];
const clock: readonly NavShape[] = [{ t: 'circle', cx: 12, cy: 12, r: 8.5 }, { t: 'path', d: 'M12 7.5 V12 H16' }];
const source: readonly NavShape[] = [{ t: 'circle', cx: 6, cy: 6, r: 2 }, { t: 'circle', cx: 6, cy: 18, r: 2 }, { t: 'circle', cx: 18, cy: 8, r: 2 }, { t: 'path', d: 'M6 8 V16 M18 10 C18 15 14 18 8 18' }];

/** Editor of the invitation (native): its tools, history and the order of its sections. Its back uses the shared `back`, like every screen. */
const text: readonly NavShape[] = [{ t: 'path', d: 'M5.5 7 V5 H18.5 V7 M12 5 V19 M9 19 H15' }];
const rows: readonly NavShape[] = [{ t: 'rect', x: 4, y: 4.5, w: 16, h: 6, rx: 1.5 }, { t: 'rect', x: 4, y: 13.5, w: 16, h: 6, rx: 1.5 }];
const undo: readonly NavShape[] = [{ t: 'path', d: 'M9 13.5 L4.5 9 L9 4.5' }, { t: 'path', d: 'M4.5 9 H14.5 A5 5 0 0 1 14.5 19 H11' }];
const redo: readonly NavShape[] = [{ t: 'path', d: 'M15 13.5 L19.5 9 L15 4.5' }, { t: 'path', d: 'M19.5 9 H9.5 A5 5 0 0 0 9.5 19 H13' }];
const chevronUp: readonly NavShape[] = [{ t: 'path', d: 'M6 15 L12 9 L18 15' }];
const chevronDown: readonly NavShape[] = [{ t: 'path', d: 'M6 9 L12 15 L18 9' }];
/** To either end of a list: the arrow meets the edge. */
const toTop: readonly NavShape[] = [{ t: 'path', d: 'M5 4.5 H19 M12 20 V9 M7 14 L12 9 L17 14' }];
const toBottom: readonly NavShape[] = [{ t: 'path', d: 'M5 19.5 H19 M12 4 V15 M7 10 L12 15 L17 10' }];
/** P1 · «Eventos de mis clientes»: the organizer's work for others (not the envelope of «Mi invitación»). */
const briefcase: readonly NavShape[] = [{ t: 'rect', x: 3.5, y: 7.5, w: 17, h: 12, rx: 2 }, { t: 'path', d: 'M9 7.5 V5.5 A1 1 0 0 1 10 4.5 H14 A1 1 0 0 1 15 5.5 V7.5 M3.5 12.5 H20.5' }];
/** U1 · «Mi ficha»: the provider's business page (a shop front: awning and door), apart from the person of «Perfil». */
const store: readonly NavShape[] = [{ t: 'path', d: 'M4 9.5 V19.5 H20 V9.5 M3.5 9.5 L5 4.5 H19 L20.5 9.5 Z' }, { t: 'path', d: 'M10 19.5 V14.5 H14 V19.5' }];
const lock: readonly NavShape[] = [{ t: 'rect', x: 5.5, y: 10.5, w: 13, h: 9.5, rx: 2 }, { t: 'path', d: 'M8.5 10.5 V8 A3.5 3.5 0 0 1 15.5 8 V10.5' }];

export const NAV_ICONS: Readonly<Record<string, readonly NavShape[]>> = {
  home, guests: people, gifts: gift, invitation: envelope, alerts: bell, settings: sliders,
  laptop, eye, eyeOff,
  overview: home, offers: tag, agenda: calendar, clients: people, profile: user, clientEvents: briefcase, business: store,
  text, rows, undo, redo, chevronUp, chevronDown, toTop, toBottom, lock,
  review: shield, catalog: grid, people, operation: sliders, more,
  plus, check, close, trash, arrow, back, refresh, copy, archive, brush, logout, moon, search, share, upload, pin, clock, source, key, device
};
export const NAV_ICON_STROKE = 1.75;

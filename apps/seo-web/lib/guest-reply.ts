/**
 * V-E (decision 4) · The reply a shared invitation offers, in one place for the public page and for every preview of it, so «Tu
 * invitación» in the editor shows the same buttons the guest sees («Busca tu enlace personal» in the dock and in the reply block).
 *
 * The page is shared and server-rendered, so it never knows the visitor's personal link: the reply always goes to `/c/{slug}/rsvp`
 * (the help, which also registers them when the celebration is open) and is adaptive, so `RsvpCredentialIsland` can flip it to
 * «Confirmar asistencia» on the public page when the tab holds the guest's credential. A preview has no credential and stays on
 * «Busca tu enlace personal», which is what a guest opening the shared link sees. The token is never put in the markup.
 */
export function guestReplyLinks(slug: string): { readonly rsvpHelpHref: string; readonly rsvpAdaptive: true } {
  return { rsvpHelpHref: `/c/${slug}/rsvp`, rsvpAdaptive: true };
}

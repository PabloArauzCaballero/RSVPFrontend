// Port exacto de RSVPBackend `packages/platform-whatsapp/src/library.ts` @ 15bffa1e (plan WhatsApp 04-12, W1-4). El BE es la fuente de verdad:
// no se cambia una regla aquí sin que el BE la cambie primero y suba `parity.vN.json`. `parity.test.ts` exige el mismo resultado byte a byte.
import { MESSAGE_CASES, type MessageCase, type MessageLocale, type MessageRole } from './cases.js';

/**
 * DOne's template library (plan WhatsApp 04-12 §2.2, W1-2). Two or three templates per case, in es-BO, en-US and pt-BR.
 *
 * Approved by Pablo on 2026-12-05 with the reviewer's adjustments (decision P-3, issue FE #296, comment 7432572562): en-US «at {lugar}»,
 * pt-BR without a fixed (masculine) «obrigado», and pt-BR «em {ciudad}, {fecha}» instead of «em {fecha} em {ciudad}». They are not
 * legal texts and promise nothing. Version 1 is the approved text: none of these texts was published before the approval.
 *
 * Rules (checked by test/library.test.mjs, and by every service that serves the library):
 *   - the id is stable and never changes: `done.<case in lower case, `_` → `.`>.<style>`, for example `done.host.invitation.cordial`;
 *   - changing a text raises `version` and leaves the previous one in this file's history; a sender stores `done:<id>` and always gets the
 *     current version, and the response says which version was used;
 *   - every text uses only its case's variables and has at most TEMPLATE_MAX_CHARS characters;
 *   - exactly one template per case is the `default` («la de DOne»).
 * The default of PROVIDER_INBOUND_PRODUCT is the text R5 always used (es-BO and en-US unchanged), plus its pt-BR version.
 */

export type LocalizedText = Readonly<Record<MessageLocale, string>>;

export interface LibraryTemplate {
  readonly id: string;
  readonly version: number;
  readonly case: MessageCase;
  readonly default: boolean;
  readonly name: LocalizedText;
  readonly text: LocalizedText;
}

const entry = (messageCase: MessageCase, style: string, isDefault: boolean, name: LocalizedText, text: LocalizedText): LibraryTemplate => ({
  id: libraryId(messageCase, style), version: 1, case: messageCase, default: isDefault, name, text,
});

/** `done.provider.inbound.product.regalo`: the stable id of a library template. */
export function libraryId(messageCase: MessageCase, style: string): string {
  return `done.${messageCase.toLowerCase().replaceAll('_', '.')}.${style}`;
}

export const LIBRARY: readonly LibraryTemplate[] = Object.freeze([
  // PROVIDER_INBOUND_PRODUCT: a guest or a host writes to a provider about a product (R5, through /r).
  entry('PROVIDER_INBOUND_PRODUCT', 'regalo', true,
    { 'es-BO': 'Regalo con detalle', 'en-US': 'Gift with details', 'pt-BR': 'Presente com detalhes' },
    {
      'es-BO': 'Hola {proveedor}, vengo de DOne. Quiero regalar {producto} ({version}) × {cantidad}, precio {precio}, para {celebracion} el {fecha} en {ciudad}. {entrega}',
      'en-US': 'Hi {proveedor}, I come from DOne. I would like to give {producto} ({version}) × {cantidad}, price {precio}, for {celebracion} on {fecha} in {ciudad}. {entrega}',
      'pt-BR': 'Olá {proveedor}, venho do DOne. Quero presentear {producto} ({version}) × {cantidad}, preço {precio}, para {celebracion} em {ciudad}, {fecha}. {entrega}',
    }),
  entry('PROVIDER_INBOUND_PRODUCT', 'consulta', false,
    { 'es-BO': 'Consultar disponibilidad', 'en-US': 'Ask about availability', 'pt-BR': 'Consultar disponibilidade' },
    {
      'es-BO': 'Hola {proveedor}, vi {producto} ({version}) en DOne. ¿Lo tienes disponible para el {fecha} en {ciudad}? Me interesan {cantidad}.',
      'en-US': 'Hi {proveedor}, I saw {producto} ({version}) on DOne. Is it available on {fecha} in {ciudad}? I would like {cantidad}.',
      'pt-BR': 'Olá {proveedor}, vi {producto} ({version}) no DOne. Está disponível para {fecha} em {ciudad}? Quero {cantidad}.',
    }),
  entry('PROVIDER_INBOUND_PRODUCT', 'breve', false,
    { 'es-BO': 'Breve', 'en-US': 'Short', 'pt-BR': 'Curta' },
    {
      'es-BO': 'Hola {proveedor}, quiero {producto} ({version}) × {cantidad} para {celebracion}. ¿Me confirmas precio y entrega?',
      'en-US': 'Hi {proveedor}, I would like {producto} ({version}) × {cantidad} for {celebracion}. Can you confirm price and delivery?',
      'pt-BR': 'Olá {proveedor}, quero {producto} ({version}) × {cantidad} para {celebracion}. Pode confirmar preço e entrega?',
    }),

  // PROVIDER_INBOUND_SERVICE: a client writes to a provider about a service.
  entry('PROVIDER_INBOUND_SERVICE', 'consulta', true,
    { 'es-BO': 'Consultar disponibilidad', 'en-US': 'Ask about availability', 'pt-BR': 'Consultar disponibilidade' },
    {
      'es-BO': 'Hola {proveedor}, vi {servicio} en DOne. Quisiera saber si está disponible para {celebracion} el {fecha} en {ciudad}.',
      'en-US': 'Hi {proveedor}, I saw {servicio} on DOne. I would like to know if it is available for {celebracion} on {fecha} in {ciudad}.',
      'pt-BR': 'Olá {proveedor}, vi {servicio} no DOne. Gostaria de saber se está disponível para {celebracion} em {ciudad}, {fecha}.',
    }),
  entry('PROVIDER_INBOUND_SERVICE', 'cotizacion', false,
    { 'es-BO': 'Pedir cotización', 'en-US': 'Ask for a quote', 'pt-BR': 'Pedir orçamento' },
    {
      'es-BO': 'Hola {proveedor}, me interesa {servicio} (precio {precio}) para el {fecha} en {ciudad}. ¿Me envías una cotización?',
      'en-US': 'Hi {proveedor}, I am interested in {servicio} (price {precio}) on {fecha} in {ciudad}. Could you send me a quote?',
      'pt-BR': 'Olá {proveedor}, tenho interesse em {servicio} (preço {precio}) em {ciudad}, {fecha}. Pode me enviar um orçamento?',
    }),

  // PROVIDER_INBOUND_GENERAL: a client writes to a provider from the card or the microsite, without a specific offer.
  entry('PROVIDER_INBOUND_GENERAL', 'saludo', true,
    { 'es-BO': 'Pedir información', 'en-US': 'Ask for information', 'pt-BR': 'Pedir informações' },
    {
      'es-BO': 'Hola {proveedor}, te encontré en DOne y quisiera más información para {celebracion} el {fecha} en {ciudad}.',
      'en-US': 'Hi {proveedor}, I found you on DOne and would like more information for {celebracion} on {fecha} in {ciudad}.',
      'pt-BR': 'Olá {proveedor}, encontrei você no DOne e gostaria de mais informações para {celebracion} em {ciudad}, {fecha}.',
    }),
  entry('PROVIDER_INBOUND_GENERAL', 'disponibilidad', false,
    { 'es-BO': 'Consultar una fecha', 'en-US': 'Ask about a date', 'pt-BR': 'Consultar uma data' },
    {
      'es-BO': 'Hola {proveedor}, ¿tienes disponibilidad el {fecha} en {ciudad}? Te encontré en DOne.',
      'en-US': 'Hi {proveedor}, are you available on {fecha} in {ciudad}? I found you on DOne.',
      'pt-BR': 'Olá {proveedor}, você tem disponibilidade em {ciudad}, {fecha}? Encontrei você no DOne.',
    }),

  // PROVIDER_REPLY_QUOTE: the provider answers a quote request.
  entry('PROVIDER_REPLY_QUOTE', 'basica', true,
    { 'es-BO': 'Responder la cotización', 'en-US': 'Answer the quote', 'pt-BR': 'Responder o orçamento' },
    {
      'es-BO': 'Hola {cliente}, soy {proveedor}. Recibí tu pedido de cotización ({oferta}) para el {fecha} en {ciudad}. Te cuento los detalles por aquí.',
      'en-US': 'Hi {cliente}, this is {proveedor}. I received your quote request ({oferta}) for {fecha} in {ciudad}. Here are the details.',
      'pt-BR': 'Olá {cliente}, aqui é {proveedor}. Recebi seu pedido de orçamento ({oferta}) para {fecha} em {ciudad}. Seguem os detalhes por aqui.',
    }),
  entry('PROVIDER_REPLY_QUOTE', 'propuesta', false,
    { 'es-BO': 'Enviar propuesta', 'en-US': 'Send a proposal', 'pt-BR': 'Enviar proposta' },
    {
      'es-BO': 'Hola {cliente}, gracias por escribir a {proveedor} desde DOne. Te comparto la propuesta ({oferta}) y el precio para el {fecha}.',
      'en-US': 'Hi {cliente}, thank you for contacting {proveedor} through DOne. Here is the proposal ({oferta}) and the price for {fecha}.',
      'pt-BR': 'Olá {cliente}, aqui é {proveedor}. Agradeço o seu contato pelo DOne. Segue a proposta ({oferta}) e o preço para {fecha}.',
    }),

  // PROVIDER_REPLY_AVAILABILITY: the provider tells a client whether the date is available.
  entry('PROVIDER_REPLY_AVAILABILITY', 'confirmada', true,
    { 'es-BO': 'Tengo disponibilidad', 'en-US': 'I am available', 'pt-BR': 'Tenho disponibilidade' },
    {
      'es-BO': 'Hola {cliente}, soy {proveedor}. ¡Buenas noticias! Tengo disponibilidad el {fecha} ({oferta}). ¿Seguimos con la reserva?',
      'en-US': 'Hi {cliente}, this is {proveedor}. Good news! I am available on {fecha} ({oferta}). Shall we go ahead with the booking?',
      'pt-BR': 'Olá {cliente}, aqui é {proveedor}. Boa notícia! Tenho disponibilidade em {fecha} ({oferta}). Vamos seguir com a reserva?',
    }),
  entry('PROVIDER_REPLY_AVAILABILITY', 'alternativa', false,
    { 'es-BO': 'Proponer otra fecha', 'en-US': 'Suggest another date', 'pt-BR': 'Sugerir outra data' },
    {
      'es-BO': 'Hola {cliente}, soy {proveedor}. Lamentablemente no tengo disponibilidad ({oferta}) el {fecha}, pero puedo proponerte otra fecha. ¿Te parece?',
      'en-US': 'Hi {cliente}, this is {proveedor}. Unfortunately I am not available ({oferta}) on {fecha}, but I can suggest another date. Does that work for you?',
      'pt-BR': 'Olá {cliente}, aqui é {proveedor}. Infelizmente não tenho disponibilidade ({oferta}) em {fecha}, mas posso sugerir outra data. Pode ser?',
    }),

  // PROVIDER_REPLY_THANKS: the provider thanks a client.
  entry('PROVIDER_REPLY_THANKS', 'cordial', true,
    { 'es-BO': 'Agradecer', 'en-US': 'Say thank you', 'pt-BR': 'Agradecer' },
    {
      'es-BO': 'Hola {cliente}, gracias por elegir a {proveedor}. Fue un gusto ser parte de tu celebración.',
      'en-US': 'Hi {cliente}, thank you for choosing {proveedor}. It was a pleasure to be part of your celebration.',
      'pt-BR': 'Olá {cliente}, agradeço por escolher {proveedor}. Foi um prazer fazer parte da sua celebração.',
    }),
  entry('PROVIDER_REPLY_THANKS', 'confianza', false,
    { 'es-BO': 'Quedar a disposición', 'en-US': 'Stay in touch', 'pt-BR': 'Ficar à disposição' },
    {
      'es-BO': 'Hola {cliente}, soy {proveedor}. Gracias por tu confianza; quedo a tu disposición para tu próxima celebración.',
      'en-US': 'Hi {cliente}, this is {proveedor}. Thank you for your trust; I am here for your next celebration.',
      'pt-BR': 'Olá {cliente}, aqui é {proveedor}. Agradeço a confiança; estou à disposição para a sua próxima celebração.',
    }),

  // HOST_INVITATION: the host invites a guest from their own WhatsApp; {enlace} is the guest's personal link (derived credential).
  entry('HOST_INVITATION', 'cordial', true,
    { 'es-BO': 'Invitación cordial', 'en-US': 'Warm invitation', 'pt-BR': 'Convite caloroso' },
    {
      'es-BO': '¡Hola {nombre}! Te invito a {celebracion} el {fecha} ({hora}) en {lugar}. Confirma tu asistencia aquí: {enlace}',
      'en-US': 'Hi {nombre}! You are invited to {celebracion} on {fecha} ({hora}) at {lugar}. Please RSVP here: {enlace}',
      'pt-BR': 'Olá {nombre}! Quero convidar você para {celebracion} em {fecha} ({hora}) em {lugar}. Confirme sua presença aqui: {enlace}',
    }),
  entry('HOST_INVITATION', 'formal', false,
    { 'es-BO': 'Invitación formal', 'en-US': 'Formal invitation', 'pt-BR': 'Convite formal' },
    {
      'es-BO': 'Hola {nombre}, {anfitrion} tiene el gusto de invitarte a {celebracion}, que se realizará el {fecha} ({hora}) en {lugar}. Por favor, confirma tu asistencia en {enlace}',
      'en-US': 'Hello {nombre}, {anfitrion} is pleased to invite you to {celebracion}, on {fecha} ({hora}) at {lugar}. Please confirm your attendance at {enlace}',
      'pt-BR': 'Olá {nombre}, {anfitrion} tem o prazer de convidar você para {celebracion}, em {fecha} ({hora}) em {lugar}. Por favor, confirme sua presença em {enlace}',
    }),
  entry('HOST_INVITATION', 'breve', false,
    { 'es-BO': 'Invitación breve', 'en-US': 'Short invitation', 'pt-BR': 'Convite curto' },
    {
      'es-BO': 'Hola {nombre}, te esperamos en {celebracion}. Confirma aquí: {enlace}',
      'en-US': 'Hi {nombre}, we would love for you to join us for {celebracion}. RSVP here: {enlace}',
      'pt-BR': 'Olá {nombre}, esperamos você em {celebracion}. Confirme aqui: {enlace}',
    }),

  // HOST_REMINDER: the host reminds a guest to answer.
  entry('HOST_REMINDER', 'amable', true,
    { 'es-BO': 'Recordatorio amable', 'en-US': 'Friendly reminder', 'pt-BR': 'Lembrete gentil' },
    {
      'es-BO': 'Hola {nombre}, te recuerdo que {celebracion} es el {fecha}. ¿Me confirmas si vienes? Responde antes de la fecha límite ({fechaLimite}) aquí: {enlace}',
      'en-US': 'Hi {nombre}, just a reminder that {celebracion} is on {fecha}. Will you be coming? Please reply before the deadline ({fechaLimite}) here: {enlace}',
      'pt-BR': 'Olá {nombre}, lembrando que {celebracion} será em {fecha}. Você vem? Responda antes do prazo ({fechaLimite}) aqui: {enlace}',
    }),
  entry('HOST_REMINDER', 'breve', false,
    { 'es-BO': 'Recordatorio breve', 'en-US': 'Short reminder', 'pt-BR': 'Lembrete curto' },
    {
      'es-BO': 'Hola {nombre}, ¿vienes a {celebracion}? Confirma aquí: {enlace}',
      'en-US': 'Hi {nombre}, are you coming to {celebracion}? RSVP here: {enlace}',
      'pt-BR': 'Olá {nombre}, você vem para {celebracion}? Confirme aqui: {enlace}',
    }),

  // HOST_THANKS: the host thanks a guest after the event.
  entry('HOST_THANKS', 'cordial', true,
    { 'es-BO': 'Agradecimiento', 'en-US': 'Thank you', 'pt-BR': 'Agradecimento' },
    {
      'es-BO': 'Hola {nombre}, ¡gracias por acompañarnos en {celebracion}! Fue muy especial compartirlo contigo.',
      'en-US': 'Hi {nombre}, thank you for joining us for {celebracion}! It meant a lot to share it with you.',
      'pt-BR': 'Olá {nombre}, agradecemos por você estar com a gente em {celebracion}! Foi muito especial compartilhar esse momento com você.',
    }),
  entry('HOST_THANKS', 'firma', false,
    { 'es-BO': 'Agradecimiento con firma', 'en-US': 'Signed thank you', 'pt-BR': 'Agradecimento assinado' },
    {
      'es-BO': 'Hola {nombre}, gracias de corazón por ser parte de {celebracion}. Con cariño, {anfitrion}.',
      'en-US': 'Hi {nombre}, thank you so much for being part of {celebracion}. With love, {anfitrion}.',
      'pt-BR': 'Olá {nombre}, agradeço de coração por você fazer parte de {celebracion}. Com carinho, {anfitrion}.',
    }),

  // GUEST_TO_HOST: a guest writes to the host from the RSVP (library only; the guest writes the rest inside WhatsApp).
  entry('GUEST_TO_HOST', 'saludo', true,
    { 'es-BO': 'Saludo', 'en-US': 'Greeting', 'pt-BR': 'Saudação' },
    {
      'es-BO': 'Hola, te escribo por la invitación ({celebracion}).',
      'en-US': 'Hi, I am writing about the invitation ({celebracion}).',
      'pt-BR': 'Olá, estou escrevendo sobre o convite ({celebracion}).',
    }),
  entry('GUEST_TO_HOST', 'pregunta', false,
    { 'es-BO': 'Pregunta', 'en-US': 'Question', 'pt-BR': 'Pergunta' },
    {
      'es-BO': 'Hola, tengo una pregunta sobre la invitación ({celebracion}).',
      'en-US': 'Hi, I have a question about the invitation ({celebracion}).',
      'pt-BR': 'Olá, tenho uma pergunta sobre o convite ({celebracion}).',
    }),
]);

const BY_ID = new Map(LIBRARY.map((template) => [template.id, template]));

/** A library template by id, or undefined. */
export function libraryTemplate(id: string): LibraryTemplate | undefined {
  return BY_ID.get(id);
}

/** The library templates of a role (optionally of one case), default first, in the order above. */
export function libraryFor(role: MessageRole, messageCase?: MessageCase): readonly LibraryTemplate[] {
  return LIBRARY
    .filter((template) => MESSAGE_CASES[template.case].role === role && (messageCase === undefined || template.case === messageCase))
    .sort((a, b) => Number(b.default) - Number(a.default));
}

/** DOne's default template of a case («la de DOne»). */
export function libraryDefault(messageCase: MessageCase): LibraryTemplate {
  const found = LIBRARY.find((template) => template.case === messageCase && template.default);
  if (!found) throw new Error(`The library has no default template for ${messageCase}.`);
  return found;
}

/** The texts of DOne's default template of a case, per language. */
export function defaultTemplateTexts(messageCase: MessageCase): LocalizedText {
  return libraryDefault(messageCase).text;
}

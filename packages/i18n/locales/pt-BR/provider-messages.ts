import type { DeepStrings } from "../types.js";
import type { providerMessagesEsBO } from "../es-BO/provider-messages.js";

/** W4 (plano WhatsApp 04-12): «Minhas mensagens» do fornecedor, a mensagem de um serviço e «Responder pelo WhatsApp». Tipado chave por chave contra es-BO. */
export const providerMessagesPtBR: DeepStrings<typeof providerMessagesEsBO> = {
  nav: "Minhas mensagens",
  title: "Minhas mensagens de WhatsApp",
  intro: "As mensagens com que seus clientes escrevem para você e com que você responde. O DOne monta o link; você e seu cliente conversam no WhatsApp.",
  caseLabel: "Para que é a mensagem",
  cases: {
    PROVIDER_INBOUND_PRODUCT: { label: "Escrevem sobre um produto", help: "O que seu cliente vê escrito no WhatsApp ao tocar em «Pedir pelo WhatsApp» em um dos seus produtos." },
    PROVIDER_INBOUND_SERVICE: { label: "Escrevem sobre um serviço", help: "O que seu cliente vê escrito quando entra em contato a partir de um dos seus serviços." },
    PROVIDER_INBOUND_GENERAL: { label: "Escrevem pelo seu perfil", help: "O que seu cliente vê escrito quando entra em contato pelo seu perfil ou pelo seu cartão, sem escolher uma oferta." },
    PROVIDER_REPLY_QUOTE: { label: "Responder um orçamento", help: "O que você escreve ao responder um orçamento em «Orçamentos»." },
    PROVIDER_REPLY_AVAILABILITY: { label: "Disponibilidade", help: "O que você escreve para avisar que a data está livre." },
    PROVIDER_REPLY_THANKS: { label: "Agradecimento", help: "O que você escreve para agradecer ao seu cliente." }
  },
  defaultLine: "Padrão: {{name}}",
  defaultOwn: "sua",
  defaultDone: "do DOne",
  defaultBadge: "Padrão",
  offeredBadge: "Seus clientes podem escolher",
  languagesBadge: "Idiomas: {{list}}",
  own: {
    title: "Suas mensagens",
    empty: "Você ainda não tem mensagens próprias para este caso. Parta de uma do DOne ou escreva a sua.",
    add: "Nova mensagem",
    limit: "Você já tem {{max}} mensagens para este caso. Apague uma para criar outra.",
    edit: "Editar «{{name}}»",
    editShort: "Editar",
    menu: "Mais ações de «{{name}}»",
    makeDefault: "Usar como padrão",
    offer: "Oferecer aos meus clientes",
    unoffer: "Deixar de oferecer",
    offerFull: "Você já oferece {{max}} mensagens neste caso",
    remove: "Apagar"
  },
  library: {
    title: "Do DOne",
    intro: "Mensagens prontas do DOne. Não podem ser alteradas, mas você pode partir de uma para criar a sua.",
    useBase: "Partir de «{{name}}»",
    makeDefault: "Usar «{{name}}» como padrão",
    isDefault: "É a sua mensagem padrão"
  },
  business: {
    title: "Mensagem geral do negócio",
    intro: "Se você não escolher outra mensagem padrão, seus produtos e serviços sem mensagem própria usam esta. O que você já salvou continua igual."
  },
  editor: {
    newTitle: "Nova mensagem",
    editTitle: "Editar mensagem",
    name: "Nome da mensagem",
    nameHelp: "Só você vê e, se oferecer, seu cliente ao escolher. Até 60 caracteres.",
    language: "Idioma do texto",
    languageFilled: "{{language}}, escrito",
    languageEmpty: "{{language}}, sem texto",
    text: "Texto em {{language}}",
    textHelp: "Toque em uma variável para adicioná-la. O DOne a troca pelo dado real.",
    count: "{{count}}/{{max}}",
    variables: "Variáveis deste caso",
    insert: "Adicionar {{variable}}",
    preview: "Assim vai ficar (com dados de exemplo)",
    previewEmpty: "Escreva o texto para ver como vai ficar.",
    tryPicker: "Testar no seletor",
    offer: "Oferecer esta mensagem aos meus clientes",
    offerHelp: "Seus clientes podem escolhê-la antes de escrever para você. Até {{max}} por caso.",
    save: "Salvar mensagem",
    saving: "Salvando…",
    cancel: "Cancelar",
    saved: "Mensagem salva.",
    removed: "Mensagem apagada.",
    defaultSaved: "Pronto: «{{name}}» é a sua mensagem padrão.",
    offerSaved: "Pronto: seus clientes podem escolher «{{name}}».",
    unofferSaved: "Pronto: «{{name}}» não é mais oferecida aos seus clientes."
  },
  errors: {
    name: "Escreva um nome de até 60 caracteres.",
    noText: "Escreva o texto em pelo menos um idioma.",
    textLong: "O texto em {{language}} passa de {{max}} caracteres.",
    unknownVariable: "{{variable}} não existe neste caso. Você pode usar: {{allowed}}.",
    contactInText: "Tire o telefone ou o link do texto em {{language}}: «{{fragment}}». Seus clientes escrevem para você pelo DOne.",
    limit: "Você já tem 10 mensagens para este caso. Apague uma para criar outra.",
    offerLimit: "Você já oferece 3 mensagens neste caso. Deixe de oferecer uma antes.",
    conflict: "Outra pessoa mudou esta mensagem enquanto você a editava.",
    conflictReload: "Carregar a versão nova",
    conflictLoaded: "Carregamos a versão nova. O que você escreveu continua aqui: se salvar, substitui as mudanças da outra pessoa.",
    gone: "Esta mensagem não existe mais. Talvez alguém a tenha apagado.",
    removeTitle: "Apagar «{{name}}»?",
    removeBody: "Ela é apagada nos três idiomas. Se era a sua padrão, volta a valer a do DOne.",
    removeConfirm: "Apagar mensagem"
  },
  sample: {
    proveedor: "Seu negócio", producto: "Jogo de 6 taças", version: "Dourado", precio: "Bs 350", cantidad: "2", celebracion: "casamento de Ana e Luis", fecha: "19 de dezembro de 2026",
    ciudad: "La Paz", entrega: "Entrega na Calle 21 de Calacoto", servicio: "Decoração do salão", cliente: "Ana", oferta: "Decoração do salão", invitados: "120"
  },
  languages: { "es-BO": "Espanhol", "en-US": "Inglês", "pt-BR": "Português" },
  template: {
    kept_one: "Sua mensagem própria em {{list}} continua salva: os clientes que usam esse idioma vão vê-la.",
    kept_other: "Suas mensagens próprias em {{list}} continuam salvas: os clientes que usam esses idiomas vão vê-las.",
    and: " e ",
    /** Inside a sentence («en inglés»): lower case where the language writes it so. */
    inSentence: { "es-BO": "espanhol", "en-US": "inglês", "pt-BR": "português" }
  },
  service: {
    templateTitle: "Mensagem de WhatsApp do serviço",
    templateOwn: "Usar uma mensagem própria para este serviço",
    usesDefault: "Usa a sua mensagem padrão de «Escrevem sobre um serviço».",
    base: "Partir de uma mensagem",
    basePlaceholder: "Escolher uma mensagem…",
    baseHelp: "Escolha uma das suas mensagens ou do DOne e mude se quiser.",
    editContact: "Contato e mensagem",
    hideContact: "Ocultar contato e mensagem",
    contactIntro: "Seu número e a mensagem com que escrevem para você sobre este serviço.",
    savedContacts: "Salvo: {{list}}.",
    replaceNote: "Um número ou um site que você escrever substitui os contatos salvos deste serviço: escreva os dois se quiser manter ambos.",
    site: "Site (opcional)",
    save: "Salvar contato e mensagem",
    saving: "Salvando…",
    saved: "Contato e mensagem salvos.",
    noVersion: "Não conseguimos ler a versão deste serviço. Recarregue e tente de novo.",
    reload: "Recarregar"
  },
  /** W4-8 (provider-catalog 3.20.0): o WhatsApp salvo de uma oferta não pode ser lido, então o botão não abre a conversa. Nunca o valor salvo (PF-1). */
  unreadable: {
    title: "Confira seu número de WhatsApp",
    bodyOffer: "Não conseguimos ler o número de WhatsApp salvo em «{{title}}», então seus clientes não conseguem abrir a conversa por esta oferta.",
    body: "Não conseguimos ler o número de WhatsApp salvo nesta oferta, então seus clientes não conseguem abrir a conversa por ela.",
    how: "Para corrigir, digite seu número de novo com o código do país e salve.",
    howHere: "Para corrigir, digite seu número de novo com o código do país no campo de WhatsApp abaixo e salve.",
    fix: "Digitar o número de novo",
    fixOffer: "Digitar de novo o número de WhatsApp de «{{title}}»"
  },
  phone: {
    invalid: "Escreva o número de WhatsApp com o código do país, por exemplo +591 70000000.",
    stored: "Salvamos o número com o código do país."
  },
  preview: {
    title: "Mensagem que seu cliente vai ver",
    note: "Com dados de exemplo. A mensagem real leva o produto, a data e a cidade do seu cliente.",
    source: {
      listing: "Mensagem própria desta oferta",
      default: "Sua mensagem padrão",
      business: "Mensagem geral do negócio",
      done: "Mensagem do DOne"
    }
  },
  quotes: {
    replyTitle: "Responder",
    replyKind: "Tipo de resposta",
    replyWhatsapp: "Responder pelo WhatsApp",
    replyWhatsappFor: "Responder pelo WhatsApp para {{name}}",
    noWhatsapp: "O cliente não deixou um número de WhatsApp válido. Escreva por e-mail ou ligue.",
    noWhatsappPhone: "O número que ele deixou ({{phone}}) não tem código do país, então não montamos a conversa para não escrever para outra pessoa.",
    unavailableName: "Contato indisponível",
    unavailable: "Não conseguimos abrir os dados de contato deste orçamento. Tente mais tarde.",
    openFailed: {
      email: "Não conseguimos abrir seu app de e-mail. Copie o endereço e escreva de onde quiser.",
      phone: "Não conseguimos iniciar a ligação. Copie o número e ligue do seu telefone."
    },
    copy: "Copiar",
    copied: "Copiado.",
    copyFailed: "Não conseguimos copiar. Mantenha o texto pressionado para copiá-lo."
  }
};

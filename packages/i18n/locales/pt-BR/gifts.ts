import type { DeepStrings } from "../types.js";
import type { giftsEsBO } from "../es-BO/gifts.js";
/** Lista de presentes pública (F22). A gestão do anfitrião (`host`) fica fora do escopo de pt-BR. */
export const giftsPtBR: DeepStrings<Omit<typeof giftsEsBO, "host">> = {
  meta: { title: "Presentes · {{name}}", description: "Lista de presentes de {{name}}. Os produtos dos nossos parceiros aparecem primeiro." },
  place: { rsvp: "Minha resposta", list: "Presentes", invitation: "Convite" },
  back: "Voltar para a celebração",
  filters: { label: "Filtrar presentes", maxPrice: "Preço máximo", source: "Origem", sourceAll: "Todos", sourcePartner: "Dos nossos parceiros", sourceOther: "Outras lojas", onlyAvailable: "Só disponíveis", clear: "Limpar filtros", count_one: "{{count}} presente", count_other: "{{count}} presentes" },
  card: { photo: "Foto de {{title}}", open: "Ver detalhes de {{title}}", viaWhatsApp: "Pedir pelo WhatsApp", viaOther: "Ver na loja" },
  detail: { title: "{{title}} · Presentes", back: "Voltar para a lista", notFound: "Este presente não está mais na lista.", notFoundBody: "Talvez os anfitriões tenham removido. A lista completa continua aberta para você.", notFoundBodyClosed: "Talvez os anfitriões tenham removido. Você pode voltar à lista para ver os outros.", partnerNote: "Este produto é oferecido por um parceiro da DOne. Ao abrir o link, você sai da DOne." },
  outcome: { cancelledTitle: "Reserva cancelada", cancelledBody: "Esta reserva foi cancelada quando sua presença mudou. Se você for de novo, confirme sua resposta e escolha um presente disponível." },
  error: {
    attendanceBody: "Para reservar um presente, volte à sua resposta e confirme que você vai.",
    needLinkTitle: "Abra seu link do convite", needLinkBody: "Para ver e reservar presentes, usamos o link pessoal do seu convite; você não precisa criar conta. Abra pela mensagem que os anfitriões enviaram.",
    needLinkAction: "Ir para meu convite" },
  empty: { filtered: "Nenhum presente corresponde a esses filtros.", filteredBody: "Tente outro preço ou origem, ou limpe os filtros." },
  notFound: { title: "Não encontramos esta celebração", body: "A página não existe ou os anfitriões ainda não a publicaram." },
  /** Lista de presentes do convidado no app (Persuade). A web pública (seo-web) usa as mesmas chaves desde M21. */
  guest: {
    title: "Presentes", intro: "Reserve um presente com um toque e ninguém mais vai dar o mesmo.", rule: "Cada pessoa pode ter um número máximo de presentes reservados ao mesmo tempo.", backToRsvp: "Voltar para minha resposta", loading: "Abrindo a lista…",
    groupPartner: "Dos nossos parceiros", groupOther: "Ideias de quem convida você",
    status: { AVAILABLE: "Disponível", PENDING_REVIEW: "Aguardando aprovação", COMMITTED: "Reservado" },
    /** R5 · cartão do convidado: quantidade por unidades, contribuição coordenada, preço atual e «você comprou?». */
    units: { left_one: "Falta {{count}} de {{total}}", left_other: "Faltam {{count}} de {{total}}", choose: "Quantos você quer dar", less: "Menos unidades", more: "Mais unidades", value_one: "{{count}} unidade", value_other: "{{count}} unidades", help_one: "Resta {{count}}. Reserve só as que você vai dar.", help_other: "Restam {{count}}. Reserve só as que você vai dar.", mine_one: "Você reservou {{count}} unidade", mine_other: "Você reservou {{count}} unidades" },
    group: {
      badge: "Em grupo", contributorsNone: "Ninguém entrou ainda", contributors_one: "1 pessoa contribui", contributors_other: "{{count}} pessoas contribuem",
      noCoordinator: "Seja quem coordena: você reserva o presente e compra na loja; os outros entram com a parte deles.",
      coordinatorNamed: "{{name}} vai comprar", coordinatorAnonymous: "Alguém do grupo vai comprar",
      join: "Participar", joinFor: "Participar de {{title}}", start: "Coordenar este presente", startFor: "Coordenar este presente: {{title}}",
      youCoordinate: "Você coordena este presente", youCoordinateHelp: "Você é quem compra. Use os botões abaixo e os outros contribuem com a parte deles.", namesShown: "Participam: {{names}}",
      youContribute: "Você entrou neste presente", youContributeHelp: "Outra pessoa compra; você contribui com a sua parte.", leave: "Sair do presente", leaveFor: "Sair do presente {{title}}",
      leaveTitle: "Sair do presente?", leaveBody: "Você deixa de contribuir para «{{title}}». Se mudar de ideia, pode entrar de novo enquanto estiver livre.", leaveBodyClosed: "A lista está fechada: se você sair de «{{title}}», não poderá entrar de novo enquanto ela estiver fechada.", leaveConfirm: "Sim, sair", leaveKeep: "Não, continuar", leaveBusy: "Saindo…", leaveDone: "Você saiu do presente «{{title}}». Não contribui mais com ele.",
      lead: "Este presente é comprado em grupo. Quem entra primeiro coordena e compra; o app não cobra nem movimenta dinheiro.", leadContributor: "Você entra na compra de outra pessoa. O app não cobra: combinem a contribuição entre vocês."
    },
    prompt: {
      title: "Você comprou {{title}}?", titleUnits: "Você comprou {{units}} × {{title}}?", body: "Conte para nós para reservar e ninguém mais dar o mesmo. Sua resposta não sai deste dispositivo até você reservar.", reminder: "Vamos lembrar você só uma vez.",
      yes: "Sim, já comprei", later: "Ainda não", no: "Não", yesCoordinator: "Obrigado. Sua reserva continua ativa.", dismissed: "Pronto. Não vamos perguntar de novo.",
      bodyClosed: "A lista está fechada e não dá mais para reservar presentes, então não podemos registrar sua compra aqui. Se você já comprou, avise quem convidou você para ninguém repetir.", ack: "Entendi", ackFor: "Entendi: {{title}}", yesClosed: "Obrigado por avisar. A lista está fechada, então não podemos registrar sua compra. Se você já comprou, avise quem convidou você.", laterDone: "Vamos lembrar você uma vez quando abrir a lista.",
      yesFor: "Sim, já comprei: {{title}}", laterFor: "Ainda não comprei {{title}}", noFor: "Não comprei {{title}}"
    },
    reserve: "Reservar", reserveFor: "Reservar {{title}}", viaPartner: "Ver na loja", partnerNote: "Oferecido por um parceiro da DOne. Ao abrir o link, você sai da DOne.", reservedBy: "Reservado por {{name}}",
    form: { title: "Reservar «{{title}}»", lead: "Se quiser, deixe seu nome e uma mensagem para quem convidou você. Os dois são opcionais.", name: "Seu nome (opcional)", nameHelp: "Quem convidou você vê junto com sua reserva.", message: "Mensagem (opcional)", messageHelp: "Até 500 caracteres.", submit: "Confirmar reserva", submitting: "Reservando…", cancel: "Agora não", showName: "Mostrar meu nome aos outros convidados", showNameHelp: "Só se você escreveu seu nome acima. Seu telefone e seu e-mail nunca aparecem.", coordinatorNote: "Você ficará como quem coordena a compra do presente inteiro." },
    done: { confirmedTitle: "Presente reservado", confirmedBody: "«{{title}}» é seu. Quem convidou você vai ver na lista em instantes.", pendingTitle: "Reserva enviada", pendingBody: "Quem convidou você aprova cada reserva. Enquanto isso, ninguém mais pode reservar «{{title}}»." },
    taken: { goneTitle: "Esse presente não está mais na lista", goneBody: "“{{title}}” saiu da lista enquanto você olhava. Ele não ficou reservado.", title: "Alguém chegou antes", body: "«{{title}}» já foi reservado por outra pessoa. Acontece. Mostramos outras opções.", alternatives: "Outros presentes disponíveis", none: "Não há mais presentes disponíveis. Obrigado por querer participar." },
    empty: { title: "Ainda não há presentes", body: "Quem convidou você ainda não adicionou nenhum. Volte em alguns dias." },
    /** R8a · botão de presentes no convite segundo `GET /gifts/public/celebrations/{slug}/gifts/summary` (OPEN | EMPTY | CLOSED). */
    cta: { open: "Ver presentes", empty: "Lista de presentes (em breve)", closed: "Ver presentes" },
    error: {
      expiredTitle: "Seu link não funciona mais", expiredBody: "Peça um novo a quem convidou você.",
      otherTitle: "Este link é de outra celebração", otherBody: "Abra o link que você recebeu para esta celebração. Se não encontrar, peça um novo a quem convidou você.",
      forbiddenTitle: "Com este link não dá para reservar presentes", forbiddenBody: "Peça um link novo a quem convidou você.",
      busyTitle: "Tem muita gente agora", busyBody: "Espere alguns segundos e tente de novo.", busyMinutes: "Você poderá abrir a lista de novo em uns {{minutes}} min. Se for urgente, escreva para quem convidou você.",
      unavailableTitle: "Não conseguimos carregar os presentes", unavailableBody: "Nada foi perdido. Tente de novo.",
      offlineTitle: "Sem conexão no momento", offlineBody: "Verifique sua internet e tente de novo.", retry: "Tentar de novo",
      notFoundTitle: "Não encontramos esta celebração", notFoundBody: "Talvez o link esteja incompleto ou ainda não tenha sido publicado."
    },
    /** R8a (REG-01) · lista fechada manualmente: avisa e não oferece reservar. */
    closed: { title: "A lista de presentes está fechada", body: "Quem convidou você fechou a lista: não dá mais para reservar presentes.", keepsMine: "O que você já reservou continua valendo. Se quiser, pode cancelar." },
    /** Esgotado com reserva (gift-list 1.21.0): a reserva continua e os botões de compra somem. */
    soldOut: { title: "Produto esgotado", bodyMine: "Não dá mais para comprar na loja, mas sua reserva continua. Se preferir, você pode cancelar.", bodyOthers: "Este presente já está reservado e o produto esgotou, então não dá mais para comprar." },
    /** D-3 · o convidado cancela a própria reserva (app). */
    mine: { removedByHost_one: "Quem organiza tirou {{titles}} da lista e a sua reserva foi cancelada.", removedByHost_other: "Quem organiza tirou estes presentes da lista e as suas reservas foram canceladas: {{titles}}.", removedTitle: "“{{title}}”", removedNext: "Se quiser, escolha outro presente.", label: "Sua reserva", pendingLabel: "Sua reserva, aguardando aprovação", cancel: "Cancelar minha reserva", cancelFor: "Cancelar minha reserva de {{title}}", confirmTitle: "Cancelar sua reserva?", confirmBody: "«{{title}}» volta a ficar disponível para os outros convidados. Se mudar de ideia, você pode reservar de novo enquanto estiver livre.", confirm: "Sim, cancelar a reserva", keep: "Não, manter", confirmBodyClosed: "A lista está fechada: se você cancelar sua reserva de «{{title}}», não poderá reservar de novo enquanto ela estiver fechada.", cancelling: "Cancelando…", done: "Você cancelou sua reserva de «{{title}}». O presente voltou para a lista.", notActive: "Esta reserva já não estava ativa. Atualizamos a lista.", error: "Não conseguimos cancelar a reserva. Tente de novo: ela não será cancelada duas vezes.", expired: "Seu link não funciona mais. Peça um novo a quem convidou você.", offline: "Sem conexão no momento. Sua reserva continua igual; tente de novo quando a internet voltar.", released: "Quem convidou você liberou «{{title}}». Você pode escolher outro presente." },
    reserveError: {
      closed: "A lista está fechada: não dá mais para reservar presentes.",
      limit: "Você chegou ao máximo de presentes que uma pessoa pode reservar. Se quem convidou você recusar alguma reserva, poderá escolher outro.",
      expired: "Seu link não funciona mais. Peça um novo a quem convidou você.", forbidden: "Com este link não dá para reservar presentes. Peça um novo a quem convidou você.", notFound: "Este link é de outra celebração. Abra o que você recebeu para esta.",
      busy: "Houve muitas solicitações seguidas. Espere um pouco e tente de novo.", busyWait: "Houve muitas solicitações seguidas. Espere {{seconds}} s e tente de novo.", busyMinutes: "Houve muitas solicitações. Você poderá tentar de novo em uns {{minutes}} min. Sua mensagem continua aqui.",
      validation: "O nome ou a mensagem estão longos demais. Encurte e tente de novo.", offline: "Sem conexão no momento. Sua mensagem continua aqui; tente de novo quando a internet voltar.", generic: "Não conseguimos reservar o presente. Tente de novo.",
      units_one: "Só resta {{count}} unidade. Escolha 1 e tente de novo.", units_other: "Só restam {{count}} unidades. Escolha uma quantidade menor e tente de novo.", unitsNone: "Não restam mais unidades deste presente. Atualizamos a lista.", already: "Você já tem uma reserva deste presente. Cancele primeiro se quiser alterá-la.",
      retryHint: "Você pode tocar de novo em «Confirmar reserva»: não será reservado duas vezes.", nameTooLong: "O nome aceita até {{max}} caracteres.", messageTooLong: "A mensagem aceita até {{max}} caracteres."
    }
  }
};

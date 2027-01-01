import type { DeepStrings } from "../types.js";
import type { hostCelebrationEsBO } from "../es-BO/host-celebration.js";

/** A celebração ativa do anfitrião: o seletor do cabeçalho e a escolha no mesmo lugar quando uma tela abre sem celebração. Tipado chave por chave contra es-BO. */
export const hostCelebrationPtBR: DeepStrings<typeof hostCelebrationEsBO> = {
  switcher: {
    label: "{{name}}, celebração que você está vendo. Trocar de celebração",
    title: "Qual celebração você quer ver?",
    intro: "O que você mudar aqui muda o app inteiro: Início, Convidados, Presentes e Meu convite.",
    current: "A que você está vendo",
    all: "Ver todas as minhas celebrações",
    close: "Fechar"
  },
  chooser: {
    title: "Em qual celebração você quer continuar?",
    body: "Você tem mais de uma. Escolha uma e você continua nesta mesma seção.",
    failed: "Não conseguimos carregar suas celebrações.",
    empty: "Você ainda não tem celebrações.",
    create: "Criar uma celebração",
    /** Marca, en la elección al llegar a Mi invitación o Regalos, la celebración activa (primera de la lista). */
    previous: "A que você estava vendo"
  },
  /** La barra grande de Mi invitación y Regalos: «Celebración», el nombre y «Cambiar». */
  bar: {
    label: "Celebração",
    change: "Trocar"
  },
  created: { style: "Escolher o estilo" },
  team: { soon: "Ainda não dá para adicionar outra pessoa por aqui. Mais adiante você poderá convidá-la pelo e-mail.", member: "Pessoa com acesso", memberCode: "Pessoa {{number}} (o código termina em {{code}})" },
  untitled: "Celebração sem nome"
};

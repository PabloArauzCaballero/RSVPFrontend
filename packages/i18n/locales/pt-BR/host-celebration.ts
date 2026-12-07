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
    create: "Criar uma celebração"
  },
  untitled: "Celebração sem nome"
};

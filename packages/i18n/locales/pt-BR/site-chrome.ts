import type { DeepStrings } from "../types.js";
import type { landingEsBO } from "../es-BO/landing.js";
import type { legalEsBO } from "../es-BO/legal.js";

/**
 * L7 · the frame of the public site around a pt-BR invitation (`/c/{slug}?lang=pt-BR`): header, footer and the legal links. The rest of the
 * site (home, providers, legal texts) is not offered in Portuguese, so only these keys are written; the pt-BR resource keeps es-BO elsewhere.
 */
export const landingChromePtBR: DeepStrings<Pick<typeof landingEsBO, "nav" | "footer">> = {
  nav: { label: "Principal", home: "DOne, início", providers: "Fornecedores", signIn: "Entrar", create: "Criar minha celebração" },
  footer: { tagline: "Respostas em um toque.", providers: "Fornecedores", skip: "Pular para o conteúdo", explore: "Explorar", create: "Criar minha celebração" }
};

export const legalLinksPtBR: DeepStrings<typeof legalEsBO.links> = { privacy: "Política de privacidade", terms: "Termos de uso" };

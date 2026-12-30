/** Etapas 3 a 8 da maquiagem. Sem dependências de servidor. */

export const ETAPAS = [
  { n: 1, path: "preparo", titulo: "Preparar a pele", sub: "Da limpeza ao primer, antes de começar.", img: "05-hidratante" },
  { n: 2, path: "corretivo", titulo: "Corretivo colorido", sub: "Que cor esconde o quê, e onde aplicar.", img: "cor-laranja" },
  { n: 3, path: "pele", titulo: "Base, corretivo e pó", sub: "Pele uniforme.", img: "mk-base" },
  { n: 4, path: "contorno", titulo: "Contorno, blush e iluminador", sub: "Pelo formato do seu rosto.", img: "rosto-oval" },
  { n: 5, path: "sobrancelhas", titulo: "Sobrancelhas", sub: "Onde começa e onde termina.", img: "mk-sobrancelha" },
  { n: 6, path: "olhos", titulo: "Olhos", sub: "Sombra, delineado e cílios.", img: "mk-sombra" },
  { n: 7, path: "boca", titulo: "Boca", sub: "Contorno e batom.", img: "mk-boca" },
  { n: 8, path: "fixar", titulo: "Fixar e retocar", sub: "Para durar o dia.", img: "mk-fixar" },
] as const;

/** Imagens que ainda não foram geradas: a tela mostra o texto sem a figura. */
export const SEM_IMAGEM = new Set<string>([]);

export const FORMAS = [
  { id: "oval", nome: "Oval", sobrancelha: "Arco natural e suave.", como: "Um pouco mais comprido que largo.",
    contorno: "Um traço curto abaixo de cada maçã, vindo da orelha.", blush: "Nas maçãs, subindo em direção às têmporas.", luz: "Alto das maçãs, dorso do nariz e acima do lábio." },
  { id: "redondo", nome: "Redondo", sobrancelha: "Arco mais alto, para alongar o rosto.", como: "Largura e comprimento parecidos, sem cantos.",
    contorno: "Nas laterais, da têmpora ao queixo, e em diagonal abaixo das maçãs.", blush: "Em diagonal, bem alto, puxando para as têmporas.", luz: "Centro da testa, dorso do nariz e ponta do queixo." },
  { id: "quadrado", nome: "Quadrado", sobrancelha: "Arco arredondado, sem cantos.", como: "Mandíbula marcada, testa larga.",
    contorno: "Nos cantos da mandíbula e nos cantos da testa.", blush: "Em círculos sobre as maçãs.", luz: "Centro da testa, abaixo dos olhos e queixo." },
  { id: "coracao", nome: "Coração", sobrancelha: "Curva delicada, com arco baixo.", como: "Testa larga e queixo fino.",
    contorno: "Nas laterais da testa e um toque na ponta do queixo.", blush: "Nas maçãs, na horizontal, em direção às orelhas.", luz: "Alto das maçãs e laterais da mandíbula." },
  { id: "alongado", nome: "Alongado", sobrancelha: "Mais reta, para encurtar o rosto.", como: "Bem mais comprido que largo.",
    contorno: "Na raiz do cabelo, no alto da testa, e embaixo do queixo.", blush: "Na horizontal, sobre as maçãs.", luz: "Só no alto das maçãs." },
  { id: "diamante", nome: "Diamante", sobrancelha: "Arco suave e curvo.", como: "Maçãs largas, testa e queixo estreitos.",
    contorno: "Na parte de fora, abaixo das maçãs.", blush: "Sobre as maçãs.", luz: "Centro da testa e queixo." },
] as const;
export type Forma = (typeof FORMAS)[number]["id"];
export const formaDe = (v: unknown) => FORMAS.find((f) => f.id === v) || null;

export function dicaBase(pele: string, sensivel: boolean): string {
  const t = pele === "SECA" ? "Sua pele é seca: prefira base hidratante ou luminosa." : pele === "OLEOSA" ? "Sua pele é oleosa: prefira base matte, sem óleo."
    : pele === "MISTA" ? "Pele mista: a base de acabamento natural funciona melhor." : "Comece por uma base de acabamento natural.";
  return sensivel ? `${t} Como a sua pele é sensível, escolha sem perfume e teste atrás da orelha um dia antes.` : t;
}
export function dicaPo(pele: string): string {
  return pele === "SECA" ? "Pele seca: pó só embaixo dos olhos, ou nenhum." : pele === "OLEOSA" ? "Pele oleosa: reforce um pouco na testa, no nariz e no queixo."
    : pele === "MISTA" ? "Pele mista: deixe as bochechas sem pó." : "Passe só onde costuma brilhar.";
}

type Cor = { nome: string; hex: string };
const c = (nome: string, hex: string): Cor => ({ nome, hex });
export const SOMBRAS: Record<string, Cor[]> = {
  CLARA: [c("rosado", "#e2b0a0"), c("pêssego", "#d99a7a"), c("marrom claro", "#9a6a55")],
  MORENA_CLARA: [c("bronze", "#c08a5a"), c("cobre", "#a5623c"), c("marrom", "#6e4332")],
  MORENA: [c("dourado", "#c99a45"), c("cobre", "#a4572f"), c("vinho", "#6d2a34")],
  NEGRA: [c("dourado intenso", "#d7a23a"), c("cobre", "#b4622c"), c("ameixa", "#5b2247")],
};
export const BATONS: Record<string, Cor[]> = {
  CLARA: [c("rosado", "#d9868a"), c("pêssego", "#e09077"), c("rosa queimado", "#b5605a")],
  MORENA_CLARA: [c("rosa queimado", "#b5605a"), c("terracota", "#a94f48"), c("vinho", "#8d2f3c")],
  MORENA: [c("terracota", "#a4513b"), c("caramelo", "#a86a45"), c("vinho", "#7c2634")],
  NEGRA: [c("marrom", "#7a4033"), c("ameixa", "#6b2448"), c("vinho", "#7c1f2e")],
};

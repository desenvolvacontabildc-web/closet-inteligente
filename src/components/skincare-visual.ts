/** Imagem e orientação rápida de cada etapa do skincare. Sem dependências de servidor. */

export type Visual = { img: string; curto: string; chips: [string, string][]; marca: string };

const V = (img: string, curto: string, quanto: string, como: string, espera: string, marca = ""): Visual =>
  ({ img, curto, marca, chips: [["💧", quanto], ["👆", como], ["⏱️", espera]] });

const BASE: Record<string, Visual> = {
  DEMAQUILANTE: V("demaquilante", "Sem esfregar", "Um algodão", "Sem esfregar", "Depois, limpeza"),
  LIMPEZA: V("limpeza", "1 minuto", "Uma moeda pequena", "Em círculos", "1 minuto"),
  TONICO: V("tonico", "Pressione com as mãos", "3 a 4 gotas", "Pressione", "Espere 30 s"),
  SERUM: V("serum", "3 a 4 gotas", "3 a 4 gotas", "Do centro para fora", "Espere 1 min"),
  TRATAMENTO: V("serum", "Pouco produto", "Pouco produto", "Longe dos olhos", "Espere secar"),
  ESFOLIACAO: V("esfoliacao", "Sem força", "Pouco produto", "Sem força", "Siga o rótulo", "esfoliação"),
  MASCARA: V("mascara", "Camada fina", "Camada fina", "Fora dos olhos", "Tempo do rótulo", "máscara"),
  CONTORNO_OLHOS: V("olhos", "Batidinhas", "Um grão de arroz", "Dedo anelar", "Espere 1 min"),
  HIDRATANTE: V("hidratante", "De baixo para cima", "Uma moeda pequena", "De baixo para cima", "Espere 1 min"),
  PROTETOR_SOLAR: V("protetor", "Dois dedos cheios", "Dois dedos cheios", "Rosto e pescoço", "Reaplique em 2 h"),
  LABIOS: V("labios", "Camada fina", "Camada fina", "Até os cantos", "Quando quiser"),
  PONTUAL: V("pontual", "Só no ponto", "Um pontinho", "Só no ponto", "Deixe secar"),
};

export function visualDe(tipo: string, texto: string): Visual {
  const base = BASE[tipo] || BASE.SERUM;
  if (tipo !== "TRATAMENTO" && tipo !== "ESFOLIACAO" && tipo !== "SERUM") return base;
  const t = texto.toLowerCase().replace(/[aá]cido hialur[oô]nico/g, "");
  if (/retin|adapaleno|tretino/.test(t)) return { ...V("retinol", "Uma ervilha", "Uma ervilha", "Longe dos olhos", "Pele seca"), marca: "retinol" };
  if (/(á|a)cido (glic|salic|mand|l[aá]ct|azel)|\baha\b|\bbha\b|esfoliante qu/.test(t)) return { ...V("acido", "Camada fina", "Camada fina", "Longe dos olhos", "Espere secar"), marca: "ácido" };
  return base;
}

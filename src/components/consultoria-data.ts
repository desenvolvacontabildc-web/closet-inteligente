/** Consultoria de imagem: perguntas da coleta, cálculo da silhueta por medidas e o formato do dossiê.
 * Usado no servidor e nas telas (sem nada secreto aqui). */

export const MIN_PECAS = 15;

export const ESTILOS = [
  { id: "natural", nome: "Natural", texto: "Conforto, tecidos leves, pouco esforço" },
  { id: "classico", nome: "Clássico", texto: "Atemporal, discreto, alfaiataria" },
  { id: "elegante", nome: "Elegante", texto: "Refinado, tons harmoniosos, acabamento" },
  { id: "romantico", nome: "Romântico", texto: "Delicadeza, fluidez, detalhes" },
  { id: "sensual", nome: "Sensual", texto: "Silhueta marcada, confiança" },
  { id: "criativo", nome: "Criativo", texto: "Mistura de cores, estampas e épocas" },
  { id: "dramatico", nome: "Dramático", texto: "Linhas fortes, contraste, presença" },
] as const;

/** Catálogo de cortes usado na coleta (o que ela quer experimentar) e no dossiê (o que o perfil sugere). */
export const CABELOS = [
  { id: "pixie", nome: "Curtíssimo (pixie)", comprimento: "Curto" },
  { id: "chanel", nome: "Chanel reto", comprimento: "Curto" },
  { id: "chanel-franja", nome: "Chanel com franja", comprimento: "Curto" },
  { id: "cacheado-curto", nome: "Cacheado curto", comprimento: "Curto" },
  { id: "long-bob", nome: "Long bob", comprimento: "Médio" },
  { id: "medio-camadas", nome: "Médio em camadas", comprimento: "Médio" },
  { id: "franja-cortina", nome: "Franja cortina", comprimento: "Médio" },
  { id: "cacheado-medio", nome: "Cachos em camadas", comprimento: "Médio" },
  { id: "crespo-redondo", nome: "Crespo arredondado", comprimento: "Médio" },
  { id: "longo-camadas", nome: "Longo em camadas", comprimento: "Longo" },
  { id: "longo-reto", nome: "Longo reto", comprimento: "Longo" },
  { id: "coque-baixo", nome: "Preso: coque baixo", comprimento: "Penteado" },
] as const;
export const cabeloPorId = (id: string) => CABELOS.find((c) => c.id === id);

export type Campo = {
  nome: string;
  rotulo: string;
  tipo: "um" | "varios" | "texto" | "area" | "numero" | "estilos" | "cabelos";
  opcoes?: string[];
  max?: number;
  min?: number;
  obrigatorio?: boolean;
  dica?: string;
  /** Só no closet feminino / só no masculino. */
  so?: "F" | "M";
};
export type Etapa = { titulo: string; sub: string; campos: Campo[] };

export function etapas(fem: boolean): Etapa[] {
  const todas: Etapa[] = [
    { titulo: "Sobre você", sub: "É daqui que sai o direcionamento. Responda como se estivesse conversando.", campos: [
      { nome: "profissao", rotulo: "Qual é a sua profissão ou ocupação?", tipo: "texto", obrigatorio: true, dica: "Ex.: advogada, professora, dona de loja, estudante" },
      { nome: "idade", rotulo: "Faixa de idade", tipo: "um", opcoes: ["Até 24", "25 a 34", "35 a 44", "45 a 54", "55 ou mais"], obrigatorio: true },
      { nome: "clima", rotulo: "Onde você mora costuma fazer", tipo: "um", opcoes: ["Muito calor", "Calor e chuva", "Frio em parte do ano", "Frio a maior parte"], obrigatorio: true },
      { nome: "momento", rotulo: "O que está acontecendo na sua vida?", tipo: "varios", opcoes: ["Novo cargo ou trabalho", "Voltando a trabalhar", "Depois da gravidez", "Mudança de peso", "Recomeço pessoal", "Quero me sentir melhor"] },
      { nome: "objetivo", rotulo: "O que você quer que mude na sua imagem?", tipo: "area", obrigatorio: true, dica: "Quanto mais detalhe, melhor o resultado." },
      { nome: "tentativas", rotulo: "O que você já tentou e não deu certo?", tipo: "area" },
    ] },
    { titulo: "Sua rotina", sub: "Os looks precisam caber na sua semana de verdade.", campos: [
      { nome: "dias_trabalho", rotulo: "Quantos dias por semana você sai para trabalhar ou estudar?", tipo: "um", opcoes: ["Nenhum", "1 ou 2", "3 ou 4", "5 ou mais"], obrigatorio: true },
      { nome: "dress", rotulo: "Como se vestem no seu trabalho?", tipo: "um", opcoes: ["Formal", "Social casual", "Casual", "Uniforme", "Livre"], obrigatorio: true },
      { nome: "ocasioes", rotulo: "Onde você mais precisa de look?", tipo: "varios", opcoes: ["Trabalho", "Reuniões", "Igreja", "Passeios", "Eventos à noite", "Viagens", "Palestras ou aulas", "Casa"], obrigatorio: true },
      { nome: "dia_a_dia", rotulo: "O que faz parte do seu dia?", tipo: "varios", opcoes: ["Atendo clientes", "Fico muito sentada", "Fico muito em pé", "Ando a pé", "Transporte público", "Cuido de criança", "Ar-condicionado", "Calor"] },
      { nome: "ocasiao_dificil", rotulo: "Em que situação você fica sem saber o que vestir?", tipo: "area", obrigatorio: true },
    ] },
    { titulo: "Como quer ser vista", sub: "A roupa comunica antes de você falar.", campos: [
      { nome: "hoje", rotulo: "Três palavras sobre como você acha que é vista hoje", tipo: "texto", obrigatorio: true },
      { nome: "transmitir", rotulo: "O que você quer transmitir? Escolha até 3.", tipo: "varios", max: 3, opcoes: ["Autoridade", "Segurança", "Proximidade", "Elegância", fem ? "Feminilidade" : "Virilidade", "Criatividade", "Jovialidade", "Discrição", "Sofisticação", "Praticidade"], obrigatorio: true },
      { nome: "admira", rotulo: "Quem você admira pelo jeito de se vestir? Por quê?", tipo: "area" },
      { nome: "nao_parecer", rotulo: "O que você não quer parecer de jeito nenhum?", tipo: "texto" },
    ] },
    { titulo: "Seu estilo", sub: "Escolha pelo que dá vontade de vestir, não pelo que acha que deveria.", campos: [
      { nome: "estilos", rotulo: fem ? "Toque em até 3 que dão vontade de vestir" : "Escolha até 3 estilos", tipo: "estilos", max: 3, obrigatorio: true },
      { nome: "estilo_principal", rotulo: "Qual deles mais parece com você?", tipo: "um", opcoes: ESTILOS.map((e) => e.nome), obrigatorio: true },
      { nome: "salto", rotulo: "Salto", tipo: "um", opcoes: ["Uso sempre", "Só em ocasiões", "Prefiro baixo", "Não uso"], so: "F" },
      { nome: "estampas", rotulo: "Estampas", tipo: "um", opcoes: ["Amo", "Com moderação", "Prefiro liso"] },
      { nome: "acessorios", rotulo: "Acessórios", tipo: "um", opcoes: ["Discretos", "Um ponto de destaque", "Marcantes", "Quase não uso"] },
      { nome: "prioridade", rotulo: "Entre conforto e aparência", tipo: "um", opcoes: ["Conforto primeiro", "Equilíbrio", "Aparência primeiro"], obrigatorio: true },
      { nome: "nao_usa", rotulo: "O que você não usa de jeito nenhum?", tipo: "area" },
      { nome: "tecidos", rotulo: "Algum tecido ou modelagem que incomoda?", tipo: "texto" },
    ] },
    { titulo: "Seu corpo e suas medidas", sub: "As medidas mostram as proporções com mais precisão do que a foto. Não perguntamos o peso.", campos: [
      { nome: "altura", rotulo: "Altura (cm)", tipo: "numero", min: 120, max: 215, obrigatorio: true },
      { nome: "busto", rotulo: fem ? "Busto (cm)" : "Tórax (cm)", tipo: "numero", min: 60, max: 190, obrigatorio: true, dica: "Na parte mais cheia, sem apertar." },
      { nome: "cintura", rotulo: "Cintura (cm)", tipo: "numero", min: 45, max: 190, obrigatorio: true, dica: "Na parte mais fina, perto do umbigo." },
      { nome: "quadril", rotulo: "Quadril (cm)", tipo: "numero", min: 60, max: 200, obrigatorio: true, dica: "Na parte mais larga do bumbum, pés juntos." },
      { nome: "quadril_alto", rotulo: "Quadril alto (cm), se quiser", tipo: "numero", min: 55, max: 200, dica: "Na altura dos ossos do quadril, abaixo da cintura.", so: "F" },
      { nome: "ombros", rotulo: "Seus ombros em relação ao quadril", tipo: "um", opcoes: ["Mais estreitos", "Parecidos", "Mais largos", "Não sei"], obrigatorio: true },
      { nome: "pernas", rotulo: "Suas pernas em relação ao tronco", tipo: "um", opcoes: ["Mais curtas", "Equilibradas", "Mais longas", "Não sei"], obrigatorio: true },
      { nome: "destacar", rotulo: "O que você gosta de destacar?", tipo: "varios", opcoes: fem ? ["Rosto", "Colo", "Cintura", "Braços", "Ombros", "Quadril", "Pernas"] : ["Rosto", "Ombros", "Braços", "Tórax", "Pernas", "Altura"] },
      { nome: "suavizar", rotulo: "O que prefere suavizar?", tipo: "varios", opcoes: fem ? ["Barriga", "Quadril", "Braços", "Busto", "Ombros", "Pernas", "Nada"] : ["Barriga", "Quadril", "Braços", "Ombros", "Pernas", "Nada"] },
      { nome: "num_cima", rotulo: "Numeração da parte de cima", tipo: "texto" },
      { nome: "num_baixo", rotulo: "Numeração da parte de baixo", tipo: "texto" },
      { nome: "num_calcado", rotulo: "Número do calçado", tipo: "texto" },
    ] },
    { titulo: "Rosto, cabelo e detalhes", sub: "O que fica perto do rosto é o que mais aparece.", campos: [
      { nome: "formato", rotulo: "Formato do seu rosto", tipo: "um", opcoes: ["Oval", "Redondo", "Quadrado", "Alongado", "Coração", "Não sei"], obrigatorio: true },
      { nome: "oculos", rotulo: "Usa óculos?", tipo: "um", opcoes: ["Sempre", "Às vezes", "Não"] },
      { nome: "cabelo_comp", rotulo: "Comprimento do cabelo", tipo: "um", opcoes: ["Muito curto", "Curto", "Médio", "Longo"] },
      { nome: "cabelo_tipo", rotulo: "Textura do cabelo", tipo: "um", opcoes: ["Liso", "Ondulado", "Cacheado", "Crespo"] },
      { nome: "cabelo_quimica", rotulo: "Como está o seu cabelo hoje?", tipo: "um", opcoes: ["Natural", "Colorido", "Alisado ou com química", "Em transição"], so: "F" },
      { nome: "cabelo_tempo", rotulo: "Quanto tempo quer gastar arrumando o cabelo?", tipo: "um", opcoes: ["Quase nada", "Até 10 minutos", "Até 30 minutos", "Gosto de arrumar"] },
      { nome: "cabelo_mudar", rotulo: "Toparia mudar o cabelo?", tipo: "um", opcoes: ["Quero mudar", "Talvez", "Não quero mexer"], obrigatorio: true },
      { nome: "cabelo_quero", rotulo: "Quais cortes dão vontade de experimentar? Até 3", tipo: "cabelos", max: 3, so: "F" },
      { nome: "maquiagem", rotulo: "Maquiagem no dia a dia", tipo: "um", opcoes: ["Não uso", "O básico", "Gosto e uso bastante"], so: "F" },
      { nome: "joias", rotulo: "Joias e metais que prefere", tipo: "um", opcoes: ["Dourado", "Prata", "Os dois", "Quase não uso"] },
    ] },
    { titulo: "Seu armário e as compras", sub: "Para aproveitar o que você já tem antes de sugerir comprar.", campos: [
      { nome: "ama", rotulo: "Quais 3 peças você mais usa, e por quê?", tipo: "area", obrigatorio: true },
      { nome: "parado", rotulo: "O que está parado no armário, e por quê?", tipo: "area", obrigatorio: true },
      { nome: "falta", rotulo: "Do que você sente falta?", tipo: "area" },
      { nome: "orcamento", rotulo: "Quanto pensa em investir em peças novas?", tipo: "um", opcoes: ["Nada agora", "Até R$ 300", "Até R$ 800", "Até R$ 1.500", "Mais que isso"], obrigatorio: true },
      { nome: "onde_compra", rotulo: "Onde costuma comprar?", tipo: "varios", opcoes: ["Loja física", "Internet", "Brechó ou usado", "Costureira"] },
    ] },
  ];
  return todas.map((e) => ({ ...e, campos: e.campos.filter((c) => !c.so || c.so === (fem ? "F" : "M")) }));
}

export const FOTOS = [
  { nome: "rosto", titulo: "Rosto", dica: "Cabelo para trás, pouca maquiagem, luz do dia", obrigatoria: true, exemplo: "/consultoria/rosto.jpg" },
  { nome: "frente", titulo: "Corpo de frente", dica: "Da cabeça aos pés, roupa mais justa", obrigatoria: true, exemplo: "/consultoria/corpo.jpg" },
  { nome: "lado", titulo: "Corpo de lado", dica: "Opcional, ajuda nas proporções", obrigatoria: false, exemplo: "" },
  { nome: "amado", titulo: "Um look que você ama", dica: "Opcional, uma foto sua se sentindo bem", obrigatoria: false, exemplo: "" },
] as const;

export type Silhueta = { nome: string; texto: string };

/** Silhueta pelas medidas. Fórmulas da técnica FFIT (Female Figure Identification Technique, Simmons, Istook e
 * Devarajan, 2004), que trabalham em polegadas; aqui as medidas chegam em centímetros. Cintura igual ou maior que
 * busto ou quadril foge das fórmulas originais (ajuste proposto por Sokolowski e Bettencourt, 2020). É uma
 * referência: a profissional confere com a foto. */
export function silhueta(bustoCm: number, cinturaCm: number, quadrilCm: number, altoCm?: number): Silhueta | null {
  if (!(bustoCm > 0 && cinturaCm > 0 && quadrilCm > 0)) return null;
  const b = bustoCm / 2.54, c = cinturaCm / 2.54, q = quadrilCm / 2.54;
  const bq = b - q, qb = q - b, bc = b - c, qc = q - c;
  const alto = altoCm && altoCm > 0 ? altoCm / 2.54 / c : null;
  if (c >= b || c >= q) return { nome: "Oval", texto: "A região da cintura é a de maior volume em relação ao busto ou ao quadril." };
  if (bq <= 1 && qb < 3.6 && (bc >= 9 || qc >= 10)) return { nome: "Ampulheta", texto: "Busto e quadril equilibrados, com a cintura bem marcada." };
  if (qb > 2 && qc >= 7 && alto !== null && alto >= 1.193) return { nome: "Colher", texto: "Quadril maior que o busto, com o volume começando logo abaixo da cintura." };
  if (qb >= 3.6 && qc >= 9) return { nome: "Triângulo com cintura marcada", texto: "Quadril maior que o busto, com a cintura definida." };
  if (bq > 1 && bq < 10 && bc >= 9) return { nome: "Ampulheta com mais busto", texto: "Busto um pouco maior que o quadril, com a cintura definida." };
  if (qb >= 3.6 && qc < 9) return { nome: "Triângulo", texto: "Quadril maior que o busto, com a cintura pouco marcada." };
  if (bq >= 3.6 && bc < 9) return { nome: "Triângulo invertido", texto: "Busto maior que o quadril, com a cintura pouco marcada." };
  if (qb < 3.6 && bq < 3.6 && bc < 9 && qc < 10) return { nome: "Retângulo", texto: "Busto e quadril parecidos, com a cintura pouco marcada." };
  return { nome: "Entre dois formatos", texto: "As medidas ficam no limite entre formatos; a profissional define olhando a foto." };
}

export type Item = { titulo: string; texto: string };
export type Look = { ocasiao: string; titulo: string; porque: string; pecas: string[] };
export type Corte = { id: string; texto: string };
export type Cabelo = { quero: Corte[]; perfil: Corte[]; finalizacao: string };
export const VEREDITOS = { MANTER: "Manter", AJUSTAR: "Ajustar", DESAPEGAR: "Desapegar" } as const;
export type Veredito = keyof typeof VEREDITOS;
export type Triagem = { id: string; veredito: Veredito; motivo: string };
/** O que a cliente fez com a peça depois da triagem. */
export const DECISOES: Record<string, string> = { AJUSTADO: "Ajustada", DOAR: "Vai doar", VENDER: "Vai vender", MANTER: "Vai manter" };

/** Uma rodada de ajustes depois da entrega (o prazo de 15 dias também está no banco). */
export const AJUSTE_DIAS = 15;
export const AJUSTE_RESPOSTA_DIAS = 3;
export const AJUSTE_TIPOS: Record<string, string> = { look: "Trocar um look", peca: "Uma peça", cabelo: "Cabelo", outra: "Outra dúvida" };
export type Ajuste = { tipo: string; texto: string; look: number | null; titulo?: string; ocasiao?: string; pedido_em: string; resposta?: string; respondido_em?: string; antes?: string[] };
export type Dossie = {
  frase: string;
  estilo_titulo: string;
  estilo_texto: string;
  pontos_fortes: string[];
  rosto: Item[];
  corpo: Item[];
  cabelo: Cabelo;
  looks: Look[];
  comprar: Item[];
  evitar: string[];
  plano: Item[];
  maquiagem: string;
  recado: string;
  base: Item[];
  triagem: Triagem[];
};

const txt = (v: unknown, max = 600) => String(v ?? "").trim().slice(0, max);
const lista = (v: unknown, n: number) => (Array.isArray(v) ? v : []).map((x) => txt(x, 300)).filter(Boolean).slice(0, n);
const itens = (v: unknown, n: number): Item[] => (Array.isArray(v) ? v : []).map((x: any) => ({ titulo: txt(x?.titulo, 90), texto: txt(x?.texto, 500) })).filter((x) => x.titulo || x.texto).slice(0, n);

const cortes = (v: unknown): Corte[] => (Array.isArray(v) ? v : []).map((x: any) => ({ id: String(x?.id ?? ""), texto: txt(x?.texto, 500) })).filter((x) => !!cabeloPorId(x.id)).slice(0, 3);

export function triagens(v: unknown, ids: Set<string>): Triagem[] {
  const vistos = new Set<string>();
  return (Array.isArray(v) ? v : []).map((x: any) => ({ id: String(x?.id ?? ""), veredito: String(x?.veredito ?? "").toUpperCase() as Veredito, motivo: txt(x?.motivo, 300) }))
    .filter((x) => ids.has(x.id) && Object.hasOwn(VEREDITOS, x.veredito) && !vistos.has(x.id) && !!vistos.add(x.id)).slice(0, 300);
}

/** Garante o formato do dossiê, venha da IA ou do formulário da profissional. `ids` = peças que existem no closet. */
export function normalizar(raw: any, ids: Set<string>): Dossie {
  return {
    frase: txt(raw?.frase),
    estilo_titulo: txt(raw?.estilo_titulo, 90),
    estilo_texto: txt(raw?.estilo_texto, 900),
    pontos_fortes: lista(raw?.pontos_fortes, 6),
    rosto: itens(raw?.rosto, 8),
    corpo: itens(raw?.corpo, 9),
    cabelo: { quero: cortes(raw?.cabelo?.quero), perfil: cortes(raw?.cabelo?.perfil), finalizacao: txt(raw?.cabelo?.finalizacao, 900) },
    looks: (Array.isArray(raw?.looks) ? raw.looks : []).map((l: any) => ({
      ocasiao: txt(l?.ocasiao, 60), titulo: txt(l?.titulo, 90), porque: txt(l?.porque, 400),
      pecas: [...new Set((Array.isArray(l?.pecas) ? l.pecas : []).map(String).filter((id: string) => ids.has(id)))].slice(0, 7) as string[],
    })).filter((l: Look) => l.pecas.length > 0).slice(0, 10),
    comprar: itens(raw?.comprar, 5),
    evitar: lista(raw?.evitar, 8),
    plano: itens(raw?.plano, 4),
    maquiagem: txt(raw?.maquiagem),
    recado: txt(raw?.recado, 900),
    base: itens(raw?.base, 8),
    triagem: triagens(raw?.triagem, ids),
  };
}

/** "Como chegamos aqui": os dados da própria cliente que sustentam o dossiê. */
export function baseDoDossie(a: Record<string, any>, dossier: any, fem: boolean): Item[] {
  const out: Item[] = [];
  const s = fem ? silhueta(Number(a.busto), Number(a.cintura), Number(a.quadril), Number(a.quadril_alto)) : null;
  if (s) out.push({ titulo: `Silhueta: ${s.nome}`, texto: `Pelas suas medidas (busto ${a.busto}, cintura ${a.cintura}, quadril ${a.quadril} cm), técnica FFIT. ${s.texto}` });
  const escolhidos = (Array.isArray(a.estilos) ? a.estilos : []).map((id: string) => ESTILOS.find((e) => e.id === id)?.nome).filter(Boolean) as string[];
  const nomes = a.estilo_principal ? [String(a.estilo_principal), ...escolhidos.filter((n) => n !== a.estilo_principal)] : escolhidos;
  if (nomes.length) out.push({ titulo: `Estilo: ${nomes[0]}${nomes.length > 1 ? ` com toque ${nomes.slice(1).join(" e ").toLowerCase()}` : ""}`, texto: "Pelas suas escolhas entre os 7 estilos universais." });
  if (dossier?.estacao) out.push({ titulo: `Cores: ${dossier.estacao}`, texto: "Pela sua Colorimetria (traços naturais de pele, olhos e cabelo)." });
  if (a.formato && a.formato !== "Não sei") out.push({ titulo: `Rosto: ${a.formato}`, texto: "Informado por você e conferido na foto." });
  if (Array.isArray(a.transmitir) && a.transmitir.length) out.push({ titulo: `Objetivo: ${a.transmitir.join(", ")}`, texto: "É o que os looks e o plano procuram comunicar." });
  return out;
}

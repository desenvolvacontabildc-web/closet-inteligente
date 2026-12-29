/** Conteúdo da etapa Maquiagem (preparo da pele e corretivo colorido) e as regras que o adaptam à pele de cada usuária. */

export type SkinProfile = {
  pele: string; // SECA | NORMAL | MISTA | OLEOSA | NAO_SEI
  sensibilidade: string; // NAO | UM_POUCO | MUITO
  tom: string; // CLARA | MORENA_CLARA | MORENA | NEGRA
  pontos: string[]; // ACNE | MANCHAS | POROS | LINHAS | OLHEIRAS | VERMELHIDAO
  alergias: string;
  gestante: boolean;
};

export type Opt = { value: string; label: string };
export const PELE_OPTS: Opt[] = [
  { value: "SECA", label: "Seca" }, { value: "NORMAL", label: "Normal" }, { value: "MISTA", label: "Mista" },
  { value: "OLEOSA", label: "Oleosa" }, { value: "NAO_SEI", label: "Não sei" },
];
export const SENSIVEL_OPTS: Opt[] = [{ value: "NAO", label: "Não" }, { value: "UM_POUCO", label: "Um pouco" }, { value: "MUITO", label: "Muito" }];
export const TOM_OPTS: Opt[] = [
  { value: "CLARA", label: "Clara" }, { value: "MORENA_CLARA", label: "Morena clara" },
  { value: "MORENA", label: "Morena" }, { value: "NEGRA", label: "Negra ou retinta" },
];
export const PONTOS_OPTS: Opt[] = [
  { value: "ACNE", label: "Acne" }, { value: "MANCHAS", label: "Manchas" }, { value: "POROS", label: "Poros" },
  { value: "LINHAS", label: "Linhas finas" }, { value: "OLHEIRAS", label: "Olheiras" }, { value: "VERMELHIDAO", label: "Vermelhidão" },
];

const pick = (opts: Opt[], v: unknown, fallback = "") => (opts.some((o) => o.value === v) ? (v as string) : fallback);
export const labelFrom = (opts: Opt[], v: string) => opts.find((o) => o.value === v)?.label || "";

/** Lê o formulário "Sua pele". Devolve null quando o tipo de pele não foi informado. */
export function readSkinForm(f: FormData): SkinProfile | null {
  const pele = pick(PELE_OPTS, f.get("pele"));
  if (!pele) return null;
  return {
    pele,
    sensibilidade: pick(SENSIVEL_OPTS, f.get("sensibilidade"), "NAO"),
    tom: pick(TOM_OPTS, f.get("tom_pele")),
    pontos: f.getAll("pontos").map(String).filter((v) => PONTOS_OPTS.some((o) => o.value === v)),
    alergias: String(f.get("alergias") || "").trim().slice(0, 160),
    gestante: f.get("gestante") === "1",
  };
}

/** Respostas do Skincare (quando ela já fez) viram o preenchimento inicial do formulário. */
export function fromSkincare(a: any): Partial<SkinProfile> {
  if (!a) return {};
  const q: string[] = Array.isArray(a.queixas) ? a.queixas : [];
  const pontos = PONTOS_OPTS.map((o) => o.value).filter((v) => q.includes(v) || (v === "MANCHAS" && (q.includes("MELASMA") || q.includes("CICATRIZES"))));
  return { pele: a.pele, sensibilidade: a.sensibilidade, tom: a.tom, pontos, alergias: a.alergias || "", gestante: !!a.gestante };
}

export function profileSummary(p: SkinProfile): string {
  const tipo = p.pele === "NAO_SEI" ? "Tipo ainda não definido" : labelFrom(PELE_OPTS, p.pele);
  return [
    p.sensibilidade === "MUITO" ? `${tipo} e muito sensível` : tipo,
    p.tom ? `tom ${labelFrom(TOM_OPTS, p.tom).toLowerCase()}` : "",
    ...p.pontos.map((v) => labelFrom(PONTOS_OPTS, v).toLowerCase()),
  ].filter(Boolean).join(" · ");
}

export type PrepStep = { id: string; img: string; nome: string; usar: string; como: string; espera: string; evite: string; essencial: boolean; notas: string[] };

type Base = Omit<PrepStep, "usar" | "notas"> & { usar: Record<"SECA" | "NORMAL" | "MISTA" | "OLEOSA", string> };
const PASSOS: Base[] = [
  { id: "limpeza", img: "01-limpeza", nome: "Limpeza", essencial: true, espera: "Seque sem esfregar",
    como: "Massageie com as mãos limpas por 30 a 60 segundos, enxágue com água fria ou morna e seque dando leves toques.",
    evite: "Sabonete de corpo e água muito quente.",
    usar: { SECA: "Limpador em creme ou leite de limpeza", NORMAL: "Gel de limpeza suave", MISTA: "Gel de limpeza suave", OLEOSA: "Gel para pele oleosa (ácido salicílico suave)" } },
  { id: "tonico", img: "02-tonico", nome: "Tônico ou água termal", essencial: false, espera: "Cerca de 30 segundos",
    como: "Aplique com as mãos ou com algodão, sem friccionar, ou borrife e deixe secar.", evite: "Fórmulas com álcool.",
    usar: { SECA: "Tônico hidratante sem álcool", NORMAL: "Água termal ou tônico suave", MISTA: "Tônico equilibrante sem álcool", OLEOSA: "Tônico matificante sem álcool" } },
  { id: "serum", img: "03-serum", nome: "Sérum", essencial: false, espera: "1 minuto",
    como: "Pingue 3 ou 4 gotas, espalhe do centro para fora e pressione de leve.", evite: "Começar um ácido novo no dia de um evento.",
    usar: { SECA: "Ácido hialurônico", NORMAL: "Vitamina C", MISTA: "Niacinamida", OLEOSA: "Niacinamida" } },
  { id: "olhos", img: "04-olhos", nome: "Área dos olhos", essencial: false, espera: "1 minuto",
    como: "Um grão de arroz para os dois olhos, dando batidinhas com o dedo anelar.", evite: "Passar muito rente aos cílios.",
    usar: { SECA: "Creme nutritivo para olhos", NORMAL: "Gel-creme para olhos", MISTA: "Gel-creme para olhos", OLEOSA: "Gel leve para olhos" } },
  { id: "hidratante", img: "05-hidratante", nome: "Hidratante", essencial: true, espera: "2 minutos",
    como: "Espalhe no rosto e no pescoço, de baixo para cima.", evite: "Pular este passo, mesmo com pele oleosa.",
    usar: { SECA: "Creme hidratante mais encorpado", NORMAL: "Loção ou gel-creme", MISTA: "Gel-creme", OLEOSA: "Gel oil-free" } },
  { id: "protetor", img: "06-protetor", nome: "Protetor solar", essencial: true, espera: "3 a 5 minutos",
    como: "Use a medida de dois dedos para rosto e pescoço e espere assentar.", evite: "Misturar na base: a proteção diminui.",
    usar: { SECA: "Protetor em loção hidratante", NORMAL: "Protetor fluido", MISTA: "Protetor toque seco", OLEOSA: "Protetor toque seco, matificante" } },
  { id: "labios", img: "07-labios", nome: "Lábios", essencial: false, espera: "Age enquanto você termina",
    como: "Passe uma camada generosa e, antes do batom, retire o excesso com um lenço.", evite: "Esfoliar lábios rachados.",
    usar: { SECA: "Balm reparador", NORMAL: "Balm hidratante", MISTA: "Balm hidratante", OLEOSA: "Balm hidratante" } },
  { id: "primer", img: "08-primer", nome: "Primer", essencial: true, espera: "1 minuto",
    como: "Uma ervilha, só onde precisa: nariz, testa e bochechas.", evite: "Camada grossa, que faz a base craquelar.",
    usar: { SECA: "Primer hidratante", NORMAL: "Primer iluminador", MISTA: "Primer matificante na zona T", OLEOSA: "Primer matificante de poros" } },
];

/** Passos do preparo para ESTA pele. Sem tipo definido, mostra as opções suaves (as de pele normal). */
export function prepSteps(p: SkinProfile): PrepStep[] {
  const tipo = (p.pele === "NAO_SEI" ? "NORMAL" : p.pele) as keyof Base["usar"];
  const tem = (v: string) => p.pontos.includes(v);
  const sensivel = p.sensibilidade === "MUITO" || tem("VERMELHIDAO");
  return PASSOS.map(({ usar, ...base }) => {
    let uso = usar[tipo] || usar.NORMAL;
    const notas: string[] = [];
    if (base.id === "limpeza" && sensivel) notas.push("Escolha sem perfume.");
    if (base.id === "tonico" && sensivel) { uso = "Água termal"; notas.push("Acalma a pele. Sem álcool e sem perfume."); }
    if (base.id === "serum") {
      if (p.gestante) { uso = "Ácido hialurônico"; notas.push("Na gravidez ou amamentação, não use retinol e confirme outros ativos com seu médico."); }
      else if (sensivel) { uso = "Ácido hialurônico"; notas.push("Sem ácidos esfoliantes."); }
      else if (tem("MANCHAS")) { uso = "Vitamina C"; notas.push("Ajuda a uniformizar o tom."); }
      else if (tem("ACNE")) { uso = "Niacinamida"; notas.push("Ajuda a controlar a oleosidade."); }
    }
    if (base.id === "olhos" && tem("OLHEIRAS")) notas.push("Guardar na geladeira ajuda a desinchar.");
    if (base.id === "hidratante") {
      if (tem("ACNE")) notas.push("Procure no rótulo: não comedogênico (não entope os poros).");
      if (tem("LINHAS")) notas.push("Insista nas áreas com linhas, sem esfregar.");
    }
    if (base.id === "protetor") {
      uso += tem("MANCHAS") ? " com cor, FPS 30 ou mais" : ", FPS 30 ou mais";
      if (tem("MANCHAS")) notas.push("A cor ajuda a proteger das manchas. Reaplique ao longo do dia.");
      if (p.tom === "MORENA" || p.tom === "NEGRA") notas.push("Escolha um com cor no seu tom, ou que não deixe marca branca.");
      if (tem("ACNE")) notas.push("Prefira não comedogênico.");
    }
    if (base.id === "primer") {
      if (tem("LINHAS")) { uso = "Primer hidratante"; notas.push("Matificante marca as linhas finas."); }
      else if (tem("POROS")) { uso = "Primer matificante de poros"; notas.push("Dê batidinhas sobre os poros."); }
    }
    return { ...base, usar: uso, notas };
  });
}

export function prepAlerts(p: SkinProfile): string[] {
  const out: string[] = [];
  if (p.pele === "NAO_SEI") out.push("Como você ainda não sabe o seu tipo de pele, mostro produtos suaves. Faça o teste e toque em Alterar.");
  if (p.sensibilidade === "MUITO") out.push("Teste produto novo atrás da orelha um dia antes.");
  if (p.alergias) out.push(`Você informou alergia ou sensibilidade a: ${p.alergias}. Confira o rótulo antes de usar.`);
  if (p.gestante) out.push("Grávida ou amamentando: confirme os produtos com seu médico.");
  return out;
}

// ---- corretivo colorido ----

export type Corretivo = { id: string; nome: string; hex: string; img: string; esconde: string; onde: string[]; como: string; evite: string; tom: Record<string, string> };

export const CORRETIVOS: Corretivo[] = [
  { id: "laranja", nome: "Laranja", hex: "#e8894a", img: "laranja",
    esconde: "Tudo o que é escuro puxando para azul, roxo ou marrom: olheira escura, mancha escura, marca antiga de espinha, melasma e sombra ao redor da boca.",
    onde: ["Só na parte escura da olheira, em formato de triângulo perto do canto interno", "Em cima de cada mancha escura", "Na sombra ao redor da boca"],
    como: "Uma camada bem fina, com batidinhas do dedo anelar, sem arrastar. Espere 30 segundos e passe a base ou o corretivo do seu tom por cima, também em batidinhas.",
    evite: "Passar no rosto todo ou sobre espinha vermelha: no vermelho, o laranja chama mais atenção.",
    tom: {
      CLARA: "Em pele clara o laranja costuma aparecer por baixo da base. Prefira o pêssego; se for usar este, ponha pouquíssimo e misture com um pouco do corretivo do seu tom.",
      MORENA_CLARA: "Use pouco, só no que é bem escuro. Para olheira leve, o salmão fica mais natural.",
      MORENA: "É a sua cor para olheira e mancha escura.",
      NEGRA: "Funciona muito bem. Se por cima ainda ficar acinzentado, o vermelho cobre melhor.",
    } },
  { id: "pessego", nome: "Pêssego ou salmão", hex: "#f2b197", img: "pessego",
    esconde: "Olheira azulada ou arroxeada e manchas leves em peles claras e médias.",
    onde: ["Na parte funda da olheira, do canto interno até o meio", "Sobre manchas claras amarronzadas"],
    como: "Camada fina com batidinhas. Depois, corretivo do seu tom por cima.",
    evite: "Levar até as linhas do canto externo dos olhos, onde acumula.",
    tom: {
      CLARA: "É a sua cor para olheira: use o tom pêssego, mais suave.",
      MORENA_CLARA: "Use o salmão, um pouco mais fechado.",
      MORENA: "Só para olheira leve; para mancha escura, o laranja cobre mais.",
      NEGRA: "Tende a ficar acinzentado na sua pele: prefira laranja ou vermelho.",
    } },
  { id: "vermelho", nome: "Vermelho", hex: "#b4402f", img: "vermelho",
    esconde: "Olheiras e manchas muito escuras em peles escuras.",
    onde: ["Na parte mais escura da olheira", "Nas manchas dos cantos da boca"],
    como: "Uma quantidade mínima, em batidinhas, e base do seu tom por cima.",
    evite: "Camada grossa: o vermelho atravessa a base.",
    tom: {
      CLARA: "Não é indicado para a sua pele, fica marcado. Use o pêssego.",
      MORENA_CLARA: "Não é indicado para a sua pele, fica marcado. Use o salmão.",
      MORENA: "Só em manchas muito escuras, em pouca quantidade.",
      NEGRA: "Ótimo para sombras e manchas muito escuras.",
    } },
  { id: "verde", nome: "Verde", hex: "#a9cfa2", img: "verde",
    esconde: "Vermelhidão: espinha inflamada, rosácea, nariz irritado e vasinhos.",
    onde: ["Em cima de cada espinha vermelha", "Nas laterais do nariz", "Nas bochechas avermelhadas"],
    como: "Só um pontinho sobre o vermelho, batendo de leve nas bordas. Base por cima, sem esfregar.",
    evite: "Usar em olheira ou mancha marrom: fica acinzentado.",
    tom: {
      CLARA: "Funciona muito bem na sua pele. Camada fina.",
      MORENA_CLARA: "Funciona bem. Camada fina.",
      MORENA: "Use bem pouco, para não acinzentar.",
      NEGRA: "Use bem pouco, para não acinzentar.",
    } },
  { id: "amarelo", nome: "Amarelo", hex: "#f1d479", img: "amarelo",
    esconde: "Tons arroxeados leves: pálpebras, olheira suave e hematoma que está sumindo.",
    onde: ["Nas pálpebras, para uniformizar antes da sombra", "Sobre marcas arroxeadas"],
    como: "Espalhe fino com batidinhas.",
    evite: "Passar onde a pele já é amarelada.",
    tom: {
      CLARA: "Prefira um amarelo bem claro.",
      MORENA_CLARA: "O amarelo suave combina com a sua pele.",
      MORENA: "Prefira um amarelo mais dourado.",
      NEGRA: "Prefira um amarelo dourado, mais fechado.",
    } },
  { id: "lilas", nome: "Lilás", hex: "#c3addb", img: "lilas",
    esconde: "Tom amarelado e pele sem viço.",
    onde: ["No centro da testa", "No alto das maçãs do rosto", "No queixo"],
    como: "Pouquinho, bem espalhado, como um iluminador de correção, antes da base.",
    evite: "Passar em olheira ou mancha escura: não cobre.",
    tom: {
      CLARA: "Ilumina bem a sua pele.",
      MORENA_CLARA: "Use pouco, para não esbranquiçar.",
      MORENA: "Pode acinzentar: use muito pouco ou troque por um iluminador dourado.",
      NEGRA: "Pode acinzentar: prefira um iluminador dourado.",
    } },
];

/** "O que você quer esconder?": qual cor usar nesta pele. */
export function correctorFor(tom: string): { problema: string; cor: string }[] {
  const escuro = tom === "CLARA" || tom === "MORENA_CLARA" ? "pessego" : "laranja";
  return [
    { problema: "Olheira escura", cor: escuro },
    { problema: "Mancha escura ou marca de espinha", cor: tom === "CLARA" ? "pessego" : "laranja" },
    ...(tom === "NEGRA" ? [{ problema: "Sombra muito escura", cor: "vermelho" }] : []),
    { problema: "Espinha ou vermelhidão", cor: "verde" },
    { problema: "Pálpebra ou marca arroxeada", cor: "amarelo" },
    { problema: "Pele amarelada ou apagada", cor: "lilas" },
  ];
}

/** Ordem de aplicação, igual para todas. */
export const ORDEM = ["Preparo da pele", "Corretivo colorido, só onde precisa", "Base por cima, em batidinhas", "Corretivo do seu tom, se ainda aparecer", "Pó para firmar"];

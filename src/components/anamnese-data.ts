/**
 * Anamnese da pele: perguntas e regras. As regras são conservadoras (na dúvida, pausar ou perguntar ao médico).
 * Referências: AAD "pregnancy skin care" (retinoides e hidroquinona: não usar; salicílico acima de 2% e peróxido de
 * benzoíla: conversar), AAD dicas para rosácea (evitar álcool, perfume, ácido glicólico/lático e esfoliação) e
 * tratamento da rosácea (ácido azelaico), e a orientação de aguardar cerca de 6 meses após isotretinoína.
 */
import type { Opt, SkinProfile } from "@/components/maquiagem-data";

export type Anamnese = {
  diagnosticos: string[]; isotretinoina: string; receita: string; procedimentos: string[]; pele_hoje: string[];
  protetor_dia: string; gestacao: string; ativos: string[]; produtos: string[]; em: string;
};

export const DIAGNOSTICOS: Opt[] = [
  { value: "ROSACEA", label: "Rosácea" }, { value: "DERMATITE", label: "Dermatite" }, { value: "MELASMA", label: "Melasma" },
  { value: "ACNE", label: "Acne inflamada" }, { value: "PSORIASE", label: "Psoríase" }, { value: "NENHUM", label: "Nenhum" },
];
export const SIM_NAO: Opt[] = [{ value: "SIM", label: "Sim" }, { value: "NAO", label: "Não" }];
export const PROCEDIMENTOS: Opt[] = [
  { value: "PEELING", label: "Peeling" }, { value: "LASER", label: "Laser" }, { value: "CERA", label: "Cera" },
  { value: "BOTOX", label: "Botox ou preenchimento" }, { value: "NADA", label: "Nada" },
];
export const PELE_HOJE: Opt[] = [
  { value: "NORMAL", label: "Normal" }, { value: "ARDENDO", label: "Ardendo" }, { value: "DESCAMANDO", label: "Descamando" },
  { value: "FERIDA", label: "Com ferida" }, { value: "QUEIMADA", label: "Queimada de sol" },
];
export const PROTETOR_DIA: Opt[] = [{ value: "SEMPRE", label: "Sempre" }, { value: "AS_VEZES", label: "Às vezes" }, { value: "NAO", label: "Não" }];
export const GESTACAO: Opt[] = [{ value: "GRAVIDA", label: "Grávida" }, { value: "AMAMENTANDO", label: "Amamentando" }, { value: "NAO", label: "Não" }];
export const ATIVOS: Opt[] = [
  { value: "retinol", label: "Retinol ou retinoide" }, { value: "glicolico", label: "Ácido glicólico ou lático" },
  { value: "salicilico", label: "Ácido salicílico" }, { value: "vitc", label: "Vitamina C" }, { value: "niacinamida", label: "Niacinamida" },
  { value: "hialuronico", label: "Ácido hialurônico" }, { value: "peroxido", label: "Peróxido de benzoíla" },
  { value: "azelaico", label: "Ácido azelaico" }, { value: "hidroquinona", label: "Hidroquinona" },
];
export const PRODUTOS: Opt[] = [
  { value: "limpador", label: "Sabonete facial ou gel" }, { value: "micelar", label: "Água micelar" }, { value: "hidratante", label: "Hidratante" },
  { value: "protetor", label: "Protetor solar" }, { value: "esfoliante", label: "Esfoliante com grãos" }, { value: "tonico_alcool", label: "Tônico com álcool" },
  { value: "perfumado", label: "Produto com perfume" }, { value: "sabonete_corpo", label: "Sabonete de corpo no rosto" },
];

export function readAnamneseForm(f: FormData): Anamnese {
  const many = (name: string, opts: Opt[]) => f.getAll(name).map(String).filter((v) => opts.some((o) => o.value === v));
  const one = (name: string, opts: Opt[]) => { const v = String(f.get(name) || ""); return opts.some((o) => o.value === v) ? v : ""; };
  return {
    diagnosticos: many("diagnosticos", DIAGNOSTICOS), isotretinoina: one("isotretinoina", SIM_NAO), receita: one("receita", SIM_NAO),
    procedimentos: many("procedimentos", PROCEDIMENTOS), pele_hoje: many("pele_hoje", PELE_HOJE), protetor_dia: one("protetor_dia", PROTETOR_DIA),
    gestacao: one("gestacao", GESTACAO) || "NAO", ativos: many("ativos", ATIVOS), produtos: many("produtos", PRODUTOS), em: new Date().toISOString(),
  };
}

export type Status = "nao" | "cuidado" | "pode";
export type Item = { id: string; nome: string; status: Status; motivos: string[] };
export type Passo = { img: string; nome: string; como: string; tem: boolean };
export type Resultado = { alertas: string[]; itens: Item[]; combinacoes: string[]; manha: Passo[]; noite: Passo[] };

const PESO: Record<Status, number> = { pode: 0, cuidado: 1, nao: 2 };

export function avaliar(a: Anamnese, p: SkinProfile): Resultado {
  const diag = (v: string) => a.diagnosticos.includes(v);
  const irritada = a.pele_hoje.some((v) => v !== "NORMAL");
  const ferida = a.pele_hoje.includes("FERIDA") || a.pele_hoje.includes("QUEIMADA");
  const iso = a.isotretinoina === "SIM";
  const agressivo = a.procedimentos.includes("PEELING") || a.procedimentos.includes("LASER");
  const cera = a.procedimentos.includes("CERA");
  const gravida = a.gestacao === "GRAVIDA", amamenta = a.gestacao === "AMAMENTANDO", gestacao = gravida || amamenta;
  const rosacea = diag("ROSACEA");
  const sensivel = p.sensibilidade === "MUITO" || rosacea || diag("DERMATITE");
  const semProtetor = a.protetor_dia !== "SEMPRE";

  const item = (id: string, nome: string, regras: [boolean, Status, string][], padrao: string): Item => {
    const valem = regras.filter((r) => r[0]);
    const status = valem.reduce<Status>((s, r) => (PESO[r[1]] > PESO[s] ? r[1] : s), "pode");
    const motivos = valem.filter((r) => r[1] === status).map((r) => r[2]);
    return { id, nome, status, motivos: motivos.length ? motivos : [padrao] };
  };
  const nomeDe = (opts: Opt[], v: string) => opts.find((o) => o.value === v)?.label || v;
  const fortes: [boolean, Status, string][] = [
    [iso, "nao", "Quem usa ou usou isotretinoína não deve usar sem liberação do dermatologista."],
    [irritada, "nao", "A pele está irritada hoje: espere voltar ao normal."],
    [agressivo, "nao", "Você fez peeling ou laser há pouco: siga o prazo do profissional."],
    [cera, "cuidado", "Não use nos dias antes e depois da cera."],
  ];

  const regrasDe: Record<string, Item> = {
    retinol: item("retinol", "Retinol ou retinoide", [...fortes,
      [gestacao, "nao", "Na gravidez e amamentação não se usa retinoide."],
      [rosacea || diag("DERMATITE") || diag("PSORIASE"), "cuidado", "Com o seu diagnóstico, só com orientação do dermatologista."],
      [sensivel, "cuidado", "Pele sensível: comece uma vez por semana."],
      [semProtetor, "cuidado", "Sem protetor todo dia, ele pode manchar a pele."],
    ], "Só à noite, em pouca quantidade, começando 2 vezes por semana."),
    glicolico: item("glicolico", "Ácido glicólico ou lático", [...fortes,
      [rosacea, "nao", "Na rosácea, os dermatologistas orientam evitar."],
      [diag("DERMATITE") || diag("PSORIASE"), "nao", "Costuma irritar a pele com o seu diagnóstico."],
      [gestacao, "cuidado", "Costuma ser aceito em baixa concentração, à noite. Confirme com seu médico."],
      [sensivel, "cuidado", "Pele sensível: pouca quantidade e poucas vezes."],
      [semProtetor, "cuidado", "Deixa a pele mais sensível ao sol: use protetor todo dia."],
    ], "À noite, 2 vezes por semana."),
    salicilico: item("salicilico", "Ácido salicílico", [...fortes,
      [gestacao, "cuidado", "Só em baixa concentração (até 2%) e confirmando com seu médico."],
      [rosacea || diag("DERMATITE") || diag("PSORIASE"), "cuidado", "Pode irritar com o seu diagnóstico."],
      [p.pele === "SECA", "cuidado", "Pode ressecar mais a pele seca."],
    ], "Bom para cravos e espinhas. Comece em dias alternados."),
    vitc: item("vitc", "Vitamina C", [
      [ferida, "nao", "Não passe sobre pele ferida ou queimada."],
      [irritada, "cuidado", "Espere a pele parar de incomodar."],
      [sensivel, "cuidado", "Comece 2 vezes por semana."],
    ], "De manhã, antes do hidratante."),
    niacinamida: item("niacinamida", "Niacinamida", [
      [ferida, "cuidado", "Espere a pele cicatrizar."],
    ], "Costuma ser bem tolerada: manhã ou noite."),
    hialuronico: item("hialuronico", "Ácido hialurônico", [
      [ferida, "cuidado", "Espere a pele cicatrizar."],
    ], "Hidrata: manhã e noite."),
    peroxido: item("peroxido", "Peróxido de benzoíla", [...fortes,
      [gestacao, "cuidado", "Use só com orientação médica."],
      [rosacea || sensivel, "cuidado", "Pode irritar a sua pele."],
      [!diag("ACNE") && !p.pontos.includes("ACNE"), "cuidado", "É para espinha: sem acne, só resseca."],
    ], "Um ponto só em cima da espinha."),
    azelaico: item("azelaico", "Ácido azelaico", [
      [ferida, "nao", "Não passe sobre pele ferida ou queimada."],
      [irritada, "cuidado", "Espere a pele parar de incomodar."],
      [gestacao, "cuidado", "Confirme com seu médico antes."],
      [iso, "cuidado", "Pergunte ao dermatologista antes."],
    ], "Ajuda em manchas, acne e rosácea."),
    hidroquinona: item("hidroquinona", "Hidroquinona", [
      [gestacao, "nao", "Na gravidez e amamentação não se usa."],
      [irritada, "nao", "A pele está irritada hoje."],
      [true, "cuidado", "Só com receita e por tempo limitado."],
    ], ""),
    limpador: item("limpador", "Sabonete facial ou gel", [], "Suave e, se possível, sem perfume."),
    micelar: item("micelar", "Água micelar", [], "Boa para tirar o protetor; depois lave o rosto."),
    hidratante: item("hidratante", "Hidratante", [[ferida, "cuidado", "Não passe sobre feridas abertas."]], "Essencial, manhã e noite."),
    protetor: item("protetor", "Protetor solar", [[ferida, "cuidado", "Não passe sobre feridas abertas; evite o sol."]], "Todo dia, FPS 30 ou mais."),
    esfoliante: item("esfoliante", "Esfoliante com grãos", [
      [irritada || iso || agressivo, "nao", "O atrito machuca a pele neste momento."],
      [rosacea || diag("DERMATITE") || diag("PSORIASE") || diag("ACNE") || p.sensibilidade === "MUITO", "nao", "O atrito piora o seu quadro."],
      [true, "cuidado", "No máximo 1 vez por semana, sem força."],
    ], ""),
    tonico_alcool: item("tonico_alcool", "Tônico com álcool", [
      [sensivel || irritada || iso || p.pele === "SECA", "nao", "O álcool resseca e irrita a sua pele."],
      [true, "cuidado", "O álcool resseca: prefira sem álcool."],
    ], ""),
    perfumado: item("perfumado", "Produto com perfume", [
      [sensivel || irritada, "nao", "O perfume é um irritante comum: troque por sem perfume."],
      [true, "cuidado", "Se arder ou coçar, suspenda."],
    ], ""),
    sabonete_corpo: item("sabonete_corpo", "Sabonete de corpo no rosto", [[true, "nao", "Resseca e irrita o rosto."]], ""),
  };

  const tem = (v: string) => a.ativos.includes(v) || a.produtos.includes(v);
  const itens = [...a.ativos, ...a.produtos].map((v) => regrasDe[v]).filter(Boolean);
  const usavel = (v: string) => tem(v) && regrasDe[v].status !== "nao";

  const alertas: string[] = [];
  if (ferida) alertas.push("Há ferida ou queimadura: pare os ativos. Se doer, inflamar ou não melhorar, procure um médico.");
  else if (irritada) alertas.push("Pele irritada: pause os ativos fortes. Se continuar por mais de uma semana, procure um dermatologista.");
  if (diag("ACNE") || diag("PSORIASE")) alertas.push("Seu diagnóstico pede acompanhamento com dermatologista.");
  if (a.receita === "SIM" || iso) alertas.push("Você usa remédio receitado: não acrescente ativos sem falar com o médico.");
  if (gestacao) alertas.push("Grávida ou amamentando: leve esta lista para o seu médico confirmar.");
  if (p.alergias) alertas.push(`Você informou alergia a: ${p.alergias}. Confira os rótulos.`);
  if (semProtetor) alertas.push("Protetor solar todo dia é o passo mais importante para a sua pele.");

  const combinacoes: string[] = [];
  const acidos = ["glicolico", "salicilico"].filter(usavel);
  if (usavel("retinol") && acidos.length) combinacoes.push("Retinol e ácido nunca na mesma noite: alterne os dias.");
  if (usavel("retinol") && usavel("peroxido")) combinacoes.push("Retinol e peróxido de benzoíla em horários diferentes.");
  if (usavel("vitc") && acidos.length) combinacoes.push("Vitamina C de manhã; ácido só à noite.");
  if (acidos.length === 2) combinacoes.push("Não some dois ácidos no mesmo dia.");

  // Rotina: só entra o que está liberado ("pode"). O que é "com cuidado" fica na lista, para ela introduzir devagar.
  const liberado = (v: string) => tem(v) && regrasDe[v].status === "pode";
  const limpeza: Passo = { img: "apl-limpeza", nome: "Limpeza suave", como: "Gel ou leite sem perfume, massageando em círculos por 30 a 60 segundos.", tem: tem("limpador") };
  const hidratante: Passo = { img: "apl-hidratante", nome: "Hidratante", como: "No rosto e pescoço, de baixo para cima.", tem: tem("hidratante") };
  const protetor: Passo = { img: "apl-protetor", nome: "Protetor solar", como: "Dois dedos de produto, FPS 30 ou mais. Reaplique ao longo do dia.", tem: tem("protetor") };
  const USO: Record<string, [string, string]> = {
    niacinamida: ["apl-serum", "Poucas gotas, do centro para fora."], vitc: ["apl-serum", "Poucas gotas, do centro para fora."],
    hialuronico: ["apl-serum", "Poucas gotas na pele levemente úmida."], azelaico: ["apl-serum", "Camada fina no rosto."],
    retinol: ["apl-retinol", "Quantidade de uma ervilha, longe dos olhos, dos cantos do nariz e da boca. Comece 2 vezes por semana."],
    salicilico: ["apl-acido", "Camada fina, longe dos olhos e da boca. Dias alternados."],
    glicolico: ["apl-acido", "Camada fina, longe dos olhos e da boca. 2 vezes por semana."],
  };
  const passoAtivo = (v: string, have = true): Passo => ({ img: USO[v][0], nome: nomeDe(ATIVOS, v), como: USO[v][1], tem: have });
  const escolher = (ordem: string[]) => ordem.find(liberado);

  const diurno = escolher(diag("MELASMA") || p.pontos.includes("MANCHAS") ? ["vitc", "azelaico", "niacinamida", "hialuronico"] : ["niacinamida", "vitc", "hialuronico"]);
  const noturno = irritada || iso || agressivo ? undefined : escolher(["retinol", "azelaico", "salicilico", "glicolico"]);
  const calmante = escolher(["niacinamida", "hialuronico"]);
  const manha: Passo[] = [limpeza, ...(diurno ? [passoAtivo(diurno)] : ferida ? [] : [passoAtivo("niacinamida", false)]), hidratante, protetor];
  const noite: Passo[] = [limpeza, ...(noturno ? [passoAtivo(noturno)] : calmante ? [passoAtivo(calmante)] : []), hidratante];

  return { alertas, itens, combinacoes, manha, noite };
}

/** Resumo para a IA do Skincare respeitar a anamnese ao montar a rotina. */
export function resumoParaIA(a: Anamnese, p: SkinProfile): string {
  const r = avaliar(a, p);
  const lista = (s: Status) => r.itens.filter((i) => i.status === s).map((i) => `${i.nome} (${i.motivos.join(" ")})`).join("; ") || "nenhum";
  const diag = a.diagnosticos.filter((v) => v !== "NENHUM").map((v) => DIAGNOSTICOS.find((o) => o.value === v)?.label).join(", ") || "nenhum";
  return `ANAMNESE DA CLIENTE (obrigatório respeitar): diagnósticos: ${diag}. ` +
    `NÃO INCLUIR na rotina: ${lista("nao")}. Usar com cautela: ${lista("cuidado")}. ${r.alertas.join(" ")}\n\n`;
}

"use server";
import OpenAI from "openai";
import { redirect } from "next/navigation";
import { withProfile } from "./profile-session";
import { bumpAndCheckAiUsage } from "./limits";
import { hasCuidese } from "./extras";
import { bounce } from "./action-error";
import { flash } from "./flash";
import { parseAiJson } from "./ai-json";
import {
  FIO, ESPESSURA, COMPRIMENTO, COURO, QUIMICA, TEMPO_QUIMICA, QUEIXAS, ELASTICIDADE, POROSIDADE, LAVAGEM, CALOR, SOL,
  OBJETIVOS, VEZES_SEMANA, ORCAMENTO, STEP_TYPES, labelOf, labelsOf,
  type Opt, type Answers, type HairPlan, type HairWeek, type HairStep,
} from "./hair-options";

const BACK = "/cuidese/cronograma";

const one = (f: FormData, name: string, opts: Opt[]): string => {
  const v = String(f.get(name) || "");
  return opts.some((o) => o.value === v) ? v : "";
};
const many = (f: FormData, name: string, opts: Opt[], max = 12): string[] =>
  f.getAll(name).map(String).filter((v, i, a) => opts.some((o) => o.value === v) && a.indexOf(v) === i).slice(0, max);
const text = (f: FormData, name: string, max: number): string => String(f.get(name) || "").replace(/\s+/g, " ").trim().slice(0, max);

/** Lista de produtos digitada (um por linha, ou separados por ponto e vírgula; sem quebra, aceita vírgulas). */
function productList(raw: FormDataEntryValue | null): string[] {
  let parts = String(raw || "").split(/[\n;]+/);
  if (parts.length === 1) parts = parts[0].split(",");
  return parts.map((p) => p.replace(/\s+/g, " ").trim().slice(0, 90)).filter(Boolean).filter((v, i, a) => a.indexOf(v) === i).slice(0, 15);
}

function readAnswers(f: FormData): Answers {
  return {
    fio: one(f, "fio", FIO), espessura: one(f, "espessura", ESPESSURA), comprimento: one(f, "comprimento", COMPRIMENTO),
    couro: one(f, "couro", COURO), quimica: many(f, "quimica", QUIMICA), tempo_quimica: one(f, "tempo_quimica", TEMPO_QUIMICA),
    queixas: many(f, "queixas", QUEIXAS), elasticidade: one(f, "elasticidade", ELASTICIDADE), porosidade: one(f, "porosidade", POROSIDADE),
    lavagem: one(f, "lavagem", LAVAGEM), calor: one(f, "calor", CALOR), sol: one(f, "sol", SOL),
    objetivos: many(f, "objetivos", OBJETIVOS, 3), vezes_semana: one(f, "vezes_semana", VEZES_SEMANA), orcamento: one(f, "orcamento", ORCAMENTO),
    gestante: f.get("gestante") === "1", alergias: text(f, "alergias", 160), produtos_atuais: text(f, "produtos_atuais", 240),
    meus_produtos: productList(f.get("meus_produtos")),
  };
}

const strs = (v: unknown, max: number, len: number): string[] =>
  Array.isArray(v) ? v.map((x) => String(x ?? "").trim().slice(0, len)).filter(Boolean).slice(0, max) : [];

/** Nunca confia no JSON da IA: normaliza, limita tamanhos e gera os ids das etapas no servidor. */
function normalizePlan(raw: any, vezes: number): HairPlan | null {
  if (!raw || typeof raw !== "object" || !Array.isArray(raw.semanas)) return null;
  const semanas: HairWeek[] = [];
  for (const w of raw.semanas.slice(0, 8)) {
    const numero = semanas.length + 1;
    const etapas: HairStep[] = [];
    for (const e of Array.isArray(w?.etapas) ? w.etapas.slice(0, Math.max(vezes, 1) + 1) : []) {
      const tipo = String(e?.tipo || "").toUpperCase();
      const titulo = String(e?.titulo || "").trim().slice(0, 90);
      if (!STEP_TYPES[tipo] || !titulo) continue;
      etapas.push({
        id: `s${numero}-${etapas.length + 1}`, tipo, titulo,
        como_fazer: String(e?.como_fazer || "").trim().slice(0, 700),
        preferir: strs(e?.preferir, 6, 90), evitar: strs(e?.evitar, 5, 90), exemplos: strs(e?.exemplos, 4, 110),
        produto: String(e?.produto || "").trim().slice(0, 110), produto_nota: String(e?.produto_nota || "").trim().slice(0, 260),
      });
    }
    if (etapas.length) semanas.push({ numero, foco: String(w?.foco || "").trim().slice(0, 140), etapas });
  }
  if (semanas.length < 3) return null;
  const resumo = String(raw.resumo || "").trim().slice(0, 1200);
  if (!resumo) return null;
  const pr = raw.produtos && typeof raw.produtos === "object" ? raw.produtos : null;
  const produtos = pr ? {
    analise: String(pr.analise || "").trim().slice(0, 600),
    usar: (Array.isArray(pr.usar) ? pr.usar : []).slice(0, 15).map((u: any) => ({ produto: String(u?.produto || "").trim().slice(0, 110), onde: String(u?.onde || "").trim().slice(0, 90), quando: String(u?.quando || "").trim().slice(0, 90) })).filter((u: any) => u.produto),
    fora: (Array.isArray(pr.fora) ? pr.fora : []).slice(0, 15).map((u: any) => ({ produto: String(u?.produto || "").trim().slice(0, 110), motivo: String(u?.motivo || "").trim().slice(0, 240) })).filter((u: any) => u.produto),
    faltam: strs(pr.faltam, 6, 180),
  } : null;
  return {
    resumo,
    perfil: (Array.isArray(raw.perfil) ? raw.perfil : []).slice(0, 7)
      .map((p: any) => ({ rotulo: String(p?.rotulo || "").trim().slice(0, 40), valor: String(p?.valor || "").trim().slice(0, 120) }))
      .filter((p: any) => p.rotulo && p.valor),
    prioridades: strs(raw.prioridades, 5, 140),
    justificativa_periodo: String(raw.justificativa_periodo || "").trim().slice(0, 700),
    semanas, dicas: strs(raw.dicas, 6, 200), alerta: String(raw.alerta || "").trim().slice(0, 400),
    ...(produtos && (produtos.usar.length || produtos.fora.length || produtos.faltam.length || produtos.analise) ? { produtos } : {}),
  };
}

function productBlock(a: Answers, nPhotos: number): string {
  const lista = a.meus_produtos || [];
  if (!lista.length && !nPhotos) return "";
  return `PRODUTOS DE CABELO QUE A CLIENTE JÁ TEM (use-os):\n${lista.length ? lista.map((p) => `- ${p}`).join("\n") : "- (nenhum digitado)"}\n` +
    (nPhotos ? `As ${nPhotos} imagem(ns) anexada(s) mostram embalagens e rótulos dos produtos dela: identifique cada produto (nome, marca, tipo, se é shampoo, condicionador, máscara, ampola, leave-in, óleo, protetor térmico etc., e os ativos que conseguir ler). Não invente o que não estiver legível.\n` : "") +
    `MONTE O CRONOGRAMA A PARTIR DESSES PRODUTOS:\n` +
    `a) Em cada etapa preencha "produto" com o produto DELA mais adequado àquela etapa (hidratação, nutrição, reconstrução...) e "produto_nota" com a orientação de uso: quanto aplicar, tempo de pausa, enxágue e qual shampoo, condicionador ou leave-in dela usar antes e depois.\n` +
    `b) Distribua os produtos ao longo das semanas alternando hidratação, nutrição e reconstrução conforme a necessidade do fio, sem exagerar na reconstrução (proteínas) para não ressecar; respeite o limite de vezes por semana.\n` +
    `c) Se um produto dela não serve (muito agressivo para o couro cabeludo, redundante, incompatível com a química ou com a porosidade), NÃO o use e liste em produtos.fora com o motivo.\n` +
    `d) Se faltar um tipo de produto importante para o objetivo ou para o cabelo (por exemplo uma máscara de reconstrução, um protetor térmico para quem usa calor, um shampoo adequado ao couro), deixe "produto" vazio na etapa que depende dele e liste em produtos.faltam o tipo de produto e os componentes-chave a procurar (sem marca obrigatória).\n` +
    `e) Produto que não deu para identificar: liste em produtos.fora com o motivo "não consegui identificar".\n` +
    `f) Inclua no JSON o objeto "produtos": {"analise":"2 a 3 frases sobre o conjunto de produtos dela","usar":[{"produto":"...","onde":"Semana ou etapa em que entra","quando":"frequência"}],"fora":[{"produto":"...","motivo":"..."}],"faltam":["..."]}. Cada etapa também pode trazer "produto" e "produto_nota".\n\n`;
}

function buildPrompt(a: Answers, nPhotos = 0): string {
  const vezes = Number(a.vezes_semana) || 2;
  return (
    `Você é uma especialista em cuidados capilares (tricologia estética e cronograma capilar), conversando com a cliente em português do Brasil, com tom acolhedor e objetivo. ` +
    `Com base nas respostas abaixo, faça um DIAGNÓSTICO do cabelo e monte um CRONOGRAMA CAPILAR em semanas.\n\n` +
    `RESPOSTAS DA CLIENTE:\n` +
    `- Tipo de fio: ${labelOf(FIO, a.fio)}; espessura: ${labelOf(ESPESSURA, a.espessura) || "não informada"}; comprimento: ${labelOf(COMPRIMENTO, a.comprimento) || "não informado"}.\n` +
    `- Couro cabeludo: ${labelOf(COURO, a.couro) || "não informado"}.\n` +
    `- Química: ${labelsOf(QUIMICA, a.quimica) || "não informada"}; última química: ${labelOf(TEMPO_QUIMICA, a.tempo_quimica) || "não informada"}.\n` +
    `- Queixas: ${labelsOf(QUEIXAS, a.queixas) || "nenhuma marcada"}.\n` +
    `- Teste de elasticidade do fio molhado: ${labelOf(ELASTICIDADE, a.elasticidade) || "não informado"}. Teste de porosidade (fio na água): ${labelOf(POROSIDADE, a.porosidade) || "não informado"}.\n` +
    `- Lava o cabelo: ${labelOf(LAVAGEM, a.lavagem) || "não informado"}. Calor (chapinha, secador, babyliss): ${labelOf(CALOR, a.calor) || "não informado"}. Exposição a sol, praia ou piscina: ${labelOf(SOL, a.sol) || "não informada"}.\n` +
    `- Objetivos: ${labelsOf(OBJETIVOS, a.objetivos) || "não informados"}.\n` +
    `- Consegue fazer tratamento ${vezes} vez(es) por semana. Orçamento por produto: ${labelOf(ORCAMENTO, a.orcamento) || "flexível"}.\n` +
    `- Gestante ou amamentando: ${a.gestante ? "SIM (evite ativos não recomendados nesse período e sugira confirmar com o médico)" : "não"}.\n` +
    `- Alergias ou sensibilidades: ${a.alergias || "nenhuma informada"}. Produtos que já usa: ${a.produtos_atuais || "não informados"}.\n\n` +
    `REGRAS:\n` +
    `1. Escolha o período do ciclo (total de semanas, entre 4 e 8) conforme a NECESSIDADE real do cabelo: danos fortes, química recente, quebra ou transição pedem ciclos mais longos; cabelo saudável, ciclos curtos de manutenção. Explique em "justificativa_periodo" em NO MÁXIMO 2 frases curtas.\n` +
    `2. Cada semana deve ter EXATAMENTE ${vezes} etapa(s), uma por lavagem de tratamento. Alterne hidratação, nutrição e reconstrução conforme a necessidade (o equilíbrio é o ponto central: elasticidade que estica e não volta pede mais reconstrução; fio que quebra logo e ressecado pede hidratação e nutrição; evite excesso de reconstrução, que deixa o fio rígido). Pode usar limpeza profunda (ex.: 1 vez a cada 2 a 4 semanas) e cuidado do couro cabeludo quando fizer sentido.\n` +
    `3. Tipos permitidos em "tipo": HIDRATACAO, NUTRICAO, RECONSTRUCAO, LIMPEZA_PROFUNDA, COURO_CABELUDO, FINALIZACAO.\n` +
    `4. Em cada etapa, informe: "titulo" curto; "como_fazer" com o passo a passo prático (quantidade, tempo de pausa, enxágue); "preferir" com 3 a 5 componentes ou ativos que o produto deve conter (ex.: na hidratação, pantenol, ureia, glicerina, aloe vera, ácido hialurônico; na nutrição, óleos e manteigas como argan, karité, coco, murumuru, ceramidas; na reconstrução, aminoácidos, queratina hidrolisada, proteínas de arroz ou trigo, colágeno); "evitar" com 1 a 3 itens (ingredientes ou práticas) para o caso dela; "exemplos" com até 3 tipos de produto ou linhas de referência do mercado brasileiro adequadas ao orçamento (apenas sugestões; a cliente deve conferir o rótulo).\n` +
    `5. Respeite alergias, gravidez, química recente e sensibilidade do couro cabeludo. Não faça diagnóstico médico: se houver queda intensa, descamação persistente ou irritação, indique no campo "alerta" procurar um dermatologista ou tricologista.\n` +
    `6. Seja realista e específica para este cabelo; nada genérico.\n\n` +
    `` + productBlock(a, nPhotos) + `Responda APENAS JSON neste formato: {"resumo":"diagnóstico em 3 a 5 frases","perfil":[{"rotulo":"Tipo de fio","valor":"..."},{"rotulo":"Porosidade","valor":"..."},{"rotulo":"Elasticidade","valor":"..."},{"rotulo":"Couro cabeludo","valor":"..."},{"rotulo":"Necessidade principal","valor":"..."}],"prioridades":["..."],"total_semanas":6,"justificativa_periodo":"...","semanas":[{"numero":1,"foco":"...","etapas":[{"tipo":"HIDRATACAO","titulo":"...","como_fazer":"...","preferir":["..."],"evitar":["..."],"exemplos":["..."]}]}],"dicas":["..."],"alerta":""}`
  );
}

/** Questionário respondido: a IA faz o diagnóstico e monta o ciclo. O ciclo anterior (se houver) é encerrado. */
export async function submitHairQuestionnaire(f: FormData) {
  const answers = readAnswers(f);
  const keep = { a: JSON.stringify(answers) };
  if (!answers.fio) bounce(BACK, "Escolha o tipo de fio para continuar.", keep);
  if (!answers.couro) bounce(BACK, "Conte como é o seu couro cabeludo.", keep);
  if (!answers.vezes_semana) bounce(BACK, "Diga quantas vezes por semana você consegue fazer um tratamento.", keep);
  if (!answers.quimica.length) bounce(BACK, "Marque o que já foi feito no cabelo (ou \"Nenhuma\").", keep);
  if (!process.env.OPENAI_API_KEY) bounce(BACK, "A IA não está configurada no momento.", keep);

  // Fase 1: confere o limite de IA (sem manter conexão presa durante a chamada).
  const budget = await withProfile(async (c, userId) => {
    if (!(await hasCuidese(c, userId))) return { ok: false, message: "O Cuide-se é um extra do seu plano. Veja como liberar em Assinatura → Extras." };
    return bumpAndCheckAiUsage(c, userId);
  });
  if (!budget) redirect("/");
  if (!budget.ok) bounce(BACK, budget.message || "Limite de operações de IA atingido.", keep);

  // Fase 2: IA.
  // Fotos dos rótulos (opcional, até 6): vão só para a leitura da IA, não ficam guardadas.
  const photos: string[] = [];
  for (const file of f.getAll("foto_produtos")) {
    if (!(file instanceof File) || file.size === 0 || photos.length >= 6) continue;
    if (!file.type.startsWith("image/")) bounce(BACK, "Envie as fotos dos produtos como imagem.", keep);
    if (file.size > 8 * 1024 * 1024) bounce(BACK, "Uma das fotos é muito grande (limite de 8 MB).", keep);
    photos.push(`data:${file.type};base64,${Buffer.from(await file.arrayBuffer()).toString("base64")}`);
  }
  answers.fotos_produtos = photos.length;

  let plan: HairPlan | null = null;
  try {
    const out = await new OpenAI({ timeout: 150000 }).responses.create({
      model: process.env.OPENAI_VISION_MODEL || "gpt-4.1-mini",
      input: [{ role: "user", content: [{ type: "input_text", text: buildPrompt(answers, photos.length) }, ...photos.map((u) => ({ type: "input_image" as const, image_url: u, detail: "auto" as const }))] }],
    });
    plan = normalizePlan(parseAiJson(out.output_text), Number(answers.vezes_semana) || 2);
  } catch (e) {
    console.error("submitHairQuestionnaire: IA falhou:", e);
    bounce(BACK, "Não consegui montar o cronograma agora (IA indisponível). Tente de novo em instantes.", keep);
  }
  if (!plan) bounce(BACK, "A resposta da IA veio incompleta. Tente gerar de novo.", keep);

  // Fase 3: encerra o ciclo anterior e grava o novo.
  const finalPlan: HairPlan = plan;
  const weeks = finalPlan.semanas.length;
  const saved = await withProfile(async (c) => {
    await c.query("UPDATE hair_cycles SET status='COMPLETED', completed_at=now() WHERE status='ACTIVE'");
    await c.query(
      "INSERT INTO hair_cycles(tenant_id,user_id,answers,plan,weeks,ends_at) VALUES(current_setting('app.tenant_id')::uuid,current_setting('app.user_id')::uuid,$1::jsonb,$2::jsonb,$3::int,now()+($3::int * interval '7 days'))",
      [JSON.stringify(answers), JSON.stringify(finalPlan), weeks],
    );
    return true;
  });
  if (!saved) redirect("/");
  await flash(`Cronograma pronto: ciclo de ${weeks} semanas.`);
  redirect(BACK);
}

/** Marca (ou desmarca) uma etapa do ciclo ativo como feita. */
export async function toggleHairStep(f: FormData) {
  const cycleId = String(f.get("cycle_id") || ""), stepId = String(f.get("step_id") || "");
  const back = String(f.get("return_to") || "") === "/home" ? "/home" : BACK; // só volta para a Home ou para o cronograma
  if (!/^[0-9a-f-]{36}$/i.test(cycleId) || !/^s\d{1,2}-\d{1,2}$/.test(stepId)) bounce(back, "Etapa inválida.");
  const r = await withProfile(async (c, userId) => {
    if (!(await hasCuidese(c, userId))) return { state: "locked" as const };
    const cy = (await c.query("SELECT plan FROM hair_cycles WHERE id=$1 AND status='ACTIVE'", [cycleId])).rows[0];
    if (!cy) return { state: "gone" as const };
    const steps: HairStep[] = (cy.plan?.semanas || []).flatMap((w: HairWeek) => w.etapas || []);
    const step = steps.find((s) => s.id === stepId);
    if (!step) return { state: "gone" as const };
    const del = await c.query("DELETE FROM hair_cycle_logs WHERE cycle_id=$1 AND step_id=$2", [cycleId, stepId]);
    let state: "done" | "undone" = "undone";
    if (!del.rowCount) {
      await c.query(
        "INSERT INTO hair_cycle_logs(cycle_id,step_id,tenant_id,user_id) VALUES($1,$2,current_setting('app.tenant_id')::uuid,current_setting('app.user_id')::uuid) ON CONFLICT DO NOTHING",
        [cycleId, stepId],
      );
      state = "done";
    }
    const doneCount = Number((await c.query("SELECT count(*)::int n FROM hair_cycle_logs WHERE cycle_id=$1", [cycleId])).rows[0].n);
    return { state, title: step.titulo, all: doneCount >= steps.length };
  });
  if (!r) redirect("/");
  if (r.state === "locked") bounce(back, "O Cuide-se é um extra do seu plano. Veja como liberar em Assinatura → Extras.");
  if (r.state === "gone") bounce(back, "Esse ciclo não está mais ativo.");
  if (r.state === "done") {
    await flash(r.all ? "Ciclo completo! Responda o novo questionário para gerar o próximo." : `Etapa registrada: ${r.title}.`);
  } else {
    await flash("Registro desfeito.", "info");
  }
  redirect(back);
}

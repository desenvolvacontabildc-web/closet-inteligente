import "server-only";
import OpenAI from "openai";
import { Client } from "minio";
import { parseAiJson } from "./ai-json";
import { CABELOS, ESTILOS, baseDoDossie, etapas, normalizar, type Dossie } from "@/components/consultoria-data";

export const storage = new Client({ endPoint: (process.env.S3_ENDPOINT || "http://storage:9000").replace(/^https?:\/\//, "").split(":")[0], port: 9000, useSSL: false, accessKey: process.env.S3_ACCESS_KEY_ID || "closet-web", secretKey: process.env.S3_SECRET_ACCESS_KEY || "" });
export const bucket = () => process.env.S3_BUCKET || "closet-private";

export async function readObject(key: string): Promise<Buffer> {
  const chunks: Buffer[] = [];
  for await (const chunk of (await storage.getObject(bucket(), key)) as AsyncIterable<Buffer>) chunks.push(Buffer.from(chunk));
  return Buffer.concat(chunks);
}

export type DraftInput = {
  answers: Record<string, any>;
  dossier: any;
  items: { id: string; name: string; category: string; color: string | null }[];
  closetType: string;
  photos: Record<string, string>;
};

const NOME_FOTO: Record<string, string> = { rosto: "rosto", frente: "corpo de frente", lado: "corpo de lado", amado: "um look que a cliente ama" };

function respostas(a: Record<string, any>, fem: boolean): string {
  return etapas(fem).map((e) => `## ${e.titulo}\n` + e.campos.map((c) => {
    let v = a[c.nome];
    if (c.tipo === "estilos") v = (Array.isArray(v) ? v : []).map((id: string) => ESTILOS.find((x) => x.id === id)?.nome).join(" > ");
    else if (c.tipo === "cabelos") v = (Array.isArray(v) ? v : []).map((id: string) => CABELOS.find((x) => x.id === id)?.nome).join(", ");
    else if (Array.isArray(v)) v = v.join(", ");
    return `- ${c.rotulo}: ${v || "não respondeu"}`;
  }).join("\n")).join("\n");
}

/** Monta o rascunho do dossiê a partir de TUDO que a cliente informou. A profissional revisa antes da entrega. */
export async function gerarDossie(input: DraftInput): Promise<Dossie & { nota_interna: string }> {
  const fem = input.closetType !== "MASCULINO";
  const base = baseDoDossie(input.answers, input.dossier, fem);
  const prompt =
    `Você é consultora de imagem e estilo experiente e vai escrever o rascunho de um dossiê individual, que uma profissional revisará. ` +
    `Escreva em português do Brasil, falando diretamente com ${fem ? "a cliente (no feminino)" : "o cliente (no masculino)"}.\n\n` +
    `MÉTODO OBRIGATÓRIO\n` +
    `1. Parta dos DADOS DESTA PESSOA. Cada recomendação precisa dizer, no próprio texto, em qual resposta, medida, cor ou peça se apoia (ex.: "como você fica muito sentada e sente calor", "pelas suas medidas", "o blazer que você já usa").\n` +
    `2. É PROIBIDO texto genérico que serviria para qualquer pessoa. Se uma frase continuaria verdadeira para outra cliente qualquer, reescreva ou apague.\n` +
    `3. Silhueta, estilo predominante e cartela de cores já foram definidos abaixo (BASE). Não os troque. Se a foto parecer divergir da silhueta calculada, diga isso no campo "nota_interna".\n` +
    `4. Respeite o que ela não usa, o que incomoda, o dress code, o clima, a rotina e o orçamento. Nunca sugira compra acima do orçamento; se for "Nada agora", sugira usos novos para o que ela já tem.\n` +
    `5. Nunca fale em peso, emagrecer, defeito ou "esconder". Fale em equilíbrio, proporção e no que ela escolheu destacar ou suavizar.\n` +
    `6. Os looks usam SOMENTE peças da lista do closet, pelo id. Cada look precisa ser vestível (parte de cima e de baixo, ou vestido/macacão, e calçado quando houver). Cubra as ocasiões que ela marcou, em especial a situação difícil que descreveu. Se faltar peça para uma ocasião, diga em "comprar".\n` +
    `7. Se uma informação estiver faltando ou a foto não permitir ver, não invente.\n` +
    `8. Todos os campos, menos "nota_interna", serão lidos por ${fem ? "a cliente" : "o cliente"}: não escreva observações de bastidor, dúvidas, "conferir", "rascunho" nem comentários sobre estas instruções. O que a profissional precisa conferir vai somente em "nota_interna".\n\n` +
    (!fem ? `CABELO E BARBA\n- Deixe "quero" e "perfil" como listas vazias. Em "finalizacao", indique corte, comprimento, acabamento e barba pelo formato do rosto, textura, rotina e o que ele quer transmitir.\n\n` :
    `CABELO\n` +
    `- Catálogo de cortes (use somente estes ids): ${CABELOS.map((c) => `${c.id}=${c.nome}`).join("; ")}.\n` +
    `- "quero": avalie cada corte que ela escolheu à luz do rosto, da textura, da rotina e do que ela quer transmitir: se funciona, como adaptar (comprimento, repartição, franja, camadas) e o que exige de manutenção. Seja honesta quando não for o melhor, e diga a alternativa. Se ela não escolheu nenhum, deixe vazio.\n` +
    `- "perfil": 2 ou 3 cortes que o PERFIL dela sugere, respeitando a textura natural e a química atual, e explicando o que cada um comunica. Se ela não quer mexer no cabelo, sugira formas de arrumar e prender sem cortar.\n` +
    `- "finalizacao": repartição, acabamento, cor (conforme a cartela) e cuidado que cabe no tempo dela.\n\n`) +
    `BASE (definida pelo método, não alterar)\n${base.map((b) => `- ${b.titulo}. ${b.texto}`).join("\n")}\n\n` +
    `RESPOSTAS\n${respostas(input.answers, fem)}\n\n` +
    `COLORIMETRIA\n${input.dossier ? JSON.stringify(input.dossier).slice(0, 4000) : "não feita"}\n\n` +
    `PEÇAS DO CLOSET (id, nome, categoria, cor)\n${JSON.stringify(input.items.map((i) => [i.id, i.name, i.category, i.color || ""]))}\n\n` +
    `Responda SOMENTE um JSON com: ` +
    `{"frase":"a imagem dela em uma ou duas frases",` +
    `"estilo_titulo":"ex.: Clássico com toque romântico",` +
    `"estilo_texto":"o que isso significa na prática, para a vida dela (4 a 6 frases)",` +
    `"pontos_fortes":["3 a 5, concretos"],` +
    `"rosto":[{"titulo":"Decote|Gola|Brinco|Colar|Óculos|Maquiagem perto do rosto","texto":"o que usar e por quê, para o rosto dela"}],` +
    `"cabelo":{"quero":[{"id":"id do catálogo","texto":"..."}],"perfil":[{"id":"id do catálogo","texto":"..."}],"finalizacao":"..."},` +
    `"corpo":[{"titulo":"Parte de cima|Calça|Saia|Vestido|Blazer|Cintura|Comprimentos|Sapato|Tecidos|Tamanho de bolsa e acessórios","texto":"modelagem, comprimento e por quê, pelas proporções dela"}],` +
    `"looks":[{"ocasiao":"...","titulo":"...","porque":"por que este look funciona para ela nesta ocasião","pecas":["id","id","id"]}],` +
    `"comprar":[{"titulo":"peça, cor e modelagem exatas","texto":"com o que dela combina e qual problema resolve, dentro do orçamento"}],` +
    `"evitar":["4 a 6, cada um com o motivo"],` +
    `"plano":[{"titulo":"Semana 1: ...","texto":"ações concretas com as peças dela"},{"titulo":"Semana 2: ..."},{"titulo":"Semana 3: ..."},{"titulo":"Semana 4: ..."}],` +
    `"maquiagem":"tons e intensidade que conversam com a cartela e a rotina dela",` +
    `"recado":"mensagem curta, calorosa e pessoal dirigida a ${fem ? "ela" : "ele"}, para a profissional ajustar e assinar",` +
    `"nota_interna":"só para a profissional: o que conferir antes de liberar"}. ` +
    `Entregue de 6 a 8 looks quando o closet permitir.`;

  const content: any[] = [{ type: "input_text", text: prompt }];
  for (const [kind, key] of Object.entries(input.photos)) {
    try {
      const buf = await readObject(key);
      content.push({ type: "input_text", text: `Foto: ${NOME_FOTO[kind] || kind}` });
      content.push({ type: "input_image", image_url: `data:image/jpeg;base64,${buf.toString("base64")}`, detail: kind === "rosto" || kind === "frente" ? "high" : "low" });
    } catch (e) { console.error("consultoria: não leu a foto", kind, e); }
  }
  const ai = new OpenAI();
  const models = [process.env.OPENAI_CONSULTORIA_MODEL || "gpt-4.1", process.env.OPENAI_VISION_MODEL || "gpt-4.1-mini"];
  let parsed: any = null, last: unknown = null;
  for (const model of models) {
    try {
      const out = await ai.responses.create({ model, input: [{ role: "user", content }] });
      parsed = parseAiJson(out.output_text);
      if (parsed) break;
    } catch (e) { last = e; console.error("consultoria: modelo falhou:", model, e); }
  }
  if (!parsed) throw last || new Error("A IA não devolveu um dossiê válido.");
  // nota_interna fica só no rascunho: ao salvar ou liberar, normalizar() a descarta.
  if (!fem && parsed.cabelo) parsed.cabelo = { ...parsed.cabelo, quero: [], perfil: [] };
  return { ...normalizar(parsed, new Set(input.items.map((i) => i.id))), base, nota_interna: String(parsed.nota_interna || "").slice(0, 1500) };
}

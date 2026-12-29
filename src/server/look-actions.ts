"use server";
import OpenAI, { toFile } from "openai";
import { shrinkRef } from "./ref-image";
import { randomUUID } from "node:crypto";
import { Client } from "minio";
import { redirect } from "next/navigation";
import { withProfile } from "./profile-session";
import { bumpAndCheckAiUsage, checkImageAllowance, consumeImageAllowance } from "./limits";
import { closetKindC, closetNote, closetImageNote } from "./closet-type";
import { bounce } from "./action-error";
import { flash } from "./flash";
import { fetchCurrentWeather } from "./weather";
const store = new Client({ endPoint: (process.env.S3_ENDPOINT || "http://storage:9000").replace(/^https?:\/\//, "").split(":")[0], port: 9000, useSSL: false, accessKey: process.env.S3_ACCESS_KEY_ID || "closet-web", secretKey: process.env.S3_SECRET_ACCESS_KEY || "" });
async function readObject(key: string): Promise<Buffer> {
  const chunks: Buffer[] = [];
  for await (const ch of await store.getObject(process.env.S3_BUCKET || "closet-private", key) as any) chunks.push(Buffer.from(ch));
  return Buffer.concat(chunks);
}

/** Toda geração por IA deste arquivo segue 3 fases -- ler (transação curta), chamar a IA
 * (sem nenhuma conexão do pool presa) e gravar (nova transação curta) -- pra nunca travar o
 * pool de conexões do banco durante uma chamada externa que pode levar bastante tempo. */

/** Fase 1 da ilustração: monta o prompt e junta as referências de foto, sem chamar a IA. */
async function prepareIllustration(c: any, userId: string, itemIds: string[], description: string, style: "REALISTA" | "AVATAR" | "ILUSTRACAO"): Promise<
  | { ok: true; promptBase: string; refs: { key: string; type: string; px?: number }[]; hasIdentityRef: boolean }
  | { ok: false; result: "NO_AVATAR" }
> {
  // Closet infantil: nunca usa foto de corpo nem avatar; a imagem é sempre uma ilustração genérica.
  const ck = await closetKindC(c, userId);
  if (ck.type === "INFANTIL") style = "ILUSTRACAO";
  // Uma foto de referência por peça do look (até 4) -- com menos peças com foto real, a IA
  // precisa "adivinhar" as demais só pelo nome e acaba inventando cor/corte errado.
  const photos = (await c.query(
    // Prefere a FOTO DE CATÁLOGO da peça (só a peça, fundo liso) à foto original, que muitas vezes mostra a pessoa com outras
    // roupas e fazia a IA copiar a peça errada. Só vale se foi gerada depois da foto mais recente (senão está desatualizada).
    `SELECT DISTINCT ON (p.item_id) p.item_id,
       CASE WHEN ci.standard_object_key IS NOT NULL AND ci.standard_at >= p.created_at THEN ci.standard_object_key ELSE p.object_key END AS object_key,
       CASE WHEN ci.standard_object_key IS NOT NULL AND ci.standard_at >= p.created_at THEN COALESCE(ci.standard_content_type, 'image/png') ELSE p.content_type END AS content_type,
       (ci.standard_object_key IS NOT NULL AND ci.standard_at >= p.created_at) AS is_catalog
     FROM closet_item_photos p JOIN closet_items ci ON ci.id = p.item_id
     WHERE p.item_id = ANY($1::uuid[]) ORDER BY p.item_id, p.created_at DESC LIMIT 4`,
    [itemIds],
  )).rows;
  let avatarKey: string | null = null;
  if (style === "AVATAR") {
    const avatarRow = (await c.query("SELECT avatar_illustration_object_key FROM profiles WHERE user_id=$1", [userId])).rows[0];
    avatarKey = avatarRow?.avatar_illustration_object_key || null;
    if (!avatarKey) return { ok: false, result: "NO_AVATAR" };
  }
  let likenessRef: { key: string; type: string } | null = null;
  if (style === "REALISTA") {
    const bodyRow = (await c.query("SELECT body_photo_object_key, body_photo_content_type FROM profiles WHERE user_id=$1", [userId])).rows[0];
    if (bodyRow?.body_photo_object_key) likenessRef = { key: bodyRow.body_photo_object_key, type: bodyRow.body_photo_content_type || "image/jpeg" };
  }
  // Nunca inventar peça de roupa ou acessório extra, nem alterar cor/estampa das peças reais
  // referenciadas -- pra não parecer que a cliente tem algo que ela não tem.
  // Ficha de cada peça (comprimento, mangas, modelagem, tecido): sem isso a IA "adivinha" pelo nome e já
  // tratou short-saia curto como saia longa, ou regata como blusa de manga.
  const specRows = (await c.query(
    "SELECT name, color, description, attributes FROM closet_items WHERE id = ANY($1::uuid[])", [itemIds],
  )).rows;
  const fichas = specRows.map((r: any) => {
    const a = (r.attributes || {}) as Record<string, string>;
    const parts = [
      r.color && `cor ${r.color}`,
      a.comprimento && `comprimento ${a.comprimento}`,
      a.mangas && `mangas: ${a.mangas}`,
      a.decote && `decote ${a.decote}`,
      a.modelagem && `modelagem ${a.modelagem}`,
      a.tecido && `tecido ${a.tecido}`,
    ].filter(Boolean);
    return parts.length ? `- ${r.name}: ${parts.join("; ")}` : "";
  }).filter(Boolean);
  const fichaTexto = fichas.length
    ? " Ficha de cada peça (siga à risca): " + fichas.join(" | ") + ". " +
      "Respeite o COMPRIMENTO real de cada peça (curta continua curta: short, short-saia e minissaia ficam acima do joelho; midi na altura da panturrilha; longa até o tornozelo) e as MANGAS reais (regata/sem mangas continua sem mangas; manga curta ou longa exatamente como na referência). Na dúvida, copie o comprimento e as mangas da foto de referência, nunca o que seria 'típico' para o nome da peça."
    : " Respeite o COMPRIMENTO real e as MANGAS reais de cada peça, copiando da foto de referência (peça curta continua curta; regata sem mangas continua sem mangas).";
  const semInvencao =
    "IMPORTANTE, siga rigorosamente: a cliente veste SOMENTE estas peças, nada além disso: " + description + "." + fichaTexto + " " +
    "NÃO adicione nenhuma peça de roupa extra que não esteja nessa lista (sem blazer, casaco, cardigã, colete, lenço, cinto vistoso ou camada extra por conta própria). " +
    "Cada peça de roupa que tiver uma imagem de referência real deve aparecer EXATAMENTE como está na foto de referência -- mesma cor, tecido, corte e estampa, sem inventar variação. " +
    "Para qualquer item não descrito na lista e sem referência (ex.: sapato, bolsa), use algo básico, neutro e discreto (ex.: sapato nude simples, sem bolsa à vista) -- nunca invente uma peça de destaque, cor ou estampa chamativa que não esteja na lista.";
  let promptBase: string;
  if (style === "REALISTA") {
    promptBase = likenessRef
      ? `Fotografia de moda realista, aparência fotográfica (NÃO desenho, NÃO ilustração, NÃO croqui). Use a primeira imagem de referência para manter o mesmo rosto, tom de pele e aparência da pessoa nela (é uma foto real dela, autorizada por ela mesma), de corpo inteiro, ` +
        `iluminação natural de estúdio. Vestindo esta combinação: ${description}. ${semInvencao} Fundo neutro claro, sem texto na imagem.`
      : `Fotografia de moda realista, aparência fotográfica (NÃO desenho, NÃO ilustração, NÃO croqui), modelo genérica de corpo inteiro sem identidade real de nenhuma pessoa (a cliente ainda não enviou uma foto de referência), ` +
        `iluminação natural de estúdio. Vestindo esta combinação: ${description}. ${semInvencao} Fundo neutro claro, sem texto na imagem.`;
  } else if (style === "AVATAR") {
    promptBase =
      `Ilustração editorial de moda, estilo croqui/silhueta estilizada, sem rosto detalhado e sem identidade real de nenhuma pessoa. ` +
      `Use a primeira imagem de referência como o avatar/silhueta da cliente (mantenha as mesmas proporções de corpo e a pose), sem copiar roupa nem rosto dela. ` +
      `Vestindo esta combinação: ${description}. ${semInvencao} Fundo neutro claro, traço elegante, sem texto na imagem.`;
  } else {
    promptBase =
      `Ilustração editorial de moda, estilo croqui/silhueta estilizada, figura genérica de moda, sem rosto detalhado e sem identidade real de nenhuma pessoa. ` +
      `Vestindo esta combinação: ${description}. ${semInvencao} Fundo neutro claro, traço elegante, sem texto na imagem.`;
  }
  promptBase = closetImageNote(ck) + promptBase;
  const refs: { key: string; type: string; px?: number }[] = [];
  if (avatarKey) refs.push({ key: avatarKey, type: "image/png" });
  if (likenessRef) refs.push(likenessRef);
  // Foto de catálogo é quadrada e limpa: 384 px bastam (mesmo custo de entrada que a foto original reduzida).
  for (const p of photos) refs.push({ key: p.object_key, type: p.content_type, px: p.is_catalog ? 384 : undefined });
  return { ok: true, promptBase, refs, hasIdentityRef: !!(avatarKey || likenessRef) };
}

/** Fase 2 da ilustração: lê as fotos de referência do S3 (não é o banco) e chama a IA. */
async function callIllustrationAI(refs: { key: string; type: string; px?: number }[], promptBase: string, hasIdentityRef: boolean): Promise<{ ok: true; buf: Buffer } | { ok: false }> {
  const openai = new OpenAI({ timeout: 120000 });
  let img;
  try {
    if (refs.length > 0) {
      // Fotos reduzidas (768 px; 1024 px para o rosto da usuária): corta quase pela metade o custo de entrada da imagem.
      const files = await Promise.all(refs.map(async (r, i) => { const s = await shrinkRef(await readObject(r.key), i === 0 && hasIdentityRef ? 1024 : (r.px ?? 768), r.type); return toFile(s.buf, `ref-${i}.${s.ext}`, { type: s.type }); }));
      img = await openai.images.edit({ model: "gpt-image-2.5-sunburst", image: files, size: "1024x1024", quality: "medium", prompt: `${hasIdentityRef ? "" : "Use estas fotos reais das peças como referência de cor, textura e caimento. "}${promptBase}` });
    } else {
      img = await openai.images.generate({ model: "gpt-image-2.5-flare", size: "1024x1024", quality: "medium", prompt: promptBase });
    }
  } catch (e) {
    console.error("callIllustrationAI falhou:", e);
    return { ok: false };
  }
  const b64 = img.data?.[0]?.b64_json;
  if (!b64) return { ok: false };
  return { ok: true, buf: Buffer.from(b64, "base64") };
}

/** Fase 3 da ilustração: grava o resultado já pronto. */
async function writeIllustrationResult(c: any, userId: string, lookId: string, buf: Buffer, style: string): Promise<"OK" | "FAILED"> {
  const key = `looks/${lookId}/illustration.png`;
  try {
    await store.putObject(process.env.S3_BUCKET || "closet-private", key, buf, buf.length, { "Content-Type": "image/png" });
  } catch (e) {
    console.error("writeIllustrationResult putObject falhou:", e);
    return "FAILED";
  }
  await c.query("UPDATE looks SET illustration_object_key=$1, visual_style=$2 WHERE id=$3", [key, style, lookId]);
  await c.query("SELECT log_image_generation($1,current_setting('app.tenant_id')::uuid)", [userId]);
  return "OK";
}

/** Botão "Gerar inspiração em imagem" em cada look -- consome só o orçamento de geração de
 * imagem (não o de operações de IA, que é pra raciocínio/texto, contador separado). */
export async function generateLookIllustration(f: FormData) {
  const lookId = String(f.get("look_id") || "");
  const returnPath = String(f.get("return_path") || "/looks");
  const requestedStyle = String(f.get("visual_style") || "");

  const prep = await withProfile(async (c, userId) => {
    const allowance = await checkImageAllowance(c, userId);
    if (!allowance.ok) bounce(returnPath, allowance.message || "Limite de gerações de imagem atingido.");
    const prof = (await c.query("SELECT default_visual_style FROM profiles WHERE user_id=$1", [userId])).rows[0];
    const style = (["REALISTA", "AVATAR", "ILUSTRACAO"].includes(requestedStyle) ? requestedStyle : prof?.default_visual_style || "ILUSTRACAO") as "REALISTA" | "AVATAR" | "ILUSTRACAO";
    const look = await c.query(
      `SELECT l.name, l.occasion, (SELECT array_agg(ci.id::text) FROM look_items li JOIN closet_items ci ON ci.id=li.item_id WHERE li.look_id=l.id) AS item_ids,
        (SELECT array_agg(ci.name) FROM look_items li JOIN closet_items ci ON ci.id=li.item_id WHERE li.look_id=l.id) AS pieces
       FROM looks l WHERE l.id=$1`,
      [lookId],
    );
    if (!look.rowCount) bounce(returnPath, "Look não encontrado.");
    const { name, occasion, item_ids, pieces } = look.rows[0];
    const illust = await prepareIllustration(c, userId, item_ids || [], `${name || "look"} (${occasion || "sem ocasião"}): ${(pieces || []).join(", ")}`, style);
    return { userId, allowanceSource: allowance.source, style, illust };
  });
  if (!prep) redirect(returnPath);
  if (!prep.illust.ok) bounce(returnPath, "Você ainda não tem um avatar personalizado. Crie o seu avatar no Perfil primeiro.");

  const aiResult = await callIllustrationAI(prep.illust.refs, prep.illust.promptBase, prep.illust.hasIdentityRef);
  if (!aiResult.ok) bounce(returnPath, "Não foi possível gerar a imagem agora (sem créditos ou fora do ar). Tente de novo mais tarde.");

  const saved = await withProfile(async (c, userId) => {
    const result = await writeIllustrationResult(c, userId, lookId, aiResult.buf, prep.style);
    if (result === "OK") await consumeImageAllowance(c, userId, prep.allowanceSource);
    return result;
  });
  if (!saved) redirect(returnPath);
  if (saved === "FAILED") bounce(returnPath, "Não foi possível salvar a imagem gerada agora. Tente de novo em instantes.");
  // Na tela de looks, leva a usuária direto ao look que acabou de ficar pronto (aparece destacado no topo).
  if (/^\/looks(\?|$)/.test(returnPath) && /^[0-9a-f-]{36}$/i.test(lookId)) {
    await flash("Imagem pronta! Seu look está aqui no topo.");
    redirect(`${returnPath}${returnPath.includes("?") ? "&" : "?"}visto=${lookId}`);
  }
  redirect(returnPath);
}

/** Versão para chamada pelo navegador, em sequência (ex.: "gerar a imagem de todos os looks da mala"):
 * mesma geração de imagem de um look, mas devolve o resultado em vez de redirecionar. */
export async function generateLookImageQuiet(lookId: string, requestedStyle: string): Promise<{ ok: boolean; message?: string }> {
  if (!/^[0-9a-f-]{36}$/i.test(lookId)) return { ok: false, message: "Look inválido." };
  const prep = await withProfile(async (c, userId) => {
    const allowance = await checkImageAllowance(c, userId);
    if (!allowance.ok) return { error: allowance.message || "Limite de gerações de imagem atingido." };
    const prof = (await c.query("SELECT default_visual_style FROM profiles WHERE user_id=$1", [userId])).rows[0];
    const style = (["REALISTA", "AVATAR", "ILUSTRACAO"].includes(requestedStyle) ? requestedStyle : prof?.default_visual_style || "ILUSTRACAO") as "REALISTA" | "AVATAR" | "ILUSTRACAO";
    const look = await c.query(
      `SELECT l.name, l.occasion, (SELECT array_agg(ci.id::text) FROM look_items li JOIN closet_items ci ON ci.id=li.item_id WHERE li.look_id=l.id) AS item_ids,
        (SELECT array_agg(ci.name) FROM look_items li JOIN closet_items ci ON ci.id=li.item_id WHERE li.look_id=l.id) AS pieces
       FROM looks l WHERE l.id=$1`,
      [lookId],
    );
    if (!look.rowCount) return { error: "Look não encontrado." };
    const { name, occasion, item_ids, pieces } = look.rows[0];
    const illust = await prepareIllustration(c, userId, item_ids || [], `${name || "look"} (${occasion || "sem ocasião"}): ${(pieces || []).join(", ")}`, style);
    if (!illust.ok) return { error: "Você ainda não tem um avatar personalizado. Crie o seu avatar no Perfil primeiro ou escolha outro estilo de imagem." };
    return { userId, allowanceSource: allowance.source, style, illust };
  });
  if (!prep) return { ok: false, message: "Sessão expirada. Entre de novo." };
  if ("error" in prep) return { ok: false, message: prep.error };
  const aiResult = await callIllustrationAI(prep.illust.refs, prep.illust.promptBase, prep.illust.hasIdentityRef);
  if (!aiResult.ok) return { ok: false, message: "Não foi possível gerar a imagem agora (sem créditos ou fora do ar). Tente de novo mais tarde." };
  const saved = await withProfile(async (c, userId) => {
    const result = await writeIllustrationResult(c, userId, lookId, aiResult.buf, prep.style);
    if (result === "OK") await consumeImageAllowance(c, userId, prep.allowanceSource);
    return result;
  });
  if (saved !== "OK") return { ok: false, message: "Não foi possível salvar a imagem gerada agora. Tente de novo em instantes." };
  return { ok: true };
}

/** Grava o "Gostei" / "Não é pra mim". "Não gostei" não rejeita as peças, só a composição; não apaga nada. */
async function saveVote(lookId: string, kind: "LIKE" | "DISLIKE", context: string): Promise<boolean> {
  if (!/^[0-9a-f-]{36}$/i.test(lookId)) return false;
  return !!(await withProfile(async (c, userId) => {
    const look = await c.query("SELECT status FROM looks WHERE id=$1", [lookId]);
    if (!look.rowCount) return false;
    await c.query(
      "INSERT INTO look_feedback(tenant_id,user_id,look_id,kind,context) VALUES(current_setting('app.tenant_id')::uuid,$1,$2,$3,$4)",
      [userId, lookId, kind, context],
    );
    if (kind === "LIKE" && look.rows[0].status !== "WORN") {
      await c.query("UPDATE looks SET status='APPROVED', approved_at=now(), updated_at=now() WHERE id=$1", [lookId]);
    }
    // "Não é pra mim": sai da lista (dá pra restaurar em "Descartados").
    if (kind === "DISLIKE" && look.rows[0].status !== "WORN") {
      await c.query("UPDATE looks SET status='REJECTED', updated_at=now() WHERE id=$1", [lookId]);
    }
    return true;
  }));
}

export async function submitLookFeedback(f: FormData) {
  const lookId = String(f.get("look_id") || "");
  const kind = String(f.get("kind") || "");
  const returnPath = String(f.get("return_path") || "/looks");
  if (kind !== "LIKE" && kind !== "DISLIKE") bounce(returnPath, "Feedback inválido.");
  if (!(await saveVote(lookId, kind, returnPath))) bounce(returnPath, "Look não encontrado.");
  await flash(kind === "LIKE" ? "Look aprovado! Ele agora aparece em Prontos." : "Look descartado. Dá para restaurar em Descartados.", kind === "LIKE" ? "ok" : "info");
  redirect(returnPath);
}

/** Decisão com um toque na lista de looks: grava sem sair do lugar da tela. */
export async function voteLook(lookId: string, kind: "LIKE" | "DISLIKE"): Promise<{ ok: boolean }> {
  if (kind !== "LIKE" && kind !== "DISLIKE") return { ok: false };
  return { ok: await saveVote(lookId, kind, "/looks") };
}

/** Traz de volta uma composição descartada. */
export async function restoreLook(f: FormData) {
  const lookId = String(f.get("look_id") || "");
  const returnPath = String(f.get("return_path") || "/looks");
  await withProfile(async (c) => {
    await c.query("UPDATE looks SET status='SUGGESTED', updated_at=now() WHERE id=$1 AND status='REJECTED'", [lookId]);
    return true;
  });
  await flash("Look restaurado: ele volta para as sugestões.");
  redirect(returnPath);
}

/** Marca que a cliente de fato USOU o look (diferente de só ter aprovado a imagem) e
 * pede o feedback pós-uso, que pesa mais na personalização do que um "gostei". */
export async function markLookWorn(f: FormData) {
  const lookId = String(f.get("look_id") || "");
  const returnPath = String(f.get("return_path") || "/looks");
  await withProfile(async (c) => {
    const look = await c.query("SELECT id FROM looks WHERE id=$1", [lookId]);
    if (!look.rowCount) bounce(returnPath, "Look não encontrado.");
    await c.query("UPDATE looks SET status='WORN', worn_at=now(), updated_at=now() WHERE id=$1", [lookId]);
    return true;
  });
  await flash("Marcado como usado. Ele aparece na aba Usados.");
  redirect(returnPath);
}

export async function submitPostUseFeedback(f: FormData) {
  const lookId = String(f.get("look_id") || "");
  const sentiment = String(f.get("sentiment") || "");
  const returnPath = String(f.get("return_path") || "/looks");
  const valid = ["AMEI", "GOSTEI", "MUDARIA", "NAO_REPETIRIA"];
  if (!valid.includes(sentiment)) bounce(returnPath, "Escolha uma opção válida.");
  await withProfile(async (c, userId) => {
    const look = await c.query("SELECT id FROM looks WHERE id=$1", [lookId]);
    if (!look.rowCount) bounce(returnPath, "Look não encontrado.");
    await c.query(
      "INSERT INTO look_feedback(tenant_id,user_id,look_id,kind,sentiment,context) VALUES(current_setting('app.tenant_id')::uuid,$1,$2,'POST_USE',$3,$4)",
      [userId, lookId, sentiment, returnPath],
    );
    return true;
  });
  const resposta = ({ AMEI: "Amei", GOSTEI: "Gostei", MUDARIA: "Mudaria algo", NAO_REPETIRIA: "Não repetiria" } as Record<string, string>)[sentiment];
  await flash(`Anotado: ${resposta}.`);
  redirect(returnPath);
}

/** Vira um trecho pra incluir no pedido à IA -- só influencia a ESCOLHA das peças, nunca
 * deve aparecer no nome/ocasião do look (isso é mostrado como aviso próprio na Home, não
 * dentro do look). Falha aqui nunca deve travar a geração do look -- só volta string vazia. */
async function weatherPromptHint(city: string): Promise<string> {
  const w = await fetchCurrentWeather(city);
  if (!w) return "";
  return ` Clima agora em ${w.city}: ${w.temp}°C${w.chovendo ? ", chovendo" : ""}. Leve isso em conta SÓ NA ESCOLHA DAS PEÇAS (mais leves se estiver quente, com casaco/blazer se estiver frio, evite tecidos delicados se estiver chovendo). IMPORTANTE: nunca mencione o clima, a temperatura ou algo como "dia chuvoso"/"dia quente" no nome ou na ocasião do look -- esses campos descrevem a ocasião real (ex. "Dia casual", "Reunião"), não o tempo.`;
}

/** Núcleo compartilhado: pede N looks à IA usando somente peças reais ativas e salva.
 * Looks salvos são ilimitados -- só a operação de IA (esta chamada) é contada. Gerencia
 * suas próprias transações curtas (não recebe `c` de fora) -- a chamada à IA roda
 * inteiramente sem nenhuma conexão do pool presa. */
async function generateLooksFromRequest(userId: string, request: string, maxLooks: number, kind: "SUGGESTED" | "DAILY" | "TRIP", tripLabel = "", returnPath = "/looks", mustIncludeId = ""): Promise<{ createdCount: number; createdIds: string[]; note?: string }> {
  const ctx = await withProfile(async (c) => {
    if (!process.env.OPENAI_API_KEY) return { ok: false as const, message: "Sugestão por IA não configurada: defina OPENAI_API_KEY no servidor." };
    const budget = await bumpAndCheckAiUsage(c, userId);
    if (!budget.ok) return { ok: false as const, message: budget.message || "Limite de operações de IA atingido." };
    const items = (await c.query("SELECT id,name,category,color,attributes,set_id FROM closet_items WHERE status='ACTIVE'")).rows;
    // Rótulo curto no lugar do identificador do conjunto (menos texto para a IA).
    const sets = new Map<string, string>();
    for (const i of items as any[]) { if (i.set_id) { if (!sets.has(i.set_id)) sets.set(i.set_id, `C${sets.size + 1}`); i.conjunto = sets.get(i.set_id); } delete i.set_id; }
    if (items.length === 0) return { ok: false as const, message: "Cadastre ao menos uma peça no closet antes de pedir sugestões de look." };
    const recent = (await c.query(
      `SELECT l.name, l.occasion, (SELECT array_agg(ci.name) FROM look_items li JOIN closet_items ci ON ci.id=li.item_id WHERE li.look_id=l.id) AS pieces
       FROM looks l WHERE l.kind <> 'ANALYSIS' AND l.created_at >= now() - interval '14 days' ORDER BY l.created_at DESC LIMIT 10`,
    )).rows;
    const cityRow = (await c.query("SELECT city FROM profiles WHERE user_id=$1", [userId])).rows[0];
    return { ok: true as const, items, recent, city: String(cityRow?.city || "").trim(), note: closetNote(await closetKindC(c, userId)) };
  });
  if (!ctx) bounce(returnPath, "Sessão expirada. Faça login de novo.");
  if (!ctx.ok) bounce(returnPath, ctx.message);

  const weather = kind === "TRIP" ? "" : await weatherPromptHint(ctx.city);
  const requestWithWeather = `${request}${weather}`;
  let out: any;
  try {
    out = await new OpenAI().responses.create({
      model: process.env.OPENAI_VISION_MODEL || "gpt-4.1-mini",
      input: [{
        role: "user",
        content: [{
          type: "input_text",
          text:
            `Você é uma consultora de imagem (personal stylist).${ctx.note} Pedido da cliente: "${requestWithWeather}".\n` +
            `Peças reais disponíveis no closet, com atributos de estilo já analisados (use SOMENTE estas peças, nunca invente peças novas; use os atributos — estilo, formalidade, estação, ocasiões, combina_com — pra decidir a curadoria):\n${JSON.stringify(ctx.items)}\n` +
            (ctx.items.some((i: any) => i.conjunto) ? `Peças com o mesmo valor em "conjunto" foram feitas para combinar: pode usá-las juntas, e cada uma também pode ser usada sozinha com outras peças. Varie entre as duas formas.\n` : "") +
            (ctx.recent.length > 0 ? `Looks já sugeridos ou usados nos últimos 14 dias (evite repetir exatamente a mesma combinação; pode reutilizar peças individuais, mas varie a composição):\n${JSON.stringify(ctx.recent)}\n` : "") +
            `Monte até ${maxLooks} looks distintos e coerentes com o pedido, usando apenas essas peças. ` +
            (maxLooks > 1 ? `Se o pedido envolver múltiplos dias, monte um look por dia, variando as combinações mesmo repetindo peças individuais. ` : "") +
            `Responda apenas JSON no formato {"looks":[{"item_ids":["..."],"name":"...","occasion":"..."}],"note":"..."}. ` +
            `Cada item_ids deve conter somente ids da lista fornecida. Se não houver peças suficientes para ${maxLooks} looks bons e variados, gere menos e explique em "note".`,
        }],
      }],
    });
  } catch (e) {
    console.error("generateLooksFromRequest falhou (IA):", e);
    bounce(returnPath, "A IA de sugestão está indisponível no momento (sem créditos ou fora do ar). Tente de novo mais tarde ou monte o look manualmente.");
  }
  let parsed: any;
  try { parsed = JSON.parse(out.output_text); } catch (e) { console.error("generateLooksFromRequest JSON inválido:", e); bounce(returnPath, "A IA não retornou uma sugestão válida. Tente novamente."); }

  const created = await withProfile(async (c, savedUserId) => {
    const validIds = new Set(ctx.items.map((i: any) => i.id));
    const proposals = Array.isArray(parsed.looks) ? parsed.looks.slice(0, maxLooks) : [];
    let count = 0;
    const newIds: string[] = [];
    for (const p of proposals) {
      const ids = Array.isArray(p.item_ids) ? p.item_ids.filter((id: string) => validIds.has(id)) : [];
      if (ids.length === 0) continue;
      // Looks "com esta peça": descarta qualquer proposta que não traga a peça-base (a IA às vezes esquece).
      if (mustIncludeId && !ids.includes(mustIncludeId)) continue;
      const name = String(p.name || "").slice(0, 120), occasion = String(p.occasion || "").slice(0, 120);
      const look = await c.query(
        "INSERT INTO looks(tenant_id,user_id,name,occasion,kind,trip_label) VALUES(current_setting('app.tenant_id')::uuid,$1,$2,$3,$4,$5) RETURNING id",
        [savedUserId, name, occasion, kind, tripLabel],
      );
      const lookId = look.rows[0].id;
      for (const id of ids) {
        await c.query(
          "INSERT INTO look_items(look_id,item_id,tenant_id,user_id) VALUES($1,$2,current_setting('app.tenant_id')::uuid,$3)",
          [lookId, id, savedUserId],
        );
      }
      count++;
      newIds.push(lookId);
    }
    return { count, ids: newIds };
  });
  if (created === null) bounce(returnPath, "Sessão expirada. Faça login de novo.");
  return { createdCount: created.count, createdIds: created.ids, note: parsed.note };
}

/** Na tela de uma peça: monta 3 looks diferentes entre si, todos usando essa peça como base,
 * completados com outras peças reais do closet. Os looks caem em "Para decidir". */
export async function generateLooksWithItem(f: FormData) {
  const itemId = String(f.get("item_id") || "");
  if (!/^[0-9a-f-]{36}$/i.test(itemId)) bounce("/closet", "Peça inválida.");
  const back = `/closet/${itemId}`;
  const pre = await withProfile(async (c, uid) => {
    const item = (await c.query("SELECT name, status FROM closet_items WHERE id=$1", [itemId])).rows[0];
    return { userId: uid, item: item as { name: string; status: string } | undefined };
  });
  if (!pre) redirect("/");
  if (!pre.item) bounce("/closet", "Peça não encontrada.");
  if (pre.item.status !== "ACTIVE") bounce(back, "Só dá para montar looks com peças ativas. Mude o status da peça para Ativa e tente de novo.");
  const request =
    `A cliente quer montar looks em volta desta peça: "${pre.item.name}" (id ${itemId}). ` +
    `TODOS os looks devem incluir exatamente essa peça (coloque o id dela em item_ids) e ser bem diferentes entre si, ` +
    `para ocasiões distintas (por exemplo trabalho, passeio e evento), completando com outras peças reais do closet.`;
  const result = await generateLooksFromRequest(pre.userId, request, 3, "SUGGESTED", "", back, itemId);
  if (result.createdCount === 0) bounce(back, "Não consegui montar looks com essa peça agora. Cadastre mais peças que combinem com ela e tente de novo.");
  const n = result.createdCount;
  await flash(`${n} look${n === 1 ? "" : "s"} montado${n === 1 ? "" : "s"} com essa peça. Aprove o que gostou.`);
  redirect(`/looks?peca=${itemId}`);
}

export async function createLook(f: FormData) {
  const name = String(f.get("name") || "").trim();
  const occasion = String(f.get("occasion") || "").trim();
  const itemIds = f.getAll("items").map(String).filter(Boolean);
  if (itemIds.length === 0) bounce("/looks/montar", "Toque em ao menos uma peça para o look.");
  const novo = await withProfile(async (c, userId) => {
    const valid = await c.query("SELECT id FROM closet_items WHERE id = ANY($1::uuid[])", [itemIds]);
    if (valid.rowCount !== itemIds.length) bounce("/looks/montar", "Alguma peça selecionada não pertence ao seu closet.");
    const look = await c.query(
      "INSERT INTO looks(tenant_id,user_id,name,occasion) VALUES(current_setting('app.tenant_id')::uuid,$1,$2,$3) RETURNING id",
      [userId, name, occasion],
    );
    const lookId = look.rows[0].id;
    for (const itemId of itemIds) {
      await c.query(
        "INSERT INTO look_items(look_id,item_id,tenant_id,user_id) VALUES($1,$2,current_setting('app.tenant_id')::uuid,$3)",
        [lookId, itemId, userId],
      );
    }
    return lookId as string;
  });
  if (!novo) redirect("/");
  await flash("Look salvo! Está aqui no topo.");
  redirect(`/looks?novos=${novo}`);
}

const APPROVED_LOOK_INTENT = /aprovad|j[áa]\s+aprovei|repetir\s+aquele|repetir\s+o\s+look/i;

export async function suggestLooks(f: FormData) {
  const request = String(f.get("request") || "").trim();
  if (!request) bounce("/looks", 'Descreva o que você precisa (ex.: "3 looks para reuniões essa semana").');
  if (APPROVED_LOOK_INTENT.test(request)) {
    redirect("/looks?aba=prontos");
  }
  const userId = await withProfile(async (c, uid) => uid);
  if (!userId) redirect("/");
  const result = await generateLooksFromRequest(userId, request, 5, "SUGGESTED", "", "/looks");
  if (result.createdCount === 0) bounce("/looks", "Não foi possível montar nenhum look com as peças atuais do seu closet para esse pedido.");
  const n = result.createdCount;
  await flash(`${n} look${n === 1 ? "" : "s"} novo${n === 1 ? "" : "s"} montado${n === 1 ? "" : "s"}! Estão aqui no topo.`);
  redirect(`/looks?novos=${result.createdIds.join(",")}`);
}

/** Botão "Look de hoje": gera 2 opções (cabem lado a lado na tela e custa menos em geração
 * de imagem), reaproveita as de hoje se já existirem. */
export async function generateTodayLook(f: FormData) {
  const baseItemId = String(f.get("base_item_id") || "").trim();
  const pre = await withProfile(async (c, userId) => {
    const existing = await c.query("SELECT id FROM looks WHERE kind='DAILY' AND status<>'REJECTED' AND created_at::date=current_date LIMIT 1");
    if (existing.rowCount) return { userId, skip: true as const, request: "" };
    let request = "Monte 2 opções de look para hoje, variadas entre si, práticas e alinhadas com o estilo da cliente para um dia comum, usando peças reais do closet ativo.";
    if (baseItemId) {
      const base = await c.query("SELECT name FROM closet_items WHERE id=$1 AND status='ACTIVE'", [baseItemId]);
      if (base.rowCount) request = `A cliente quer usar esta peça como base em todas as opções: "${base.rows[0].name}". ${request}`;
    }
    return { userId, skip: false as const, request };
  });
  if (!pre) redirect("/home");
  if (!pre.skip) await generateLooksFromRequest(pre.userId, pre.request, 2, "DAILY", "", "/home");
  redirect("/home");
}

/** "Comece aqui": os primeiros looks com as peças que ela acabou de cadastrar. */
export async function firstLook() {
  const userId = await withProfile(async (c, uid) => uid);
  if (!userId) redirect("/");
  const request = "Monte 2 looks completos e diferentes entre si para o dia a dia, com as peças que a cliente acabou de cadastrar.";
  const result = await generateLooksFromRequest(userId, request, 2, "SUGGESTED", "", "/comecar");
  if (result.createdCount === 0) bounce("/comecar", "Ainda não consegui montar um look com essas peças. Adicione uma parte de baixo e um calçado e tente de novo.");
  redirect("/comecar/look");
}

export async function suggestTrip(f: FormData) {
  const destino = String(f.get("destino") || "").trim();
  const diasRaw = Number(f.get("dias") || 0);
  const observacoes = String(f.get("observacoes") || "").trim();
  const dias = Math.min(7, Math.max(1, Math.floor(diasRaw) || 1));
  if (!destino) bounce("/mala", "Informe o destino da viagem.");
  const userId = await withProfile(async (c, uid) => uid);
  if (!userId) redirect("/");
  const request = `Mala de viagem para ${destino}, ${dias} dia${dias === 1 ? "" : "s"}. ${observacoes || ""}`.trim();
  const result = await generateLooksFromRequest(userId, request, dias, "TRIP", destino, "/mala");
  if (result.createdCount === 0) bounce("/mala", "Não foi possível montar looks para essa viagem com as peças atuais do seu closet.");
  redirect("/mala");
}

export async function deleteLook(f: FormData) {
  const id = String(f.get("id") || "");
  const rawReturn = String(f.get("return_path") || "/looks");
  const returnPath = /^\/(looks|home|mala)(\/[A-Za-z0-9_-]+)?(\?[A-Za-z0-9=&_-]*)?$/.test(rawReturn) ? rawReturn : "/looks";
  const keys = await withProfile(async (c) => {
    const r = await c.query("DELETE FROM looks WHERE id=$1 RETURNING illustration_object_key, photo_object_key", [id]);
    return r.rows[0] ? ([r.rows[0].illustration_object_key, r.rows[0].photo_object_key].filter(Boolean) as string[]) : [];
  });
  for (const key of keys ?? []) { try { await store.removeObject(process.env.S3_BUCKET || "closet-private", key); } catch { /* objeto órfão é inofensivo */ } }
  await flash("Look excluído.", "info");
  redirect(returnPath);
}

/** Sobe uma foto real da cliente usando o look e pede à IA para avaliar com sinceridade
 * (nunca elogiar por padrão) -- distinguindo o que é observação visual do que é inferência.
 * Upload roda numa transação curta; a avaliação por IA (opcional, se houver orçamento) roda
 * DEPOIS, sem conexão de banco presa. */
export async function uploadLookPhoto(f: FormData) {
  const lookId = String(f.get("look_id") || "");
  const file = f.get("photo");
  if (!(file instanceof File) || file.size === 0) bounce("/looks", "Envie uma foto sua usando o look.");
  if (!file.type.startsWith("image/")) bounce("/looks", "Envie um arquivo de imagem.");
  if (file.size > 10 * 1024 * 1024) bounce("/looks", "A foto é muito grande. Envie uma imagem de até 10MB.");
  const buf = Buffer.from(await file.arrayBuffer());
  const objectKey = `looks/${lookId}/photo-${randomUUID()}`;

  const prep = await withProfile(async (c, userId) => {
    const look = await c.query(
      `SELECT l.name, l.occasion, (SELECT array_agg(ci.name) FROM look_items li JOIN closet_items ci ON ci.id=li.item_id WHERE li.look_id=l.id) AS pieces
       FROM looks l WHERE l.id=$1`,
      [lookId],
    );
    if (!look.rowCount) bounce("/looks", "Look não encontrado.");
    try { await store.putObject(process.env.S3_BUCKET || "closet-private", objectKey, buf, buf.length, { "Content-Type": file.type }); }
    catch (e) { console.error("uploadLookPhoto putObject falhou:", e); bounce("/looks", "Não foi possível enviar a foto agora. Tente de novo em instantes."); }
    await c.query(
      "UPDATE looks SET photo_object_key=$1, photo_content_type=$2, status=CASE WHEN status IN ('APPROVED','WORN') THEN status ELSE 'PHOTOGRAPHED' END, photo_evaluation=NULL, photo_evaluated_at=NULL, updated_at=now() WHERE id=$3",
      [objectKey, file.type, lookId],
    );
    let canEvaluate = false;
    if (!process.env.OPENAI_API_KEY) {
      console.error("uploadLookPhoto: OPENAI_API_KEY ausente, pulando avaliação automática.");
    } else {
      const budget = await bumpAndCheckAiUsage(c, userId);
      canEvaluate = budget.ok;
      if (!budget.ok) console.error("uploadLookPhoto: orçamento de IA esgotado, pulando avaliação:", budget.message);
    }
    return { pieces: look.rows[0].pieces as string[] | null, occasion: look.rows[0].occasion as string | null, canEvaluate };
  });
  if (!prep) redirect("/looks");

  if (prep.canEvaluate) {
    try {
      const dataUrl = `data:${file.type};base64,${buf.toString("base64")}`;
      const out = await new OpenAI().responses.create({
        model: process.env.OPENAI_VISION_MODEL || "gpt-4.1-mini",
        input: [{
          role: "user",
          content: [
            {
              type: "input_text",
              text:
                `Você é uma consultora de imagem sincera e direta, nunca bajuladora. A cliente está usando este look de verdade (foto real, não ilustração). ` +
                `Peças que deveriam compor o look: ${(prep.pieces || []).join(", ") || "não informado"}. Ocasião: ${prep.occasion || "não informada"}.\n` +
                `REGRA OBRIGATÓRIA: não elogie automaticamente. Se algo não funcionou, diga isso claramente (ex.: "não combinou", "a proporção não favoreceu", "está visivelmente amarrotada", "o sapato prejudicou o resultado"). ` +
                `Distinga observação visual (o que está mesmo visível na foto) de inferência (sua opinião de estilo) -- nunca afirme como fato algo que não é visível (ex. evite "esse tecido é de baixa qualidade"; prefira "pela imagem, o tecido aparenta pouca estrutura"). ` +
                `Responda em 4 partes curtas (1-2 frases cada):\n` +
                `- caimento: observação visual de como a roupa cai no corpo (ajuste, comprimento, amassados, sujeira ou desgaste visível).\n` +
                `- proporcao: sua avaliação sincera do equilíbrio de proporções e silhueta -- diga se não favoreceu, sem medo de ser direta.\n` +
                `- cores: harmonia real das cores entre as peças e com o tom de pele, se visível.\n` +
                `- sugestao: o que você mudaria especificamente (troca de peça, ajuste, acessório) -- só elogie sem ressalva se genuinamente não houver nada a melhorar.\n` +
                `Responda apenas JSON: {"caimento":"...","proporcao":"...","cores":"...","sugestao":"..."}.`,
            },
            { type: "input_image", image_url: dataUrl, detail: "low" },
          ],
        }],
      });
      let parsed: any;
      try { parsed = JSON.parse(out.output_text); } catch { parsed = { sugestao: out.output_text }; }
      const evaluation = {
        caimento: String(parsed.caimento || "").slice(0, 500),
        proporcao: String(parsed.proporcao || "").slice(0, 500),
        cores: String(parsed.cores || "").slice(0, 500),
        sugestao: String(parsed.sugestao || "").slice(0, 500),
      };
      await withProfile(async (c) => { await c.query("UPDATE looks SET photo_evaluation=$1, photo_evaluated_at=now() WHERE id=$2", [JSON.stringify(evaluation), lookId]); return true; });
    } catch (e) { console.error("uploadLookPhoto avaliação falhou:", e); /* avaliação é um extra; falha aqui não deve impedir o upload da foto */ }
  }
  await flash("Foto enviada. Seu look está aqui no topo.");
  redirect(`/looks?visto=${lookId}`);
}

/** Home: uma peça esquecida vira um look completo e já com imagem (usa 1 geração de imagem do plano). */
export async function forgottenPieceLook(f: FormData) {
  const itemId = String(f.get("item_id") || "");
  if (!/^[0-9a-f-]{36}$/i.test(itemId)) bounce("/home", "Peça inválida.");
  const pre = await withProfile(async (c, uid) => {
    const item = (await c.query("SELECT name, status FROM closet_items WHERE id=$1", [itemId])).rows[0];
    return { userId: uid, item: item as { name: string; status: string } | undefined };
  });
  if (!pre) redirect("/");
  if (!pre.item || pre.item.status !== "ACTIVE") bounce("/home", "Não encontrei essa peça ativa no seu closet.");
  const request =
    `A cliente quer redescobrir uma peça esquecida do closet: "${pre.item.name}" (id ${itemId}). ` +
    `Monte UM look completo e atual com exatamente essa peça (coloque o id dela em item_ids), completando com outras peças reais do closet, para um uso do dia a dia.`;
  const result = await generateLooksFromRequest(pre.userId, request, 1, "SUGGESTED", "", "/home", itemId);
  if (result.createdCount === 0) bounce("/home", "Não consegui montar um look com essa peça agora. Cadastre mais peças que combinem com ela e tente de novo.");
  const lookId = result.createdIds[0];
  const img = await generateLookImageQuiet(lookId, "");
  await flash(img.ok ? "Look montado com a peça esquecida e a imagem já está pronta!" : `Look montado! ${img.message || "A imagem não pôde ser gerada agora."}`, img.ok ? "ok" : "info");
  redirect(`/looks?novos=${lookId}`);
}

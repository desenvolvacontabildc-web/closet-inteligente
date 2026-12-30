"use server";
import { redirect } from "next/navigation";
import { after } from "next/server";
import sharp from "sharp";
import { withProfile } from "./profile-session";
import { closetKindC } from "./closet-type";
import { bounce } from "./action-error";
import { flash } from "./flash";
import { notifyUser } from "./push";
import { bucket, gerarDossie, storage } from "./consultoria-draft";
import { AJUSTE_TIPOS, CABELOS, FOTOS, MIN_PECAS, baseDoDossie, etapas, normalizar, type Ajuste, type Dossie, type Item, type Look, type Triagem } from "@/components/consultoria-data";

const LIVRE = { allowSuspended: true };
const fem = (t: string) => t !== "MASCULINO";

/** Salva uma etapa da coleta e segue para a próxima. */
export async function saveConsultoriaStep(f: FormData) {
  const step = Number(f.get("step") || 0);
  const kind = await withProfile(async (c, userId) => (await closetKindC(c, userId)).type, LIVRE);
  if (!kind) redirect("/");
  const etapa = etapas(fem(kind))[step - 1];
  if (!etapa) redirect("/consultoria");
  const patch: Record<string, unknown> = {};
  const faltam: string[] = [];
  for (const campo of etapa.campos) {
    let v: unknown;
    if (campo.tipo === "varios" || campo.tipo === "estilos" || campo.tipo === "cabelos") v = f.getAll(campo.nome).map((x) => String(x).slice(0, 60)).slice(0, campo.max || 12);
    else if (campo.tipo === "numero") {
      const n = Number(String(f.get(campo.nome) || "").replace(",", "."));
      v = Number.isFinite(n) && n >= (campo.min || 0) && n <= (campo.max || 999) ? Math.round(n * 10) / 10 : "";
    } else v = String(f.get(campo.nome) || "").trim().slice(0, campo.tipo === "area" ? 900 : 160);
    patch[campo.nome] = v;
    if (campo.obrigatorio && (Array.isArray(v) ? v.length === 0 : !v)) faltam.push(campo.rotulo);
  }
  const ok = await withProfile(async (c, userId) => { await c.query("SELECT consultoria_save_answers($1,$2::jsonb)", [userId, JSON.stringify(patch)]); return true; }, LIVRE);
  if (!ok) redirect("/");
  if (faltam.length) bounce(`/consultoria?etapa=${step}`, `Falta responder: ${faltam.join("; ")}`);
  redirect(`/consultoria?etapa=${step + 1}`);
}

/** Envia fotos e autorização, registra o pedido e já prepara o rascunho para a profissional. */
export async function submitConsultoria(f: FormData) {
  const total = etapas(true).length;
  const back = `/consultoria?etapa=${total + 1}`;
  if (f.get("consent") !== "on") bounce(back, "Para enviar, autorize o uso das fotos.");
  const files: [string, Buffer][] = [];
  for (const foto of FOTOS) {
    const file = f.get(foto.nome);
    if (!(file instanceof File) || file.size === 0) {
      if (foto.obrigatoria) bounce(back, `Envie a foto: ${foto.titulo}.`);
      continue;
    }
    if (file.size > 8 * 1024 * 1024) bounce(back, "Uma das fotos é grande demais (até 8MB cada).");
    try { files.push([foto.nome, await sharp(Buffer.from(await file.arrayBuffer())).rotate().resize({ width: 1600, height: 1600, fit: "inside", withoutEnlargement: true }).jpeg({ quality: 86 }).toBuffer()]); }
    catch { bounce(back, `Não consegui abrir a foto "${foto.titulo}". Envie em JPG ou PNG.`); }
  }
  const ctx = await withProfile(async (c, userId) => {
    const cons = (await c.query("SELECT * FROM my_consultoria($1)", [userId])).rows[0];
    const kind = (await closetKindC(c, userId)).type;
    const items = (await c.query("SELECT id,name,category,color FROM closet_items WHERE status='ACTIVE' AND user_id=$1 ORDER BY category,name", [userId])).rows;
    const dossier = (await c.query("SELECT dossier FROM style_profiles WHERE user_id=$1", [userId])).rows[0]?.dossier || null;
    return { userId, cons, kind, items, dossier };
  }, LIVRE);
  if (!ctx) redirect("/");
  if (!ctx.cons || ctx.cons.status !== "QUESTIONARIO") redirect("/consultoria");
  if (!ctx.dossier?.estacao) bounce("/consultoria", "Antes de enviar, faça a sua Colorimetria (já está incluída).");
  if (ctx.items.length < MIN_PECAS) bounce("/consultoria", `Cadastre pelo menos ${MIN_PECAS} peças antes de enviar (você tem ${ctx.items.length}).`);
  const pendente = etapas(fem(ctx.kind)).findIndex((e) => e.campos.some((c) => c.obrigatorio && !(Array.isArray(ctx.cons.answers?.[c.nome]) ? ctx.cons.answers[c.nome].length : ctx.cons.answers?.[c.nome])));
  if (pendente >= 0) bounce(`/consultoria?etapa=${pendente + 1}`, "Falta completar esta etapa antes de enviar.");

  const photos: Record<string, string> = {};
  try {
    for (const [kind, buf] of files) {
      const key = `consultoria/${ctx.userId}-${kind}-${Date.now()}`;
      await storage.putObject(bucket(), key, buf, buf.length, { "Content-Type": "image/jpeg" });
      photos[kind] = key;
    }
  } catch (e) {
    console.error("submitConsultoria: falha ao guardar fotos:", e);
    bounce(back, "Não consegui guardar as fotos agora. Tente de novo em instantes.");
  }
  const sent = await withProfile(async (c, userId) => (await c.query("SELECT consultoria_submit($1,$2::jsonb) ok", [userId, JSON.stringify(photos)])).rows[0]?.ok === true, LIVRE);
  if (!sent) {
    await Promise.allSettled(Object.values(photos).map((k) => storage.removeObject(bucket(), k)));
    redirect("/consultoria");
  }
  // O rascunho é preparado depois da resposta (não prende a tela). Se a IA falhar, a profissional gera de novo na revisão.
  after(async () => {
    try {
      const draft = await gerarDossie({ answers: ctx.cons.answers, dossier: ctx.dossier, items: ctx.items, closetType: ctx.kind, photos });
      await withProfile(async (c, userId) => { await c.query("SELECT consultoria_save_draft($1,$2::jsonb)", [userId, JSON.stringify(draft)]); return true; }, LIVRE);
    } catch (e) { console.error("submitConsultoria: rascunho falhou:", e); }
  });
  await flash("Enviado! A sua consultoria está em preparo.");
  redirect("/consultoria");
}

async function carregar(id: string) {
  return withProfile(async (c, userId) => {
    const row = (await c.query("SELECT * FROM admin_get_consultoria($1,$2)", [userId, id])).rows[0];
    if (!row) return null;
    const items = (await c.query("SELECT * FROM admin_consultoria_items($1,$2)", [userId, id])).rows;
    const photos: Record<string, string> = {};
    for (const kind of row.photo_kinds || []) photos[kind] = (await c.query("SELECT admin_consultoria_photo($1,$2,$3) k", [userId, id, kind])).rows[0].k;
    return { row, items, photos };
  });
}

export async function adminGerarRascunho(f: FormData) {
  const id = String(f.get("id") || ""), back = `/admin/consultorias/${id}`;
  const d = await carregar(id);
  if (!d || d.row.status !== "REVISAO") bounce("/admin/consultorias", "Essa consultoria não está em revisão.");
  try {
    const draft = await gerarDossie({ answers: d.row.answers, dossier: d.row.dossier, items: d.items, closetType: d.row.closet_type, photos: d.photos });
    await withProfile(async (c, userId) => { await c.query("SELECT admin_set_consultoria_draft($1,$2,$3::jsonb)", [userId, id, JSON.stringify(draft)]); return true; });
  } catch (e) { console.error("adminGerarRascunho falhou:", e); bounce(back, "A IA não respondeu agora. Tente de novo em instantes."); }
  await flash("Rascunho gerado.");
  redirect(back);
}

const linhas = (v: unknown) => String(v ?? "").split("\n").map((x) => x.trim()).filter(Boolean);
/** "Título: texto", um por linha. */
const pares = (v: unknown): Item[] => linhas(v).map((l) => { const i = l.indexOf(": "); return i > 0 ? { titulo: l.slice(0, i), texto: l.slice(i + 2) } : { titulo: "", texto: l }; });

/** Salva o que a profissional ajustou; com `entregar`, libera para a cliente e apaga as fotos. */
export async function adminSalvarConsultoria(f: FormData) {
  const id = String(f.get("id") || ""), back = `/admin/consultorias/${id}`;
  const entregar = f.get("acao") === "entregar";
  const d = await carregar(id);
  if (!d || d.row.status === "QUESTIONARIO") bounce("/admin/consultorias", "Essa consultoria ainda não foi enviada.");
  const looks: Look[] = [];
  for (let i = 0; i < 10; i++) {
    const pecas = f.getAll(`look${i}_pecas`).map(String);
    if (!pecas.length) continue;
    looks.push({ ocasiao: String(f.get(`look${i}_ocasiao`) || ""), titulo: String(f.get(`look${i}_titulo`) || ""), porque: String(f.get(`look${i}_porque`) || ""), pecas });
  }
  /* Cabelo: a profissional marca os cortes e escreve o porquê de cada um. */
  const cortes = (grupo: "quero" | "perfil") => CABELOS.filter((c) => f.get(`${grupo}_${c.id}`) !== null && String(f.get(`${grupo}_${c.id}`)).trim()).map((c) => ({ id: c.id, texto: String(f.get(`${grupo}_${c.id}`)) }));
  const triagem = d.items.map((p: any) => ({ id: p.id, veredito: f.get(`tri_${p.id}`), motivo: f.get(`trim_${p.id}`) })) as Triagem[];
  const dossie: Dossie = normalizar({
    triagem,
    frase: f.get("frase"), estilo_titulo: f.get("estilo_titulo"), estilo_texto: f.get("estilo_texto"),
    pontos_fortes: linhas(f.get("pontos_fortes")), rosto: pares(f.get("rosto")), corpo: pares(f.get("corpo")), looks,
    cabelo: { quero: cortes("quero"), perfil: cortes("perfil"), finalizacao: f.get("finalizacao") },
    comprar: pares(f.get("comprar")), evitar: linhas(f.get("evitar")), plano: pares(f.get("plano")),
    maquiagem: f.get("maquiagem"), recado: f.get("recado"),
    base: baseDoDossie(d.row.answers, d.row.dossier, fem(d.row.closet_type)),
  }, new Set(d.items.map((i: any) => i.id)));
  if (entregar && (!dossie.frase || dossie.looks.length === 0)) bounce(back, "Para liberar, preencha a frase da imagem e monte pelo menos um look.");
  let out: { user_id: string; photo_keys: string[]; first_delivery: boolean } | null = null;
  try {
    out = await withProfile(async (c, userId) => (await c.query("SELECT * FROM admin_save_consultoria($1,$2,$3::jsonb,$4)", [userId, id, JSON.stringify(dossie), entregar])).rows[0]);
  } catch (e) { console.error("adminSalvarConsultoria falhou:", e); bounce(back, "Não foi possível salvar agora."); }
  if (!out) bounce(back, "Não foi possível salvar agora.");
  if (out.photo_keys?.length) await Promise.allSettled(out.photo_keys.map((k) => storage.removeObject(bucket(), k)));
  if (out.first_delivery) await notifyUser(out.user_id, { title: "Sua consultoria está pronta", body: "Abra o app para ver o seu dossiê.", url: "/consultoria" });
  await flash(entregar ? "Consultoria liberada para a cliente. As fotos foram apagadas." : "Rascunho salvo.");
  redirect(back);
}

const UUID = /^[0-9a-f-]{36}$/i;

/** Cliente registra o que fez com uma peça da triagem. Doar ou vender tira a peça das sugestões de look. */
export async function decidirPeca(f: FormData) {
  const item = String(f.get("item") || ""), decisao = String(f.get("decisao") || "");
  if (!UUID.test(item)) redirect("/consultoria");
  const ok = await withProfile(async (c, userId) => {
    const antes = (await c.query("SELECT decisoes FROM my_consultoria_pos_entrega($1)", [userId])).rows[0]?.decisoes?.[item];
    if ((await c.query("SELECT consultoria_decidir($1,$2,$3) ok", [userId, item, decisao])).rows[0]?.ok !== true) return false;
    if (decisao === "DOAR" || decisao === "VENDER") {
      await c.query("UPDATE closet_items SET status=$3, updated_at=now() WHERE id=$1 AND user_id=$2 AND status IN ('ACTIVE','DONATED','SOLD')", [item, userId, decisao === "DOAR" ? "DONATED" : "SOLD"]);
    } else if (antes === "DOAR" || antes === "VENDER") {
      await c.query("UPDATE closet_items SET status='ACTIVE', updated_at=now() WHERE id=$1 AND user_id=$2 AND status IN ('DONATED','SOLD')", [item, userId]);
    }
    return true;
  }, LIVRE);
  if (!ok) bounce("/consultoria", "Não consegui registrar agora. Tente de novo.");
  if (decisao === "DOAR" || decisao === "VENDER") await flash("Combinado: a peça sai das sugestões de look. Dá para desfazer aqui.");
  redirect("/consultoria#triagem");
}

/** A rodada de ajustes incluída na consultoria. */
export async function pedirAjuste(f: FormData) {
  const back = "/consultoria";
  const tipo = String(f.get("tipo") || ""), texto = String(f.get("texto") || "").trim().slice(0, 900);
  if (!Object.hasOwn(AJUSTE_TIPOS, tipo)) bounce(back, "Escolha sobre o que é o pedido (no fim da página).");
  if (texto.length < 10) bounce(back, "Conte um pouco mais sobre o que não funcionou (no fim da página).");
  const marcado = f.get("look");
  if (tipo === "look" && marcado === null) bounce(back, "Escolha qual look quer trocar (no fim da página).");
  const ok = await withProfile(async (c, userId) => {
    const cons = (await c.query("SELECT result FROM my_consultoria($1)", [userId])).rows[0];
    const i = tipo === "look" ? Number(marcado) : null;
    const look = i === null ? null : cons?.result?.looks?.[i];
    if (i !== null && !look) return false;
    const pedido = { tipo, texto, look: i, titulo: look?.titulo || "", ocasiao: look?.ocasiao || "" };
    return (await c.query("SELECT consultoria_pedir_ajuste($1,$2::jsonb) ok", [userId, JSON.stringify(pedido)])).rows[0]?.ok === true;
  }, LIVRE);
  if (!ok) bounce(back, "Não foi possível enviar: o prazo terminou ou a rodada de ajustes já foi usada.");
  await flash("Pedido enviado para a profissional.");
  redirect("/consultoria#ajuste");
}

export async function adminResponderAjuste(f: FormData) {
  const id = String(f.get("id") || ""), back = `/admin/consultorias/${id}`;
  const resposta = String(f.get("resposta") || "").trim().slice(0, 1500);
  if (!resposta) bounce(back, "Escreva a resposta antes de enviar.");
  const d = await carregar(id);
  const ajuste = d ? await withProfile(async (c, userId) => (await c.query("SELECT ajuste FROM admin_consultoria_pos_entrega($1,$2)", [userId, id])).rows[0]?.ajuste as Ajuste | null) : null;
  if (!d || !ajuste || ajuste.respondido_em) bounce(back, "Não há pedido para responder.");
  let look: number | null = null, pecas: string[] = [];
  if (ajuste.tipo === "look") {
    // O dossiê pode ter sido editado depois do pedido: acha o look pelo nome.
    const looks: Look[] = d.row.result?.looks || [];
    const porNome = looks.findIndex((l) => l.titulo === ajuste.titulo);
    look = porNome >= 0 ? porNome : ajuste.look;
    const validas = new Set(d.items.map((p: any) => p.id));
    pecas = f.getAll("aj_pecas").map(String).filter((x) => validas.has(x)).slice(0, 7);
    if (!pecas.length) bounce(back, "O look precisa ficar com pelo menos uma peça.");
  }
  let dono: string | null = null;
  try {
    dono = await withProfile(async (c, userId) => (await c.query("SELECT admin_responder_ajuste($1,$2,$3,$4,$5::jsonb) u", [userId, id, resposta, look, JSON.stringify(pecas)])).rows[0].u);
  } catch (e) { console.error("adminResponderAjuste falhou:", e); }
  if (!dono) bounce(back, "Não foi possível enviar a resposta agora.");
  await notifyUser(dono, { title: "A profissional respondeu", body: "Abra o app para ver a resposta do seu ajuste.", url: "/consultoria" });
  await flash("Resposta enviada.");
  redirect(back);
}

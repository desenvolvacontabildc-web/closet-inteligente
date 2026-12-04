import "server-only";
import OpenAI from "openai";
import { randomUUID } from "node:crypto";
import { Client } from "minio";
import type { PoolClient } from "pg";
import { getPool } from "./db";

const store = new Client({ endPoint: (process.env.S3_ENDPOINT || "http://storage:9000").replace(/^https?:\/\//, "").split(":")[0], port: 9000, useSSL: false, accessKey: process.env.S3_ACCESS_KEY_ID || "closet-web", secretKey: process.env.S3_SECRET_ACCESS_KEY || "" });
const BUCKET = () => process.env.S3_BUCKET || "closet-private";

type Ctx = { userId: string; tenantId: string };
type Piece = { name: string; category: string; color: string; image_key?: string };
const running = new Set<string>();

/** Segurança por usuária (RLS) também no trabalho em segundo plano, que roda depois da resposta e não tem o cookie da requisição. */
async function withUserTx<T>(ctx: Ctx, work: (c: PoolClient) => Promise<T>): Promise<T> {
  const c = await getPool().connect();
  try {
    await c.query("BEGIN");
    await c.query("SELECT set_config('app.user_id',$1,true),set_config('app.tenant_id',$2,true)", [ctx.userId, ctx.tenantId]);
    const r = await work(c);
    await c.query("COMMIT");
    return r;
  } catch (e) { try { await c.query("ROLLBACK"); } catch { /* conexão já descartada */ } throw e; }
  finally { c.release(); }
}

function promptFor(p: Piece): string {
  return `Fotografia de produto de moda para um catálogo premium. Mostre SOMENTE este item, inteiro e centralizado: "${p.name}" (${p.category}${p.color ? `, cor ${p.color}` : ""}). ` +
    `Fundo liso marfim (#f3ede4), sombra suave e discreta embaixo, iluminação de estúdio, margem confortável, imagem quadrada. ` +
    `Sem pessoas, sem mãos, sem texto, sem logotipo, sem moldura e sem etiquetas. Peça elegante, atemporal e realista, com os detalhes de acabamento bem visíveis.`;
}

/** Gera a imagem de UM item das compras coringa. Nunca lança. */
async function generateOne(ctx: Ctx, rowId: string, idx: number): Promise<boolean> {
  try {
    const piece = await withUserTx(ctx, async (c) => {
      const row = (await c.query("SELECT pieces FROM joker_suggestions WHERE id=$1", [rowId])).rows[0];
      const p = (row?.pieces as Piece[] | undefined)?.[idx];
      return p && !p.image_key ? p : null;
    });
    if (!piece) return true;
    const img = await new OpenAI({ timeout: 150000 }).images.generate({ model: "gpt-image-2.5-flare", size: "1024x1024", quality: "medium", prompt: promptFor(piece) });
    const b64 = img.data?.[0]?.b64_json;
    if (!b64) throw new Error("a IA não devolveu imagem");
    const buf = Buffer.from(b64, "base64");
    const key = `joker/${rowId}/${idx}-${randomUUID()}.png`;
    await store.putObject(BUCKET(), key, buf, buf.length, { "Content-Type": "image/png" });
    await withUserTx(ctx, async (c) => {
      await c.query("UPDATE joker_suggestions SET pieces = jsonb_set(pieces, ARRAY[$2::text,'image_key'], to_jsonb($3::text)) WHERE id=$1", [rowId, String(idx), key]);
      await c.query("SELECT log_image_generation($1,$2,'COMPRAS')", [ctx.userId, ctx.tenantId]);
    });
    return true;
  } catch (e) {
    console.error("joker: falha ao gerar a imagem do item", rowId, idx, e);
    return false;
  }
}

/** Gera, em segundo plano, a imagem dos itens que ainda não têm (2 por vez). Pode ser repetida: o que já ficou pronto não é refeito.
 * Sem a IA configurada ou com a geração de imagens pausada pela administradora, não faz nada. */
export function scheduleJokerImages(ctx: Ctx, rowId: string): void {
  if (!process.env.OPENAI_API_KEY || running.has(rowId)) return;
  running.add(rowId);
  void (async () => {
    try {
      const todo = await withUserTx(ctx, async (c) => {
        const admin = !!(await c.query("SELECT is_admin FROM app_users WHERE id=$1", [ctx.userId])).rows[0]?.is_admin;
        if (!admin && (await c.query("SELECT app_flag('images_paused') v")).rows[0]?.v === "1") return [] as number[];
        const row = (await c.query("SELECT pieces FROM joker_suggestions WHERE id=$1", [rowId])).rows[0];
        return ((row?.pieces as Piece[]) || []).map((p, i) => (p.image_key ? -1 : i)).filter((i) => i >= 0);
      });
      let next = 0;
      const worker = async () => { while (next < todo.length) { const i = todo[next++]; await generateOne(ctx, rowId, i); } };
      await Promise.all([worker(), worker()]);
    } catch (e) { console.error("scheduleJokerImages falhou:", e); }
    finally { running.delete(rowId); }
  })();
}

export const isJokerRunning = (rowId: string) => running.has(rowId);

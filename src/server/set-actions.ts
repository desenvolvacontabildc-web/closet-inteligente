"use server";
import { randomUUID } from "node:crypto";
import { redirect } from "next/navigation";
import { withProfile } from "./profile-session";
import { bounce } from "./action-error";
import { flash } from "./flash";

const UUID = /^[0-9a-f-]{36}$/i;

/** Liga duas peças como conjunto. Cada uma continua sendo uma peça própria, que pode ser usada sozinha.
 * Se alguma já fazia parte de um conjunto, os dois viram um só (conjunto de três peças, por exemplo). */
export async function linkSet(f: FormData) {
  const id = String(f.get("id") || ""), other = String(f.get("other_id") || "");
  if (!UUID.test(id)) redirect("/closet");
  if (!UUID.test(other) || other === id) bounce(`/closet/${id}`, "Escolha a outra peça do conjunto.");
  const ok = await withProfile(async (c, userId) => {
    const rows = (await c.query("SELECT id, set_id FROM closet_items WHERE id = ANY($1::uuid[]) AND user_id=$2", [[id, other], userId])).rows as { id: string; set_id: string | null }[];
    if (rows.length !== 2) return false;
    const old = rows.map((r) => r.set_id).filter(Boolean) as string[];
    const setId = old[0] || randomUUID();
    await c.query("UPDATE closet_items SET set_id=$1, updated_at=now() WHERE user_id=$2 AND (id = ANY($3::uuid[]) OR set_id = ANY($4::uuid[]))", [setId, userId, [id, other], old]);
    return true;
  });
  if (!ok) bounce(`/closet/${id}`, "Não encontrei essas peças no seu closet.");
  await flash("Conjunto ligado. Cada peça continua podendo ser usada sozinha.");
  redirect(`/closet/${id}`);
}

/** Tira esta peça do conjunto; se sobrar só uma, ela deixa de ser conjunto também. */
export async function unlinkSet(f: FormData) {
  const id = String(f.get("id") || "");
  if (!UUID.test(id)) redirect("/closet");
  await withProfile(async (c, userId) => {
    const setId = (await c.query("SELECT set_id FROM closet_items WHERE id=$1 AND user_id=$2", [id, userId])).rows[0]?.set_id;
    if (!setId) return true;
    await c.query("UPDATE closet_items SET set_id=NULL, updated_at=now() WHERE id=$1 AND user_id=$2", [id, userId]);
    await c.query("UPDATE closet_items SET set_id=NULL WHERE user_id=$1 AND set_id=$2 AND (SELECT count(*) FROM closet_items WHERE user_id=$1 AND set_id=$2) < 2", [userId, setId]);
    return true;
  });
  await flash("Peça separada do conjunto.", "info");
  redirect(`/closet/${id}`);
}

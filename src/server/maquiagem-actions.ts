"use server";
import { redirect } from "next/navigation";
import { withProfile } from "./profile-session";
import { bounce } from "./action-error";
import { flash } from "./flash";
import { readSkinForm } from "@/components/maquiagem-data";

const VOLTAS = ["/cuidese/maquiagem/preparo", "/cuidese/maquiagem/corretivo", "/cuidese/anamnese"];

/** Salva a pele da própria usuária, usada no preparo e no corretivo colorido. */
export async function saveSkinProfile(f: FormData) {
  const raw = String(f.get("return_path") || "");
  const back = VOLTAS.includes(raw) ? raw : VOLTAS[0];
  const p = readSkinForm(f);
  if (!p || !p.tom) bounce(`${back}`, "Marque o tipo e o tom da sua pele.");
  const ok = await withProfile(async (c, userId) =>
    (await c.query("UPDATE profiles SET skin_profile=$2::jsonb, updated_at=now() WHERE user_id=$1", [userId, JSON.stringify(p)])).rowCount === 1);
  if (!ok) bounce(back, "Não foi possível salvar agora. Tente de novo.");
  await flash("Pele salva. As indicações são para ela.");
  redirect(back);
}

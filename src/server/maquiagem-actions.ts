"use server";
import { redirect } from "next/navigation";
import { withProfile } from "./profile-session";
import { bounce } from "./action-error";
import { flash } from "./flash";
import { readSkinForm } from "@/components/maquiagem-data";
import { formaDe } from "@/components/maquiagem-etapas-data";

const VOLTAS = ["/cuidese/maquiagem/preparo", "/cuidese/maquiagem/corretivo", "/cuidese/anamnese", "/cuidese/maquiagem/pele", "/cuidese/maquiagem/olhos", "/cuidese/maquiagem/boca"];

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

/** Formato do rosto, escolhido na etapa de contorno. */
export async function saveFaceShape(f: FormData) {
  const forma = formaDe(f.get("forma"));
  const back = "/cuidese/maquiagem/contorno";
  if (!forma) bounce(back, "Toque no formato do seu rosto.");
  const ok = await withProfile(async (c, userId) =>
    (await c.query("UPDATE profiles SET face_shape=$2, updated_at=now() WHERE user_id=$1", [userId, forma.id])).rowCount === 1);
  if (!ok) bounce(back, "Não foi possível salvar agora. Tente de novo.");
  await flash("Formato salvo. As marcações são para o seu rosto.");
  redirect(back);
}

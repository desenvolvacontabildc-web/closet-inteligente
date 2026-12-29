"use server";
import { redirect } from "next/navigation";
import { withProfile } from "./profile-session";
import { bounce } from "./action-error";
import { flash } from "./flash";
import { readAnamneseForm } from "@/components/anamnese-data";

const BACK = "/cuidese/anamnese";

/** Salva a anamnese da própria usuária. A gestação informada aqui atualiza também o perfil de pele. */
export async function saveAnamnese(f: FormData) {
  const a = readAnamneseForm(f);
  if (!a.pele_hoje.length || !a.isotretinoina) bounce(`${BACK}?editar=1`, "Responda como está a pele hoje e sobre a isotretinoína.");
  const ok = await withProfile(async (c, userId) =>
    (await c.query(
      `UPDATE profiles SET skin_anamnese=$2::jsonb,
         skin_profile = CASE WHEN skin_profile IS NULL THEN NULL ELSE jsonb_set(skin_profile, '{gestante}', to_jsonb($3::boolean)) END,
         updated_at=now() WHERE user_id=$1`,
      [userId, JSON.stringify(a), a.gestacao !== "NAO"])).rowCount === 1);
  if (!ok) bounce(BACK, "Não foi possível salvar agora. Tente de novo.");
  await flash("Anamnese salva. Veja o que usar e o que pausar.");
  redirect(BACK);
}

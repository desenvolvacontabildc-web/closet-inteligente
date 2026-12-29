import "server-only";
import { redirect } from "next/navigation";
import { withProfile } from "./profile-session";
import { closetKindC } from "./closet-type";
import { fromSkincare, type SkinProfile } from "@/components/maquiagem-data";
import { dayStr } from "./skin-options";

/** Pele da usuária logada. `profile` só vem quando está completa; `prefill` preenche o formulário. */
export async function loadSkin() {
  const data = await withProfile(async (c, userId) => {
    const kind = (await closetKindC(c, userId)).type;
    const saved = (await c.query("SELECT skin_profile FROM profiles WHERE user_id=$1", [userId])).rows[0]?.skin_profile as SkinProfile | null;
    const care = saved ? null : (await c.query("SELECT answers FROM skin_routines WHERE user_id=$1 ORDER BY created_at DESC LIMIT 1", [userId])).rows[0]?.answers;
    return { userId, kind, saved, care };
  });
  if (!data) redirect("/");
  const { userId, kind, saved, care } = data;
  return {
    userId, kind, today: dayStr(),
    profile: saved?.pele && saved?.tom ? saved : null,
    prefill: (saved || fromSkincare(care)) as Partial<SkinProfile>,
  };
}

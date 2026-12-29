import "server-only";
import { redirect } from "next/navigation";
import { withProfile } from "@/server/profile-session";
import { closetKindC } from "@/server/closet-type";
import type { Peca } from "./vagas";

export async function loadComecar() {
  const d = await withProfile(async (c, userId) => {
    const p = (await c.query("SELECT onboarding_completed FROM profiles WHERE user_id=$1", [userId])).rows[0];
    const pecas = (await c.query(`SELECT ci.id, ci.name, ci.category,
        (SELECT f.id FROM closet_item_photos f WHERE f.item_id=ci.id ORDER BY f.created_at DESC LIMIT 1) AS photo_id
      FROM closet_items ci WHERE ci.status='ACTIVE' ORDER BY ci.created_at`)).rows as Peca[];
    return { pronta: !!p?.onboarding_completed, pecas, kind: (await closetKindC(c, userId)).type };
  });
  if (!d) redirect("/");
  if (!d.pronta) redirect("/onboarding");
  return d;
}

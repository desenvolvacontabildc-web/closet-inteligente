import { NextResponse } from "next/server";
import { withProfile } from "@/server/profile-session";
import { readObject } from "@/server/consultoria-draft";

/** Foto enviada para a consultoria, visível só para a administradora (a função do banco recusa as outras contas).
 * As fotos são apagadas quando o dossiê é entregue. */
export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const foto = new URL(req.url).searchParams.get("foto") || "";
  const nada = () => new NextResponse("Não encontrado", { status: 404 });
  if (!/^[0-9a-f-]{36}$/i.test(id) || !["rosto", "frente", "lado", "amado"].includes(foto)) return nada();
  let key: string | null = null;
  try {
    key = await withProfile(async (c, userId) => (await c.query("SELECT admin_consultoria_photo($1,$2,$3) k", [userId, id, foto])).rows[0]?.k || null);
  } catch { return nada(); }
  if (!key) return nada();
  return new NextResponse(new Uint8Array(await readObject(key)), { headers: { "Content-Type": "image/jpeg", "Cache-Control": "private, no-store" } });
}

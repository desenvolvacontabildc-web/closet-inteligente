import Link from "next/link";
import { redirect } from "next/navigation";
import { withProfile } from "@/server/profile-session";
import LookBuilder, { type BuilderPiece } from "@/components/look-builder";

export default async function Montar({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const { error } = await searchParams;
  const items = await withProfile(async (c) => (await c.query(
    `SELECT ci.id, ci.name, ci.category,
       (SELECT p.id FROM closet_item_photos p WHERE p.item_id=ci.id ORDER BY p.created_at DESC LIMIT 1) AS "photoId"
     FROM closet_items ci WHERE ci.status='ACTIVE' ORDER BY ci.category, ci.name`)).rows as BuilderPiece[]);
  if (!items) redirect("/");

  return <main className="shell narrow">
    <Link href="/looks">← Meus looks</Link>
    <h1>Montar um look</h1>
    <p className="look-meta">Toque nas peças que vão juntas.</p>
    {error && <p role="alert" className="trial-banner">{error}</p>}
    {items.length === 0 ? <p className="empty-note">Cadastre peças no seu closet para montar um look. <Link href="/closet/rapido">Adicionar peças</Link></p> : <LookBuilder items={items} />}
  </main>;
}

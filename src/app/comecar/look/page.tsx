import Link from "next/link";
import { redirect } from "next/navigation";
import { withProfile } from "@/server/profile-session";
import { firstLook, generateLookIllustration, submitLookFeedback } from "@/server/look-actions";
import SubmitButton from "@/components/submit-button";

type Look = { id: string; name: string | null; occasion: string | null; status: string; has_illustration: boolean; photo_ids: string[] | null; pieces: string[] | null };

export default async function PrimeiroLook({ searchParams }: { searchParams: Promise<{ n?: string; visto?: string; error?: string }> }) {
  const { n, visto, error } = await searchParams;
  const looks = await withProfile(async (c) => (await c.query(`SELECT l.id, l.name, l.occasion, l.status, l.illustration_object_key IS NOT NULL AS has_illustration,
      (SELECT array_agg(f.id) FROM (SELECT (SELECT p.id FROM closet_item_photos p WHERE p.item_id=li.item_id ORDER BY p.created_at DESC LIMIT 1) AS id FROM look_items li WHERE li.look_id=l.id) f WHERE f.id IS NOT NULL) AS photo_ids,
      (SELECT array_agg(ci.name) FROM look_items li JOIN closet_items ci ON ci.id=li.item_id WHERE li.look_id=l.id) AS pieces
    FROM looks l WHERE l.kind IN ('SUGGESTED','DAILY') AND l.status NOT IN ('REJECTED','OUTDATED')
      AND EXISTS (SELECT 1 FROM look_items li WHERE li.look_id=l.id)
    ORDER BY l.created_at DESC, l.id LIMIT 4`)).rows as Look[]);
  if (looks === null) redirect("/");
  if (looks.length === 0) redirect("/comecar");
  const visto_i = looks.findIndex((l) => l.id === visto);
  const i = visto_i >= 0 ? visto_i : Math.max(0, Math.floor(Number(n)) || 0) % looks.length;
  const l = looks[i];
  const fotos = (l.photo_ids || []).slice(0, 4);
  const gostou = l.status === "APPROVED" || l.status === "WORN";
  return <main className="shell narrow">
    <span className="eyebrow">SEU PRIMEIRO LOOK</span>
    <h1 className="com-tit">Feito com as suas roupas</h1>
    {error && <p role="alert" className="trial-banner">{error}</p>}
    {l.has_illustration ? <img className="com-imagem" src={`/api/looks/${l.id}/illustration?w=960`} alt={l.name || "Seu look em imagem"} />
      : <div className={`com-colagem c${fotos.length}`}>{fotos.map((p) => <img key={p} src={`/api/closet/photos/${p}?w=640`} alt="" />)}</div>}
    <h2 className="com-nome">{l.name || "Uma opção para você"}</h2>
    <p className="look-meta">{(l.pieces || []).join(" + ")}</p>
    {l.occasion && <p className="look-meta">{l.occasion}</p>}

    <div className="com-duo">
      <form action={submitLookFeedback}>
        <input type="hidden" name="look_id" value={l.id} /><input type="hidden" name="kind" value="LIKE" /><input type="hidden" name="return_path" value="/comecar/look" />
        <SubmitButton className={gostou ? "com-btn" : "com-btn2"} disabled={gostou} pendingText="Salvando...">{gostou ? "✓ Salvo" : "♡ Gostei"}</SubmitButton>
      </form>
      {looks.length > 1 ? <Link href={`/comecar/look?n=${(i + 1) % looks.length}`} className="com-btn2">Outra opção</Link>
        : <form action={firstLook}><SubmitButton className="com-btn2" pendingText="Montando...">Outra opção</SubmitButton></form>}
    </div>
    {!l.has_illustration && <form action={generateLookIllustration}>
      <input type="hidden" name="look_id" value={l.id} /><input type="hidden" name="return_path" value="/comecar/look" />
      <SubmitButton className="com-btn2" pendingText="Gerando a imagem... (até 2 minutos)">🖼️ Ver em imagem, vestido</SubmitButton>
    </form>}
    <Link href="/home" className="com-btn">Entrar no meu closet</Link>
    <p className="com-fim"><Link href="/comecar">Adicionar mais peças</Link></p>
  </main>;
}

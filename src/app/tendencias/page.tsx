import { redirect } from "next/navigation";
import { withProfile } from "@/server/profile-session";
import { closetKindC } from "@/server/closet-type";
import GuiaTendencias, { type PecaGuia } from "@/components/guia-tendencias";

export default async function Tendencias() {
  const data = await withProfile(async (c, userId) => {
    // O guia da temporada é de moda feminina adulta: não aparece no closet masculino nem no infantil.
    const feminino = (await closetKindC(c, userId)).type === "FEMININO";
    return {
      feminino,
      trends: (await c.query("SELECT * FROM list_active_trends(30)")).rows,
      pecas: feminino ? (await c.query(
        `SELECT ci.id, ci.name, ci.category, ci.color,
           (SELECT p.id FROM closet_item_photos p WHERE p.item_id=ci.id ORDER BY p.created_at DESC LIMIT 1) AS photo_id
         FROM closet_items ci WHERE ci.user_id=$1 AND ci.status='ACTIVE' ORDER BY ci.created_at DESC`, [userId])).rows as PecaGuia[] : [],
    };
  });
  if (!data) redirect("/");
  const { feminino, trends, pecas } = data;

  return <main className={feminino ? "shell narrow" : "shell"}>
    <a href="/home">← Voltar</a>
    <span className="eyebrow">RADAR DE TENDÊNCIAS</span>
    <h1>{feminino ? "Verão 2027: o que está em alta." : "O que está em alta."}</h1>
    {feminino
      ? <p className="look-meta">Cada tendência mostra a peça coringa e o que você já tem.</p>
      : <p>Dicas de estilo selecionadas por stylists e profissionais da moda, pensadas pra você usar o que já tem no closet.</p>}
    {feminino && <GuiaTendencias pecas={pecas} />}

    {feminino && trends.length > 0 && <h2 className="gv-titulo">Dicas das stylists</h2>}
    {!feminino && trends.length === 0 && <p>Nenhuma dica publicada ainda. Volte em breve!</p>}
    <div className="grid">
      {trends.map((t: any) => (
        <div className="look-card" key={t.id}>
          {t.object_key
            ? <img src={`/api/tendencias/photos/${t.id}`} alt={t.title}/>
            : <span className="look-thumb-placeholder">✦<small>Tendência</small></span>}
          <h3>{t.title}</h3>
          {t.body && <p className="look-pieces">{t.body}</p>}
          <p className="look-meta">{new Date(t.created_at).toLocaleDateString("pt-BR")}</p>
        </div>
      ))}
    </div>
  </main>;
}

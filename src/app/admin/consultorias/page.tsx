import Link from "next/link";
import { withProfile } from "@/server/profile-session";

const NOME: Record<string, string> = { QUESTIONARIO: "Respondendo", REVISAO: "Para revisar", ENTREGUE: "Entregue" };
const dia = (d: Date | null) => (d ? new Date(d).toLocaleDateString("pt-BR") : "");

export default async function Consultorias({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const { error } = await searchParams;
  let rows: any[] | null = null;
  try {
    rows = await withProfile(async (c, userId) => {
      const lista = (await c.query("SELECT * FROM admin_list_consultorias($1)", [userId])).rows;
      const pedidos = new Set((await c.query("SELECT id FROM admin_ajustes_pendentes($1)", [userId])).rows.map((r) => r.id));
      return lista.map((r) => ({ ...r, ajuste: pedidos.has(r.id) })).sort((a, b) => Number(b.ajuste) - Number(a.ajuste));
    });
  } catch { rows = null; }
  if (!rows) return <main className="shell narrow"><h1>Acesso restrito</h1><p>Esta conta não é administradora.</p><a href="/home">← Voltar</a></main>;

  return <main className="shell narrow">
    <h1>Consultorias</h1>
    <p className="look-meta">Venda avulsa: <strong>/comprar/consultoria</strong> e <strong>/comprar/colorimetria</strong>. Prazo de entrega: 5 dias úteis depois do envio.</p>
    {error && <p role="alert" className="trial-banner">{error}</p>}
    {rows.length === 0 && <p>Ninguém comprou ainda.</p>}
    {rows.map((r) => <section key={r.id} className="card">
      <h2>{r.display_name || r.email} <span className="chip">{r.ajuste ? "Ajuste pedido" : NOME[r.status] || r.status}</span></h2>
      <p className="look-meta">{r.email} · pagou em {dia(r.paid_at)}{r.submitted_at && ` · enviou em ${dia(r.submitted_at)}`}{r.delivered_at && ` · entregue em ${dia(r.delivered_at)}`}</p>
      {r.status !== "QUESTIONARIO" && <p><Link href={`/admin/consultorias/${r.id}`}>{r.status === "REVISAO" ? "Revisar e liberar →" : "Abrir →"}</Link></p>}
    </section>)}
  </main>;
}

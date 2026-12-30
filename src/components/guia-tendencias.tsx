import Link from "next/link";
import guia from "./guia-verao-2027.json";

export type PecaGuia = { id: string; name: string; category: string; color: string | null; photo_id: string | null };
type Regra = { categorias?: string[]; somente?: string[]; nome?: string };

const plain = (v: unknown) => String(v ?? "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/-/g, " ").replace(/\s+/g, " ").trim();

/** Peça combina com a tendência pela categoria ou pelo nome; `somente` restringe as categorias aceitas. */
function combina(r: Regra, p: PecaGuia) {
  if (r.somente && !r.somente.includes(p.category)) return false;
  return !!r.categorias?.includes(p.category) || (!!r.nome && new RegExp(r.nome).test(plain(p.name)));
}

function Suas({ pecas, titulo = "No seu closet", vazio }: { pecas: PecaGuia[]; titulo?: string; vazio?: string }) {
  if (!pecas.length) return vazio ? <div className="gv-suas"><small>{vazio}</small></div> : null;
  return <div className="gv-suas">
    <b>{titulo} ({pecas.length})</b>
    <div>{pecas.filter((p) => p.photo_id).slice(0, 12).map((p) => <Link key={p.id} href={`/closet/${p.id}`} prefetch={false}>
      <img src={`/api/closet/photos/${p.photo_id}?w=200`} alt={p.name} loading="lazy" />
    </Link>)}</div>
  </div>;
}

export default function GuiaTendencias({ pecas }: { pecas: PecaGuia[] }) {
  const porCor = (cores: string[]) => pecas.filter((p) => cores.includes(plain(p.color)));
  const { cor } = guia;

  return <>
    <nav className="gv-atalhos" aria-label="Partes do guia">
      <a href="#cor">Cor do ano</a><a href="#cores">Cores</a><a href="#pecas">Peças</a><a href="#combinacoes">Combinações</a>
    </nav>

    <section id="cor" className="gv-hero" style={{ background: `linear-gradient(135deg,${cor.hex},#c9eeea)` }}>
      <small>Cor do ano</small><h2>{cor.nome}</h2><p>{cor.texto}</p><b>{cor.coringa}</b>
    </section>
    <Suas pecas={porCor(cor.cores)} titulo="Tons próximos no seu closet" />

    <h2 id="cores" className="gv-titulo">Cores em alta</h2>
    <div className="gv-cores">{guia.cores.map((c) => {
      const n = porCor(c.cores).length;
      return <div key={c.nome}><i style={{ background: c.hex }} />{c.nome}<em>{n ? `${n} ${n === 1 ? "sua" : "suas"}` : "\u00a0"}</em></div>;
    })}</div>

    <div className="gv-coringas">
      <h3>Coringas da temporada</h3>
      {guia.coringas.map((c) => <p key={c.tipo}><b>{c.tipo}:</b> {c.itens}</p>)}
    </div>

    <h2 id="pecas" className="gv-titulo">Peças e modelos</h2>
    {guia.tendencias.map((t) => <article className="gv-card" key={t.id}>
      <img src={`/guia/${t.id}.jpg`} alt="" loading="lazy" />
      <div className="gv-corpo">
        <h3>{t.titulo}</h3><p>{t.texto}</p>
        <div className="gv-coringa"><b>Peça coringa</b>{t.coringa}</div>
        <Suas pecas={pecas.filter((p) => combina(t, p))} vazio="Ainda não há no seu closet. Se for comprar, comece pela peça coringa." />
      </div>
    </article>)}

    <h2 id="combinacoes" className="gv-titulo">Combinações para testar</h2>
    <div className="gv-combos">{guia.combinacoes.map(([a, corA, b, corB]) => <div key={a + b}>
      <i style={{ background: `linear-gradient(90deg,${corA} 50%,${corB} 50%)` }} />{a}<br />+ {b}
    </div>)}</div>
    <p className="gv-fontes">{guia.fontes}</p>
  </>;
}

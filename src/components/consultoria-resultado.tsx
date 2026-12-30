import { cabeloPorId, type Corte, type Dossie, type Item } from "./consultoria-data";

export type Peca = { id: string; name: string; photo_id: string | null };

function Itens({ titulo, itens }: { titulo: string; itens: Item[] }) {
  if (!itens?.length) return null;
  return <section className="card">
    <h2>{titulo}</h2>
    {itens.map((i, n) => <div key={n} className="cs-item">{i.titulo && <b>{i.titulo}</b>}<p>{i.texto}</p></div>)}
  </section>;
}

function Lista({ titulo, itens }: { titulo: string; itens: string[] }) {
  if (!itens?.length) return null;
  return <section className="card"><h2>{titulo}</h2><ul className="cs-lista">{itens.map((t, n) => <li key={n}>{t}</li>)}</ul></section>;
}

function Cortes({ cortes }: { cortes: Corte[] }) {
  return <div className="cs-cortes">
    {cortes.map((c) => { const corte = cabeloPorId(c.id); return corte ? <article key={c.id}>
      <img src={`/consultoria/cabelo-${c.id}.jpg`} alt={`Exemplo de corte: ${corte.nome}`} />
      <div><b>{corte.nome}</b><p>{c.texto}</p></div>
    </article> : null; })}
  </div>;
}

/** O dossiê entregue à cliente. */
export default function ConsultoriaResultado({ d, pecas, cores, triagem }: { d: Dossie; pecas: Peca[]; cores: { name: string; hex: string }[]; triagem?: React.ReactNode }) {
  const porId = new Map(pecas.map((p) => [p.id, p]));
  return <div className="cs">
    <section className="card cs-capa">
      <span className="eyebrow">SUA IMAGEM EM UMA FRASE</span>
      <p className="cs-frase">{d.frase}</p>
      {d.estilo_titulo && <h2>{d.estilo_titulo}</h2>}
      <p>{d.estilo_texto}</p>
    </section>
    <Itens titulo="Como chegamos aqui" itens={d.base} />
    <Lista titulo="Seus pontos fortes" itens={d.pontos_fortes} />
    {cores.length > 0 && <section className="card"><h2>Suas cores</h2>
      <div className="cs-cores">{cores.map((c, n) => <span key={n}><i style={{ background: c.hex }} />{c.name}</span>)}</div>
    </section>}
    <Itens titulo="Perto do rosto" itens={d.rosto} />
    {(d.cabelo?.perfil?.length > 0 || d.cabelo?.quero?.length > 0 || d.cabelo?.finalizacao) && <section className="card">
      <h2>Cabelo</h2>
      {d.cabelo.perfil.length > 0 && <><h3>O que o seu perfil sugere</h3><Cortes cortes={d.cabelo.perfil} /></>}
      {d.cabelo.quero.length > 0 && <><h3>Sobre o que você quer experimentar</h3><Cortes cortes={d.cabelo.quero} /></>}
      {d.cabelo.finalizacao && <p>{d.cabelo.finalizacao}</p>}
      <p className="look-meta">Imagens ilustrativas. Leve a referência ao seu cabeleireiro para adaptar ao seu fio.</p>
    </section>}
    <Itens titulo="Modelagens que trabalham a seu favor" itens={d.corpo} />
    {d.looks.length > 0 && <section className="card">
      <h2>Looks com as suas peças</h2>
      {d.looks.map((l, n) => <article key={n} className="cs-look">
        <span className="eyebrow">{l.ocasiao}</span>
        <h3>{l.titulo}</h3>
        <div className="cs-pecas">{l.pecas.map((id) => { const p = porId.get(id); return p ? <figure key={id}>
          {p.photo_id ? <img src={`/api/closet/photos/${p.photo_id}?w=320`} alt={p.name} /> : <span>✦</span>}
          <figcaption>{p.name}</figcaption>
        </figure> : null; })}</div>
        <p>{l.porque}</p>
      </article>)}
    </section>}
    {triagem}
    <Itens titulo="O que vale comprar" itens={d.comprar} />
    <Lista titulo="O que evitar, e por quê" itens={d.evitar} />
    <Itens titulo="Seu plano de 4 semanas" itens={d.plano} />
    {d.maquiagem && <section className="card"><h2>Maquiagem</h2><p>{d.maquiagem}</p></section>}
    {d.recado && <section className="card cs-recado"><h2>Recado da profissional</h2><p>{d.recado}</p></section>}
  </div>;
}

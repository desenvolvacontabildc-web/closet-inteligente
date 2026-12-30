import Link from "next/link";
import { withProfile } from "@/server/profile-session";
import { adminGerarRascunho, adminSalvarConsultoria } from "@/server/consultoria-actions";
import { CABELOS, ESTILOS, FOTOS, baseDoDossie, etapas, type Corte, type Item } from "@/components/consultoria-data";
import AutoRefresh from "@/components/auto-refresh";
import SubmitButton from "@/components/submit-button";

const pares = (v?: Item[]) => (v || []).map((i) => (i.titulo ? `${i.titulo}: ${i.texto}` : i.texto)).join("\n");
const linhas = (v?: string[]) => (v || []).join("\n");

function Texto({ nome, rotulo, valor, rows = 4, dica }: { nome: string; rotulo: string; valor?: string; rows?: number; dica?: string }) {
  return <label>{rotulo}{dica && <small className="look-meta">{dica}</small>}<textarea name={nome} rows={rows} defaultValue={valor || ""} /></label>;
}

function Cabelo({ grupo, titulo, cortes }: { grupo: "perfil" | "quero"; titulo: string; cortes: Corte[] }) {
  const texto = new Map(cortes.map((c) => [c.id, c.texto]));
  const linha = (c: (typeof CABELOS)[number]) => <div key={c.id} className="adm-corte">
    <img src={`/consultoria/cabelo-${c.id}.jpg`} alt="" loading="lazy" />
    <label>{c.nome}<textarea name={`${grupo}_${c.id}`} rows={3} defaultValue={texto.get(c.id) || ""} /></label>
  </div>;
  return <fieldset className="adm-grupo">
    <legend>{titulo}</legend>
    <p className="look-meta">Até 3. Apague o texto para tirar um corte.</p>
    {CABELOS.filter((c) => texto.has(c.id)).map(linha)}
    <details><summary>Acrescentar outro corte</summary>{CABELOS.filter((c) => !texto.has(c.id)).map(linha)}</details>
  </fieldset>;
}

export default async function RevisarConsultoria({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ error?: string }> }) {
  const { id } = await params;
  const { error } = await searchParams;
  let data: { row: any; items: any[] } | null = null;
  if (/^[0-9a-f-]{36}$/i.test(id)) {
    try {
      data = await withProfile(async (c, userId) => {
        const row = (await c.query("SELECT * FROM admin_get_consultoria($1,$2)", [userId, id])).rows[0];
        return row ? { row, items: (await c.query("SELECT * FROM admin_consultoria_items($1,$2)", [userId, id])).rows } : null;
      });
    } catch { data = null; }
  }
  if (!data) return <main className="shell narrow"><h1>Consultoria não encontrada</h1><Link href="/admin/consultorias">← Voltar</Link></main>;
  const { row, items } = data;
  const a = row.answers || {};
  const fem = row.closet_type !== "MASCULINO";
  const d: any = row.result || row.draft || null;
  const base = baseDoDossie(a, row.dossier, fem);
  const looks = [...(d?.looks || []), {}, {}].slice(0, 10);
  const resposta = (c: any) => {
    const v = a[c.nome];
    if (c.tipo === "estilos") return (v || []).map((x: string) => ESTILOS.find((e) => e.id === x)?.nome).join(", ");
    if (c.tipo === "cabelos") return (v || []).map((x: string) => CABELOS.find((e) => e.id === x)?.nome).join(", ");
    return Array.isArray(v) ? v.join(", ") : v;
  };

  return <main className="shell narrow">
    <Link href="/admin/consultorias">← Consultorias</Link>
    <h1>{row.display_name || row.email}</h1>
    <p className="look-meta">{row.status === "ENTREGUE" ? "Entregue. O que você salvar aqui a cliente já vê." : "A cliente só vê depois que você liberar."}</p>
    {error && <p role="alert" className="trial-banner">{error}</p>}

    {row.photo_kinds?.length > 0 && <section className="card"><h2>Fotos</h2>
      <div className="adm-fotos">{FOTOS.filter((f) => row.photo_kinds.includes(f.nome)).map((f) => <a key={f.nome} href={`/api/admin/consultoria/${id}?foto=${f.nome}`} target="_blank">
        <img src={`/api/admin/consultoria/${id}?foto=${f.nome}`} alt={f.titulo} /><span>{f.titulo}</span></a>)}</div>
    </section>}

    <section className="card"><h2>O que o método indica</h2>
      {base.map((b) => <div key={b.titulo} className="cs-item"><b>{b.titulo}</b><p>{b.texto}</p></div>)}
      <p className="look-meta">Confira a silhueta e o formato do rosto na foto antes de liberar.</p>
    </section>

    {row.status === "REVISAO" && row.draft?.nota_interna && <section className="card alert-soft"><h2>Para conferir antes de liberar</h2>
      <p>{row.draft.nota_interna}</p>
      <p className="look-meta">Só você vê esta anotação.</p>
    </section>}

    <details className="card"><summary>Todas as respostas</summary>
      {etapas(fem).map((e) => <div key={e.titulo}><h3>{e.titulo}</h3>
        {e.campos.map((c) => <p key={c.nome} className="adm-resposta"><span>{c.rotulo}</span>{resposta(c) || "não respondeu"}</p>)}
      </div>)}
    </details>

    {row.status === "REVISAO" && <form action={adminGerarRascunho} className="card">
      <input type="hidden" name="id" value={id} />
      <p>{d ? "Quer outra versão? Gerar de novo substitui o rascunho atual." : "O rascunho está sendo preparado; a tela se atualiza sozinha. Se demorar mais de 3 minutos, gere por aqui."}</p>
      <SubmitButton pendingText="Gerando... pode levar 1 a 2 minutos">{d ? "Gerar rascunho de novo" : "Gerar rascunho"}</SubmitButton>
    </form>}
    {!d && row.status === "REVISAO" && <AutoRefresh everyMs={10000} times={24} />}

    <form action={adminSalvarConsultoria} className="card adm-dossie" key={d ? "com" : "sem"}>
      <input type="hidden" name="id" value={id} />
      <h2>Dossiê</h2>
      <Texto nome="frase" rotulo="A imagem em uma frase" valor={d?.frase} rows={2} />
      <label>Nome do estilo<input name="estilo_titulo" defaultValue={d?.estilo_titulo || ""} /></label>
      <Texto nome="estilo_texto" rotulo="O que isso significa na vida dela" valor={d?.estilo_texto} rows={6} />
      <Texto nome="pontos_fortes" rotulo="Pontos fortes" dica="Um por linha." valor={linhas(d?.pontos_fortes)} />
      <Texto nome="rosto" rotulo="Perto do rosto" dica="Um por linha, no formato Título: texto." valor={pares(d?.rosto)} rows={8} />
      {fem && <Cabelo grupo="perfil" titulo="Cabelo: o que o perfil sugere" cortes={d?.cabelo?.perfil || []} />}
      {fem && <Cabelo grupo="quero" titulo="Cabelo: o que ela quer experimentar" cortes={d?.cabelo?.quero || []} />}
      <Texto nome="finalizacao" rotulo={fem ? "Cabelo: finalização e cuidados" : "Cabelo e barba"} valor={d?.cabelo?.finalizacao} />
      <Texto nome="corpo" rotulo="Modelagens" dica="Um por linha, no formato Título: texto." valor={pares(d?.corpo)} rows={10} />

      <h3>Looks com as peças dela</h3>
      {looks.map((l: any, i: number) => <fieldset key={i} className="adm-grupo">
        <legend>Look {i + 1}{!l.titulo && " (vazio)"}</legend>
        <label>Ocasião<input name={`look${i}_ocasiao`} defaultValue={l.ocasiao || ""} /></label>
        <label>Nome do look<input name={`look${i}_titulo`} defaultValue={l.titulo || ""} /></label>
        <Texto nome={`look${i}_porque`} rotulo="Por que funciona" valor={l.porque} rows={3} />
        <div className="adm-escolhidas">{items.filter((p) => l.pecas?.includes(p.id)).map((p) => <img key={p.id} src={p.photo_id ? `/api/admin/foto/${p.photo_id}?w=200` : undefined} alt={p.name} title={p.name} loading="lazy" />)}</div>
        <details><summary>Escolher peças</summary>
          <div className="adm-pecas">{items.map((p) => <label key={p.id}>
            <input type="checkbox" name={`look${i}_pecas`} value={p.id} defaultChecked={l.pecas?.includes(p.id)} />
            {p.photo_id && <img src={`/api/admin/foto/${p.photo_id}?w=200`} alt="" loading="lazy" />}
            <span>{p.name}</span>
          </label>)}</div>
        </details>
      </fieldset>)}

      <Texto nome="comprar" rotulo="O que vale comprar" dica="Um por linha, no formato Peça: motivo." valor={pares(d?.comprar)} rows={6} />
      <Texto nome="evitar" rotulo="O que evitar" dica="Um por linha." valor={linhas(d?.evitar)} rows={6} />
      <Texto nome="plano" rotulo="Plano de 4 semanas" dica="Um por linha, no formato Semana 1: ações." valor={pares(d?.plano)} rows={6} />
      <Texto nome="maquiagem" rotulo="Maquiagem" valor={d?.maquiagem} rows={3} />
      <Texto nome="recado" rotulo="Seu recado para ela" valor={d?.recado} rows={5} />

      <div className="action-row">
        {row.status === "REVISAO" && <button name="acao" value="salvar">Salvar rascunho</button>}
        <button name="acao" value="entregar" className="active">{row.status === "ENTREGUE" ? "Salvar alterações" : "Liberar para a cliente"}</button>
      </div>
      {row.status === "REVISAO" && <p className="look-meta">Ao liberar, a cliente recebe o aviso e as fotos enviadas são apagadas.</p>}
    </form>
  </main>;
}

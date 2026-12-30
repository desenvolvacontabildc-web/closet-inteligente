import Link from "next/link";
import { withProfile } from "@/server/profile-session";
import { adminGerarRascunho, adminResponderAjuste, adminSalvarConsultoria } from "@/server/consultoria-actions";
import { AJUSTE_TIPOS, CABELOS, DECISOES, ESTILOS, FOTOS, VEREDITOS, baseDoDossie, etapas, type Ajuste, type Corte, type Item, type Triagem } from "@/components/consultoria-data";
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
  let data: { row: any; items: any[]; pos: any } | null = null;
  if (/^[0-9a-f-]{36}$/i.test(id)) {
    try {
      data = await withProfile(async (c, userId) => {
        const row = (await c.query("SELECT * FROM admin_get_consultoria($1,$2)", [userId, id])).rows[0];
        return row ? {
          row,
          items: (await c.query("SELECT * FROM admin_consultoria_items($1,$2)", [userId, id])).rows,
          pos: (await c.query("SELECT * FROM admin_consultoria_pos_entrega($1,$2)", [userId, id])).rows[0],
        } : null;
      });
    } catch { data = null; }
  }
  if (!data) return <main className="shell narrow"><h1>Consultoria não encontrada</h1><Link href="/admin/consultorias">← Voltar</Link></main>;
  const { row, items, pos } = data;
  const a = row.answers || {};
  const fem = row.closet_type !== "MASCULINO";
  const d: any = row.result || row.draft || null;
  const base = baseDoDossie(a, row.dossier, fem);
  const looks = [...(d?.looks || []), {}, {}].slice(0, 10);
  const tri = new Map<string, Triagem>((d?.triagem || []).map((t: Triagem) => [t.id, t]));
  const ordem = { AJUSTAR: 0, DESAPEGAR: 1, MANTER: 2 };
  const pecasTri = [...items].sort((x, y) => (ordem[tri.get(x.id)?.veredito as keyof typeof ordem] ?? 3) - (ordem[tri.get(y.id)?.veredito as keyof typeof ordem] ?? 3));
  const conflitos = (d?.looks || []).flatMap((l: any) => (l.pecas || []).filter((p: string) => tri.get(p)?.veredito === "DESAPEGAR").map((p: string) => `${l.titulo}: ${items.find((i) => i.id === p)?.name}`));
  const ajuste: Ajuste | null = pos?.ajuste || null;
  const lookPedido = ajuste?.tipo === "look" ? (d?.looks || []).find((l: any) => l.titulo === ajuste.titulo) || d?.looks?.[ajuste.look ?? -1] : null;
  const escolha = (marcadas: string[]) => <div className="adm-pecas">{items.map((p) => <label key={p.id}>
    <input type="checkbox" name="aj_pecas" value={p.id} defaultChecked={marcadas.includes(p.id)} />
    {p.photo_id && <img src={`/api/admin/foto/${p.photo_id}?w=200`} alt="" loading="lazy" />}
    <span>{p.name}</span>
  </label>)}</div>;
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

    {ajuste && <section className={`card${ajuste.respondido_em ? "" : " alert-soft"}`}>
      <h2>Pedido de ajuste{ajuste.respondido_em ? " (respondido)" : ""}</h2>
      <p><b>{AJUSTE_TIPOS[ajuste.tipo]}</b>{ajuste.titulo ? ` · ${ajuste.titulo}` : ""} · {new Date(ajuste.pedido_em).toLocaleDateString("pt-BR", { timeZone: "America/Recife" })}</p>
      <p className="cs-fala">{ajuste.texto}</p>
      {ajuste.respondido_em ? <p>{ajuste.resposta}</p> : <form action={adminResponderAjuste}>
        <input type="hidden" name="id" value={id} />
        {lookPedido && <details open><summary>Peças do look (marque e desmarque para trocar)</summary>{escolha(lookPedido.pecas || [])}</details>}
        <label>Sua resposta<textarea name="resposta" rows={4} maxLength={1500} required /></label>
        <SubmitButton pendingText="Enviando...">{lookPedido ? "Responder e atualizar o look" : "Responder"}</SubmitButton>
        <p className="look-meta">Prazo: 3 dias úteis. Ela recebe um aviso no celular.</p>
      </form>}
    </section>}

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

      <h3>Triagem do guarda-roupa</h3>
      <p className="look-meta">Confira cada peça pela foto. {(["AJUSTAR", "DESAPEGAR", "MANTER"] as const).map((v) => `${VEREDITOS[v]}: ${[...tri.values()].filter((t) => t.veredito === v).length}`).join(" · ")}</p>
      {conflitos.length > 0 && <p className="trial-banner">Há look com peça marcada para desapegar: {conflitos.join("; ")}.</p>}
      <details><summary>Conferir as {items.length} peças</summary>
        {pecasTri.map((p) => { const t = tri.get(p.id); return <div key={p.id} className="adm-tri">
          <div className="adm-tri-topo">
            {p.photo_id ? <img src={`/api/admin/foto/${p.photo_id}?w=200`} alt={p.name} loading="lazy" /> : <span className="cs-semfoto">✦</span>}
            <div><b>{p.name}</b>{pos?.decisoes?.[p.id] && <span className="cs-feito">Escolha dela: {DECISOES[pos.decisoes[p.id]]}</span>}</div>
          </div>
          <div className="cs-tipos">
            {Object.entries(VEREDITOS).map(([v, nome]) => <label key={v}><input type="radio" name={`tri_${p.id}`} value={v} defaultChecked={t?.veredito === v} />{nome}</label>)}
            <label><input type="radio" name={`tri_${p.id}`} value="" defaultChecked={!t} />Fora</label>
          </div>
          <textarea name={`trim_${p.id}`} rows={4} maxLength={300} defaultValue={t?.motivo || ""} aria-label={`Motivo: ${p.name}`} placeholder="Motivo, em uma frase" />
        </div>; })}
      </details>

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

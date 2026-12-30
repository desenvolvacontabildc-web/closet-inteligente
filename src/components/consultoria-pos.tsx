import { AJUSTE_DIAS, AJUSTE_RESPOSTA_DIAS, AJUSTE_TIPOS, DECISOES, VEREDITOS, type Ajuste, type Look, type Triagem, type Veredito } from "./consultoria-data";
import type { Peca } from "./consultoria-resultado";
import { decidirPeca, pedirAjuste } from "@/server/consultoria-actions";
import SubmitButton from "./submit-button";

const dia = (d: string | Date) => new Date(d).toLocaleDateString("pt-BR", { timeZone: "America/Recife" });

function Foto({ p }: { p: Peca }) {
  return p.photo_id ? <img src={`/api/closet/photos/${p.photo_id}?w=320`} alt={p.name} loading="lazy" /> : <span className="cs-semfoto" aria-hidden="true">✦</span>;
}

function Fileira({ ids, porId, novas }: { ids: string[]; porId: Map<string, Peca>; novas?: Set<string> }) {
  return <div className="cs-pecas">{ids.map((id) => { const p = porId.get(id); return p ? <figure key={id} className={novas?.has(id) ? "cs-nova" : undefined}>
    <Foto p={p} /><figcaption>{p.name}</figcaption>
  </figure> : null; })}</div>;
}

function Botao({ item, decisao, children }: { item: string; decisao: string; children: React.ReactNode }) {
  return <form action={decidirPeca}>
    <input type="hidden" name="item" value={item} />
    <input type="hidden" name="decisao" value={decisao} />
    <button className="cs-bt">{children}</button>
  </form>;
}

function Linha({ t, p, decisao }: { t: Triagem; p: Peca; decisao?: string }) {
  return <div className="cs-tri">
    <Foto p={p} />
    <div>
      <b>{p.name}</b>
      <span className={`cs-selo ${t.veredito}`}>{VEREDITOS[t.veredito]}</span>
      <p>{t.motivo}</p>
      {decisao
        ? <div className="cs-acoes"><span className="cs-feito">✓ {DECISOES[decisao]}</span><div className="no-print"><Botao item={t.id} decisao="">Desfazer</Botao></div></div>
        : t.veredito === "AJUSTAR" ? <div className="cs-acoes no-print"><Botao item={t.id} decisao="AJUSTADO">Já ajustei</Botao></div>
        : t.veredito === "DESAPEGAR" ? <div className="cs-acoes no-print"><Botao item={t.id} decisao="DOAR">Vou doar</Botao><Botao item={t.id} decisao="VENDER">Vou vender</Botao><Botao item={t.id} decisao="MANTER">Prefiro manter</Botao></div>
        : null}
    </div>
  </div>;
}

export function TriagemSecao({ triagem, pecas, decisoes }: { triagem: Triagem[]; pecas: Peca[]; decisoes: Record<string, string> }) {
  const porId = new Map(pecas.map((p) => [p.id, p]));
  const lista = (triagem || []).filter((t) => porId.has(t.id));
  if (!lista.length) return null;
  const de = (v: Veredito) => lista.filter((t) => t.veredito === v);
  const linha = (t: Triagem) => <Linha key={t.id} t={t} p={porId.get(t.id)!} decisao={decisoes[t.id]} />;
  const grupo = (titulo: string, itens: Triagem[], antes: number) => itens.length > 0 && <>
    <h3>{titulo}</h3>
    {itens.slice(0, antes).map(linha)}
    {itens.length > antes && <details className="cs-mais"><summary>Ver {itens.length - antes === 1 ? "mais 1 peça" : `as outras ${itens.length - antes} peças`}</summary>{itens.slice(antes).map(linha)}</details>}
  </>;
  return <section className="card" id="triagem">
    <h2>O que fica, o que ajusta e o que sai</h2>
    <p className="look-meta">{lista.length} peças avaliadas. A decisão é sua.</p>
    <div className="cs-resumo">{(Object.keys(VEREDITOS) as Veredito[]).map((v) => <div key={v} className={v}><b>{de(v).length}</b>{VEREDITOS[v]}</div>)}</div>
    {grupo("Para ajustar", de("AJUSTAR"), 6)}
    {grupo("Para desapegar", de("DESAPEGAR"), 6)}
    {grupo("Para manter", de("MANTER"), 3)}
  </section>;
}

export function AjusteSecao({ looks, pecas, ajuste, ate }: { looks: Look[]; pecas: Peca[]; ajuste: Ajuste | null; ate: Date | null }) {
  const porId = new Map(pecas.map((p) => [p.id, p]));

  if (ajuste?.respondido_em) {
    const look = ajuste.antes && ajuste.look !== null ? looks[ajuste.look] : null;
    const novas = new Set((look?.pecas || []).filter((id) => !ajuste.antes!.includes(id)));
    const sairam = (ajuste.antes || []).filter((id) => !look?.pecas.includes(id));
    return <section className="card" id="ajuste">
      <h2>A profissional respondeu</h2>
      {look && <>
        <span className="cs-selo AJUSTAR">Look atualizado</span>
        <h3>{look.titulo}</h3>
        <Fileira ids={look.pecas} porId={porId} novas={novas} />
        {sairam.length > 0 && <><p className="look-meta">Antes</p><div className="cs-antes"><Fileira ids={sairam} porId={porId} /></div></>}
      </>}
      <p className="look-meta">Você perguntou: “{ajuste.texto}”</p>
      <p className="cs-fala">{ajuste.resposta}</p>
      <p className="look-meta">Sua rodada de ajustes já foi usada.</p>
    </section>;
  }

  if (ajuste) return <section className="card no-print" id="ajuste">
    <h2>Pedido de ajuste enviado</h2>
    <p>A profissional responde em até {AJUSTE_RESPOSTA_DIAS} dias úteis, e você recebe um aviso.</p>
    <p className="cs-fala">{ajuste.texto}</p>
    <p className="look-meta">Enviado em {dia(ajuste.pedido_em)}{ajuste.titulo ? ` · ${ajuste.titulo}` : ""}.</p>
  </section>;

  if (!ate || new Date(ate).getTime() < Date.now()) return null;
  return <section className="card no-print" id="ajuste">
    <h2>Ficou com dúvida? Peça um ajuste</h2>
    <p className="look-meta">Uma rodada incluída, até {dia(ate)} ({AJUSTE_DIAS} dias depois da entrega).</p>
    <form action={pedirAjuste}>
      <p className="cs-rotulo">Sobre o que é?</p>
      <div className="cs-tipos">{Object.entries(AJUSTE_TIPOS).map(([v, nome], i) => <label key={v}><input type="radio" name="tipo" value={v} defaultChecked={i === 0} required />{nome}</label>)}</div>
      {looks.length > 0 && <details className="cs-mais" open>
        <summary>Qual look? (só para trocar um look)</summary>
        <div className="cs-escolhe">{looks.map((l, i) => <label key={i}>
          <input type="radio" name="look" value={i} />
          <span><b>{l.titulo}</b><small>{l.ocasiao}</small></span>
          <span className="cs-mini">{l.pecas.slice(0, 4).map((id) => { const p = porId.get(id); return p ? <Foto key={id} p={p} /> : null; })}</span>
        </label>)}</div>
      </details>}
      <label>Conte o que não funcionou<textarea name="texto" rows={4} maxLength={900} minLength={10} required /></label>
      <SubmitButton pendingText="Enviando...">Enviar pedido</SubmitButton>
    </form>
  </section>;
}

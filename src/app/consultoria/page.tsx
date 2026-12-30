import { redirect } from "next/navigation";
import Link from "next/link";
import { withProfile } from "@/server/profile-session";
import { closetKindC } from "@/server/closet-type";
import { myConsultoria } from "@/server/extras";
import { saveConsultoriaStep, submitConsultoria } from "@/server/consultoria-actions";
import { CABELOS, ESTILOS, FOTOS, MIN_PECAS, etapas, type Campo } from "@/components/consultoria-data";
import ConsultoriaResultado, { type Peca } from "@/components/consultoria-resultado";
import { AjusteSecao, TriagemSecao } from "@/components/consultoria-pos";
import MedidasGuia from "@/components/medidas-guia";
import MaxPick from "@/components/max-pick";
import { Chips, Question } from "@/components/q-chips";
import PhotoPicker from "@/components/photo-picker";
import PrintButton from "@/components/print-button";
import SubmitButton from "@/components/submit-button";

function CampoForm({ c, value, fem }: { c: Campo; value: any; fem: boolean }) {
  const opcoes = (c.opcoes || []).map((o) => ({ value: o, label: o }));
  if (c.tipo === "um") return <Question title={c.rotulo} hint={c.dica}><Chips name={c.nome} options={opcoes} value={value} /></Question>;
  if (c.tipo === "varios") return <Question title={c.rotulo} hint={c.dica}><MaxPick max={c.max || 99}><Chips name={c.nome} options={opcoes} value={value} multiple /></MaxPick></Question>;
  if (c.tipo === "estilos" || c.tipo === "cabelos") {
    const sel = new Set<string>(Array.isArray(value) ? value : []);
    const itens = c.tipo === "estilos"
      ? ESTILOS.map((e) => ({ id: e.id, nome: e.nome, texto: e.texto, img: fem ? `/consultoria/estilo-${e.id}.jpg` : "" }))
      : CABELOS.map((e) => ({ id: e.id, nome: e.nome, texto: e.comprimento, img: `/consultoria/cabelo-${e.id}.jpg` }));
    return <Question title={c.rotulo} hint={c.dica}>
      <MaxPick max={c.max || 3}><div className="cs-cards">
        {itens.map((i) => <label key={i.id}>
          <input type="checkbox" name={c.nome} value={i.id} defaultChecked={sel.has(i.id)} />
          {i.img && <img src={i.img} alt="" loading="lazy" />}
          <b>{i.nome}</b><small>{i.texto}</small>
        </label>)}
      </div></MaxPick>
    </Question>;
  }
  return <Question title={c.rotulo} hint={c.dica}>
    {c.tipo === "area" ? <textarea name={c.nome} rows={3} maxLength={900} defaultValue={value || ""} required={c.obrigatorio} />
      : c.tipo === "numero" ? <input name={c.nome} type="number" inputMode="decimal" step="0.5" min={c.min} max={c.max} defaultValue={value || ""} required={c.obrigatorio} />
      : <input name={c.nome} maxLength={160} defaultValue={value || ""} required={c.obrigatorio} />}
  </Question>;
}

const respondida = (campos: Campo[], a: any) => campos.every((c) => !c.obrigatorio || (Array.isArray(a?.[c.nome]) ? a[c.nome].length : a?.[c.nome]));

export default async function Consultoria({ searchParams }: { searchParams: Promise<{ error?: string; etapa?: string }> }) {
  const sp = await searchParams;
  const data = await withProfile(async (c, userId) => {
    const kind = (await closetKindC(c, userId)).type;
    const cons = await myConsultoria(c, userId);
    const dossier = (await c.query("SELECT dossier FROM style_profiles WHERE user_id=$1", [userId])).rows[0]?.dossier || null;
    const total = Number((await c.query("SELECT count(*) n FROM closet_items WHERE status='ACTIVE' AND user_id=$1", [userId])).rows[0].n);
    let pecas: Peca[] = [];
    const pos = cons?.status === "ENTREGUE" ? (await c.query("SELECT * FROM my_consultoria_pos_entrega($1)", [userId])).rows[0] : null;
    const ids: string[] = [...new Set<string>([
      ...(cons?.result?.looks?.flatMap((l: any) => l.pecas) || []),
      ...(cons?.result?.triagem?.map((t: any) => t.id) || []),
      ...(pos?.ajuste?.antes || []),
    ])];
    if (ids.length) pecas = (await c.query(`SELECT ci.id, ci.name, (SELECT p.id FROM closet_item_photos p WHERE p.item_id=ci.id ORDER BY p.created_at DESC LIMIT 1) AS photo_id FROM closet_items ci WHERE ci.id = ANY($1::uuid[]) AND ci.user_id=$2`, [ids, userId])).rows;
    return { kind, cons, dossier, total, pecas, pos };
  }, { allowSuspended: true });
  if (!data) redirect("/");
  const { kind, cons, dossier, total, pecas, pos } = data;
  if (kind === "INFANTIL") return <main className="shell narrow"><h1>Consultoria de imagem</h1><p>A consultoria é para adultos. Troque para um closet feminino ou masculino para continuar.</p><Link href="/home">← Voltar</Link></main>;
  if (!cons) redirect("/comprar/consultoria");

  const lista = etapas(kind !== "MASCULINO");
  const etapa = Math.max(0, Math.min(lista.length + 1, Number(sp.etapa || 0) || 0));
  const a = cons.answers || {};
  const erro = sp.error && <p role="alert" className="trial-banner">{sp.error}</p>;

  if (cons.status === "ENTREGUE" && cons.result) {
    const melhores = dossier?.melhores_cores || {};
    const cores = ["neutros", "claras", "medias", "escuras"].flatMap((k) => (Array.isArray(melhores[k]) ? melhores[k] : []).slice(0, 3)).filter((x: any) => /^#[0-9a-f]{6}$/i.test(String(x?.hex || "")));
    return <main className="shell narrow">
      <Link href="/home" className="no-print">← Início</Link>
      <span className="eyebrow">CONSULTORIA DE IMAGEM</span>
      <h1>Seu dossiê</h1>
      {erro}
      <p className="no-print"><PrintButton>Imprimir ou salvar em PDF</PrintButton></p>
      {pos?.ajuste?.respondido_em && <p className="no-print"><a href="#ajuste">A profissional respondeu o seu pedido de ajuste ↓</a></p>}
      <ConsultoriaResultado d={cons.result} pecas={pecas} cores={cores}
        triagem={<TriagemSecao triagem={cons.result.triagem} pecas={pecas} decisoes={pos?.decisoes || {}} />} />
      <AjusteSecao looks={cons.result.looks || []} pecas={pecas} ajuste={pos?.ajuste || null} ate={pos?.ajuste_ate || null} />
    </main>;
  }

  if (cons.status === "REVISAO") return <main className="shell narrow">
    <Link href="/home">← Início</Link>
    <span className="eyebrow">CONSULTORIA DE IMAGEM</span>
    <h1>Sua consultoria está em preparo</h1>
    <div className="card">
      <p>Recebemos tudo. A profissional está analisando as suas respostas, as fotos e o seu closet, e entrega em até <strong>5 dias úteis</strong>.</p>
      <p className="look-meta">Enviado em {cons.submitted_at ? new Date(cons.submitted_at).toLocaleDateString("pt-BR") : ""}. Você recebe um aviso quando ficar pronta. Enquanto isso, continue cadastrando peças.</p>
      <p><Link href="/closet">Ir para o meu closet</Link></p>
    </div>
  </main>;

  const temCores = !!dossier?.estacao, temPecas = total >= MIN_PECAS;
  const prontas = lista.map((e) => respondida(e.campos, a));
  const proxima = prontas.findIndex((p) => !p) + 1 || lista.length + 1;

  if (etapa === 0) return <main className="shell narrow">
    <Link href="/home">← Início</Link>
    <span className="eyebrow">CONSULTORIA DE IMAGEM</span>
    <h1>Vamos conhecer você</h1>
    <p>Quanto mais verdadeiras as respostas, mais o resultado fica com a sua cara. Dá para parar e continuar depois.</p>
    {erro}
    <div className="card cs-passo">
      <h2>{temCores ? "✓" : "1."} Suas cores</h2>
      <p>{temCores ? `Colorimetria feita: ${dossier.estacao}.` : "Faça a Colorimetria, que já está incluída."}</p>
      {!temCores && <Link href="/colorimetria">Fazer a Colorimetria →</Link>}
    </div>
    <div className="card cs-passo">
      <h2>{temPecas ? "✓" : "2."} Suas peças</h2>
      <p>{temPecas ? `${total} peças cadastradas.` : `Cadastre pelo menos ${MIN_PECAS} peças (você tem ${total}). Os looks saem delas.`}</p>
      {!temPecas && <Link href="/closet">Cadastrar peças →</Link>}
    </div>
    <div className="card cs-passo">
      <h2>{prontas.every(Boolean) ? "✓" : "3."} Perguntas e fotos</h2>
      <p>{lista.length} partes curtas, medidas e duas fotos. Cerca de 15 minutos.</p>
      <ol className="cs-etapas">{lista.map((e, i) => <li key={i}><Link href={`/consultoria?etapa=${i + 1}`}>{e.titulo}</Link>{prontas[i] && <span> ✓</span>}</li>)}<li><Link href={`/consultoria?etapa=${lista.length + 1}`}>Fotos e envio</Link></li></ol>
      <Link href={`/consultoria?etapa=${proxima}`} className="cs-cta">{prontas.some(Boolean) ? "Continuar →" : "Começar →"}</Link>
    </div>
  </main>;

  const topo = <>
    <Link href={etapa > 1 ? `/consultoria?etapa=${etapa - 1}` : "/consultoria"}>← Voltar</Link>
    <div className="cs-progresso" aria-label={`Parte ${etapa} de ${lista.length + 1}`}><i style={{ width: `${(etapa / (lista.length + 1)) * 100}%` }} /></div>
    <span className="eyebrow">PARTE {etapa} DE {lista.length + 1}</span>
  </>;

  if (etapa <= lista.length) {
    const e = lista[etapa - 1];
    const temMedidas = e.campos.some((c) => c.nome === "busto");
    return <main className="shell narrow">
      {topo}
      <h1>{e.titulo}</h1>
      <p>{e.sub}</p>
      {erro}
      {temMedidas && <MedidasGuia fem={kind !== "MASCULINO"} />}
      <form action={saveConsultoriaStep} className="card" key={etapa}>
        <input type="hidden" name="step" value={etapa} />
        {e.campos.map((c) => <CampoForm key={c.nome} c={c} value={a[c.nome]} fem={kind !== "MASCULINO"} />)}
        <SubmitButton pendingText="Salvando...">Salvar e continuar</SubmitButton>
      </form>
    </main>;
  }

  return <main className="shell narrow">
    {topo}
    <h1>Fotos e envio</h1>
    <p>Luz do dia, fundo liso e sem filtro.</p>
    {erro}
    <form action={submitConsultoria} className="card">
      {FOTOS.map((f) => <div key={f.nome} className="cs-foto">
        {f.exemplo ? <figure><img src={f.exemplo} alt={`Exemplo: ${f.titulo}`} /><figcaption>Exemplo</figcaption></figure> : <span aria-hidden="true">📷</span>}
        <PhotoPicker name={f.nome} label={f.titulo} hint={f.dica} optional={!f.obrigatoria} />
      </div>)}
      <label className="checkbox"><input type="checkbox" name="consent" required /><span>Autorizo o uso das minhas fotos e respostas para preparar a consultoria, com apoio de inteligência artificial e revisão da profissional. As fotos são apagadas quando o resultado for entregue.</span></label>
      {(!temCores || !temPecas) && <p className="trial-banner">Antes de enviar: {[!temCores && "faça a Colorimetria", !temPecas && `cadastre ${MIN_PECAS - total} peça(s) a mais`].filter(Boolean).join(" e ")}. <Link href="/consultoria">Ver os passos</Link></p>}
      {temCores && temPecas && <SubmitButton pendingText="Enviando...">Enviar para a profissional</SubmitButton>}
    </form>
  </main>;
}

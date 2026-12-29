import { kidCloset } from "@/server/closet-type";
import Link from "next/link";
import { redirect } from "next/navigation";
import { withProfile } from "@/server/profile-session";
import { submitSkinQuestionnaire } from "@/server/skin-actions";
import { skinStats } from "@/server/skin-progress";
import SubmitButton from "@/components/submit-button";
import PhotoPicker from "@/components/photo-picker";
import { DraftForm, ClearDraft } from "@/components/draft-form";
import CuidesePaywall from "@/components/cuidese-paywall";
import { cuideseAccess, extraPricing } from "@/server/extras";
import SkinToday, { type SkinItem } from "@/components/skin-today";
import { visualDe } from "@/components/skincare-visual";
import { Chips, Question } from "@/components/q-chips";
import {
  PELE, SENSIBILIDADE, TOM, IDADE, QUEIXAS, OBJETIVOS, ROTINA_ATUAL, ATIVOS_USADOS, MAQUIAGEM, SOL, TEMPO, ORCAMENTO,
  SKIN_STEP_TYPES, WEEKDAYS, dayStr, weekdayOf, addDays, hourNow, stepAppliesOn,
  type SkinAnswers, type SkinPlan, type SkinStep,
} from "@/server/skin-options";

const dm = (day: string) => `${day.slice(8, 10)}/${day.slice(5, 7)}`;
const SHORT = ["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"];

function Questionnaire({ d, again, products }: { d: Partial<SkinAnswers>; again: boolean; products?: boolean }) {
  return <DraftForm storageKey="draft:skincare" action={submitSkinQuestionnaire} className="form">
    <section className={products ? "card start-card" : "card"}>
      <h2>Já tem produtos? Eu monto a rotina com eles</h2>
      <p className="look-meta">Liste ou fotografe os rótulos do que você usa hoje. Eu identifico cada produto, monto a manhã, a noite e o cronograma da semana com o que você já tem, digo qual usar em cada etapa, o que não combina e o que falta.</p>
      <label>Seus produtos (um por linha, opcional)
        <textarea name="meus_produtos" rows={5} maxLength={900} defaultValue={(d.meus_produtos || []).join("\n")} placeholder={"Sabonete facial gel\nSérum de vitamina C\nHidratante com ácido hialurônico\nProtetor solar FPS 50"} />
      </label>
      <PhotoPicker name="foto_produtos" multiple max={6} optional label="Ou fotografe os rótulos (até 6 fotos, opcional)" hint="Pode mandar várias de uma vez. Uma foto por produto, com o nome bem visível." />
    </section>
    <Question title="Como é a sua pele?"><Chips name="pele" options={PELE} value={d.pele} /></Question>
    <Question title="Como ela reage a produtos?"><Chips name="sensibilidade" options={SENSIBILIDADE} value={d.sensibilidade} /></Question>
    <Question title="Tom de pele"><Chips name="tom" options={TOM} value={d.tom} /></Question>
    <Question title="Idade"><Chips name="idade" options={IDADE} value={d.idade} /></Question>
    <Question title="O que mais incomoda hoje?" hint="Marque tudo o que se aplica."><Chips name="queixas" options={QUEIXAS} value={d.queixas} multiple /></Question>
    <Question title="O que você quer para a sua pele?" hint="Escolha até 3."><Chips name="objetivos" options={OBJETIVOS} value={d.objetivos} multiple /></Question>
    <Question title="Como é a sua rotina hoje?"><Chips name="rotina_atual" options={ROTINA_ATUAL} value={d.rotina_atual} /></Question>
    <Question title="Quais ativos você já usa?"><Chips name="ativos" options={ATIVOS_USADOS} value={d.ativos} multiple /></Question>
    <Question title="Usa maquiagem?"><Chips name="maquiagem" options={MAQUIAGEM} value={d.maquiagem} /></Question>
    <Question title="Exposição ao sol"><Chips name="sol" options={SOL} value={d.sol} /></Question>
    <Question title="Quanto tempo você tem para a rotina?"><Chips name="tempo" options={TEMPO} value={d.tempo} /></Question>
    <Question title="Quanto quer investir por produto?"><Chips name="orcamento" options={ORCAMENTO} value={d.orcamento} /></Question>
    <Question title="Cuidados especiais">
      <label className="chip-inline"><input type="checkbox" name="gestante" value="1" defaultChecked={d.gestante} /> Estou grávida ou amamentando</label>
      <label className="chip-inline"><input type="checkbox" name="dermato" value="1" defaultChecked={d.dermato} /> Faço tratamento com dermatologista ou uso isotretinoína</label>
      <label>Alguma alergia ou sensibilidade a produto ou ingrediente? (opcional)
        <input name="alergias" maxLength={160} defaultValue={d.alergias || ""} placeholder="Ex.: fragrância, ácido salicílico" />
      </label>
      <label>Quais produtos você usa hoje? (opcional)
        <input name="produtos_atuais" maxLength={240} defaultValue={d.produtos_atuais || ""} placeholder="Sabonete, hidratante, protetor..." />
      </label>
    </Question>
    <SubmitButton pendingText="Montando a sua rotina...">{again ? "Gerar novo diagnóstico e rotina" : "Gerar minha rotina"}</SubmitButton>
  </DraftForm>;
}

export default async function Skincare({ searchParams }: { searchParams: Promise<{ error?: string; novo?: string; dia?: string; f_a?: string; produtos?: string; ver?: string }> }) {
  if (await kidCloset()) return <main className="shell narrow"><a href="/home">← Início</a><h1>"Skincare"</h1><p>Este recurso é para closets feminino e masculino. No closet infantil ele fica desativado, para cuidar da privacidade das crianças.</p></main>;
  const sp = await searchParams;
  const today = dayStr();
  const data = await withProfile(async (c, userId) => {
    const access = await cuideseAccess(c, userId);
    if (!access.access) return { access, price: (await extraPricing(c, "CUIDESE")).price_cents, routines: [] as any[], active: null as any, logs: [] as { day: string; step_id: string }[] };
    const routines = (await c.query("SELECT id,answers,plan,status,started_at,review_at,completed_at FROM skin_routines ORDER BY created_at DESC LIMIT 6")).rows;
    const active = routines.find((r: any) => r.status === "ACTIVE") || null;
    const logs: { day: string; step_id: string }[] = active
      ? (await c.query("SELECT day::text AS day, step_id FROM skin_logs WHERE routine_id=$1 AND day >= $2::date", [active.id, addDays(today, -30)])).rows : [];
    return { access, price: 0, routines, active, logs };
  });
  if (!data) redirect("/");
  if (!data.access.access) return <CuidesePaywall title="Skincare" priceCents={data.price} until={data.access.until} />;
  const { routines, active, logs } = data;

  let typed: Partial<SkinAnswers> | null = null;
  try { typed = sp.f_a ? JSON.parse(sp.f_a) : null; } catch { typed = null; }
  const defaults: Partial<SkinAnswers> = typed || (routines[0]?.answers as Partial<SkinAnswers>) || {};

  if (!active || sp.novo === "1") {
    return <main className="shell narrow">
      <Link href="/cuidese">← Cuide-se</Link>
      <span className="eyebrow">CUIDE-SE</span>
      <h1>Skincare</h1>
      <p><Link href="/cuidese/anamnese">Anamnese da pele: o que usar e o que pausar</Link></p>
      <p className="look-meta">
        {active ? "Responda de novo para gerar um novo diagnóstico e uma nova rotina. A rotina atual será encerrada."
          : routines.length ? "Atualize as respostas: a pele muda com o tempo, e a rotina muda junto."
            : "Responda algumas perguntas e eu monto a sua rotina de manhã e de noite, com os ingredientes certos para a sua pele."}
      </p>
      {sp.error && <p role="alert" className="trial-banner">{sp.error}</p>}
      <Questionnaire d={defaults} again={!!routines.length} products={sp.produtos === "1"} />
      {active && <p><Link href="/cuidese/skincare">Voltar à rotina atual</Link></p>}
    </main>;
  }

  const plan = active.plan as SkinPlan;
  const past = routines.filter((r: any) => r.status === "COMPLETED");
  const nomeDe = (s: SkinStep) => s.produto || s.titulo;
  const tipoDe = (s: SkinStep) => SKIN_STEP_TYPES[s.tipo] || s.tipo;
  const visualDoPasso = (s: SkinStep) => visualDe(s.tipo, `${s.titulo} ${s.produto || ""}`);
  const sub = (titulo: string, texto?: string) => <>
    <Link href="/cuidese/skincare">← Skincare</Link>
    <h1>{titulo}</h1>
    {texto && <p className="look-meta">{texto}</p>}
  </>;

  if (sp.ver === "semana") {
    const hoje = weekdayOf(today);
    const especiais = [...plan.manha, ...plan.noite].some((s) => s.dias.length);
    return <main className="shell narrow">
      {sub("Sua semana", "As noites de cada dia. Toque num dia para ver a manhã e a noite.")}
      {[1, 2, 3, 4, 5, 6, 0].map((n) => {
        const noite = plan.noite.filter((s) => stepAppliesOn(s, n));
        const manha = plan.manha.filter((s) => stepAppliesOn(s, n));
        const marcas = Array.from(new Set(noite.filter((s) => s.dias.length).map((s) => visualDoPasso(s).marca || tipoDe(s))));
        return <details className={`sc-dia${n === hoje ? " hoje" : ""}`} key={n}>
          <summary>
            <b>{SHORT[n]}</b>
            <span>{noite.map((s) => <img key={s.id} src={`/maquiagem/apl-${visualDoPasso(s).img}.jpg`} alt={tipoDe(s)} loading="lazy" />)}</span>
            <em>{marcas.join(", ")}</em>
          </summary>
          <p><strong>☀️ Manhã:</strong> {manha.map(nomeDe).join(" → ")}</p>
          <p><strong>🌙 Noite:</strong> {noite.map(nomeDe).join(" → ")}</p>
        </details>;
      })}
      {especiais && <p className="maq-dica">Os produtos mais fortes entram só em alguns dias. Siga a agenda para a pele se adaptar.</p>}
    </main>;
  }

  if (sp.ver === "produtos") return <main className="shell narrow">
    {sub("Meus produtos")}
    {plan.produtos ? <section className="card">
      {plan.produtos.analise && <p>{plan.produtos.analise}</p>}
      {plan.produtos.usar.length > 0 && <><p className="hair-q-title">Usar</p><ul>{plan.produtos.usar.map((u, i) => <li key={i}><strong>{u.produto}</strong>{u.onde ? ` · ${u.onde}` : ""}{u.quando ? ` · ${u.quando}` : ""}</li>)}</ul></>}
      {plan.produtos.fora.length > 0 && <><p className="hair-q-title">Ficam fora da rotina</p><ul>{plan.produtos.fora.map((u, i) => <li key={i}><strong>{u.produto}</strong>: {u.motivo}</li>)}</ul></>}
      {plan.produtos.faltam.length > 0 && <><p className="hair-q-title">O que falta comprar</p><ul>{plan.produtos.faltam.map((u, i) => <li key={i}>{u}</li>)}</ul></>}
    </section> : <p className="look-meta">A sua rotina ainda não foi montada com os seus produtos. Liste ou fotografe os rótulos e eu digo qual usar em cada etapa.</p>}
    <Link href="/cuidese/skincare?novo=1&produtos=1" className="mk-proxima">Montar a rotina com os produtos que eu já uso</Link>
  </main>;

  if (sp.ver === "diagnostico") return <main className="shell narrow">
    {sub("Meu diagnóstico")}
    <section className="card">
      <p>{plan.resumo}</p>
      {plan.perfil.length > 0 && <dl className="hair-profile">
        {plan.perfil.map((p) => <div key={p.rotulo}><dt>{p.rotulo}</dt><dd>{p.valor}</dd></div>)}
      </dl>}
      {plan.prioridades.length > 0 && <>
        <p className="hair-q-title">Prioridades</p>
        <ul>{plan.prioridades.map((p) => <li key={p}>{p}</li>)}</ul>
      </>}
      {plan.alerta && <p className="look-meta"><strong>Atenção:</strong> {plan.alerta}</p>}
      <p className="look-meta">Reavaliar a pele em cerca de {plan.revisar_em_semanas} semanas (por volta de {dm(dayStr(new Date(active.review_at)))}).</p>
    </section>
    {past.length > 0 && <details className="card">
      <summary>Rotinas anteriores</summary>
      <ul>{past.map((r: any) => <li key={r.id}>{dm(dayStr(new Date(r.started_at)))}/{String(new Date(r.started_at).getFullYear()).slice(2)} a {r.completed_at ? `${dm(dayStr(new Date(r.completed_at)))}/${String(new Date(r.completed_at).getFullYear()).slice(2)}` : "?"}</li>)}</ul>
    </details>}
  </main>;

  if (sp.ver === "dicas") return <main className="shell narrow">
    {sub("Dicas da especialista")}
    <ul className="mk-lista">{plan.dicas.map((t) => <li key={t}>{t}</li>)}</ul>
  </main>;

  const yesterday = sp.dia === "ontem";
  const day = yesterday ? addDays(today, -1) : today;
  const wd = weekdayOf(day);
  const doneToday = new Set(logs.filter((l) => l.day === day).map((l) => l.step_id));
  const mk = (s: SkinStep): SkinItem => ({
    id: s.id, codigo: s.tipo, tipo: tipoDe(s), titulo: s.titulo, como_fazer: s.como_fazer, preferir: s.preferir, evitar: s.evitar,
    exemplos: s.exemplos, done: doneToday.has(s.id), alternado: s.dias.length > 0,
    produto: s.produto || undefined, produto_nota: s.produto_nota || undefined, semProduto: !!plan.produtos && !s.produto,
  });
  const am = plan.manha.filter((s) => stepAppliesOn(s, wd)).map(mk);
  const pm = plan.noite.filter((s) => stepAppliesOn(s, wd)).map(mk);
  const { week, streak } = skinStats(plan, new Date(active.started_at), logs);
  const reviewDue = Date.now() > new Date(active.review_at).getTime();
  const gaveta = (href: string, icone: string, titulo: string, texto: string) => <Link href={href} className="sc-gaveta">
    <span>{icone} {titulo}<small>{texto}</small></span><span aria-hidden="true">›</span>
  </Link>;

  return <main className="shell narrow">
    <Link href="/cuidese">← Cuide-se</Link>
    <h1>Skincare</h1>
    {sp.error && <p role="alert" className="trial-banner">{sp.error}</p>}

    <ClearDraft storageKey="draft:skincare" />
    {reviewDue && <section className="card hair-finish">
      <h2>Hora de reavaliar a pele</h2>
      <p>Já se passaram as {plan.revisar_em_semanas} semanas previstas para esta rotina. Um novo questionário gera um novo diagnóstico e ajusta os produtos.</p>
      <Link href="/cuidese/skincare?novo=1" className="button-link">Fazer o novo questionário</Link>
    </section>}

    <div className="sc-semana" aria-label="Sua constância">
      {week.slice(1).map((d) => {
        const ratio = d.planned ? d.done / d.planned : 0;
        const cls = d.before ? "off" : ratio >= 0.75 ? "full" : d.done > 0 ? "part" : "";
        return <div key={d.day} title={`${d.done} de ${d.planned} etapas`}>
          <i className={`${cls}${d.day === today ? " hoje" : ""}`} />{SHORT[weekdayOf(d.day)]}
        </div>;
      })}
      <div className="sc-seq"><strong>{streak}</strong>{streak === 1 ? "dia seguido" : "dias seguidos"}</div>
    </div>
    {plan.alerta && <p className="maq-alerta">{plan.alerta}</p>}
    {yesterday && <p className="maq-alerta">Marcando ontem · {WEEKDAYS[wd]}, {dm(day)}</p>}

    <SkinToday key={day} routineId={active.id} day={day} am={am} pm={pm} inicial={hourNow() < 15 ? "am" : "pm"} ontem={yesterday} />

    <p className="look-meta">{yesterday ? <Link href="/cuidese/skincare">Voltar para hoje</Link> : <Link href="/cuidese/skincare?dia=ontem">Esqueci de marcar ontem</Link>}</p>

    {gaveta("/cuidese/skincare?ver=semana", "📅", "Sua semana", "Que produto entra em cada dia")}
    {gaveta("/cuidese/skincare?ver=produtos", "🧴", "Meus produtos", "O que usar, o que ficou fora e o que falta")}
    {gaveta("/cuidese/skincare?ver=diagnostico", "🔎", "Meu diagnóstico", "Tipo de pele e prioridades")}
    {plan.dicas.length > 0 && gaveta("/cuidese/skincare?ver=dicas", "💡", "Dicas da especialista", "Cuidados do dia a dia")}
    {gaveta("/cuidese/anamnese", "🩺", "Anamnese da pele", "O que usar e o que pausar · grátis")}
    {gaveta("/cuidese/maquiagem/preparo", "💄", "Preparar para maquiagem", "Da limpeza ao primer · grátis")}
    {gaveta("/cuidese/skincare?novo=1", "🔁", "Refazer o questionário", "Quando a pele mudar")}
  </main>;
}

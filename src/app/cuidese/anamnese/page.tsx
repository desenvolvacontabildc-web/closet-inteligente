import Link from "next/link";
import { loadSkin } from "@/server/maquiagem";
import { saveAnamnese } from "@/server/anamnese-actions";
import SkinProfileScreen from "@/components/skin-profile-screen";
import SubmitButton from "@/components/submit-button";
import TwoSteps from "@/components/two-steps";
import { Chips, Question } from "@/components/q-chips";
import {
  DIAGNOSTICOS, SIM_NAO, PROCEDIMENTOS, PELE_HOJE, PROTETOR_DIA, GESTACAO, ATIVOS, PRODUTOS, avaliar,
  type Anamnese, type Passo, type Status,
} from "@/components/anamnese-data";
import { profileSummary } from "@/components/maquiagem-data";

const PATH = "/cuidese/anamnese";
const GRUPOS: [Status, string][] = [["nao", "Não use agora"], ["cuidado", "Use com cuidado"], ["pode", "Pode usar"]];

function Radios({ name, options, value, required }: { name: string; options: { value: string; label: string }[]; value?: string; required?: boolean }) {
  return <div className="chip-group">
    {options.map((o) => <label key={o.value} className="chip">
      <input type="radio" name={name} value={o.value} defaultChecked={value === o.value} required={required} /><span>{o.label}</span>
    </label>)}
  </div>;
}

function Rotina({ titulo, passos }: { titulo: string; passos: Passo[] }) {
  return <section className="card">
    <h2>{titulo}</h2>
    {passos.map((p, i) => <details className="anam-passo" key={i}>
      <summary>
        <img src={`/maquiagem/${p.img}.jpg`} alt="" loading="lazy" />
        <span><strong>{i + 1}. {p.nome}</strong><em>Toque para ver como aplicar</em></span>
        <b className={p.tem ? "tem" : "falta"}>{p.tem ? "você tem" : "falta"}</b>
      </summary>
      <img src={`/maquiagem/${p.img}.jpg`} alt={`Onde e como aplicar: ${p.nome}`} loading="lazy" />
      <p>{p.como}</p>
    </details>)}
  </section>;
}

export default async function AnamnesePage({ searchParams }: { searchParams: Promise<{ editar?: string; error?: string }> }) {
  const sp = await searchParams;
  const { kind, profile, prefill, anamnese } = await loadSkin();
  if (kind === "INFANTIL") return <main className="shell narrow"><Link href="/home">← Início</Link><h1>Anamnese da pele</h1><p>No closet infantil este recurso fica desativado, para cuidar da privacidade das crianças.</p></main>;
  if (!profile) return <SkinProfileScreen d={prefill} kind={kind} returnPath={PATH} error={sp.error} editing={false} />;

  const a = anamnese as Anamnese | null;
  if (!a || sp.editar === "1") {
    const gestacao = a?.gestacao || (profile.gestante ? undefined : "NAO");
    return <main className="shell narrow">
      <Link href="/cuidese">← Cuide-se</Link>
      <h1>Anamnese da pele</h1>
      <p className="look-meta">Para dizer o que você pode usar, o que deve pausar e o que falta. Só você vê as suas respostas, e pode refazer quando quiser.</p>
      {sp.error && <p role="alert" className="trial-banner">{sp.error}</p>}
      <form action={saveAnamnese} className="form">
        <TwoSteps
          first={<>
            <Question title="Algum diagnóstico de dermatologista?"><Chips name="diagnosticos" options={DIAGNOSTICOS} value={a?.diagnosticos} multiple /></Question>
            <Question title="Usa ou usou isotretinoína (Roacutan) nos últimos 6 meses?"><Radios name="isotretinoina" options={SIM_NAO} value={a?.isotretinoina} required /></Question>
            <Question title="Usa algum creme ou remédio receitado no rosto?"><Radios name="receita" options={SIM_NAO} value={a?.receita} /></Question>
            <Question title="Nos últimos 15 dias fez no rosto:"><Chips name="procedimentos" options={PROCEDIMENTOS} value={a?.procedimentos} multiple /></Question>
            <Question title="Como está a pele hoje?" hint="Marque tudo o que se aplica.">
              <Chips name="pele_hoje" options={PELE_HOJE} value={a?.pele_hoje || ["NORMAL"]} multiple />
            </Question>
            <Question title="Usa protetor solar todo dia?"><Radios name="protetor_dia" options={PROTETOR_DIA} value={a?.protetor_dia} required /></Question>
            {kind !== "MASCULINO" && <Question title="Gravidez ou amamentação?"><Radios name="gestacao" options={GESTACAO} value={gestacao} required /></Question>}
          </>}
          second={<>
            <p className="look-meta">Marque o que você tem em casa, mesmo que use pouco.</p>
            <Question title="Ativos (olhe o rótulo)"><Chips name="ativos" options={ATIVOS} value={a?.ativos} multiple /></Question>
            <Question title="Outros produtos"><Chips name="produtos" options={PRODUTOS} value={a?.produtos} multiple /></Question>
            <p className="maq-dica"><strong>Não sabe o ativo?</strong> No Skincare (extra do plano) você fotografa o rótulo e ele é lido para você.{" "}
              <Link href="/cuidese/skincare?novo=1&produtos=1">Abrir o Skincare</Link></p>
            <SubmitButton pendingText="Analisando...">Ver o resultado</SubmitButton>
          </>}
        />
      </form>
      {a && <p><Link href={PATH}>Voltar ao resultado</Link></p>}
    </main>;
  }

  const r = avaliar(a, profile);
  return <main className="shell narrow">
    <Link href="/cuidese">← Cuide-se</Link>
    <h1>Sua anamnese</h1>
    <div className="maq-perfil">
      <span>Pele<b>{profileSummary(profile)}</b></span>
      <Link href={`${PATH}?editar=1`}>Refazer</Link>
    </div>
    <p className="look-meta">Respondida em {new Date(a.em).toLocaleDateString("pt-BR", { timeZone: "America/Sao_Paulo" })}. Refaça quando a pele mudar.</p>
    {r.alertas.map((t) => <p className="anam-alerta" key={t}>{t}</p>)}

    {GRUPOS.map(([status, titulo]) => {
      const itens = r.itens.filter((i) => i.status === status);
      return itens.length > 0 && <section key={status}>
        <p className={`anam-grupo g-${status}`}>{titulo}</p>
        {itens.map((i) => <div className={`anam-item ${status}`} key={i.id}><strong>{i.nome}</strong>{i.motivos.map((m) => <span key={m}>{m}</span>)}</div>)}
      </section>;
    })}
    {!r.itens.length && <p>Você não marcou nenhum produto. Refaça e marque o que tem em casa.</p>}
    {r.combinacoes.length > 0 && <section className="card"><h2>Não misture</h2><ul>{r.combinacoes.map((t) => <li key={t}>{t}</li>)}</ul></section>}

    <h2>O que usar</h2>
    <p className="look-meta">Montado com o que você já tem, sem o que está em &quot;não use&quot;.</p>
    <Rotina titulo="Manhã" passos={r.manha} />
    <Rotina titulo="Noite" passos={r.noite} />
    <p className="look-meta">Orientação geral, não substitui consulta. Antes de um produto novo, teste numa área pequena. Se arder, coçar ou descamar, suspenda e procure um dermatologista.</p>
  </main>;
}

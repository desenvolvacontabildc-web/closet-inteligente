"use client";
import { useEffect, useState, useTransition } from "react";
import { createPortal } from "react-dom";
import { useRouter } from "next/navigation";
import { setSkinStep } from "@/server/skin-actions";
import { visualDe } from "@/components/skincare-visual";

export type SkinItem = { id: string; codigo: string; tipo: string; titulo: string; como_fazer: string; preferir: string[]; evitar: string[]; exemplos: string[]; done: boolean; alternado: boolean; produto?: string; produto_nota?: string; semProduto?: boolean };
type Periodo = "am" | "pm";

const visual = (s: SkinItem) => visualDe(s.codigo, `${s.titulo} ${s.produto || ""}`);

/** Rotina do dia: manhã ou noite, lista com imagem e o modo passo a passo. A marcação muda na hora e salva em segundo plano. */
export default function SkinToday({ routineId, day, am, pm, inicial, ontem }: { routineId: string; day: string; am: SkinItem[]; pm: SkinItem[]; inicial: Periodo; ontem: boolean }) {
  const [aba, setAba] = useState<Periodo>(inicial);
  const [done, setDone] = useState<Record<string, boolean>>(() => Object.fromEntries([...am, ...pm].map((s) => [s.id, s.done])));
  const [aberto, setAberto] = useState<string | null>(null);
  const [guia, setGuia] = useState<number | null>(null);
  const [error, setError] = useState("");
  const [, start] = useTransition();
  const router = useRouter();
  const steps = aba === "am" ? am : pm;
  const count = steps.filter((s) => done[s.id]).length;
  const nome = aba === "am" ? "manhã" : "noite";

  useEffect(() => {
    if (guia === null) return;
    const antes = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => { document.body.style.overflow = antes; };
  }, [guia === null]);

  const marcar = (id: string, valor: boolean) => {
    setError("");
    setDone((d) => ({ ...d, [id]: valor }));
    const w = window as unknown as { __quietActions?: number };
    w.__quietActions = (w.__quietActions || 0) + 1; // evita o aviso "Processando…" a cada toque
    start(async () => {
      let ok = false;
      try { ok = (await setSkinStep(routineId, id, day, valor)).ok; } catch { ok = false; }
      w.__quietActions = Math.max(0, (w.__quietActions || 1) - 1);
      if (!ok) { setDone((d) => ({ ...d, [id]: !valor })); setError("Não foi possível salvar. Verifique a conexão e tente de novo."); }
    });
  };

  const comecar = () => { const i = steps.findIndex((s) => !done[s.id]); setGuia(i < 0 ? 0 : i); };
  const sair = () => { setGuia(null); router.refresh(); };
  const passo = guia !== null ? steps[guia] : null;

  return <>
    <div className="sc-abas">
      <button type="button" className={aba === "am" ? "on" : ""} aria-pressed={aba === "am"} onClick={() => setAba("am")}>☀️ Manhã</button>
      <button type="button" className={aba === "pm" ? "on" : ""} aria-pressed={aba === "pm"} onClick={() => setAba("pm")}>🌙 Noite</button>
    </div>
    {steps.length > 0 && <button type="button" className="sc-btn" onClick={comecar}>▶ {ontem ? "Ver passo a passo" : "Fazer agora, passo a passo"}</button>}
    <p className="look-meta">{steps.length === 0 ? `Nada para a ${nome} neste dia.` : count === steps.length ? `Rotina da ${nome} feita ✓` : `${count} de ${steps.length} feitos`}</p>

    {steps.map((s, i) => {
      const v = visual(s);
      return <div className={`sc-passo${done[s.id] ? " feito" : ""}`} key={s.id}>
        <div className="sc-linha">
          <button type="button" className="sc-abrir" aria-expanded={aberto === s.id} onClick={() => setAberto(aberto === s.id ? null : s.id)}>
            <img src={`/maquiagem/apl-${v.img}.jpg`} alt="" loading="lazy" />
            <span>
              <small>Passo {i + 1} · {s.tipo}</small>
              <strong>{s.produto || s.titulo}</strong>
              <em>{v.curto}{s.alternado ? " · dia alternado" : ""}{!s.produto && s.semProduto ? " · falta comprar" : ""}</em>
            </span>
          </button>
          <button type="button" className="sc-ok" aria-pressed={!!done[s.id]} aria-label={`${done[s.id] ? "Desmarcar" : "Marcar"}: ${s.titulo}`} onClick={() => marcar(s.id, !done[s.id])}>{done[s.id] ? "✓" : ""}</button>
        </div>
        {aberto === s.id && <div className="sc-mais">
          <img src={`/maquiagem/apl-${v.img}.jpg`} alt={`Onde e como aplicar: ${s.titulo}`} />
          {s.produto && <p><strong>{s.titulo}.</strong> {s.produto_nota}</p>}
          {!s.produto && s.semProduto && <p>Você ainda não tem um produto para esta etapa.</p>}
          {s.como_fazer && <p>{s.como_fazer}</p>}
          {s.preferir.length > 0 && <p><strong>Prefira produtos com:</strong> {s.preferir.join(", ")}.</p>}
          {s.evitar.length > 0 && <p><strong>Evite:</strong> {s.evitar.join(", ")}.</p>}
          {s.exemplos.length > 0 && <p className="look-meta">Sugestões de referência (confira sempre o rótulo): {s.exemplos.join("; ")}.</p>}
        </div>}
      </div>;
    })}
    {error && guia === null && <p role="alert" className="look-meta skin-error">{error}</p>}

    {guia !== null && createPortal(<div className="sc-guia" role="dialog" aria-modal="true" aria-label={`Rotina da ${nome}, passo a passo`}>
      <div className="sc-guia-in">
        <button type="button" className="sc-sair" onClick={sair}>✕ Sair</button>
        <div className="sc-barra">{steps.map((s, i) => <i key={s.id} className={i <= guia ? "on" : ""} />)}</div>
        {passo ? <>
          <img className="sc-grande" src={`/maquiagem/apl-${visual(passo).img}.jpg`} alt={`Onde e como aplicar: ${passo.titulo}`} />
          <span className="eyebrow">Passo {guia + 1} de {steps.length} · {passo.tipo}</span>
          <h2>{passo.produto || passo.titulo}</h2>
          <div className="sc-tres">{visual(passo).chips.map(([ic, t]) => <div key={t}><span aria-hidden="true">{ic}</span>{t}</div>)}</div>
          {passo.como_fazer && <p>{passo.como_fazer}</p>}
          {passo.produto_nota && <p className="look-meta">{passo.produto_nota}</p>}
          {!passo.produto && passo.semProduto && passo.preferir.length > 0 && <p className="look-meta">Você ainda não tem este produto. Procure com: {passo.preferir.join(", ")}.</p>}
          <button type="button" className="sc-btn" onClick={() => { marcar(passo.id, true); setGuia(guia + 1); }}>Feito, próximo</button>
          <button type="button" className="sc-pular" onClick={() => setGuia(guia + 1)}>Pular este passo</button>
        </> : <div className="sc-fim">
          <strong>Rotina da {nome} concluída ✓</strong>
          <p>{count === steps.length ? "Sua pele agradece." : `${count} de ${steps.length} marcados como feitos.`}</p>
          <button type="button" className="sc-btn" onClick={sair}>Voltar</button>
        </div>}
        {error && <p role="alert" className="look-meta skin-error">{error}</p>}
      </div>
    </div>, document.body)}
  </>;
}

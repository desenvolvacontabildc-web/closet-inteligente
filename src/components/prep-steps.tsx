"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import type { PrepStep } from "@/components/maquiagem-data";

/** Passo a passo do preparo: completo ou rápido, com marcação do dia guardada no próprio aparelho. */
export default function PrepSteps({ steps, storageKey }: { steps: PrepStep[]; storageKey: string }) {
  const [rapido, setRapido] = useState(false);
  const [open, setOpen] = useState<string | null>(null);
  const [done, setDone] = useState<string[]>([]);

  useEffect(() => {
    try { const v = JSON.parse(localStorage.getItem(storageKey) || "[]"); if (Array.isArray(v)) setDone(v.map(String)); } catch { /* sem armazenamento: só não lembra */ }
  }, [storageKey]);

  const save = (next: string[]) => { setDone(next); try { localStorage.setItem(storageKey, JSON.stringify(next)); } catch { /* idem */ } };
  const list = rapido ? steps.filter((s) => s.essencial) : steps;
  const count = list.filter((s) => done.includes(s.id)).length;
  const toggle = (id: string) => save(done.includes(id) ? done.filter((x) => x !== id) : [...done, id]);
  const next = (id: string) => {
    const marked = done.includes(id) ? done : [...done, id];
    save(marked);
    const i = list.findIndex((s) => s.id === id);
    const alvo = [...list.slice(i + 1), ...list.slice(0, i)].find((s) => !marked.includes(s.id));
    setOpen(alvo?.id || null);
  };

  return <>
    <div className="maq-modo">
      <button type="button" className={!rapido ? "on" : ""} aria-pressed={!rapido} onClick={() => setRapido(false)}>Completo · {steps.length} passos</button>
      <button type="button" className={rapido ? "on" : ""} aria-pressed={rapido} onClick={() => setRapido(true)}>Rápido · {steps.filter((s) => s.essencial).length} passos</button>
    </div>
    <div className="maq-barra"><i style={{ width: `${(count / list.length) * 100}%` }} /></div>
    <p className="look-meta">{count} de {list.length} feitos hoje</p>

    {list.map((s, i) => open === s.id
      ? <article className="maq-aberto" key={s.id}>
          <img src={`/maquiagem/apl-${s.id}.jpg`} alt={`Onde e como aplicar: ${s.nome}`} />
          <div>
            <span className="eyebrow">Passo {i + 1} de {list.length}</span>
            <h2>{s.nome}</h2>
            <p className="maq-rot">O que usar na sua pele</p><p>{s.usar}</p>
            {s.notas.map((n) => <p className="maq-nota" key={n}>{n}</p>)}
            <p className="maq-rot">Como aplicar</p><p>{s.como}</p>
            <p className="maq-rot">Espere</p><p>{s.espera}</p>
            <p className="maq-rot">Evite</p><p>{s.evite}</p>
            <button type="button" onClick={() => next(s.id)}>Feito, próximo passo</button>
            <button type="button" className="link" onClick={() => setOpen(null)}>Fechar</button>
          </div>
        </article>
      : <div className={`maq-passo${done.includes(s.id) ? " feito" : ""}`} key={s.id}>
          <button type="button" className="maq-abrir" onClick={() => setOpen(s.id)}>
            <img src={`/maquiagem/${s.img}.jpg`} alt="" loading="lazy" />
            <span><small>PASSO {i + 1}</small><strong>{s.nome}</strong><em>{s.usar}</em></span>
          </button>
          <button type="button" className="maq-ok" aria-pressed={done.includes(s.id)} aria-label={`Marcar ${s.nome} como feito`} onClick={() => toggle(s.id)}>{done.includes(s.id) ? "✓" : ""}</button>
        </div>)}

    {count === list.length && <div className="maq-fim">
      <strong>Pele pronta ✓</strong>
      <span>Agora a maquiagem.</span>
      <Link href="/cuidese/maquiagem/corretivo" className="button-link">Próximo: corretivo colorido</Link>
    </div>}
  </>;
}

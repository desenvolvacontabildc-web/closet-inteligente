"use client";
import { useState } from "react";
import { CORRETIVOS, ORDEM, correctorFor } from "@/components/maquiagem-data";

/** Corretivo colorido: escolhe pela cor que ela tem ou pelo que quer esconder, com o recado para o tom dela. */
export default function CorrectorGuide({ tom }: { tom: string }) {
  const [modo, setModo] = useState<"cor" | "problema">("cor");
  const [id, setId] = useState("laranja");
  const c = CORRETIVOS.find((x) => x.id === id) || CORRETIVOS[0];

  return <>
    <div className="maq-modo">
      <button type="button" className={modo === "cor" ? "on" : ""} aria-pressed={modo === "cor"} onClick={() => setModo("cor")}>Tenho uma cor</button>
      <button type="button" className={modo === "problema" ? "on" : ""} aria-pressed={modo === "problema"} onClick={() => setModo("problema")}>Quero esconder</button>
    </div>

    {modo === "cor"
      ? <div className="maq-cores">
          {CORRETIVOS.map((x) => <button type="button" key={x.id} className={x.id === id ? "on" : ""} aria-pressed={x.id === id} onClick={() => setId(x.id)}>
            <i style={{ background: x.hex }} /><span>{x.nome}</span>
          </button>)}
        </div>
      : <div className="maq-problemas">
          {correctorFor(tom).map((p) => {
            const cor = CORRETIVOS.find((x) => x.id === p.cor)!;
            return <button type="button" key={p.problema} className={p.cor === id ? "on" : ""} aria-pressed={p.cor === id} onClick={() => setId(p.cor)}>
              <span>{p.problema}</span><b><i style={{ background: cor.hex }} />{cor.nome}</b>
            </button>;
          })}
        </div>}

    <article className="maq-aberto">
      <img src={`/maquiagem/cor-${c.img}.jpg`} alt={`Onde aplicar o corretivo ${c.nome.toLowerCase()}`} />
      <div>
        <span className="eyebrow">Corretivo</span>
        <h2>{c.nome}</h2>
        {c.tom[tom] && <p className="maq-nota"><strong>Na sua pele:</strong> {c.tom[tom]}</p>}
        <p className="maq-rot">O que esconde</p><p>{c.esconde}</p>
        <p className="maq-rot">Onde aplicar</p><ul>{c.onde.map((o) => <li key={o}>{o}</li>)}</ul>
        <p className="maq-rot">Como aplicar</p><p>{c.como}</p>
        <p className="maq-rot">Evite</p><p>{c.evite}</p>
      </div>
    </article>

    <section className="card">
      <h2>A ordem certa</h2>
      <ol className="maq-ordem">{ORDEM.map((o) => <li key={o}>{o}</li>)}</ol>
    </section>
  </>;
}

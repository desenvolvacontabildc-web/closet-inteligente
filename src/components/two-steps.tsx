"use client";
import { useRef, useState, type ReactNode } from "react";

/** Formulário em duas partes: "Continuar" confere a primeira antes de mostrar a segunda. */
export default function TwoSteps({ first, second }: { first: ReactNode; second: ReactNode }) {
  const [step, setStep] = useState(1);
  const ref = useRef<HTMLDivElement>(null);

  const next = () => {
    const invalid = Array.from(ref.current?.querySelectorAll("input") || []).find((i) => !i.checkValidity());
    if (invalid) { invalid.reportValidity(); return; }
    setStep(2);
    window.scrollTo(0, 0);
  };

  return <>
    <div className="maq-etapas"><i className="on" /><i className={step === 2 ? "on" : ""} /></div>
    <div ref={ref} hidden={step !== 1}>
      {first}
      <button type="button" onClick={next}>Continuar</button>
    </div>
    <div hidden={step !== 2}>
      {second}
      <button type="button" className="link" onClick={() => setStep(1)}>Voltar às perguntas</button>
    </div>
  </>;
}

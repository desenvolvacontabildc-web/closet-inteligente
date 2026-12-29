"use client";
import { useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { voteLook } from "@/server/look-actions";

/** Os três caminhos para ter um look. O pedido à IA abre ali mesmo. */
export function LookActions({ start, children }: { start: boolean; children: React.ReactNode }) {
  const [open, setOpen] = useState(start);
  return <>
    <div className="lk-acoes">
      <button type="button" className={open ? "on" : ""} aria-expanded={open} onClick={() => setOpen(!open)}><span aria-hidden="true">✨</span>Pedir à IA</button>
      <Link href="/looks/montar"><span aria-hidden="true">👚</span>Montar com minhas peças</Link>
      <Link href="/looks/analisar"><span aria-hidden="true">📷</span>Analisar uma foto</Link>
    </div>
    {open && children}
  </>;
}

/** Gostei / Não é pra mim com um toque, sem a tela voltar para o topo. */
export function LookVote({ lookId, returnPath }: { lookId: string; returnPath: string }) {
  const [voto, setVoto] = useState<"LIKE" | "DISLIKE" | null>(null);
  const [erro, setErro] = useState(false);
  const [, start] = useTransition();
  const router = useRouter();

  const votar = (kind: "LIKE" | "DISLIKE") => {
    setErro(false); setVoto(kind);
    const w = window as unknown as { __quietActions?: number };
    w.__quietActions = (w.__quietActions || 0) + 1; // evita o aviso "Processando…"
    start(async () => {
      let ok = false;
      try { ok = (await voteLook(lookId, kind)).ok; } catch { ok = false; }
      w.__quietActions = Math.max(0, (w.__quietActions || 1) - 1);
      if (!ok) { setVoto(null); setErro(true); return; }
      // Sem a aba no endereço, fixa a atual para a lista não trocar sozinha depois do voto.
      if (window.location.search.includes("aba=")) router.refresh();
      else router.replace(returnPath, { scroll: false });
    });
  };

  if (voto) return <p className="lk-voto-feito" role="status">{voto === "LIKE" ? "♡ Aprovado" : "Descartado"}</p>;
  return <>
    <div className="lk-votos">
      <button type="button" className="sim" aria-label="Gostei" onClick={() => votar("LIKE")}>♡</button>
      <button type="button" className="nao" aria-label="Não é pra mim" onClick={() => votar("DISLIKE")}>✕</button>
    </div>
    {erro && <p className="look-meta" role="alert">Não salvou. Tente de novo.</p>}
  </>;
}

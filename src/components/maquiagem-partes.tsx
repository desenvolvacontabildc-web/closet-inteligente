import Link from "next/link";
import { ETAPAS, SEM_IMAGEM } from "./maquiagem-etapas-data";

export function Topo({ n, sub }: { n: number; sub: string }) {
  return <>
    <Link href="/cuidese/maquiagem">← Maquiagem</Link>
    <span className="eyebrow">ETAPA {n}</span>
    <h1>{ETAPAS[n - 1].titulo}</h1>
    <p className="look-meta">{sub}</p>
  </>;
}

export function Passo({ img, alt, titulo, children, dica }: { img: string; alt: string; titulo: string; children: React.ReactNode; dica?: string }) {
  return <div className="mk-passo">
    {!SEM_IMAGEM.has(img) && <img src={`/maquiagem/${img}.jpg`} alt={alt} loading="lazy" />}
    <div><strong>{titulo}</strong><p>{children}</p>{dica && <em>{dica}</em>}</div>
  </div>;
}

export function Figura({ img, alt }: { img: string; alt: string }) {
  return SEM_IMAGEM.has(img) ? null : <img className="mk-grande" src={`/maquiagem/${img}.jpg`} alt={alt} />;
}

export function Cores({ cores }: { cores: { nome: string; hex: string }[] }) {
  return <div className="mk-cores"><b>Para o seu tom</b>{cores.map((c) => <span key={c.nome}><i style={{ background: c.hex }} />{c.nome}</span>)}</div>;
}

export function Proxima({ n }: { n: number }) {
  const p = ETAPAS[n];
  return <>
    {p ? <Link href={`/cuidese/maquiagem/${p.path}`} className="mk-proxima">Próxima: {p.titulo} →</Link>
      : <Link href="/cuidese/maquiagem" className="mk-proxima">Pronto! Voltar ao início da maquiagem</Link>}
    <p className="look-meta">São orientações gerais de beleza e não substituem o dermatologista.</p>
  </>;
}

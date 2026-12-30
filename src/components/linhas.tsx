import Link from "next/link";
import type { ReactNode } from "react";

type Base = { icon: string; title: string; sub?: ReactNode };

const Corpo = ({ icon, title, sub }: Base) => <>
  <i aria-hidden="true">{icon}</i>
  <span><b>{title}</b>{sub ? <small>{sub}</small> : null}</span>
  <em aria-hidden="true">›</em>
</>;

/** Grupo de linhas com um título curto (ex.: "Minha conta"). */
export function Grupo({ titulo, children }: { titulo: string; children: ReactNode }) {
  return <section className="ux-grupo"><h2>{titulo}</h2><div>{children}</div></section>;
}

/** Linha que abre o conteúdo ali mesmo. */
export function Abre({ id, perigo, open, children, ...b }: Base & { id?: string; perigo?: boolean; open?: boolean; children: ReactNode }) {
  return <details className={perigo ? "ux-linha perigo" : "ux-linha"} id={id} open={open}>
    <summary><Corpo {...b} /></summary>
    <div className="ux-corpo">{children}</div>
  </details>;
}

/** Linha que leva a outra tela. */
export function Vai({ href, externo, ...b }: Base & { href: string; externo?: boolean }) {
  return externo
    ? <a className="ux-linha" href={href} target="_blank" rel="noreferrer"><Corpo {...b} /></a>
    : <Link className="ux-linha" href={href}><Corpo {...b} /></Link>;
}

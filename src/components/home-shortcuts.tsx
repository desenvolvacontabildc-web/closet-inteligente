import Link from "next/link";
import type { UiCopy } from "@/components/closet-ui";
import CuidarTiles, { TILES_CUIDAR } from "@/components/cuidar-tiles";

/** Quatro ações a um toque, logo abaixo do look do dia. */
export function AcoesRapidas({ quick }: { quick: UiCopy["quick"] }) {
  const acoes = [
    { href: "/closet/rapido", icon: "📷", label: quick.add },
    { href: "/looks/analisar", icon: "🪞", label: quick.analyze },
    { href: "/mala", icon: "🧳", label: quick.trip },
    { href: "/vitrine", icon: "🛍️", label: "Vitrine" },
  ];
  return <nav className="ux-rapidas" aria-label="Ações rápidas">
    {acoes.map((a) => <Link key={a.href} href={a.href}><i aria-hidden="true">{a.icon}</i>{a.label}</Link>)}
  </nav>;
}

type Props = {
  kind: string;
  quick: UiCopy["quick"];
  /** Frases curtas com o que há de novo nos itens do menu. */
  joker: string;
  vitrine: string;
  tendencia: string;
  bazarNovo: boolean;
  pedirOpiniao: boolean;
};

/** Novidade do guia, cartões de cuidado e o menu com o que se usa menos.
 * No closet infantil, Colorimetria, Skincare e Cronograma Capilar ficam desativados (privacidade das crianças). */
export default function HomeShortcuts(p: Props) {
  const kid = p.kind === "INFANTIL";
  const fem = p.kind === "FEMININO";
  const more = [
    ...(kid ? [] : [{ href: "/consultoria", icon: "✨", label: "Consultoria de imagem", hint: "Revisada por uma profissional" }]),
    { href: "/bazar", icon: "🏷️", label: p.quick.bazar, hint: p.bazarNovo ? "Tem novidade no Bazar" : "Compre, venda e alugue peças", novo: p.bazarNovo },
    { href: "/looks/comprar", icon: "🛍️", label: p.quick.wish, hint: "O que combina com o que já tem" },
    { href: "/looks/coringas", icon: "🎯", label: "Compras coringa", hint: p.joker },
    { href: "/vitrine", icon: "💸", label: p.quick.vitrine, hint: p.vitrine },
    { href: "/capsula", icon: "🧩", label: "Closet cápsula", hint: "Poucas peças, muitos looks" },
    ...(fem ? [] : [{ href: "/tendencias", icon: "📈", label: "Tendências", hint: p.tendencia }]),
    ...(p.pedirOpiniao ? [{ href: "/feedback", icon: "💬", label: "Dar minha opinião", hint: "Leva 2 minutos" }] : []),
  ];
  return <div className="shortcuts">
    {fem && <Link href="/tendencias" className="ux-banner">
      <div><small>NOVIDADE</small><strong>Verão 2027: o que está em alta</strong><span>Veja o que você já tem →</span></div>
      <img src="/guia/saias.jpg" alt="" loading="lazy" />
    </Link>}
    {!kid && <section>
      <div className="ux-sec"><h2>Cuidar de mim</h2><Link href="/cuidese">Ver tudo</Link></div>
      <CuidarTiles tiles={TILES_CUIDAR} comFoto={fem} />
    </section>}
    <details className="more-menu">
      <summary>
        <span className="more-icon" aria-hidden="true">☰</span>
        <span><strong>Mais funções</strong><small>Consultoria, Bazar, compras, cápsula{fem ? "" : " e tendências"}</small></span>
        {p.bazarNovo && <em className="ux-novo">Novidade</em>}
        <span className="more-chevron" aria-hidden="true">›</span>
      </summary>
      <div className="more-list">
        {more.map((i) => <Link key={i.href} href={i.href}>
          <span className="more-icon" aria-hidden="true">{i.icon}</span>
          <span><strong>{i.label}</strong><small>{i.hint}</small></span>
          <span className="more-chevron" aria-hidden="true">›</span>
        </Link>)}
      </div>
    </details>
  </div>;
}

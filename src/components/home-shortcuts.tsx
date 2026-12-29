import Link from "next/link";
import type { UiCopy } from "@/components/closet-ui";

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

type Item = { href: string; icon: string; label: string; novo?: boolean };

/** Funções da tela inicial separadas por assunto; o que se usa menos fica no menu "Mais funções".
 * No closet infantil, Colorimetria, Skincare e Cronograma Capilar ficam desativados (privacidade das crianças). */
export default function HomeShortcuts(p: Props) {
  const kid = p.kind === "INFANTIL";
  const wish: Item = { href: "/looks/comprar", icon: "🛍️", label: p.quick.wish };
  const bazar: Item = { href: "/bazar", icon: "🏷️", label: p.quick.bazar, novo: p.bazarNovo };
  const groups: { title: string; items: Item[] }[] = [
    { title: "Meu look", items: [
      { href: "/looks", icon: "✨", label: p.quick.look },
      { href: "/looks/analisar", icon: "🪞", label: p.quick.analyze },
      kid ? wish : { href: "/colorimetria", icon: "", label: "Minhas cores" },
    ] },
    { title: "Meu closet", items: [
      { href: "/closet/rapido", icon: "📷", label: p.quick.add },
      { href: "/capsula", icon: "🧩", label: "Closet cápsula" },
      { href: "/mala", icon: "🧳", label: p.quick.trip },
    ] },
    kid
      ? { title: "Comprar", items: [bazar, { href: "/vitrine", icon: "💸", label: p.quick.vitrine }, { href: "/looks/coringas", icon: "🎯", label: "Compras coringa" }] }
      : { title: "Cuidar e comprar", items: [
          { href: "/cuidese/skincare", icon: "🧴", label: "Skincare" },
          { href: "/cuidese/cronograma", icon: "💇", label: "Cabelo" },
          { href: "/cuidese/maquiagem", icon: "💄", label: "Maquiagem" },
          bazar,
        ] },
  ];
  const more = [
    ...(kid ? [] : [
      { href: "/looks/comprar", icon: "🛍️", label: p.quick.wish, hint: "O que combina com o que já tem" },
      { href: "/looks/coringas", icon: "🎯", label: "Compras coringa", hint: p.joker },
      { href: "/vitrine", icon: "💸", label: p.quick.vitrine, hint: p.vitrine },
    ]),
    { href: "/tendencias", icon: "📈", label: "Tendências", hint: p.tendencia },
    ...(p.pedirOpiniao ? [{ href: "/feedback", icon: "💬", label: "Dar minha opinião", hint: "Leva 2 minutos" }] : []),
  ];
  return <nav className="shortcuts" aria-label="Funções do Closet">
    {groups.map((g) => <div className="home-group" key={g.title}>
      <span className="eyebrow">{g.title}</span>
      <div>
        {g.items.map((i) => <Link key={i.href} href={i.href}>
          <span className="home-group-icon" aria-hidden="true">{i.icon || <span className="shortcut-wheel" />}</span>
          {i.label}
          {i.novo && <em>Novidade</em>}
        </Link>)}
      </div>
    </div>)}
    <details className="more-menu">
      <summary>
        <span className="more-icon" aria-hidden="true">☰</span>
        <span><strong>Mais funções</strong></span>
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
  </nav>;
}

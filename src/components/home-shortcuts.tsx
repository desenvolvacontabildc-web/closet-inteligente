import Link from "next/link";
import type { UiCopy } from "@/components/closet-ui";

/** Atalhos da tela inicial: a Colorimetria em destaque e, logo abaixo, um botão para cada função do app.
 * No closet infantil, Colorimetria, Skincare e Cronograma Capilar ficam desativados (privacidade das crianças). */
export default function HomeShortcuts({ kind, quick, colorimetriaPronta }: { kind: string; quick: UiCopy["quick"]; colorimetriaPronta: boolean }) {
  const kid = kind === "INFANTIL";
  const items: { href: string; icon: string; label: string }[] = [
    { href: "/looks", icon: "✨", label: quick.look },
    { href: "/closet", icon: kind === "MASCULINO" ? "👔" : "👗", label: quick.add },
    { href: "/looks/analisar", icon: "🪞", label: quick.analyze },
    { href: "/looks/comprar", icon: "🛍️", label: quick.wish },
    { href: "/looks/coringas", icon: "🎯", label: "Compras coringa" },
    { href: "/mala", icon: "🧳", label: quick.trip },
    ...(kid ? [] : [
      { href: "/cuidese/skincare", icon: "🧴", label: "Skincare" },
      { href: "/cuidese/cronograma", icon: "💇", label: "Cronograma capilar" },
    ]),
    { href: "/capsula", icon: "🧩", label: "Closet cápsula" },
    { href: "/tendencias", icon: "📈", label: "Tendências" },
    { href: "/bazar", icon: "🏷️", label: quick.bazar },
    { href: "/vitrine", icon: "💸", label: quick.vitrine },
  ];
  return <nav className="shortcuts" aria-label="Funções do Closet">
    {!kid && <Link href="/colorimetria" className="shortcut-hero">
      <span className="shortcut-wheel" aria-hidden="true" />
      <span>
        <strong>Colorimetria</strong>
        <small>{colorimetriaPronta ? "Ver a minha paleta de cores" : "Descubra as cores que mais te favorecem"}</small>
      </span>
      <span className="shortcut-arrow" aria-hidden="true">›</span>
    </Link>}
    <div className="shortcut-grid">
      {items.map((i) => <Link key={i.href} href={i.href}><span aria-hidden="true">{i.icon}</span>{i.label}</Link>)}
    </div>
  </nav>;
}

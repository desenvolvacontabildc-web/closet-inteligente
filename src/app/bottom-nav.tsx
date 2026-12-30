"use client";
import { useEffect, useState, type ReactNode } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { uiCopy } from "@/components/closet-ui";

const ICONS: Record<string, ReactNode> = {
  home: <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"><path d="M4 11.5 12 4l8 7.5" strokeLinecap="round" strokeLinejoin="round"/><path d="M6 10v9a1 1 0 0 0 1 1h10a1 1 0 0 0 1-1v-9" strokeLinecap="round" strokeLinejoin="round"/></svg>,
  closet: <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"><path d="M12 3v4M12 7l-8 5v9h16v-9l-8-5Z" strokeLinecap="round" strokeLinejoin="round"/></svg>,
  looks: <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"><rect x="4" y="4" width="7" height="7" rx="1.5"/><rect x="13" y="4" width="7" height="7" rx="1.5"/><rect x="4" y="13" width="7" height="7" rx="1.5"/><rect x="13" y="13" width="7" height="7" rx="1.5"/></svg>,
  perfil: <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"><circle cx="12" cy="8" r="3.4"/><path d="M5 20c1-4 4-6 7-6s6 2 7 6" strokeLinecap="round"/></svg>,
};

const TABS = [
  { href: "/home", key: "home", label: "Início" },
  { href: "/closet", key: "closet", label: "Meu Closet" },
  { href: "/looks", key: "looks", label: "Looks" },
  { href: "/perfil", key: "perfil", label: "Perfil" },
];

export default function BottomNav({ isAdmin = false, adminBadge = 0, kind = "FEMININO" }: { isAdmin?: boolean; adminBadge?: number; kind?: string }) {
  const pathname = usePathname();
  const [criar, setCriar] = useState(false);
  useEffect(() => { setCriar(false); }, [pathname]);
  useEffect(() => {
    if (!criar) return;
    const esc = (e: KeyboardEvent) => { if (e.key === "Escape") setCriar(false); };
    window.addEventListener("keydown", esc);
    return () => window.removeEventListener("keydown", esc);
  }, [criar]);
  if (pathname.startsWith("/comecar")) return null;
  const ui = uiCopy(kind);
  const LABEL: Record<string, string> = { closet: ui.nav.closet, looks: ui.nav.looks };
  const acoes = [
    { href: "/closet/rapido", icon: "📷", title: ui.quick.add, sub: "Várias fotos de uma vez" },
    { href: "/looks", icon: "✨", title: ui.quick.look, sub: "Para hoje ou para um evento" },
    { href: "/looks/analisar", icon: "🪞", title: ui.quick.analyze, sub: "Envie uma foto da roupa vestida" },
    { href: "/bazar/novo", icon: "🏷️", title: "Anunciar no Bazar", sub: "Venda ou alugue uma peça" },
  ];
  const tab = (t: (typeof TABS)[number]) => {
    // Gestão e Minha loja ficam dentro do Perfil; o selo de avisos da administradora aparece nele.
    const active = t.key === "perfil" ? ["/perfil", "/admin", "/minha-vitrine", "/provador"].some((r) => pathname.startsWith(r)) : pathname === t.href;
    return (
      <Link key={t.href} href={t.href} className={active ? "active" : ""} onClick={() => setCriar(false)}>
        <span className="nav-icon">
          {ICONS[t.key]}
          {t.key === "perfil" && isAdmin && adminBadge > 0 && <span className="nav-badge" aria-label={`${adminBadge} aviso${adminBadge === 1 ? "" : "s"} novo${adminBadge === 1 ? "" : "s"}`}>{adminBadge > 9 ? "9+" : adminBadge}</span>}
        </span>
        {LABEL[t.key] || t.label}
      </Link>
    );
  };
  return (
    <>
      {criar && <div className="criar-veu" onClick={() => setCriar(false)}>
        <div className="criar-folha" role="dialog" aria-label="O que você quer fazer?" onClick={(e) => e.stopPropagation()}>
          <h2>O que você quer fazer?</h2>
          {acoes.map((a) => <Link key={a.href} href={a.href} className="ux-linha" onClick={() => setCriar(false)}>
            <i aria-hidden="true">{a.icon}</i><span><b>{a.title}</b><small>{a.sub}</small></span><em aria-hidden="true">›</em>
          </Link>)}
        </div>
      </div>}
      <nav className="bottom-nav">
        {TABS.slice(0, 2).map(tab)}
        <button type="button" className="nav-mais" aria-expanded={criar} onClick={() => setCriar(!criar)}>
          <span aria-hidden="true">{criar ? "×" : "+"}</span>Criar
        </button>
        {TABS.slice(2).map(tab)}
      </nav>
    </>
  );
}

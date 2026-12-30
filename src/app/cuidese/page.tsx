import { kidCloset, closetKindC } from "@/server/closet-type";
import { withProfile } from "@/server/profile-session";
import { hasCuidese } from "@/server/extras";
import { skinReminder } from "@/server/skin-progress";
import Link from "next/link";
import { redirect } from "next/navigation";
import CuidarTiles, { TILES_CUIDAR, type Tile } from "@/components/cuidar-tiles";

const MAIS: Tile[] = [
  { href: "/cuidese/anamnese", img: "/maquiagem/apl-limpeza.jpg", icon: "📝", title: "Anamnese da pele", sub: "O que usar · grátis" },
  { href: "/cuidese/maquiagem/sobrancelhas", img: "/maquiagem/mk-sobrancelha.jpg", icon: "✏️", title: "Sobrancelha", sub: "Design em casa" },
];

export default async function CuideSe() {
  if (await kidCloset()) return <main className="shell narrow"><Link href="/home">← Início</Link><h1>Cuidar de mim</h1><p>Este recurso é para closets feminino e masculino. No closet infantil ele fica desativado, para cuidar da privacidade das crianças.</p></main>;
  const data = await withProfile(async (c, userId) => ({
    kind: (await closetKindC(c, userId)).type,
    skin: (await hasCuidese(c, userId)) ? await skinReminder(c) : null,
  }));
  if (!data) redirect("/");
  const { kind, skin } = data;
  return <main className="shell narrow">
    <Link href="/home">← Início</Link>
    <h1>Cuidar de mim</h1>
    {skin?.steps && <Link href="/cuidese/skincare" className="reminder">
      <span className="more-icon" aria-hidden="true">🧴</span>
      <span><strong>{skin.steps.period === "AM" ? "Rotina da manhã" : "Rotina da noite"}: {skin.steps.done} de {skin.steps.total}</strong><small>Próxima etapa: {skin.steps.next.titulo}</small></span>
      <span className="more-chevron" aria-hidden="true">›</span>
    </Link>}
    <CuidarTiles tiles={[...TILES_CUIDAR, ...MAIS]} comFoto={kind === "FEMININO"} />
    <p className="look-meta ux-breve">Em breve: consultoria de corte e cor do cabelo, catálogo dos seus produtos de beleza e agenda de autocuidado.</p>
  </main>;
}

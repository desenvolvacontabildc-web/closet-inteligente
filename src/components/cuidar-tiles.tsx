import Link from "next/link";

export type Tile = { href: string; img: string; icon: string; title: string; sub: string };

/** Cartões de cuidado. As fotos são de mulheres, então o closet masculino vê os cartões com ícone. */
export default function CuidarTiles({ tiles, comFoto }: { tiles: Tile[]; comFoto: boolean }) {
  return <div className="ux-tiles">
    {tiles.map((t) => <Link key={t.href} href={t.href} className="ux-tile">
      {comFoto ? <img src={t.img} alt="" loading="lazy" /> : <span className="ux-tile-icone" aria-hidden="true">{t.icon}</span>}
      <b>{t.title}</b><small>{t.sub}</small>
    </Link>)}
  </div>;
}

export const TILES_CUIDAR: Tile[] = [
  { href: "/cuidese/skincare", img: "/maquiagem/apl-serum.jpg", icon: "🧴", title: "Skincare", sub: "Manhã e noite" },
  { href: "/cuidese/maquiagem", img: "/maquiagem/mk-base.jpg", icon: "💄", title: "Maquiagem", sub: "Passo a passo · grátis" },
  { href: "/cuidese/cronograma", img: "/menu/cabelo.jpg", icon: "💇", title: "Cabelo", sub: "Cronograma capilar" },
  { href: "/colorimetria", img: "/menu/cores.jpg", icon: "🎨", title: "Minhas cores", sub: "Colorimetria" },
];

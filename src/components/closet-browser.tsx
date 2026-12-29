"use client";
import { useState } from "react";
import Link from "next/link";
import { CATEGORIES, COLOR_FAMILIES, categoryLabel, STATUS_LABEL, OUT_STATUS } from "@/components/closet-options";

export type ClosetPiece = { id: string; name: string; category: string; family: string; status: string; photoId: string | null; note: boolean; set: boolean };
type Initial = { q: string; category: string; family: string; out: boolean };

const SETS = "Macacões e conjuntos";
const plain = (v: string) => v.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "");

/** Lista das peças com busca e filtros de um toque (categoria e cor), sem recarregar a tela. */
export default function ClosetBrowser({ items, initial, children }: { items: ClosetPiece[]; initial: Initial; children?: React.ReactNode }) {
  const [q, setQ] = useState(initial.q);
  const [category, setCategory] = useState(initial.category);
  const [family, setFamily] = useState(initial.family);
  const [out, setOut] = useState(initial.out);

  /** O filtro fica no endereço: ao abrir uma peça e voltar, a lista continua como estava. */
  function apply(next: Partial<Initial>) {
    const v = { q, category, family, out, ...next };
    setQ(v.q); setCategory(v.category); setFamily(v.family); setOut(v.out);
    const p = new URLSearchParams();
    if (v.q) p.set("q", v.q);
    if (v.category) p.set("category", v.category);
    if (v.family) p.set("cor", v.family);
    if (v.out) p.set("fora", "1");
    window.history.replaceState(null, "", p.size ? `/closet?${p}` : "/closet");
  }

  const here = items.filter((i) => OUT_STATUS.includes(i.status) === out);
  const hasOut = items.some((i) => OUT_STATUS.includes(i.status));
  // Peças ligadas como conjunto aparecem na sua categoria e também no filtro "Conjuntos".
  const inCategory = (i: ClosetPiece, c: string) => i.category === c || (i.set && c === SETS);
  const count = new Map<string, number>();
  for (const i of here) { count.set(i.category, (count.get(i.category) || 0) + 1); if (i.set && i.category !== SETS) count.set(SETS, (count.get(SETS) || 0) + 1); }
  const categories = [...count.keys()].sort((a, b) => count.get(b)! - count.get(a)! || CATEGORIES.indexOf(a) - CATEGORIES.indexOf(b));
  const families = COLOR_FAMILIES.filter((f) => here.some((i) => i.family === f.key));
  const words = plain(q).split(/\s+/).filter(Boolean);
  const shown = here.filter((i) => (!category || inCategory(i, category)) && (!family || i.family === family) && words.every((w) => plain(`${i.name} ${i.category}`).includes(w)));
  const filtering = !!(q || category || family);

  return <>
    <div className="closet-search">
      <input type="search" value={q} onChange={(e) => apply({ q: e.target.value })} placeholder="Procurar peça pelo nome" aria-label="Procurar peça pelo nome" />
      <Link href="/closet/rapido" aria-label="Adicionar peça">＋</Link>
    </div>
    <div className="closet-chips-row">
      <button type="button" className={!category && !out ? "on" : ""} onClick={() => apply({ category: "", family: "", out: false })}>Todas</button>
      {categories.map((c) => <button type="button" key={c} className={category === c ? "on" : ""} onClick={() => apply({ category: category === c ? "" : c })}>{categoryLabel(c)} {count.get(c)}</button>)}
      {hasOut && <button type="button" className={out ? "on" : ""} onClick={() => apply({ out: !out, category: "", family: "" })}>Fora do closet</button>}
    </div>
    {families.length > 1 && <div className="closet-colors">
      {families.map((f) => <button type="button" key={f.key} className={family === f.key ? "on" : ""} style={{ background: f.hex }} aria-label={`Cor ${f.label}`} aria-pressed={family === f.key} title={f.label} onClick={() => apply({ family: family === f.key ? "" : f.key })} />)}
    </div>}
    {filtering && <p className="look-meta closet-count">{shown.length} peça{shown.length === 1 ? "" : "s"} · <button type="button" className="link" onClick={() => apply({ q: "", category: "", family: "" })}>Limpar</button></p>}
    {!filtering && children}
    <div className="piece-grid">
      {shown.map((i) => <Link href={`/closet/${i.id}`} key={i.id}>
        <span className="piece-photo">
          {i.photoId ? <img src={`/api/closet/photos/${i.photoId}?w=480`} loading="lazy" decoding="async" alt="" /> : <span aria-hidden="true">✦</span>}
          {(i.note || i.set || i.status !== "ACTIVE") && <em>{i.status !== "ACTIVE" ? STATUS_LABEL[i.status] || i.status : i.note ? "Atenção" : "Conjunto"}</em>}
        </span>
        <span className="piece-name">{i.name}</span>
      </Link>)}
    </div>
    {shown.length === 0 && items.length > 0 && <p className="empty-note">Nenhuma peça encontrada.</p>}
  </>;
}

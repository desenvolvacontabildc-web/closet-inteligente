"use client";
import { useState } from "react";
import { createLook } from "@/server/look-actions";
import SubmitButton from "@/components/submit-button";
import { CATEGORIES, categoryLabel } from "@/components/closet-options";

export type BuilderPiece = { id: string; name: string; category: string; photoId: string | null };

/** Montar um look tocando nas fotos das peças, com filtro por categoria. */
export default function LookBuilder({ items }: { items: BuilderPiece[] }) {
  const [category, setCategory] = useState("");
  const [sel, setSel] = useState<string[]>([]);
  const categories = [...new Set(items.map((i) => i.category))].sort((a, b) => CATEGORIES.indexOf(a) - CATEGORIES.indexOf(b));
  const shown = category ? items.filter((i) => i.category === category) : items;
  const toggle = (id: string) => setSel((v) => v.includes(id) ? v.filter((x) => x !== id) : [...v, id]);
  const n = sel.length;

  return <form action={createLook} className="lk-montar">
    <div className="closet-chips-row">
      <button type="button" className={!category ? "on" : ""} onClick={() => setCategory("")}>Todas</button>
      {categories.map((c) => <button type="button" key={c} className={category === c ? "on" : ""} onClick={() => setCategory(c)}>{categoryLabel(c)}</button>)}
    </div>
    <div className="lk-pick">
      {shown.map((i) => <button type="button" key={i.id} className={sel.includes(i.id) ? "on" : ""} aria-pressed={sel.includes(i.id)} onClick={() => toggle(i.id)}>
        <span className="piece-photo">{i.photoId ? <img src={`/api/closet/photos/${i.photoId}?w=480`} loading="lazy" decoding="async" alt="" /> : <span aria-hidden="true">✦</span>}</span>
        <span className="piece-name">{i.name}</span>
      </button>)}
    </div>
    {sel.map((id) => <input type="hidden" name="items" value={id} key={id} />)}
    <details className="lk-nome">
      <summary>Dar um nome ao look (opcional)</summary>
      <input name="name" placeholder="Nome do look" maxLength={120} />
      <input name="occasion" placeholder="Ocasião" maxLength={120} />
    </details>
    <div className="lk-salvar"><SubmitButton disabled={!n} pendingText="Salvando...">{n ? `Salvar look · ${n} peça${n === 1 ? "" : "s"}` : "Toque nas peças"}</SubmitButton></div>
  </form>;
}

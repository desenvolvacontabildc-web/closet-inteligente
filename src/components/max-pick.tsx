"use client";

/** Limita quantas opções podem ser marcadas dentro do bloco (ex.: até 3). */
export default function MaxPick({ max, children }: { max: number; children: React.ReactNode }) {
  return <div onChange={(e) => {
    const box = e.target as HTMLInputElement;
    if (box.type !== "checkbox" || !box.checked) return;
    if (e.currentTarget.querySelectorAll("input[type=checkbox]:checked").length > max) box.checked = false;
  }}>{children}</div>;
}

"use client";
import { useRef, useState } from "react";
import { quickAddPieces, scanOutfit } from "@/server/closet-quick";
import { shrink } from "@/components/photo-picker";
import SubmitButton from "@/components/submit-button";

/** Um botão que abre a galeria (várias fotos), a câmera ou a escolha de uma foto vestida, mostra o que foi escolhido e envia. */
export default function ComecarUpload({ modo, label, secundario = false }: { modo: "galeria" | "camera" | "vestida"; label: string; secundario?: boolean }) {
  const ref = useRef<HTMLInputElement>(null);
  const [previews, setPreviews] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState("");
  const max = modo === "galeria" ? 8 : 1;

  async function onChange() {
    const input = ref.current; if (!input?.files?.length) { setPreviews([]); return; }
    setBusy(true); setNote("");
    if (input.files.length > max) setNote(`Usei as primeiras ${max} fotos.`);
    const out = await Promise.all(Array.from(input.files).filter((f) => f.type.startsWith("image/")).slice(0, max).map((f) => shrink(f)));
    const dt = new DataTransfer(); out.forEach((f) => dt.items.add(f));
    input.files = dt.files;
    setPreviews((old) => { old.forEach((u) => URL.revokeObjectURL(u)); return out.map((f) => URL.createObjectURL(f)); });
    setBusy(false);
  }
  const n = previews.length;
  return <form action={modo === "vestida" ? scanOutfit : quickAddPieces} encType="multipart/form-data" className="com-up">
    <input type="hidden" name="volta" value="comecar" />
    <input ref={ref} type="file" name={modo === "vestida" ? "photo" : "photos"} accept="image/*" multiple={modo === "galeria"}
      capture={modo === "camera" ? "environment" : undefined} onChange={onChange} hidden />
    {n > 0 && <div className="com-previas">{previews.map((u, i) => <img key={u} src={u} alt={`Foto ${i + 1}`} />)}</div>}
    {note && <p className="look-meta">{note}</p>}
    {n > 0 && <SubmitButton className="com-btn" pendingText={modo === "vestida" ? "Olhando a foto... (até 30s)" : "Reconhecendo as peças... (uns 5s por foto)"}>
      {modo === "vestida" ? "Separar as peças desta foto" : `Adicionar ${n} foto${n === 1 ? "" : "s"}`}
    </SubmitButton>}
    <button type="button" className={secundario || n > 0 ? "com-btn2" : "com-btn"} disabled={busy} onClick={() => ref.current?.click()}>
      {busy ? "Preparando as fotos..." : n > 0 ? "Escolher outras" : label}
    </button>
  </form>;
}

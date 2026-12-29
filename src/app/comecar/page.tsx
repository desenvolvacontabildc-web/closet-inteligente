import Link from "next/link";
import { firstLook } from "@/server/look-actions";
import ComecarUpload from "@/components/comecar-upload";
import SubmitButton from "@/components/submit-button";
import { PECAS_URL } from "@/components/support";
import { loadComecar } from "./dados";
import { META, MINIMO, preencher, vagasDe } from "./vagas";

export default async function Comecar({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const { error } = await searchParams;
  const { pecas, kind } = await loadComecar();
  const vagas = vagasDe(kind), cheias = preencher(vagas, pecas);
  const n = pecas.length, podeLook = n >= MINIMO, faltam = MINIMO - n;
  const proxima = Math.max(0, cheias.findIndex((p) => !p));
  return <main className="shell narrow">
    <span className="eyebrow">{n === 0 ? "COMECE AQUI" : "MUITO BEM"}</span>
    <h1 className="com-tit">{n === 0 ? `Seu primeiro look em ${META} fotos` : `${n} peça${n === 1 ? "" : "s"} no seu closet`}</h1>
    <p className="look-meta">{n === 0 ? "Separe estas peças. Leva uns 3 minutos."
      : podeLook ? (n < META ? "Já dá para montar um look. Com mais peças, aparecem mais combinações." : "Pronto, agora é só ver o seu look.")
      : `Com mais ${faltam} já dá para montar um look.`}</p>
    {error && <p role="alert" className="trial-banner">{error}</p>}
    <div className="com-barra" aria-hidden="true">{Array.from({ length: META }, (_, i) => <i key={i} className={i < n ? "on" : ""} />)}</div>

    {vagas.map((v, i) => {
      const p = cheias[i];
      return <div className={`com-vaga${p ? " ok" : ""}`} key={v.titulo}>
        {p?.photo_id ? <img src={`/api/closet/photos/${p.photo_id}?w=320`} alt={p.name} />
          : v.ex ? <img className="ex" src={v.ex} alt={`Exemplo: ${v.curto}`} /> : <span className="com-emoji" aria-hidden="true">{v.emoji}</span>}
        <div><strong>{p ? p.name : v.titulo}</strong><small>{p ? "Cadastrada" : v.dica}</small></div>
        <span className="com-ok" aria-hidden="true">{p ? "✓" : ""}</span>
      </div>;
    })}

    {podeLook && <form action={firstLook}><SubmitButton className="com-btn" pendingText="Montando o seu look... (até 30s)">✨ Ver meu primeiro look</SubmitButton></form>}
    <ComecarUpload modo="galeria" label={n === 0 ? "🖼️ Usar fotos que já tenho no celular" : "🖼️ Adicionar mais fotos"} secundario={podeLook} />
    <Link href={`/comecar/foto?vaga=${proxima + 1}`} className="com-btn2">📷 Tirar foto agora</Link>
    <p className="look-meta com-dica">Na galeria, você pode marcar até 8 fotos de uma vez, uma peça por foto.</p>

    {kind !== "INFANTIL" && <div className="com-vestida">
      <strong>Tem foto sua vestida?</strong>
      <small>Mande uma de corpo inteiro e o app separa as peças para você conferir.</small>
      <ComecarUpload modo="vestida" label="Usar foto vestida" secundario />
    </div>}

    <p className="com-fim">Quer ajuda? <a href={PECAS_URL} target="_blank" rel="noreferrer">Mande as fotos pelo WhatsApp</a></p>
    <p className="com-fim"><Link href="/home">Ver o app primeiro</Link></p>
  </main>;
}

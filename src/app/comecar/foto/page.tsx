import Link from "next/link";
import ComecarUpload from "@/components/comecar-upload";
import { loadComecar } from "../dados";
import { META, vagasDe } from "../vagas";

export default async function ComoFotografar({ searchParams }: { searchParams: Promise<{ vaga?: string }> }) {
  const { vaga } = await searchParams;
  const { pecas, kind } = await loadComecar();
  const vagas = vagasDe(kind);
  const i = Math.min(vagas.length, Math.max(1, Math.floor(Number(vaga)) || 1)) - 1;
  return <main className="shell narrow">
    <Link href="/comecar">← Voltar</Link>
    <h1 className="com-tit">Foto {i + 1} de {META}:<br />{vagas[i].curto}</h1>
    <div className="com-barra" aria-hidden="true">{Array.from({ length: META }, (_, k) => <i key={k} className={k < pecas.length ? "on" : ""} />)}</div>
    <div className="com-par">
      <figure className="sim"><img src="/comecar/certo.jpg" alt="Exemplo certo: peça inteira no cabide, contra parede lisa" /><figcaption>✓ Assim</figcaption></figure>
      <figure className="nao"><img src="/comecar/errado.jpg" alt="Exemplo errado: peça amassada e cortada sobre uma cama cheia" /><figcaption>✕ Assim não</figcaption></figure>
    </div>
    <ul className="com-dicas">
      <li>🚪 No cabide, ou esticada na cama lisa</li>
      <li>☀️ Perto da janela, de dia</li>
      <li>🖼️ A peça inteira, sem cortar</li>
    </ul>
    <ComecarUpload key={`camera-${i}`} modo="camera" label="📷 Abrir a câmera" />
    <ComecarUpload key={`galeria-${i}`} modo="galeria" label="🖼️ Já tenho a foto no celular" secundario />
    <p className="com-fim">{i + 1 < vagas.length ? <Link href={`/comecar/foto?vaga=${i + 2}`}>Pular esta peça</Link> : <Link href="/comecar">Pular esta peça</Link>}</p>
  </main>;
}

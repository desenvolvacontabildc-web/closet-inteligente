import Link from "next/link";
import { redirect } from "next/navigation";
import { loadSkin } from "@/server/maquiagem";
import { saveFaceShape } from "@/server/maquiagem-actions";
import { Topo, Proxima } from "@/components/maquiagem-partes";
import { FORMAS, formaDe } from "@/components/maquiagem-etapas-data";

const PATH = "/cuidese/maquiagem/contorno";

export default async function Contorno({ searchParams }: { searchParams: Promise<{ trocar?: string; error?: string }> }) {
  const sp = await searchParams;
  const { kind, faceShape } = await loadSkin();
  if (kind === "INFANTIL") redirect("/cuidese/maquiagem");
  const forma = sp.trocar === "1" ? null : formaDe(faceShape);

  if (!forma) return <main className="shell narrow">
    <Topo n={4} sub="Escolha o formato do seu rosto. Fica salvo." />
    {sp.error && <p role="alert" className="trial-banner">{sp.error}</p>}
    <p className="maq-dica">Para descobrir: prenda o cabelo e olhe o rosto de frente no espelho.</p>
    <form action={saveFaceShape} className="mk-formas">
      {FORMAS.map((f) => <button type="submit" name="forma" value={f.id} key={f.id} className={f.id === faceShape ? "on" : ""}>
        <img src={`/maquiagem/rosto-${f.id}.jpg`} alt="" loading="lazy" />
        <strong>{f.nome}</strong>
        <small>{f.como}</small>
      </button>)}
    </form>
  </main>;

  return <main className="shell narrow">
    <Topo n={4} sub="Onde passar cada um no seu rosto." />
    <div className="maq-perfil">
      <span>Formato do seu rosto<b>{forma.nome}</b></span>
      <Link href={`${PATH}?trocar=1`}>Alterar</Link>
    </div>
    <img className="mk-grande" src={`/maquiagem/rosto-${forma.id}.jpg`} alt={`Marcações de contorno, blush e iluminador para rosto ${forma.nome.toLowerCase()}`} />
    <ul className="mk-lista">
      <li><b>Contorno:</b> {forma.contorno}</li>
      <li><b>Blush:</b> {forma.blush}</li>
      <li><b>Iluminador:</b> {forma.luz}</li>
    </ul>
    <p className="maq-dica">Pouco produto de cada vez, sempre esfumando até não ver a marca.</p>
    <Proxima n={4} />
  </main>;
}

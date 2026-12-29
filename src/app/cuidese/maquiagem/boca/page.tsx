import Link from "next/link";
import { redirect } from "next/navigation";
import { loadSkin } from "@/server/maquiagem";
import SkinProfileScreen from "@/components/skin-profile-screen";
import { profileSummary } from "@/components/maquiagem-data";
import { Topo, Figura, Cores, Proxima } from "@/components/maquiagem-partes";
import { BATONS } from "@/components/maquiagem-etapas-data";

const PATH = "/cuidese/maquiagem/boca";

export default async function Boca({ searchParams }: { searchParams: Promise<{ editar?: string; error?: string }> }) {
  const sp = await searchParams;
  const { kind, profile, prefill } = await loadSkin();
  if (kind === "INFANTIL") redirect("/cuidese/maquiagem");
  if (!profile || sp.editar === "1") return <SkinProfileScreen d={prefill} kind={kind} returnPath={PATH} error={sp.error} editing={!!profile} />;

  return <main className="shell narrow">
    <Topo n={7} sub="Para o batom durar e não borrar." />
    <div className="maq-perfil">
      <span>Para a sua pele<b>{profileSummary(profile)}</b></span>
      <Link href={`${PATH}?editar=1`}>Alterar</Link>
    </div>
    <Figura img="mk-boca" alt="Como contornar a boca" />
    <Cores cores={BATONS[profile.tom] || BATONS.MORENA_CLARA} />
    <ul className="mk-lista">
      <li><b>1. Lápis:</b> contorne do centro para os cantos.</li>
      <li><b>2. Batom:</b> preencha, encoste um lenço e passe de novo.</li>
      <li><b>Lábio fino:</b> contorne na borda de fora, sem passar muito.</li>
    </ul>
    <Proxima n={7} />
  </main>;
}

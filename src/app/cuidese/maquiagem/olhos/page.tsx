import Link from "next/link";
import { redirect } from "next/navigation";
import { loadSkin } from "@/server/maquiagem";
import SkinProfileScreen from "@/components/skin-profile-screen";
import { profileSummary } from "@/components/maquiagem-data";
import { Topo, Passo, Cores, Proxima } from "@/components/maquiagem-partes";
import { SOMBRAS } from "@/components/maquiagem-etapas-data";

const PATH = "/cuidese/maquiagem/olhos";

export default async function Olhos({ searchParams }: { searchParams: Promise<{ editar?: string; error?: string }> }) {
  const sp = await searchParams;
  const { kind, profile, prefill } = await loadSkin();
  if (kind === "INFANTIL") redirect("/cuidese/maquiagem");
  if (!profile || sp.editar === "1") return <SkinProfileScreen d={prefill} kind={kind} returnPath={PATH} error={sp.error} editing={!!profile} />;

  return <main className="shell narrow">
    <Topo n={6} sub="Sombra, delineado e cílios." />
    <div className="maq-perfil">
      <span>Para a sua pele<b>{profileSummary(profile)}</b></span>
      <Link href={`${PATH}?editar=1`}>Alterar</Link>
    </div>
    <Cores cores={SOMBRAS[profile.tom] || SOMBRAS.MORENA_CLARA} />
    <Passo img="mk-sombra" alt="Onde vai cada tom de sombra" titulo="1 · Sombra" dica="Esfume até não ver onde uma termina.">A clara na pálpebra, a média no côncavo (a dobra) e a escura no canto de fora.</Passo>
    <Passo img="mk-delineado" alt="Como fazer o delineado" titulo="2 · Delineado" dica="Faça em tracinhos, não de uma vez.">Fino, rente aos cílios, do canto de dentro para fora.</Passo>
    <Passo img="mk-cilios" alt="Como passar a máscara de cílios" titulo="3 · Cílios" dica="Não divida a máscara com ninguém e troque a cada 3 meses.">Da raiz às pontas, em zigue-zague. Duas camadas.</Passo>
    <Proxima n={6} />
  </main>;
}

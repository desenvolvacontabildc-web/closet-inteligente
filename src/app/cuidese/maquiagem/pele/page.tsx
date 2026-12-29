import Link from "next/link";
import { redirect } from "next/navigation";
import { loadSkin } from "@/server/maquiagem";
import SkinProfileScreen from "@/components/skin-profile-screen";
import { profileSummary } from "@/components/maquiagem-data";
import { Topo, Passo, Proxima } from "@/components/maquiagem-partes";
import { dicaBase, dicaPo } from "@/components/maquiagem-etapas-data";

const PATH = "/cuidese/maquiagem/pele";

export default async function Pele({ searchParams }: { searchParams: Promise<{ editar?: string; error?: string }> }) {
  const sp = await searchParams;
  const { kind, profile, prefill } = await loadSkin();
  if (kind === "INFANTIL") redirect("/cuidese/maquiagem");
  if (!profile || sp.editar === "1") return <SkinProfileScreen d={prefill} kind={kind} returnPath={PATH} error={sp.error} editing={!!profile} />;

  return <main className="shell narrow">
    <Topo n={3} sub="Depois do preparo e do corretivo colorido." />
    <div className="maq-perfil">
      <span>Para a sua pele<b>{profileSummary(profile)}</b></span>
      <Link href={`${PATH}?editar=1`}>Alterar</Link>
    </div>
    <Passo img="mk-base" alt="Como espalhar a base" titulo="1 · Base" dica="Teste o tom no maxilar, à luz do dia: o certo some na pele.">Pontinhos no rosto. Espalhe com a esponja úmida, do centro para fora.</Passo>
    <p className="maq-dica">{dicaBase(profile.pele, profile.sensibilidade !== "NAO")}</p>
    <Passo img="mk-corretivo" alt="Onde aplicar o corretivo do seu tom" titulo="2 · Corretivo do seu tom" dica="Um tom mais claro que a pele, no máximo.">Desenhe um triângulo abaixo do olho e dê batidinhas com o dedo anelar.</Passo>
    <Passo img="mk-po" alt="Onde passar o pó" titulo="3 · Pó" dica={dicaPo(profile.pele)}>Pouco, na testa, no nariz e no queixo.</Passo>
    <Proxima n={3} />
  </main>;
}

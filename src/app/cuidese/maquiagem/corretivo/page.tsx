import Link from "next/link";
import { redirect } from "next/navigation";
import { loadSkin } from "@/server/maquiagem";
import SkinProfileScreen from "@/components/skin-profile-screen";
import CorrectorGuide from "@/components/corrector-guide";
import { profileSummary } from "@/components/maquiagem-data";

const PATH = "/cuidese/maquiagem/corretivo";

export default async function Corretivo({ searchParams }: { searchParams: Promise<{ editar?: string; error?: string }> }) {
  const sp = await searchParams;
  const { kind, profile, prefill } = await loadSkin();
  if (kind === "INFANTIL") redirect("/cuidese/maquiagem");
  if (!profile || sp.editar === "1") return <SkinProfileScreen d={prefill} kind={kind} returnPath={PATH} error={sp.error} editing={!!profile} />;

  return <main className="shell narrow">
    <Link href="/cuidese/maquiagem">← Maquiagem</Link>
    <h1>Corretivo colorido</h1>
    <p className="look-meta">A cor certa apaga a mancha antes da base. Vai só onde precisa, em camada fina.</p>
    <div className="maq-perfil">
      <span>Indicado para a sua pele<b>{profileSummary(profile)}</b></span>
      <Link href={`${PATH}?editar=1`}>Alterar</Link>
    </div>
    <CorrectorGuide tom={profile.tom} />
    <Link href="/cuidese/maquiagem/pele" className="mk-proxima">Próxima: Base, corretivo e pó →</Link>
  </main>;
}

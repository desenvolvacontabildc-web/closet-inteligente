import Link from "next/link";
import { redirect } from "next/navigation";
import { loadSkin } from "@/server/maquiagem";
import SkinProfileScreen from "@/components/skin-profile-screen";
import PrepSteps from "@/components/prep-steps";
import { prepSteps, prepAlerts, profileSummary } from "@/components/maquiagem-data";

const PATH = "/cuidese/maquiagem/preparo";

export default async function Preparo({ searchParams }: { searchParams: Promise<{ editar?: string; error?: string }> }) {
  const sp = await searchParams;
  const { userId, kind, today, profile, prefill } = await loadSkin();
  if (kind === "INFANTIL") redirect("/cuidese/maquiagem");
  if (!profile || sp.editar === "1") return <SkinProfileScreen d={prefill} kind={kind} returnPath={PATH} error={sp.error} editing={!!profile} />;

  return <main className="shell narrow">
    <Link href="/cuidese/maquiagem">← Maquiagem</Link>
    <h1>Preparar a pele</h1>
    <p className="look-meta">Antes da maquiagem, na ordem certa. Cerca de 10 minutos.</p>
    <div className="maq-perfil">
      <span>Feito para a sua pele<b>{profileSummary(profile)}</b></span>
      <Link href={`${PATH}?editar=1`}>Alterar</Link>
    </div>
    {prepAlerts(profile).map((a) => <p className="maq-alerta" key={a}>{a}</p>)}
    <PrepSteps steps={prepSteps(profile)} storageKey={`preparo:${userId}:${today}`} />
    <p><Link href="/cuidese/anamnese">Posso usar o que tenho em casa? Fazer a anamnese da pele</Link></p>
    <p className="look-meta">São orientações gerais de beleza e não substituem o dermatologista.</p>
  </main>;
}

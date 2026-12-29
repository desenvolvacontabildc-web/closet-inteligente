import Link from "next/link";
import SkinProfileFields from "@/components/skin-profile-form";
import SubmitButton from "@/components/submit-button";
import { saveSkinProfile } from "@/server/maquiagem-actions";
import type { SkinProfile } from "@/components/maquiagem-data";

/** Tela "Sua pele": aparece enquanto ela não responde, ou quando toca em Alterar. */
export default function SkinProfileScreen({ d, kind, returnPath, error, editing }: { d: Partial<SkinProfile>; kind: string; returnPath: string; error?: string; editing: boolean }) {
  return <main className="shell narrow">
    <Link href="/cuidese/maquiagem">← Maquiagem</Link>
    <h1>Sua pele</h1>
    <p className="look-meta">Para as indicações serem as suas, e não genéricas. Usamos só para montar a sua maquiagem, e você pode alterar quando quiser.</p>
    {error && <p role="alert" className="trial-banner">{error}</p>}
    <form action={saveSkinProfile} className="form">
      <input type="hidden" name="return_path" value={returnPath} />
      <SkinProfileFields d={d} kind={kind} required />
      <SubmitButton pendingText="Salvando...">Salvar minha pele</SubmitButton>
    </form>
    {editing && <p><Link href={returnPath}>Voltar sem alterar</Link></p>}
  </main>;
}

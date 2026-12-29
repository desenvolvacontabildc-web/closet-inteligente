import { kidCloset } from "@/server/closet-type";
import Link from "next/link";
const EM_PREPARACAO = [
  { title: "Meu Cabelo", desc: "Consultoria de cor e corte, com simulação visual." },
  { title: "Meus Produtos", desc: "Catálogo dos produtos de beleza que você já tem." },
  { title: "Agenda de Autocuidado", desc: "Todas as suas rotinas de cuidado num só lugar." },
];
export default async function CuideSe() {
  if (await kidCloset()) return <main className="shell narrow"><a href="/home">← Início</a><h1>Cuide-se</h1><p>Este recurso é para closets feminino e masculino. No closet infantil ele fica desativado, para cuidar da privacidade das crianças.</p></main>;
  return <main className="shell narrow">
    <Link href="/perfil">← Perfil</Link>
    <h1>Cuide-se</h1>
    <p>Sua consultora não cuida só do closet — aqui reunimos as experiências de imagem pessoal e autocuidado.</p>
    <Link href="/colorimetria" className="card secondary find-card">
      <h2>Colorimetria pessoal</h2>
      <p>Descubra seu subtom e a paleta de cores que mais te favorece.</p>
    </Link>
    <Link href="/cuidese/cronograma" className="card secondary find-card">
      <h2>Cronograma Capilar</h2>
      <p>Diagnóstico do seu cabelo e um cronograma de hidratação, nutrição e reconstrução, com os ingredientes certos e acompanhamento semana a semana.</p>
    </Link>
    <Link href="/cuidese/skincare" className="card secondary find-card">
      <h2>Skincare</h2>
      <p>Rotina de manhã e de noite montada para a sua pele, com ingredientes certos e marcação do que você fez a cada dia.</p>
    </Link>
    <Link href="/cuidese/anamnese" className="card secondary find-card">
      <h2>Anamnese da pele</h2>
      <p>O que você pode usar, o que deve pausar e o que falta, com os produtos que você já tem. Grátis.</p>
    </Link>
    <Link href="/cuidese/maquiagem" className="card secondary find-card">
      <h2>Maquiagem</h2>
      <p>Como preparar a pele e usar o corretivo colorido, de acordo com a sua pele. Grátis.</p>
    </Link>
    {EM_PREPARACAO.map(m => (
      <div className="card" key={m.title} style={{ opacity: 0.6 }}>
        <h2>{m.title} <small>· em preparação</small></h2>
        <p>{m.desc}</p>
      </div>
    ))}
  </main>;
}

import Link from "next/link";
import { kidCloset } from "@/server/closet-type";
import { ETAPAS, SEM_IMAGEM } from "@/components/maquiagem-etapas-data";

export default async function Maquiagem() {
  if (await kidCloset()) return <main className="shell narrow"><a href="/home">← Início</a><h1>Maquiagem</h1><p>Este recurso é para closets feminino e masculino. No closet infantil ele fica desativado, para cuidar da privacidade das crianças.</p></main>;
  return <main className="shell narrow">
    <Link href="/cuidese">← Cuide-se</Link>
    <span className="eyebrow">CUIDE-SE</span>
    <h1>Maquiagem</h1>
    <p className="look-meta">Do preparo ao retoque, um passo de cada vez.</p>
    {ETAPAS.map((e) => <Link href={`/cuidese/maquiagem/${e.path}`} className="maq-etapa" key={e.path}>
      <img src={`/maquiagem/${SEM_IMAGEM.has(e.img) ? "mk-delineado" : e.img}.jpg`} alt="" loading="lazy" />
      <span><small>ETAPA {e.n}</small><strong>{e.titulo}</strong><em>{e.sub}</em></span>
    </Link>)}
    <p className="look-meta">São orientações gerais de beleza e não substituem o dermatologista.</p>
  </main>;
}

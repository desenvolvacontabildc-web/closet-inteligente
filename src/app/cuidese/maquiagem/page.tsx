import Link from "next/link";
import { kidCloset } from "@/server/closet-type";

export default async function Maquiagem() {
  if (await kidCloset()) return <main className="shell narrow"><a href="/home">← Início</a><h1>Maquiagem</h1><p>Este recurso é para closets feminino e masculino. No closet infantil ele fica desativado, para cuidar da privacidade das crianças.</p></main>;
  return <main className="shell narrow">
    <Link href="/cuidese">← Cuide-se</Link>
    <span className="eyebrow">CUIDE-SE</span>
    <h1>Maquiagem</h1>
    <p className="look-meta">Um passo de cada vez, de acordo com a sua pele.</p>
    <Link href="/cuidese/maquiagem/preparo" className="maq-etapa">
      <img src="/maquiagem/05-hidratante.jpg" alt="" />
      <span><small>ETAPA 1</small><strong>Preparar a pele</strong><em>Da limpeza ao primer, antes de começar.</em></span>
    </Link>
    <Link href="/cuidese/maquiagem/corretivo" className="maq-etapa">
      <img src="/maquiagem/cor-laranja.jpg" alt="" />
      <span><small>ETAPA 2</small><strong>Corretivo colorido</strong><em>Que cor esconde o quê, e onde aplicar.</em></span>
    </Link>
    <p className="look-meta">São orientações gerais de beleza e não substituem o dermatologista.</p>
  </main>;
}

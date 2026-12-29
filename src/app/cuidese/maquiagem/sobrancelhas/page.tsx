import { redirect } from "next/navigation";
import { kidCloset } from "@/server/closet-type";
import { Topo, Figura, Proxima } from "@/components/maquiagem-partes";

export default async function Sobrancelhas() {
  if (await kidCloset()) redirect("/cuidese/maquiagem");
  return <main className="shell narrow">
    <Topo n={5} sub="A moldura do rosto, sem exagero." />
    <Figura img="mk-sobrancelha" alt="Onde a sobrancelha começa, faz o arco e termina" />
    <ul className="mk-lista">
      <li><b>Começo:</b> na linha da lateral do nariz.</li>
      <li><b>Arco:</b> do nariz, passando pela íris (a parte colorida do olho).</li>
      <li><b>Fim:</b> do nariz, passando pelo canto de fora do olho.</li>
      <li><b>Preencher:</b> tracinhos curtos, como fios, só nas falhas. Escove para misturar.</li>
      <li><b>Cor:</b> próxima do seu cabelo; em cabelo escuro, um tom mais claro.</li>
    </ul>
    <Proxima n={5} />
  </main>;
}

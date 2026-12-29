import { redirect } from "next/navigation";
import { kidCloset } from "@/server/closet-type";
import { Topo, Passo, Proxima } from "@/components/maquiagem-partes";

export default async function Fixar() {
  if (await kidCloset()) redirect("/cuidese/maquiagem");
  return <main className="shell narrow">
    <Topo n={8} sub="Para chegar inteira ao fim do dia." />
    <Passo img="mk-fixar" alt="Como borrifar o fixador" titulo="1 · Fixar">Bruma a um palmo e meio do rosto, fazendo um X e um T. Espere secar sem tocar.</Passo>
    <Passo img="mk-retocar" alt="Como tirar o brilho com papel absorvente" titulo="2 · Retocar" dica="Pó por cima do brilho craquela.">Primeiro o papel absorvente, só encostando. Depois um pouco de pó, se precisar.</Passo>
    <p className="maq-alerta">Antes de dormir, retire tudo: demaquilante e depois o sabonete facial.</p>
    <Proxima n={8} />
  </main>;
}

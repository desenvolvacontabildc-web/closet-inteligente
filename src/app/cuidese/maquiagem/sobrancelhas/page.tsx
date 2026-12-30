import { redirect } from "next/navigation";
import { loadSkin } from "@/server/maquiagem";
import { Topo, Proxima } from "@/components/maquiagem-partes";
import { FORMAS, formaDe } from "@/components/maquiagem-etapas-data";

const DESIGN = [
  { img: "sb-pentear", titulo: "Penteie", texto: "Pele limpa e luz natural. Escove os pelos para cima.", alt: "Escovando a sobrancelha para cima" },
  { img: "mk-sobrancelha", titulo: "Marque 3 pontos", texto: "Apoie o cabo de um pincel na lateral do nariz. O começo é em linha reta para cima; o arco passa pela íris (a parte colorida do olho); o fim passa pelo canto de fora do olho.", alt: "Onde a sobrancelha começa, faz o arco e termina" },
  { img: "sb-desenhar", titulo: "Desenhe o formato", texto: "Contorne com lápis claro. Só sai o pelo que ficar fora do desenho.", alt: "Contornando o formato com lápis claro" },
  { img: "sb-pinca", titulo: "Tire com a pinça", texto: "Um fio por vez, no sentido em que ele cresce. Comece por baixo e tire pouco.", alt: "Tirando um fio com a pinça, fora do desenho" },
  { img: "sb-aparar", titulo: "Apare", texto: "Penteie para cima e corte só a pontinha que passa da linha, um fio de cada vez.", alt: "Aparando as pontas com tesourinha curva" },
  { img: "sb-preencher", titulo: "Preencha", texto: "Tracinhos curtos, como fios, só nas falhas. Cor próxima do cabelo; em cabelo escuro, um tom mais claro. Escove para misturar.", alt: "Preenchendo a falha com tracinhos de lápis" },
];

export default async function Sobrancelhas() {
  const { kind, faceShape } = await loadSkin();
  if (kind === "INFANTIL") redirect("/cuidese/maquiagem");
  const forma = formaDe(faceShape);

  return <main className="shell narrow">
    <Topo n={5} sub="Faça o design em casa, sem tirar demais." />
    <ol className="mk-design">
      {DESIGN.map((d, i) => <li key={d.img}>
        <img src={`/maquiagem/${d.img}.jpg`} alt={d.alt} loading={i ? "lazy" : undefined} />
        <strong><span>{i + 1}</span>{d.titulo}</strong>
        <p>{d.texto}</p>
      </li>)}
    </ol>
    <ul className="mk-lista">
      {forma ? <li><b>Para o seu rosto {forma.nome.toLowerCase()}:</b> {forma.sobrancelha}</li>
        : FORMAS.map((f) => <li key={f.id}><b>Rosto {f.nome.toLowerCase()}:</b> {f.sobrancelha}</li>)}
    </ul>
    <p className="maq-dica">Pelo tirado demais demora a voltar, e o espelho de aumento faz tirar mais. Usa ácido ou retinol? Não faça cera.</p>
    <Proxima n={5} />
  </main>;
}

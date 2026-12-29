/** As 5 peças do "Comece aqui", por tipo de closet. As imagens de exemplo são só do feminino. */
export const META = 5;
export const MINIMO = 3;

export type Vaga = { titulo: string; dica: string; curto: string; cats: string[]; ex: string | null; emoji: string };

const TOPO = ["Blusas / camisas / tops"];
const BAIXO = ["Calças", "Saias", "Shorts", "Vestidos", "Macacões e conjuntos"];
const ex = (n: string) => `/apresentacao/${n}.jpg`;

const FEM: Vaga[] = [
  { titulo: "Uma blusa", curto: "uma blusa", dica: "Uma que você usa muito", cats: TOPO, ex: ex("p-1-1"), emoji: "👚" },
  { titulo: "Uma calça ou saia", curto: "uma calça ou saia", dica: "Para combinar com a blusa", cats: BAIXO, ex: ex("p-1-3"), emoji: "👖" },
  { titulo: "Um sapato", curto: "um sapato", dica: "Um par só na foto", cats: ["Sapatos"], ex: ex("p-1-5"), emoji: "👠" },
  { titulo: "Uma bolsa", curto: "uma bolsa", dica: "A do dia a dia", cats: ["Bolsas"], ex: ex("p-1-2"), emoji: "👜" },
  { titulo: "Outra blusa", curto: "outra blusa", dica: "De cor diferente", cats: TOPO, ex: ex("p-2-1"), emoji: "👚" },
];
const MASC: Vaga[] = [
  { titulo: "Uma camisa ou camiseta", curto: "uma camisa", dica: "Uma que você usa muito", cats: TOPO, ex: null, emoji: "👕" },
  { titulo: "Uma calça ou bermuda", curto: "uma calça ou bermuda", dica: "Para combinar com a camisa", cats: BAIXO, ex: null, emoji: "👖" },
  { titulo: "Um sapato ou tênis", curto: "um sapato ou tênis", dica: "Um par só na foto", cats: ["Sapatos"], ex: null, emoji: "👟" },
  { titulo: "Um acessório", curto: "um acessório", dica: "Cinto, relógio ou mochila", cats: ["Acessórios", "Bolsas"], ex: null, emoji: "⌚" },
  { titulo: "Outra camisa", curto: "outra camisa", dica: "De cor diferente", cats: TOPO, ex: null, emoji: "👔" },
];
const INF: Vaga[] = [
  { titulo: "Uma blusinha ou camiseta", curto: "uma blusinha", dica: "Uma que ela usa muito", cats: TOPO, ex: null, emoji: "👚" },
  { titulo: "Um short, calça ou saia", curto: "um short, calça ou saia", dica: "Para combinar", cats: BAIXO, ex: null, emoji: "🩳" },
  { titulo: "Um calçado", curto: "um calçado", dica: "Um par só na foto", cats: ["Sapatos"], ex: null, emoji: "👟" },
  { titulo: "Um vestido ou casaco", curto: "um vestido ou casaco", dica: "Para os dias especiais ou frios", cats: ["Vestidos", "Casacos", "Blazers"], ex: null, emoji: "👗" },
  { titulo: "Outra blusinha", curto: "outra blusinha", dica: "De cor diferente", cats: TOPO, ex: null, emoji: "👚" },
];

export const vagasDe = (kind: string): Vaga[] => kind === "INFANTIL" ? INF : kind === "MASCULINO" ? MASC : FEM;

export type Peca = { id: string; name: string; category: string; photo_id: string | null };

/** Distribui as peças já cadastradas nas vagas, pela categoria. */
export function preencher(vagas: Vaga[], pecas: Peca[]): (Peca | null)[] {
  const usadas = new Set<string>();
  return vagas.map((v) => {
    const p = pecas.find((x) => !usadas.has(x.id) && v.cats.includes(x.category)) || null;
    if (p) usadas.add(p.id);
    return p;
  });
}

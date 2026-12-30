/** Desenho de onde passar a fita métrica. */
export default function MedidasGuia({ fem }: { fem: boolean }) {
  const linhas = fem
    ? [{ y: 96, n: "1", t: "Busto" }, { y: 134, n: "2", t: "Cintura" }, { y: 158, n: "3", t: "Quadril alto" }, { y: 182, n: "4", t: "Quadril" }]
    : [{ y: 96, n: "1", t: "Tórax" }, { y: 140, n: "2", t: "Cintura" }, { y: 180, n: "3", t: "Quadril" }];
  return <figure className="medidas">
    <svg viewBox="0 0 260 330" role="img" aria-label="Onde medir com a fita métrica">
      <g fill="var(--soft)" stroke="var(--line-strong)" strokeWidth="1.5" strokeLinejoin="round">
        <circle cx="90" cy="32" r="20" />
        <path d="M80 52 h20 v10 c14 3 30 8 34 20 l12 74 -11 3 -17 -60 c-3 18 -10 36 -12 48 6 14 16 28 16 42 0 14 -6 40 -9 62 l-6 62 h-13 l-2 -100 h-4 l-2 100 h-13 l-6 -62 c-3 -22 -9 -48 -9 -62 0 -14 10 -28 16 -42 -2 -12 -9 -30 -12 -48 l-17 60 -11 -3 12 -74 c4 -12 20 -17 34 -20 z" />
      </g>
      {linhas.map((l) => <g key={l.n}>
        <path d={`M52 ${l.y} H150`} stroke="var(--accent)" strokeWidth="2.5" strokeDasharray="6 4" fill="none" />
        <circle cx="160" cy={l.y} r="9" fill="var(--accent)" />
        <text x="160" y={l.y + 4} textAnchor="middle" fontSize="11" fontWeight="700" fill="#fff">{l.n}</text>
        <text x="174" y={l.y + 4} fontSize="13" fill="var(--ink)">{l.t}</text>
      </g>)}
    </svg>
    <figcaption>Meça com roupa fina, fita reta e sem apertar, pés juntos.</figcaption>
  </figure>;
}

/** Listas fixas de categorias e cores das peças (a cliente escolhe em vez de digitar) e a conversão de textos
 * livres (IA, cadastros antigos) para essas listas. Sem dependências de servidor: pode ser usado em qualquer componente.
 * A mesma regra foi aplicada às peças já salvas em migrations/0089_padronizar_categorias_cores.sql. */
export const CATEGORIES = ["Blusas / camisas / tops", "Calças", "Saias", "Shorts", "Vestidos", "Macacões e conjuntos", "Blazers", "Coletes", "Casacos", "Sapatos", "Bolsas", "Acessórios", "Praia", "Fitness", "Outros"];

/** Nome curto para os botões de filtro. */
export const categoryLabel = (c: string) => c === "Blusas / camisas / tops" ? "Blusas" : c === "Macacões e conjuntos" ? "Conjuntos" : c;

const plain = (v: unknown) => String(v ?? "").toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/-/g, " ").replace(/\s+/g, " ").trim();

const CATEGORY_RULES: [RegExp, string][] = [
  [/\bmeia/, "Acessórios"],
  [/\b(conjunto|macac|macaqu|jardineira)/, "Macacões e conjuntos"],
  [/\bvestido/, "Vestidos"],
  [/\bblazer/, "Blazers"],
  [/\bcolete/, "Coletes"],
  [/\b(casaco|jaqueta|cardig|sobretudo|trench|kimono|quimono|moletom)/, "Casacos"],
  [/\b(short|bermuda)/, "Shorts"],
  [/\bsaia/, "Saias"],
  [/\b(calca(?!d)|legging)/, "Calças"],
  [/\b(blusa|camis|regata|t shirt|tshirt|top\b|tops\b|body|cropped|polo\b|sueter|tricot)/, "Blusas / camisas / tops"],
  [/\bjeans/, "Calças"],
  [/\b(sapat|sandal|tenis|bota|rasteir|scarpin|slingback|calcad|chinelo|mule|salto)/, "Sapatos"],
  [/\b(bolsa|mochila|clutch|carteira)/, "Bolsas"],
  [/\b(cinto|oculos|relogio|chapeu|bone\b|colar|brinco|pulseira|anel\b|lenco|bijou|acessor)/, "Acessórios"],
  [/\b(biquini|maio\b|sunga|praia|canga)/, "Praia"],
  [/\b(fitness|academia)/, "Fitness"],
];

/** Categoria da lista que corresponde ao texto (ou ao nome da peça); "" quando não dá para saber. */
export function matchCategory(raw: unknown, name?: unknown): string {
  const exact = CATEGORIES.find((c) => plain(c) === plain(raw));
  if (exact) return exact;
  for (const text of [plain(raw), plain(name)]) {
    if (!text) continue;
    const rule = CATEGORY_RULES.find(([re]) => re.test(text));
    if (rule) return rule[1];
  }
  return "";
}
export const normalizeCategory = (raw: unknown, name?: unknown) => matchCategory(raw, name) || "Outros";

/** Famílias de cor mostradas como bolinhas no filtro do closet. */
export const COLOR_FAMILIES: { key: string; label: string; hex: string }[] = [
  { key: "preto", label: "Preto", hex: "#1d1418" }, { key: "branco", label: "Branco", hex: "#fffdfc" },
  { key: "bege", label: "Bege", hex: "#d9c3a5" }, { key: "marrom", label: "Marrom", hex: "#8e5a3c" },
  { key: "vinho", label: "Vinho", hex: "#7a263a" }, { key: "vermelho", label: "Vermelho", hex: "#c8473f" },
  { key: "rosa", label: "Rosa", hex: "#e7a3b4" }, { key: "laranja", label: "Laranja", hex: "#e07b39" },
  { key: "amarelo", label: "Amarelo", hex: "#e8cf52" }, { key: "verde", label: "Verde", hex: "#3f7f6a" },
  { key: "azul", label: "Azul", hex: "#4a63a8" }, { key: "lilas", label: "Lilás", hex: "#9b7bb8" },
  { key: "cinza", label: "Cinza", hex: "#9a9599" }, { key: "dourado", label: "Dourado", hex: "#c4a04a" },
  { key: "estampado", label: "Estampado", hex: "conic-gradient(#c8473f,#e8cf52,#3f8f9a,#85529b,#c8473f)" },
];

/** [cor, família, expressão] — a primeira cor citada no texto vence. */
const COLOR_RULES: [string, string, RegExp][] = [
  ["preto", "preto", /\bpret[oa]\b/], ["off-white", "branco", /\b(branco off white|off white)\b/], ["branco", "branco", /\bbranc[oa]\b/],
  ["cinza", "cinza", /\bcinza\b/], ["bege", "bege", /\bbege\b/], ["nude", "bege", /\bnude\b/], ["taupe", "bege", /\btaupe\b/],
  ["caramelo", "marrom", /\bcaramelo\b/], ["marrom", "marrom", /\bmarrom\b/], ["terracota", "laranja", /\bterracota\b/],
  ["vinho", "vinho", /\b(vinho|bordo|burgundy)\b/], ["vermelho", "vermelho", /\bvermelh[oa]\b/], ["coral", "laranja", /\bcoral\b/],
  ["laranja", "laranja", /\blaranja\b/], ["pêssego", "laranja", /\bpessego\b/],
  ["amarelo-claro", "amarelo", /\bamarel[oa] clar[oa]\b/], ["amarelo", "amarelo", /\bamarel[oa]\b/], ["mostarda", "amarelo", /\bmostarda\b/],
  ["rosa-claro", "rosa", /\brosa clar[oa]\b/], ["pink", "rosa", /\b(rosa pink|pink)\b/], ["rosa", "rosa", /\brosa\b/],
  ["lilás", "lilas", /\blilas\b/], ["roxo", "lilas", /\brox[oa]\b/],
  ["azul-marinho", "azul", /\b(azul marinho|azul escuro|marinho)\b/], ["azul-claro", "azul", /\bazul clar[oa]\b/],
  ["azul royal", "azul", /\bazul royal\b/], ["azul", "azul", /\bazul\b/], ["jeans", "azul", /\bjeans\b/],
  ["verde oliva", "verde", /\bverde (oliva|militar)\b/], ["verde escuro", "verde", /\bverde escur[oa]\b/],
  ["verde-claro", "verde", /\bverde clar[oa]\b/], ["verde menta", "verde", /\bverde menta\b/], ["verde", "verde", /\bverde\b/],
  ["dourado", "dourado", /\bdourad[oa]\b/], ["prateado", "cinza", /\b(pratead[oa]|prata)\b/], ["transparente", "branco", /\btransparente\b/],
  ["estampado", "estampado", /\b(multicolorid[oa]|colorid[oa]|estampad[oa]|estampa|animal print|floral|listrad[oa])\b/],
];

export const COLORS = COLOR_RULES.map((r) => r[0]);

/** Cor da lista que corresponde ao texto; "" quando o texto não cita cor nenhuma. */
export function normalizeColor(raw: unknown): string {
  const text = plain(raw);
  if (!text) return "";
  const exact = COLOR_RULES.find(([c]) => plain(c) === text);
  if (exact) return exact[0];
  const found = COLOR_RULES.map(([c, , re]) => ({ c, m: re.exec(text) })).filter((x) => x.m)
    // "jeans" e "estampado" só valem quando não há uma cor citada
    .sort((a, b) => Number(a.c === "jeans" || a.c === "estampado") - Number(b.c === "jeans" || b.c === "estampado") || a.m!.index - b.m!.index || b.m![0].length - a.m![0].length);
  return found[0]?.c || "";
}

export const colorFamily = (color: unknown): string => {
  const c = normalizeColor(color);
  return COLOR_RULES.find((r) => r[0] === c)?.[1] || "";
};

export const capital = (s: string) => s.replace(/^./, (c) => c.toUpperCase());

export const STATUS_LABEL: Record<string, string> = { ACTIVE: "No meu closet", EVALUATION: "Em avaliação", ALTERATION: "No ajuste", LOANED: "Emprestada", DONATED: "Doada", SOLD: "Vendida", DISCARDED: "Descartada" };
/** Situações em que a peça já saiu do guarda-roupa. */
export const OUT_STATUS = ["DONATED", "SOLD", "DISCARDED"];

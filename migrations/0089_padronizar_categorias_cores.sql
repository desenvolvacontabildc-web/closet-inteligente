-- Padroniza categorias e cores das peças já salvas (mesma regra de src/components/closet-options.ts).
-- O texto original fica guardado em attributes.categoria_original / attributes.cor_original, para poder desfazer.

CREATE FUNCTION pg_temp.limpo(v text) RETURNS text LANGUAGE sql IMMUTABLE AS $$
  SELECT btrim(regexp_replace(translate(lower(coalesce(v,'')), 'áàâãäéèêíìîóòôõöúùûüç-', 'aaaaaeeeiiiooooouuuuc '), '\s+', ' ', 'g'))
$$;

CREATE FUNCTION pg_temp.categoria(v text) RETURNS text LANGUAGE sql IMMUTABLE AS $$
  SELECT CASE
    WHEN x ~ '\ymeia' THEN 'Acessórios'
    WHEN x ~ '\y(?:conjunto|macac|macaqu|jardineira)' THEN 'Macacões e conjuntos'
    WHEN x ~ '\yvestido' THEN 'Vestidos'
    WHEN x ~ '\yblazer' THEN 'Blazers'
    WHEN x ~ '\ycolete' THEN 'Coletes'
    WHEN x ~ '\y(?:casaco|jaqueta|cardig|sobretudo|trench|kimono|quimono|moletom)' THEN 'Casacos'
    WHEN x ~ '\y(?:short|bermuda)' THEN 'Shorts'
    WHEN x ~ '\ysaia' THEN 'Saias'
    WHEN x ~ '\y(?:calca(?!d)|legging)' THEN 'Calças'
    WHEN x ~ '\y(?:blusa|camis|regata|t shirt|tshirt|top\y|tops\y|body|cropped|polo\y|sueter|tricot)' THEN 'Blusas / camisas / tops'
    WHEN x ~ '\yjeans' THEN 'Calças'
    WHEN x ~ '\y(?:sapat|sandal|tenis|bota|rasteir|scarpin|slingback|calcad|chinelo|mule|salto)' THEN 'Sapatos'
    WHEN x ~ '\y(?:bolsa|mochila|clutch|carteira)' THEN 'Bolsas'
    WHEN x ~ '\y(?:cinto|oculos|relogio|chapeu|bone\y|colar|brinco|pulseira|anel\y|lenco|bijou|acessor)' THEN 'Acessórios'
    WHEN x ~ '\y(?:biquini|maio\y|sunga|praia|canga)' THEN 'Praia'
    WHEN x ~ '\y(?:fitness|academia)' THEN 'Fitness'
  END
  FROM (SELECT pg_temp.limpo(v) AS x) t
$$;

CREATE FUNCTION pg_temp.cor(v text) RETURNS text LANGUAGE sql IMMUTABLE AS $$
  SELECT r.cor
  FROM (SELECT pg_temp.limpo(v) AS x) t,
  (VALUES
    ('preto','\ypret[oa]\y'), ('off-white','\y(?:branco off white|off white)\y'), ('branco','\ybranc[oa]\y'),
    ('cinza','\ycinza\y'), ('bege','\ybege\y'), ('nude','\ynude\y'), ('taupe','\ytaupe\y'),
    ('caramelo','\ycaramelo\y'), ('marrom','\ymarrom\y'), ('terracota','\yterracota\y'),
    ('vinho','\y(?:vinho|bordo|burgundy)\y'), ('vermelho','\yvermelh[oa]\y'), ('coral','\ycoral\y'),
    ('laranja','\ylaranja\y'), ('pêssego','\ypessego\y'),
    ('amarelo-claro','\yamarel[oa] clar[oa]\y'), ('amarelo','\yamarel[oa]\y'), ('mostarda','\ymostarda\y'),
    ('rosa-claro','\yrosa clar[oa]\y'), ('pink','\y(?:rosa pink|pink)\y'), ('rosa','\yrosa\y'),
    ('lilás','\ylilas\y'), ('roxo','\yrox[oa]\y'),
    ('azul-marinho','\y(?:azul marinho|azul escuro|marinho)\y'), ('azul-claro','\yazul clar[oa]\y'),
    ('azul royal','\yazul royal\y'), ('azul','\yazul\y'), ('jeans','\yjeans\y'),
    ('verde oliva','\yverde (?:oliva|militar)\y'), ('verde escuro','\yverde escur[oa]\y'),
    ('verde-claro','\yverde clar[oa]\y'), ('verde menta','\yverde menta\y'), ('verde','\yverde\y'),
    ('dourado','\ydourad[oa]\y'), ('prateado','\y(?:pratead[oa]|prata)\y'), ('transparente','\ytransparente\y'),
    ('estampado','\y(?:multicolorid[oa]|colorid[oa]|estampad[oa]|estampa|animal print|floral|listrad[oa])\y')
  ) AS r(cor, re)
  WHERE t.x ~ r.re
  ORDER BY (r.cor IN ('jeans','estampado')), position(substring(t.x from r.re) in t.x), length(substring(t.x from r.re)) DESC
  LIMIT 1
$$;

-- uma peça por vez: ao juntar categorias, um código pode se repetir (usuária + categoria + código é único);
-- só nesse caso a peça recebe o próximo código livre (o antigo fica em attributes.codigo_original)
DO $do$
DECLARE r record; codigo text; n int;
BEGIN
  FOR r IN
    WITH novo AS (
      SELECT id,
        CASE
          WHEN category IN ('Acessório','Acessórios') AND pg_temp.limpo(name) ~ '^bolsa' THEN 'Bolsas'
          WHEN category IN ('Blusas / camisas / tops','Calças','Saias','Shorts','Vestidos','Macacões e conjuntos','Blazers','Coletes','Casacos','Sapatos','Bolsas','Acessórios','Praia','Fitness','Outros') THEN category
          ELSE coalesce(pg_temp.categoria(category), pg_temp.categoria(name), 'Outros')
        END AS categoria,
        -- sem cor cadastrada: aproveita a cor citada no nome; cor não reconhecida continua como está
        CASE
          WHEN btrim(coalesce(color,'')) = '' THEN coalesce(pg_temp.cor(name), '')
          ELSE coalesce(pg_temp.cor(color), color)
        END AS cor
      FROM closet_items
    )
    SELECT ci.id, ci.user_id, ci.code, ci.category, ci.color, novo.categoria, novo.cor
    FROM closet_items ci JOIN novo ON novo.id = ci.id
    WHERE ci.category IS DISTINCT FROM novo.categoria OR ci.color IS DISTINCT FROM novo.cor
    ORDER BY ci.created_at, ci.id
  LOOP
    codigo := r.code;
    IF EXISTS (SELECT 1 FROM closet_items WHERE user_id = r.user_id AND category = r.categoria AND code = codigo AND id <> r.id) THEN
      n := 1;
      LOOP
        codigo := upper(left(r.categoria, 3)) || '-' || lpad(n::text, 3, '0');
        EXIT WHEN NOT EXISTS (SELECT 1 FROM closet_items WHERE user_id = r.user_id AND code = codigo AND id <> r.id);
        n := n + 1;
      END LOOP;
    END IF;
    UPDATE closet_items SET
      attributes = coalesce(attributes, '{}'::jsonb) || jsonb_build_object('categoria_original', r.category, 'cor_original', coalesce(r.color, ''), 'codigo_original', r.code),
      category = r.categoria, color = r.cor, code = codigo
    WHERE id = r.id;
  END LOOP;
END
$do$;

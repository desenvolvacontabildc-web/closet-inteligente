-- Imagens dos itens das sugestoes de compras coringa: gastos proprios (nao descontam do limite de looks nem da cota de fotos de catalogo).
-- O custo continua aparecendo em Uso e custos (conta todas as imagens geradas).
ALTER TABLE image_generation_log DROP CONSTRAINT IF EXISTS image_generation_log_kind_check;
ALTER TABLE image_generation_log ADD CONSTRAINT image_generation_log_kind_check CHECK (kind IN ('LOOK','CATALOG','COMPRAS'));

CREATE OR REPLACE FUNCTION log_image_generation(p_user uuid, p_tenant uuid, p_kind text DEFAULT 'LOOK')
RETURNS void LANGUAGE sql SECURITY DEFINER SET search_path = public AS $$
  INSERT INTO image_generation_log(user_id, tenant_id, kind) VALUES (p_user, p_tenant, CASE WHEN p_kind IN ('CATALOG','COMPRAS') THEN p_kind ELSE 'LOOK' END);
$$;

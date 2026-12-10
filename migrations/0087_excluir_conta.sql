-- Exclusao de conta pela propria usuaria (exigida pela Apple App Store e pela Google Play, e prevista na LGPD).
-- Apaga a conta e TODOS os closets dela (conta principal + closets extras), com fotos, looks, questionarios, assinatura e pagamentos.
-- Devolve as chaves das fotos para o app apagar tambem do armazenamento (MinIO) depois do commit.
-- Guarda so um registro ANONIMO (sem nome, e-mail ou ids) para a gestao saber quantas contas sairam e se eram pagantes.

CREATE TABLE account_deletions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  deleted_at timestamptz NOT NULL DEFAULT now(),
  closets integer NOT NULL,
  paid_cents integer NOT NULL DEFAULT 0,
  days_since_signup integer
);
ALTER TABLE account_deletions ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON account_deletions FROM PUBLIC;

CREATE FUNCTION delete_account(p_user uuid) RETURNS text[]
LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, public AS $$
DECLARE
  v_root uuid := closet_family_root(p_user);
  v_ids uuid[]; v_tenants uuid[]; v_keys text[]; v_paid integer; v_created timestamptz;
BEGIN
  IF v_root IS NULL THEN RAISE EXCEPTION 'Conta não encontrada.'; END IF;
  IF EXISTS (SELECT 1 FROM app_users WHERE id = v_root AND is_admin) THEN
    RAISE EXCEPTION 'A conta da administradora não pode ser excluída por aqui.';
  END IF;
  SELECT array_agg(u.id) INTO v_ids FROM app_users u WHERE u.id = v_root OR u.parent_user_id = v_root;
  -- Loja parceira tem cobranca e vitrine proprias: nao some sem acerto. A pessoa fala com a equipe.
  IF EXISTS (SELECT 1 FROM partners WHERE user_id = ANY(v_ids)) THEN
    RAISE EXCEPTION 'Esta conta tem uma loja parceira. Fale com a equipe pelo WhatsApp para encerrar a loja antes de excluir a conta.';
  END IF;

  SELECT coalesce(array_agg(DISTINCT x.k) FILTER (WHERE x.k IS NOT NULL AND x.k <> ''), '{}') INTO v_keys FROM (
    SELECT object_key AS k FROM closet_item_photos WHERE user_id = ANY(v_ids)
    UNION ALL SELECT standard_object_key FROM closet_items WHERE user_id = ANY(v_ids)
    UNION ALL SELECT illustration_object_key FROM looks WHERE user_id = ANY(v_ids)
    UNION ALL SELECT photo_object_key FROM looks WHERE user_id = ANY(v_ids)
    UNION ALL SELECT illustration_object_key FROM wish_looks WHERE user_id = ANY(v_ids)
    UNION ALL SELECT object_key FROM outfit_scans WHERE user_id = ANY(v_ids)
    UNION ALL SELECT avatar_object_key FROM profiles WHERE user_id = ANY(v_ids)
    UNION ALL SELECT avatar_illustration_object_key FROM profiles WHERE user_id = ANY(v_ids)
    UNION ALL SELECT body_photo_object_key FROM profiles WHERE user_id = ANY(v_ids)
    UNION ALL SELECT bp.object_key FROM bazar_photos bp JOIN bazar_posts po ON po.id = bp.post_id WHERE po.user_id = ANY(v_ids)
    UNION ALL SELECT jsonb_path_query(js.pieces, '$[*].image_key') #>> '{}' FROM joker_suggestions js WHERE js.user_id = ANY(v_ids)
  ) x;

  SELECT coalesce(sum(amount_cents), 0)::integer INTO v_paid FROM payment_charges WHERE user_id = ANY(v_ids) AND status = 'approved';
  SELECT created_at INTO v_created FROM app_users WHERE id = v_root;
  SELECT array_agg(DISTINCT tenant_id) INTO v_tenants FROM tenant_memberships WHERE user_id = ANY(v_ids);

  INSERT INTO account_deletions(closets, paid_cents, days_since_signup)
    VALUES (cardinality(v_ids), v_paid, GREATEST(0, extract(day FROM now() - v_created)::integer));

  -- Referencias sem cascade: soltar antes de apagar
  UPDATE app_users SET referred_by = NULL WHERE referred_by = ANY(v_ids);
  UPDATE audit_log SET target_user_id = NULL WHERE target_user_id = ANY(v_ids);
  DELETE FROM audit_log WHERE actor_user_id = ANY(v_ids);
  DELETE FROM auth_sessions WHERE user_id = ANY(v_ids);
  DELETE FROM tenant_memberships WHERE user_id = ANY(v_ids);
  DELETE FROM app_users WHERE id = ANY(v_ids);  -- o resto (perfil, pecas, looks, assinatura, pagamentos...) cai em cascata
  IF v_tenants IS NOT NULL THEN DELETE FROM tenants WHERE id = ANY(v_tenants); END IF;
  RETURN v_keys;
END $$;
REVOKE ALL ON FUNCTION delete_account(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION delete_account(uuid) TO closet_app;

-- E-mail e senha da conta PRINCIPAL (um closet extra nao tem login proprio), para conferir a senha antes de excluir.
CREATE FUNCTION account_owner_login(p_user uuid) RETURNS TABLE(id uuid, email text, password_hash text)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = pg_catalog, public AS $$
  SELECT u.id, u.email::text, u.password_hash FROM app_users u WHERE u.id = closet_family_root(p_user);
$$;
REVOKE ALL ON FUNCTION account_owner_login(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION account_owner_login(uuid) TO closet_app;

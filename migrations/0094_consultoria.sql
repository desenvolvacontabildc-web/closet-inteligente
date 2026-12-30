-- Consultoria de imagem (compra unica, revisada por uma profissional) e venda avulsa para quem ainda nao tem conta.
--   * Quem compra Colorimetria ou Consultoria ganha o closet por alguns dias (extra_prices.closet_days), contados do pagamento.
--   * A Consultoria inclui a Colorimetria.
--   * Fotos de rosto e de corpo ficam guardadas so ate a entrega.

ALTER TABLE extra_prices DROP CONSTRAINT extra_prices_product_check;
ALTER TABLE extra_prices ADD CONSTRAINT extra_prices_product_check CHECK (product IN ('COLORIMETRIA','CUIDESE','CONSULTORIA'));
ALTER TABLE extra_prices ADD COLUMN closet_days integer NOT NULL DEFAULT 0 CHECK (closet_days BETWEEN 0 AND 730);
INSERT INTO extra_prices(product, price_cents, closet_days) VALUES ('CONSULTORIA', 14900, 90);
UPDATE extra_prices SET closet_days = 30 WHERE product = 'COLORIMETRIA';
ALTER TABLE extra_charges DROP CONSTRAINT extra_charges_product_check;
ALTER TABLE extra_charges ADD CONSTRAINT extra_charges_product_check CHECK (product IN ('COLORIMETRIA','CUIDESE','CREDITOS','CONSULTORIA'));

CREATE TABLE consultorias (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL UNIQUE REFERENCES app_users(id) ON DELETE CASCADE,
  status text NOT NULL DEFAULT 'QUESTIONARIO' CHECK (status IN ('QUESTIONARIO','REVISAO','ENTREGUE')),
  answers jsonb NOT NULL DEFAULT '{}'::jsonb,
  photos jsonb NOT NULL DEFAULT '{}'::jsonb,
  consent_at timestamptz,
  draft jsonb,
  result jsonb,
  paid_at timestamptz NOT NULL DEFAULT now(),
  submitted_at timestamptz,
  delivered_at timestamptz,
  updated_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE consultorias ENABLE ROW LEVEL SECURITY;
ALTER TABLE consultorias FORCE ROW LEVEL SECURITY;
REVOKE ALL ON consultorias FROM PUBLIC;

-- ---------------------------------------------------------------- cliente (nunca enxerga o rascunho)
CREATE FUNCTION my_consultoria(p_user uuid)
RETURNS TABLE(id uuid, status text, answers jsonb, photos jsonb, result jsonb, paid_at timestamptz, submitted_at timestamptz, delivered_at timestamptz)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = pg_catalog, public AS $$
  SELECT c.id, c.status, c.answers, c.photos, CASE WHEN c.status = 'ENTREGUE' THEN c.result END, c.paid_at, c.submitted_at, c.delivered_at
  FROM consultorias c WHERE c.user_id = p_user;
$$;

CREATE FUNCTION consultoria_save_answers(p_user uuid, p_patch jsonb) RETURNS void
LANGUAGE sql SECURITY DEFINER SET search_path = pg_catalog, public AS $$
  UPDATE consultorias SET answers = answers || p_patch, updated_at = now() WHERE user_id = p_user AND status = 'QUESTIONARIO';
$$;

CREATE FUNCTION consultoria_submit(p_user uuid, p_photos jsonb) RETURNS boolean
LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, public AS $$
BEGIN
  UPDATE consultorias SET photos = p_photos, consent_at = now(), submitted_at = now(), status = 'REVISAO', updated_at = now()
   WHERE user_id = p_user AND status = 'QUESTIONARIO';
  IF NOT FOUND THEN RETURN false; END IF;
  PERFORM notify_admin('CONSULTORIA', p_user, 'Consultoria para revisar', who_is(p_user) || ' enviou o questionário e as fotos da consultoria de imagem.');
  RETURN true;
END $$;

CREATE FUNCTION consultoria_save_draft(p_user uuid, p_draft jsonb) RETURNS void
LANGUAGE sql SECURITY DEFINER SET search_path = pg_catalog, public AS $$
  UPDATE consultorias SET draft = p_draft, updated_at = now() WHERE user_id = p_user AND status = 'REVISAO';
$$;

-- ---------------------------------------------------------------- profissional (administradora)
CREATE FUNCTION assert_admin(p_actor uuid) RETURNS void
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = pg_catalog, public AS $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM app_users a WHERE a.id = p_actor AND a.is_admin) THEN RAISE EXCEPTION 'Acesso negado.'; END IF;
END $$;

CREATE FUNCTION admin_list_consultorias(p_actor uuid)
RETURNS TABLE(id uuid, display_name text, email text, status text, paid_at timestamptz, submitted_at timestamptz, delivered_at timestamptz)
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = pg_catalog, public AS $$
BEGIN
  PERFORM assert_admin(p_actor);
  RETURN QUERY SELECT c.id, COALESCE(p.display_name, ''), u.email::text, c.status, c.paid_at, c.submitted_at, c.delivered_at
    FROM consultorias c JOIN app_users u ON u.id = c.user_id LEFT JOIN profiles p ON p.user_id = c.user_id
    ORDER BY (c.status <> 'REVISAO'), c.submitted_at DESC NULLS LAST, c.paid_at DESC;
END $$;

CREATE FUNCTION admin_get_consultoria(p_actor uuid, p_id uuid)
RETURNS TABLE(id uuid, user_id uuid, display_name text, email text, status text, answers jsonb, draft jsonb, result jsonb,
  photo_kinds text[], submitted_at timestamptz, delivered_at timestamptz, dossier jsonb, closet_type text, face_shape text)
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = pg_catalog, public AS $$
BEGIN
  PERFORM assert_admin(p_actor);
  RETURN QUERY SELECT c.id, c.user_id, COALESCE(p.display_name, ''), u.email::text, c.status, c.answers, c.draft, c.result,
      ARRAY(SELECT jsonb_object_keys(c.photos)), c.submitted_at, c.delivered_at, s.dossier,
      COALESCE((SELECT cp.closet_type::text FROM closet_profile(c.user_id) cp), 'FEMININO'), p.face_shape::text
    FROM consultorias c JOIN app_users u ON u.id = c.user_id LEFT JOIN profiles p ON p.user_id = c.user_id
    LEFT JOIN style_profiles s ON s.user_id = c.user_id
    WHERE c.id = p_id;
END $$;

CREATE FUNCTION admin_consultoria_items(p_actor uuid, p_id uuid)
RETURNS TABLE(id uuid, name text, category text, color text, photo_id uuid)
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = pg_catalog, public AS $$
BEGIN
  PERFORM assert_admin(p_actor);
  RETURN QUERY SELECT i.id, i.name::text, i.category::text, i.color::text,
      (SELECT ph.id FROM closet_item_photos ph WHERE ph.item_id = i.id ORDER BY ph.created_at DESC LIMIT 1)
    FROM closet_items i JOIN consultorias c ON c.user_id = i.user_id
    WHERE c.id = p_id AND i.status = 'ACTIVE' ORDER BY i.category, i.name;
END $$;

CREATE FUNCTION admin_consultoria_photo(p_actor uuid, p_id uuid, p_which text) RETURNS text
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = pg_catalog, public AS $$
BEGIN
  PERFORM assert_admin(p_actor);
  RETURN (SELECT c.photos ->> p_which FROM consultorias c WHERE c.id = p_id);
END $$;

CREATE FUNCTION admin_set_consultoria_draft(p_actor uuid, p_id uuid, p_draft jsonb) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, public AS $$
BEGIN
  PERFORM assert_admin(p_actor);
  UPDATE consultorias SET draft = p_draft, result = NULL, updated_at = now() WHERE id = p_id AND status = 'REVISAO';
END $$;

-- Salva o que a profissional escreveu; ao liberar, entrega e devolve as chaves das fotos para apagar do armazenamento.
CREATE FUNCTION admin_save_consultoria(p_actor uuid, p_id uuid, p_result jsonb, p_deliver boolean)
RETURNS TABLE(user_id uuid, photo_keys text[], first_delivery boolean)
LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, public AS $$
#variable_conflict use_column
DECLARE v consultorias%ROWTYPE;
BEGIN
  PERFORM assert_admin(p_actor);
  SELECT * INTO v FROM consultorias c WHERE c.id = p_id FOR UPDATE;
  IF NOT FOUND OR v.status = 'QUESTIONARIO' THEN RAISE EXCEPTION 'Essa consultoria ainda não foi enviada.'; END IF;
  IF p_deliver OR v.status = 'ENTREGUE' THEN
    UPDATE consultorias c SET result = p_result, status = 'ENTREGUE', delivered_at = COALESCE(c.delivered_at, now()), photos = '{}'::jsonb, updated_at = now() WHERE c.id = p_id;
    INSERT INTO audit_log(actor_user_id, action, target_user_id, details) VALUES (p_actor, 'ADMIN_DELIVER_CONSULTORIA', v.user_id, '{}'::jsonb);
    RETURN QUERY SELECT v.user_id, ARRAY(SELECT e.value FROM jsonb_each_text(v.photos) e), v.status <> 'ENTREGUE';
  ELSE
    UPDATE consultorias c SET result = p_result, updated_at = now() WHERE c.id = p_id;
    RETURN QUERY SELECT v.user_id, ARRAY[]::text[], false;
  END IF;
END $$;

-- ---------------------------------------------------------------- precos e closet de brinde
CREATE FUNCTION extra_closet_days(p_product text) RETURNS integer
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = pg_catalog, public AS $$
  SELECT COALESCE((SELECT e.closet_days FROM extra_prices e WHERE e.product = p_product), 0);
$$;

CREATE FUNCTION admin_set_closet_days(p_actor uuid, p_product text, p_days integer) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, public AS $$
BEGIN
  PERFORM assert_admin(p_actor);
  IF p_days < 0 OR p_days > 730 THEN RAISE EXCEPTION 'Informe de 0 a 730 dias.'; END IF;
  UPDATE extra_prices SET closet_days = p_days, updated_at = now() WHERE product = p_product;
  INSERT INTO audit_log(actor_user_id, action, details) VALUES (p_actor, 'SET_CLOSET_DAYS', jsonb_build_object('product', p_product, 'days', p_days));
END $$;

CREATE OR REPLACE FUNCTION admin_set_extra_price(p_actor uuid, p_product text, p_price_cents integer, p_promo_cents integer, p_months integer)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, public AS $$
BEGIN
  PERFORM assert_admin(p_actor);
  IF p_product NOT IN ('COLORIMETRIA','CUIDESE','CONSULTORIA') THEN RAISE EXCEPTION 'Produto inválido.'; END IF;
  IF p_price_cents < 0 OR (p_promo_cents IS NOT NULL AND p_promo_cents < 0) THEN RAISE EXCEPTION 'Preço não pode ser negativo.'; END IF;
  IF p_months < 0 OR p_months > 24 THEN RAISE EXCEPTION 'Quantidade de meses inválida.'; END IF;
  UPDATE extra_prices SET price_cents = p_price_cents, promo_price_cents = p_promo_cents, promo_months = p_months, updated_at = now() WHERE product = p_product;
  INSERT INTO audit_log(actor_user_id, action, details)
    VALUES (p_actor, 'SET_EXTRA_PRICE', jsonb_build_object('product', p_product, 'price_cents', p_price_cents, 'promo_price_cents', p_promo_cents, 'promo_months', p_months));
END $$;

-- ---------------------------------------------------------------- liberacao do que foi pago
CREATE OR REPLACE FUNCTION extra_activate(p_user uuid, p_product text, p_method text, p_preapproval text, p_promo_left integer)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, public AS $$
DECLARE v_days integer;
BEGIN
  IF p_product = 'CONSULTORIA' THEN
    INSERT INTO consultorias(user_id) VALUES (p_user) ON CONFLICT (user_id) DO NOTHING;
  END IF;
  IF p_product IN ('COLORIMETRIA','CONSULTORIA') THEN
    INSERT INTO user_modules(user_id, module, status, origin) VALUES (p_user, 'COLORIMETRIA', 'LIBERADA', 'COMPRA_AVULSA')
      ON CONFLICT (user_id, module) DO UPDATE SET status = CASE WHEN user_modules.status = 'NAO_ADQUIRIDA' THEN 'LIBERADA' ELSE user_modules.status END;
    -- closet de brinde: estende o teste gratuito (quem ja paga um plano nao muda)
    v_days := extra_closet_days(p_product);
    IF v_days > 0 THEN
      UPDATE subscriptions s SET trial_ends_at = greatest(COALESCE(s.trial_ends_at, now()), now() + make_interval(days => v_days)), updated_at = now()
       WHERE s.user_id = p_user AND s.status = 'TRIAL';
    END IF;
  ELSIF p_product = 'CUIDESE' THEN
    INSERT INTO cuidese_access(user_id, active_until, payment_method, preapproval_id, promo_left)
      VALUES (p_user, now() + interval '30 days', p_method, p_preapproval, CASE WHEN p_method = 'CARD' THEN COALESCE(p_promo_left, 0) ELSE 0 END)
      ON CONFLICT (user_id) DO UPDATE SET
        active_until = greatest(now(), cuidese_access.active_until) + interval '30 days',
        payment_method = excluded.payment_method,
        preapproval_id = COALESCE(excluded.preapproval_id, cuidese_access.preapproval_id),
        promo_left = CASE WHEN excluded.payment_method = 'CARD' THEN excluded.promo_left ELSE 0 END,
        overdue_since = NULL, updated_at = now();
  END IF;
END $$;

CREATE OR REPLACE FUNCTION apply_extra_pix_result(p_provider_payment_id text, p_status text, p_raw jsonb)
RETURNS TABLE(user_id uuid) LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, public AS $$
DECLARE v extra_charges%ROWTYPE; v_tenant uuid;
BEGIN
  SELECT * INTO v FROM extra_charges ec WHERE ec.provider_payment_id = p_provider_payment_id AND ec.kind = 'PIX' FOR UPDATE;
  IF NOT FOUND THEN RETURN; END IF;
  UPDATE extra_charges ec SET status = p_status, raw = p_raw, updated_at = now() WHERE ec.id = v.id;
  IF p_status = 'approved' AND v.status IS DISTINCT FROM 'approved' THEN
    IF v.product = 'CREDITOS' THEN
      SELECT p.tenant_id INTO v_tenant FROM profiles p WHERE p.user_id = v.user_id;
      PERFORM grant_bonus_credits(v.user_id, v_tenant, 'PACK_' || v.id::text, v.credits);
    ELSE
      PERFORM extra_activate(v.user_id, v.product, 'PIX', NULL, 0);
    END IF;
    INSERT INTO audit_log(actor_user_id, action, target_user_id, details)
      VALUES (v.user_id, 'EXTRA_PIX_APPROVED', v.user_id, jsonb_build_object('product', v.product, 'amount_cents', v.amount_cents, 'credits', v.credits));
    PERFORM notify_admin('PAYMENT', v.user_id, 'Extra pago (Pix)',
      who_is(v.user_id) || ' pagou R$ ' || replace(to_char(v.amount_cents / 100.0, 'FM999990.00'), '.', ',') || ' por ' ||
      (CASE v.product WHEN 'COLORIMETRIA' THEN 'Colorimetria' WHEN 'CONSULTORIA' THEN 'Consultoria de imagem' WHEN 'CREDITOS' THEN v.credits || ' créditos de imagem' ELSE 'Cuide-se' END) || ' e foi liberado automaticamente.');
  END IF;
  RETURN QUERY SELECT v.user_id;
END $$;

-- Conta criada pela pagina de venda: sem teste gratis, o acesso comeca quando o Pix e confirmado.
CREATE FUNCTION start_buyer_account(p_user uuid) RETURNS void
LANGUAGE sql SECURITY DEFINER SET search_path = pg_catalog, public AS $$
  UPDATE subscriptions s SET trial_ends_at = now() - interval '1 second', updated_at = now()
   WHERE s.user_id = p_user AND s.status = 'TRIAL'
     AND EXISTS (SELECT 1 FROM app_users u WHERE u.id = p_user AND u.created_at > now() - interval '1 minute');
$$;

CREATE OR REPLACE FUNCTION delete_account(p_user uuid) RETURNS text[]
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
    UNION ALL SELECT e.value FROM consultorias cs, jsonb_each_text(cs.photos) e WHERE cs.user_id = ANY(v_ids)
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

REVOKE ALL ON FUNCTION my_consultoria(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION my_consultoria(uuid) TO closet_app;
REVOKE ALL ON FUNCTION consultoria_save_answers(uuid,jsonb) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION consultoria_save_answers(uuid,jsonb) TO closet_app;
REVOKE ALL ON FUNCTION consultoria_submit(uuid,jsonb) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION consultoria_submit(uuid,jsonb) TO closet_app;
REVOKE ALL ON FUNCTION consultoria_save_draft(uuid,jsonb) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION consultoria_save_draft(uuid,jsonb) TO closet_app;
REVOKE ALL ON FUNCTION admin_list_consultorias(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION admin_list_consultorias(uuid) TO closet_app;
REVOKE ALL ON FUNCTION admin_get_consultoria(uuid,uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION admin_get_consultoria(uuid,uuid) TO closet_app;
REVOKE ALL ON FUNCTION admin_consultoria_items(uuid,uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION admin_consultoria_items(uuid,uuid) TO closet_app;
REVOKE ALL ON FUNCTION admin_consultoria_photo(uuid,uuid,text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION admin_consultoria_photo(uuid,uuid,text) TO closet_app;
REVOKE ALL ON FUNCTION admin_set_consultoria_draft(uuid,uuid,jsonb) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION admin_set_consultoria_draft(uuid,uuid,jsonb) TO closet_app;
REVOKE ALL ON FUNCTION admin_save_consultoria(uuid,uuid,jsonb,boolean) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION admin_save_consultoria(uuid,uuid,jsonb,boolean) TO closet_app;
REVOKE ALL ON FUNCTION extra_closet_days(text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION extra_closet_days(text) TO closet_app;
REVOKE ALL ON FUNCTION admin_set_closet_days(uuid,text,integer) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION admin_set_closet_days(uuid,text,integer) TO closet_app;
REVOKE ALL ON FUNCTION start_buyer_account(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION start_buyer_account(uuid) TO closet_app;
REVOKE ALL ON FUNCTION assert_admin(uuid) FROM PUBLIC;

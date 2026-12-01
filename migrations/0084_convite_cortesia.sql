-- Convite de cortesia: link gerado pela administradora que libera N dias de teste, sem cobrar nada de quem receber.
-- Usa a mesma tabela dos codigos de oferta, com preco 0 (nao aparece oferta de pagamento para quem se cadastra por ele).
ALTER TABLE signup_offers DROP CONSTRAINT signup_offers_price_cents_check;
ALTER TABLE signup_offers ADD CONSTRAINT signup_offers_price_cents_check CHECK (price_cents BETWEEN 0 AND 100000);

-- Ao usar um convite de cortesia, o teste gratis passa a durar os dias do convite (a contar do cadastro).
CREATE OR REPLACE FUNCTION claim_offer(p_user uuid, p_code text)
RETURNS text LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, public AS $$
DECLARE o signup_offers%ROWTYPE; v_code text := lower(btrim(coalesce(p_code, '')));
BEGIN
  IF v_code = '' THEN RETURN ''; END IF;
  SELECT * INTO o FROM signup_offers WHERE code = v_code FOR UPDATE;
  IF NOT FOUND OR NOT o.active OR (o.expires_at IS NOT NULL AND o.expires_at < now()) THEN
    RETURN 'Código de teste inválido ou expirado.';
  END IF;
  IF EXISTS (SELECT 1 FROM offer_redemptions WHERE user_id = p_user) THEN RETURN ''; END IF;
  IF o.max_uses IS NOT NULL AND o.uses >= o.max_uses THEN
    RETURN 'Este código de teste já atingiu o limite de usos.';
  END IF;
  INSERT INTO offer_redemptions(user_id, code) VALUES (p_user, v_code);
  UPDATE signup_offers SET uses = uses + 1 WHERE code = v_code;
  IF o.price_cents = 0 THEN
    UPDATE subscriptions SET trial_ends_at = now() + make_interval(days => o.days), updated_at = now() WHERE user_id = p_user AND status = 'TRIAL';
  END IF;
  RETURN '';
END $$;

-- Convite de cortesia nao tem cobranca: nao mostra botao de pagamento na tela de Assinatura.
CREATE OR REPLACE FUNCTION my_offer(p_user uuid)
RETURNS TABLE(code text, label text, plan text, price_cents integer, days integer)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = pg_catalog, public AS $$
  SELECT o.code, o.label, o.plan, o.price_cents, o.days
  FROM offer_redemptions r JOIN signup_offers o ON o.code = r.code
  WHERE r.user_id = p_user AND r.paid_at IS NULL AND o.price_cents > 0;
$$;

-- A lista de ofertas de teste (pagas) nao mistura os convites de cortesia.
CREATE OR REPLACE FUNCTION admin_list_offers(p_actor uuid)
RETURNS TABLE(code text, label text, plan text, price_cents integer, days integer, max_uses integer, uses integer, expires_at timestamptz, active boolean, paid bigint)
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = pg_catalog, public AS $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM app_users WHERE id = p_actor AND is_admin) THEN RAISE EXCEPTION 'Acesso negado.'; END IF;
  RETURN QUERY SELECT o.code, o.label, o.plan, o.price_cents, o.days, o.max_uses, o.uses, o.expires_at, o.active,
    (SELECT count(*) FROM offer_redemptions r WHERE r.code = o.code AND r.paid_at IS NOT NULL)
    FROM signup_offers o WHERE o.price_cents > 0 ORDER BY o.created_at DESC;
END $$;

CREATE FUNCTION admin_create_invite(p_actor uuid, p_label text, p_days integer, p_uses integer) RETURNS text
LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, public AS $$
DECLARE v_code text;
BEGIN
  IF NOT EXISTS (SELECT 1 FROM app_users WHERE id = p_actor AND is_admin) THEN RAISE EXCEPTION 'Acesso negado.'; END IF;
  IF p_days < 1 OR p_days > 30 THEN RAISE EXCEPTION 'Informe de 1 a 30 dias.'; END IF;
  IF p_uses < 1 OR p_uses > 50 THEN RAISE EXCEPTION 'Informe de 1 a 50 usos.'; END IF;
  LOOP
    v_code := 'conv-' || substr(md5(random()::text || clock_timestamp()::text), 1, 6);
    EXIT WHEN NOT EXISTS (SELECT 1 FROM signup_offers WHERE code = v_code);
  END LOOP;
  INSERT INTO signup_offers(code, label, plan, price_cents, days, max_uses, expires_at, active)
    VALUES (v_code, left(COALESCE(p_label, ''), 60), 'ARRUMADA', 0, p_days, p_uses, now() + interval '30 days', true);
  INSERT INTO audit_log(actor_user_id, action, target_user_id, details)
    VALUES (p_actor, 'ADMIN_CREATE_INVITE', NULL, jsonb_build_object('code', v_code, 'days', p_days, 'uses', p_uses, 'label', left(COALESCE(p_label, ''), 60)));
  RETURN v_code;
END $$;
REVOKE ALL ON FUNCTION admin_create_invite(uuid,text,integer,integer) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION admin_create_invite(uuid,text,integer,integer) TO closet_app;

CREATE FUNCTION admin_list_invites(p_actor uuid)
RETURNS TABLE(code text, label text, days integer, max_uses integer, uses integer, expires_at timestamptz, active boolean, created_at timestamptz, used_by text)
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = pg_catalog, public AS $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM app_users WHERE id = p_actor AND is_admin) THEN RAISE EXCEPTION 'Acesso negado.'; END IF;
  RETURN QUERY SELECT o.code, o.label, o.days, o.max_uses, o.uses, o.expires_at, o.active, o.created_at,
    COALESCE((SELECT string_agg(COALESCE(NULLIF(p.display_name, ''), u.email), ', ') FROM offer_redemptions r JOIN app_users u ON u.id = r.user_id LEFT JOIN profiles p ON p.user_id = r.user_id WHERE r.code = o.code), '')::text
    FROM signup_offers o WHERE o.price_cents = 0 ORDER BY o.created_at DESC LIMIT 60;
END $$;
REVOKE ALL ON FUNCTION admin_list_invites(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION admin_list_invites(uuid) TO closet_app;

CREATE FUNCTION admin_set_invite_active(p_actor uuid, p_code text, p_active boolean) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, public AS $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM app_users WHERE id = p_actor AND is_admin) THEN RAISE EXCEPTION 'Acesso negado.'; END IF;
  UPDATE signup_offers SET active = p_active WHERE code = lower(btrim(p_code)) AND price_cents = 0;
  INSERT INTO audit_log(actor_user_id, action, target_user_id, details) VALUES (p_actor, 'ADMIN_SET_INVITE', NULL, jsonb_build_object('code', lower(btrim(p_code)), 'active', p_active));
END $$;
REVOKE ALL ON FUNCTION admin_set_invite_active(uuid,text,boolean) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION admin_set_invite_active(uuid,text,boolean) TO closet_app;

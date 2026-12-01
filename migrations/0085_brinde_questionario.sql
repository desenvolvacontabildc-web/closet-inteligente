-- Colorimetria de agradecimento para quem responde o questionario de feedback (uma vez por usuaria). Campanha ligada por padrao; a administradora liga e desliga no painel.
CREATE OR REPLACE FUNCTION admin_set_flag(p_actor uuid, p_key text, p_value text) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, public AS $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM app_users a WHERE a.id = p_actor AND a.is_admin) THEN RAISE EXCEPTION 'Acesso negado.'; END IF;
  IF p_key NOT IN ('images_paused', 'card_gift_colorimetria', 'feedback_gift_colorimetria') OR p_value NOT IN ('0','1') THEN RAISE EXCEPTION 'Chave inválida.'; END IF;
  INSERT INTO app_settings(key, value, updated_at) VALUES (p_key, p_value, now())
    ON CONFLICT (key) DO UPDATE SET value = excluded.value, updated_at = now();
  INSERT INTO audit_log(actor_user_id, action, target_user_id, details) VALUES (p_actor, 'ADMIN_SET_FLAG', NULL, jsonb_build_object('key', p_key, 'value', p_value));
END $$;

INSERT INTO app_settings(key, value, updated_at) VALUES ('feedback_gift_colorimetria', '1', now()) ON CONFLICT (key) DO NOTHING;

-- Devolve true se a Colorimetria foi liberada agora (false se a campanha esta desligada ou se a usuaria ja tinha).
CREATE FUNCTION feedback_gift(p_user uuid) RETURNS boolean
LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, public AS $$
BEGIN
  IF app_flag('feedback_gift_colorimetria') <> '1' THEN RETURN false; END IF;
  INSERT INTO user_modules(user_id, module, status, origin) VALUES (p_user, 'COLORIMETRIA', 'LIBERADA', 'CAMPANHA') ON CONFLICT (user_id, module) DO NOTHING;
  IF NOT FOUND THEN RETURN false; END IF;
  INSERT INTO audit_log(actor_user_id, action, target_user_id, details)
    VALUES (p_user, 'GRANT_MODULE', p_user, jsonb_build_object('module', 'COLORIMETRIA', 'origin', 'CAMPANHA', 'motivo', 'respondeu o questionario'));
  RETURN true;
END $$;
REVOKE ALL ON FUNCTION feedback_gift(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION feedback_gift(uuid) TO closet_app;

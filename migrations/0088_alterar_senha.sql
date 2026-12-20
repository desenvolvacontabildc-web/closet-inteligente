-- Troca da própria senha (Perfil). A conferência da senha atual é feita no servidor; aqui só grava o novo hash
-- e encerra as outras sessões da conta (a sessão atual continua aberta).
CREATE FUNCTION change_my_password(p_user uuid, p_new_hash text) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, public AS $$
DECLARE v_root uuid;
BEGIN
  v_root := closet_family_root(p_user);
  UPDATE app_users SET password_hash = p_new_hash WHERE id = v_root AND parent_user_id IS NULL;
  IF NOT FOUND THEN RAISE EXCEPTION 'Conta não encontrada.'; END IF;
  DELETE FROM auth_sessions WHERE user_id = v_root AND token_hash <> COALESCE(current_setting('app.session_hash', true), '');
  INSERT INTO audit_log(actor_user_id, action, target_user_id) VALUES (v_root, 'CHANGE_PASSWORD', v_root);
END $$;
REVOKE ALL ON FUNCTION change_my_password(uuid,text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION change_my_password(uuid,text) TO closet_app;

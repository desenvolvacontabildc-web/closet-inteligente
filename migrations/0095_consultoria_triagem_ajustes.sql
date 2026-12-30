-- Consultoria, depois da entrega:
--   * triagem do guarda-roupa: a cliente registra o que fez com cada peca (ajustou, vai doar, vai vender, mantem);
--   * uma rodada de ajustes: ela pede ate 15 dias depois da entrega e a profissional responde (podendo trocar as pecas de um look).

ALTER TABLE consultorias ADD COLUMN decisoes jsonb NOT NULL DEFAULT '{}'::jsonb;
ALTER TABLE consultorias ADD COLUMN ajuste jsonb;

-- ---------------------------------------------------------------- cliente
CREATE FUNCTION my_consultoria_pos_entrega(p_user uuid)
RETURNS TABLE(decisoes jsonb, ajuste jsonb, ajuste_ate timestamptz)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = pg_catalog, public AS $$
  SELECT c.decisoes, c.ajuste, c.delivered_at + interval '15 days' FROM consultorias c WHERE c.user_id = p_user AND c.status = 'ENTREGUE';
$$;

-- So aceita peca que esta na triagem entregue. Decisao vazia = desfazer.
CREATE FUNCTION consultoria_decidir(p_user uuid, p_item uuid, p_decisao text) RETURNS boolean
LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, public AS $$
BEGIN
  IF p_decisao NOT IN ('AJUSTADO','DOAR','VENDER','MANTER','') THEN RETURN false; END IF;
  UPDATE consultorias c
     SET decisoes = CASE WHEN p_decisao = '' THEN c.decisoes - p_item::text ELSE c.decisoes || jsonb_build_object(p_item::text, p_decisao) END,
         updated_at = now()
   WHERE c.user_id = p_user AND c.status = 'ENTREGUE'
     AND c.result -> 'triagem' @> jsonb_build_array(jsonb_build_object('id', p_item::text));
  RETURN FOUND;
END $$;

CREATE FUNCTION consultoria_pedir_ajuste(p_user uuid, p_ajuste jsonb) RETURNS boolean
LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, public AS $$
BEGIN
  UPDATE consultorias SET ajuste = p_ajuste || jsonb_build_object('pedido_em', now()), updated_at = now()
   WHERE user_id = p_user AND status = 'ENTREGUE' AND ajuste IS NULL AND delivered_at > now() - interval '15 days';
  IF NOT FOUND THEN RETURN false; END IF;
  PERFORM notify_admin('CONSULTORIA', p_user, 'Pedido de ajuste na consultoria', who_is(p_user) || ' pediu um ajuste. O prazo para responder é de 3 dias úteis.');
  RETURN true;
END $$;

-- ---------------------------------------------------------------- profissional (administradora)
CREATE FUNCTION admin_consultoria_pos_entrega(p_actor uuid, p_id uuid)
RETURNS TABLE(decisoes jsonb, ajuste jsonb)
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = pg_catalog, public AS $$
BEGIN
  PERFORM assert_admin(p_actor);
  RETURN QUERY SELECT c.decisoes, c.ajuste FROM consultorias c WHERE c.id = p_id;
END $$;

CREATE FUNCTION admin_ajustes_pendentes(p_actor uuid)
RETURNS TABLE(id uuid)
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = pg_catalog, public AS $$
BEGIN
  PERFORM assert_admin(p_actor);
  RETURN QUERY SELECT c.id FROM consultorias c WHERE c.ajuste IS NOT NULL AND c.ajuste ->> 'respondido_em' IS NULL;
END $$;

CREATE FUNCTION admin_responder_ajuste(p_actor uuid, p_id uuid, p_resposta text, p_look integer, p_pecas jsonb) RETURNS uuid
LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, public AS $$
DECLARE v consultorias%ROWTYPE; v_antes jsonb; v_extra jsonb;
BEGIN
  PERFORM assert_admin(p_actor);
  SELECT * INTO v FROM consultorias c WHERE c.id = p_id FOR UPDATE;
  IF NOT FOUND OR v.status <> 'ENTREGUE' OR v.ajuste IS NULL OR v.ajuste ->> 'respondido_em' IS NOT NULL THEN
    RAISE EXCEPTION 'Não há pedido de ajuste para responder.';
  END IF;
  v_extra := jsonb_build_object('resposta', p_resposta, 'respondido_em', now());
  IF p_look IS NOT NULL AND jsonb_array_length(COALESCE(p_pecas, '[]'::jsonb)) > 0 THEN
    v_antes := v.result #> ARRAY['looks', p_look::text, 'pecas'];
    IF v_antes IS NOT NULL AND NOT (v_antes @> p_pecas AND p_pecas @> v_antes) THEN
      v.result := jsonb_set(v.result, ARRAY['looks', p_look::text, 'pecas'], p_pecas);
      v_extra := v_extra || jsonb_build_object('antes', v_antes, 'look', p_look);
    END IF;
  END IF;
  UPDATE consultorias c SET result = v.result, ajuste = v.ajuste || v_extra, updated_at = now() WHERE c.id = p_id;
  INSERT INTO audit_log(actor_user_id, action, target_user_id, details) VALUES (p_actor, 'ADMIN_ANSWER_CONSULTORIA', v.user_id, '{}'::jsonb);
  RETURN v.user_id;
END $$;

-- Peca doada ou vendida depois da entrega continua aparecendo para a profissional, para nao sumir do dossie ao salvar.
CREATE OR REPLACE FUNCTION admin_consultoria_items(p_actor uuid, p_id uuid)
RETURNS TABLE(id uuid, name text, category text, color text, photo_id uuid)
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = pg_catalog, public AS $$
BEGIN
  PERFORM assert_admin(p_actor);
  RETURN QUERY SELECT i.id, i.name::text, i.category::text, i.color::text,
      (SELECT ph.id FROM closet_item_photos ph WHERE ph.item_id = i.id ORDER BY ph.created_at DESC LIMIT 1)
    FROM closet_items i JOIN consultorias c ON c.user_id = i.user_id
    WHERE c.id = p_id AND (i.status = 'ACTIVE' OR position(i.id::text IN COALESCE(c.result, c.draft, '{}'::jsonb)::text) > 0)
    ORDER BY i.category, i.name;
END $$;

REVOKE ALL ON FUNCTION my_consultoria_pos_entrega(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION my_consultoria_pos_entrega(uuid) TO closet_app;
REVOKE ALL ON FUNCTION consultoria_decidir(uuid,uuid,text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION consultoria_decidir(uuid,uuid,text) TO closet_app;
REVOKE ALL ON FUNCTION consultoria_pedir_ajuste(uuid,jsonb) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION consultoria_pedir_ajuste(uuid,jsonb) TO closet_app;
REVOKE ALL ON FUNCTION admin_consultoria_pos_entrega(uuid,uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION admin_consultoria_pos_entrega(uuid,uuid) TO closet_app;
REVOKE ALL ON FUNCTION admin_ajustes_pendentes(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION admin_ajustes_pendentes(uuid) TO closet_app;
REVOKE ALL ON FUNCTION admin_responder_ajuste(uuid,uuid,text,integer,jsonb) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION admin_responder_ajuste(uuid,uuid,text,integer,jsonb) TO closet_app;

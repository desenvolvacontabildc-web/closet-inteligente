-- Leitura somente leitura para a Central de Sistemas da Desenvolva acompanhar quem paga o Closet (quem deve, quanto e ate quando).
-- NAO altera assinatura, cobranca nem pagamento: so le. Sem e-mail, telefone, CPF, fotos ou qualquer dado da conta alem do nome de exibicao.
-- Sem parametro de "quem pede": quem chama e a rota /api/central/assinaturas, que so responde com o token da Central (CENTRAL_READ_TOKEN).

CREATE FUNCTION central_read_subscriptions()
RETURNS TABLE(ref text, nome text, plano text, valor_cents integer, forma_pagamento text, proxima_renovacao timestamptz,
              situacao text, vence_em timestamptz, cancela_no_fim boolean, cortesia boolean, closet_extra boolean)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = pg_catalog, public AS $$
  SELECT left(u.id::text, 8),
         COALESCE(NULLIF(p.display_name, ''), 'Sem nome'),
         COALESCE(s.plan, 'ARRUMADA'),
         GREATEST(COALESCE(s.monthly_fee_cents, 0) - COALESCE(s.discount_cents, 0), 0),
         s.payment_method,
         s.current_period_end,
         effective_status(u.id),
         COALESCE(s.overdue_since, CASE WHEN s.payment_method = 'PIX' THEN s.current_period_end END),
         COALESCE(s.cancel_at_period_end, false),
         u.is_admin OR (u.parent_user_id IS NOT NULL),
         u.parent_user_id IS NOT NULL
  FROM app_users u
  JOIN subscriptions s ON s.user_id = u.id
  LEFT JOIN profiles p ON p.user_id = u.id
  ORDER BY u.created_at;
$$;
REVOKE ALL ON FUNCTION central_read_subscriptions() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION central_read_subscriptions() TO closet_app;

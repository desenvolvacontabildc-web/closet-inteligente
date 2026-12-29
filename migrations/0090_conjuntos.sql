-- Conjuntos: pecas com o mesmo set_id formam um conjunto (ex.: blusa + calca). Cada uma continua sendo uma peca
-- propria, que pode ser usada sozinha. Sem tabela nova: a RLS e as permissoes de closet_items ja valem.
ALTER TABLE closet_items ADD COLUMN set_id uuid;
CREATE INDEX closet_items_set_idx ON closet_items (user_id, set_id) WHERE set_id IS NOT NULL;

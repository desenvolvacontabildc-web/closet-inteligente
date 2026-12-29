-- Pele de cada usuária, usada na etapa Maquiagem (preparo e corretivo colorido).
-- Fica em coluna própria, e não em profiles.answers, porque answers é copiado para os closets da família
-- (migration 0077) e a pele de uma pessoa não pode ser herdada por outra.
ALTER TABLE profiles ADD COLUMN skin_profile jsonb;

-- Anamnese da pele (saúde e produtos que a usuária tem). Coluna própria pelo mesmo motivo de skin_profile:
-- não pode ser copiada para os closets da família.
ALTER TABLE profiles ADD COLUMN skin_anamnese jsonb;

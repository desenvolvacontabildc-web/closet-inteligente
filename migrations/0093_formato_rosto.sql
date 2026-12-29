-- Formato do rosto, escolhido uma vez, para as marcacoes de contorno, blush e iluminador.
ALTER TABLE profiles ADD COLUMN face_shape text CHECK (face_shape IN ('oval','redondo','quadrado','coracao','alongado','diamante'));

CREATE TABLE IF NOT EXISTS password_resets (
  id_reset     SERIAL PRIMARY KEY,
  id_usuario   INTEGER NOT NULL REFERENCES usuario(id_usuario) ON DELETE CASCADE,
  token_hash   VARCHAR(64) NOT NULL UNIQUE,
  expira_en    TIMESTAMP NOT NULL,
  usado_en     TIMESTAMP,
  creado_en    TIMESTAMP NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_password_resets_usuario ON password_resets(id_usuario);

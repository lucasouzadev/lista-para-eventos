CREATE TABLE IF NOT EXISTS lists (
  id text PRIMARY KEY,
  group_id text NOT NULL,
  title text NOT NULL,
  description text NOT NULL DEFAULT '',
  max_items int CHECK (max_items BETWEEN 1 AND 300),
  kind text NOT NULL DEFAULT 'items' CHECK (kind IN ('items', 'names')),
  owner_hash text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  list_id text NOT NULL REFERENCES lists(id) ON DELETE CASCADE,
  person text NOT NULL,
  name text NOT NULL,
  item_key text NOT NULL,
  author_hash text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS items_list_idx ON items (list_id, created_at);
CREATE INDEX IF NOT EXISTS lists_group_idx ON lists (group_id, created_at);
-- Bancos criados antes do endereço ganham a coluna aqui.
ALTER TABLE lists ADD COLUMN IF NOT EXISTS address text NOT NULL DEFAULT '';
ALTER TABLE items ADD COLUMN IF NOT EXISTS link text NOT NULL DEFAULT '';
-- Capa do cabeçalho: uma imagem pequena (reduzida no aparelho) por lista.
CREATE TABLE IF NOT EXISTS covers (
  list_id text PRIMARY KEY REFERENCES lists(id) ON DELETE CASCADE,
  data bytea NOT NULL,
  updated_at timestamptz NOT NULL DEFAULT now()
);

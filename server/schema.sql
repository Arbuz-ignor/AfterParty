CREATE TABLE IF NOT EXISTS ingredients (
  id serial PRIMARY KEY,
  name varchar(100) NOT NULL,
  description text NOT NULL DEFAULT ''
);
CREATE TABLE IF NOT EXISTS glasses (
  id serial PRIMARY KEY,
  name varchar(100) NOT NULL,
  description text NOT NULL DEFAULT ''
);
CREATE TABLE IF NOT EXISTS cocktails (
  id serial PRIMARY KEY,
  name varchar(100) NOT NULL,
  original varchar(100) NOT NULL DEFAULT '',
  instructions text NOT NULL,
  alcoholic boolean NOT NULL,
  glass_id integer NOT NULL REFERENCES glasses(id),
  photo text NOT NULL DEFAULT '',
  country varchar(100) NOT NULL DEFAULT '',
  year integer,
  source_id integer UNIQUE,
  wiki text NOT NULL DEFAULT '',
  article text NOT NULL DEFAULT ''
);
CREATE TABLE IF NOT EXISTS recipe_items (
  cocktail_id integer REFERENCES cocktails(id) ON DELETE CASCADE,
  ingredient_id integer REFERENCES ingredients(id),
  measure varchar(80) NOT NULL,
  position integer NOT NULL,
  PRIMARY KEY (cocktail_id, ingredient_id)
);
CREATE TABLE IF NOT EXISTS imports (name text PRIMARY KEY);

ALTER TABLE cocktails ADD COLUMN IF NOT EXISTS summary text;
ALTER TABLE cocktails ADD COLUMN IF NOT EXISTS history text;

CREATE OR REPLACE FUNCTION catalog_key(label text) RETURNS text
LANGUAGE sql IMMUTABLE STRICT AS $$
  SELECT lower(translate(btrim(label),
    'АБВГДЕЁЖЗИЙКЛМНОПРСТУФХЦЧШЩЪЫЬЭЮЯ',
    'абвгдеёжзийклмнопрстуфхцчшщъыьэюя'))
$$;

ALTER TABLE cocktails ADD COLUMN IF NOT EXISTS version integer NOT NULL DEFAULT 1;
ALTER TABLE ingredients ADD COLUMN IF NOT EXISTS version integer NOT NULL DEFAULT 1;
ALTER TABLE glasses ADD COLUMN IF NOT EXISTS version integer NOT NULL DEFAULT 1;
CREATE UNIQUE INDEX IF NOT EXISTS cocktails_key ON cocktails(catalog_key(name));
CREATE UNIQUE INDEX IF NOT EXISTS ingredients_key ON ingredients(catalog_key(name));
CREATE UNIQUE INDEX IF NOT EXISTS glasses_key ON glasses(catalog_key(name));

ALTER TABLE cocktails ADD COLUMN IF NOT EXISTS photo_credit text NOT NULL DEFAULT '';
ALTER TABLE cocktails ADD COLUMN IF NOT EXISTS photo_source text NOT NULL DEFAULT '';

import { transaction } from "./database.mjs"

async function drinks(db, id, compact = false) {
  const details = compact
    ? ""
    : `
    c.version, COALESCE(c.history,'') AS history, c.instructions, c.country, c.year, c.article, c.wiki,
    c.source_id AS "sourceId", c.photo_credit AS "credit", c.photo_source AS "imageSource", g.name AS glass,`
  const result = await db.query(
    `
    SELECT c.id, c.name, c.summary, c.original, c.photo, c.alcoholic,
      c.glass_id AS "glassId", ${details}
      json_agg(json_build_object(
        'ingredientId', i.id, 'name', i.name, 'measure', r.measure
      ) ORDER BY r.position) AS items
    FROM cocktails c
    JOIN glasses g ON g.id=c.glass_id
    JOIN recipe_items r ON r.cocktail_id=c.id
    JOIN ingredients i ON i.id=r.ingredient_id
    WHERE ($1::int IS NULL OR c.id=$1)
    GROUP BY c.id, g.name ORDER BY c.id`,
    [id],
  )
  return result.rows
}

export async function catalog(db) {
  const [recipes, ingredients, glasses] = await Promise.all([
    drinks(db, null, true),
    db.query("SELECT id, name FROM ingredients ORDER BY id"),
    db.query("SELECT id, name FROM glasses ORDER BY id"),
  ])
  return { drinks: recipes, ingredients: ingredients.rows, glasses: glasses.rows }
}

export async function glassDirectory(db) {
  const result = await db.query(`
    SELECT g.id, g.name, g.description,
      (SELECT c.photo FROM cocktails c WHERE c.glass_id=g.id AND c.photo<>''
       ORDER BY c.id LIMIT 1) AS photo
    FROM glasses g ORDER BY g.id`)
  return result.rows
}

export async function read(db, table, id = null) {
  const rows =
    table === "cocktails"
      ? await drinks(db, id)
      : (
          await db.query(
            `SELECT id, version, name, description FROM ${table}
       WHERE ($1::int IS NULL OR id=$1) ORDER BY id`,
            [id],
          )
        ).rows
  return id === null ? rows : rows[0]
}

export async function writeCocktail(db, data, id = null, source = {}) {
  const values = [
    data.name,
    data.original,
    data.photo,
    data.instructions,
    data.alcoholic,
    data.glassId,
    data.country,
    data.year,
    data.summary,
    id ? data.history : source.article && !data.history ? null : data.history || "",
  ]
  const result = id
    ? await db.query(
        `UPDATE cocktails
         SET version=version+1, name=$1, original=$2, photo=$3,
             photo_credit=CASE WHEN photo=$3 THEN photo_credit ELSE '' END,
             photo_source=CASE WHEN photo=$3 THEN photo_source ELSE '' END, instructions=$4, alcoholic=$5,
             glass_id=$6, country=$7, year=$8, summary=COALESCE($9,summary),
             history=COALESCE($10,history,'')
         WHERE id=$11 AND version=$12
         RETURNING id`,
        [...values, id, data.version],
      )
    : await db.query(
        `INSERT INTO cocktails(name,original,photo,instructions,alcoholic,glass_id,country,year,summary,history,source_id,wiki,article,photo_credit,photo_source)
 VALUES($1,$2,$3,$4,$5,$6,$7,$8,COALESCE($9,''),$10,$11,$12,$13,$14,$15) RETURNING id`,
        [
          ...values,
          source.id,
          source.wiki || "",
          source.article || "",
          source.credit || "",
          source.imageSource || "",
        ],
      )
  const savedId = result.rows[0]?.id
  if (!savedId) return
  if (id) await db.query("DELETE FROM recipe_items WHERE cocktail_id=$1", [id])
  for (const [position, item] of data.items.entries()) {
    await db.query(
      "INSERT INTO recipe_items(cocktail_id,ingredient_id,measure,position) VALUES($1,$2,$3,$4)",
      [savedId, item.ingredientId, item.measure, position],
    )
  }
  return read(db, "cocktails", savedId)
}

export async function save(pool, table, data, id) {
  if (table === "cocktails") return transaction(pool, (db) => writeCocktail(db, data, id))
  const result = id
    ? await pool.query(
        `UPDATE ${table} SET name=$1,description=$2,version=version+1 WHERE id=$3 AND version=$4 RETURNING *`,
        [data.name, data.description, id, data.version],
      )
    : await pool.query(`INSERT INTO ${table}(name,description) VALUES($1,$2) RETURNING *`, [
        data.name,
        data.description,
      ])
  return result.rows[0]
}

export async function remove(pool, table, id, version) {
  const result = await pool.query(`DELETE FROM ${table} WHERE id=$1 AND version=$2 RETURNING id`, [
    id,
    version,
  ])
  return result.rows[0]
}

export async function exists(pool, table, id) {
  const result = await pool.query(`SELECT 1 FROM ${table} WHERE id=$1`, [id])
  return result.rowCount > 0
}

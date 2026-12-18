import { transaction } from "./database.mjs"
import { writeCocktail } from "./records.mjs"
import { cocktail, imported } from "./validation.mjs"
import { collect, fetchDrinks } from "../scripts/collect.mjs"
import { imageInfo } from "../scripts/sources.mjs"

const goal = 100

async function ensureReference(db, table, name) {
  const existing = await db.query(
    `SELECT id FROM ${table} WHERE catalog_key(name)=catalog_key($1)`,
    [name],
  )
  if (existing.rowCount) return existing.rows[0].id
  const created = await db.query(`INSERT INTO ${table}(name) VALUES($1) RETURNING id`, [name])
  return created.rows[0].id
}

async function migratePhotos(pool, rows) {
  for (const row of rows) {
    const image = imageInfo(row)
    if (!image) continue
    await pool.query(
      `UPDATE cocktails SET photo=$1, photo_credit=$2, photo_source=$3, version=version+1
       WHERE source_id=$4 AND photo=$5`,
      [
        image.photo,
        image.credit,
        image.imageSource,
        row.idDrink,
        "/drinks/" + row.idDrink + ".jpg",
      ],
    )
  }
}

async function restorePhotos(pool) {
  const old = await pool.query(
    "SELECT source_id FROM cocktails WHERE source_id IS NOT NULL AND photo='/drinks/'||source_id||'.jpg'",
  )
  if (!old.rowCount) return
  const signal = AbortSignal.timeout(60000)
  console.log("Обновляю ссылки на фотографии прежней версии…")
  const ids = new Set(old.rows.map((row) => row.source_id))
  const drinks = await fetchDrinks(ids, ids.size, signal)
  await migratePhotos(pool, drinks.values())
  if (drinks.size < ids.size)
    console.warn("Не все фотографии доступны. Повторю при следующем запуске.")
}

export async function seed(pool, download = collect) {
  await restorePhotos(pool)
  const previous = await pool.query("SELECT name FROM imports WHERE name ~ '^tcdb-[0-9]+$'")
  const seen = new Set(previous.rows.map((r) => Number(r.name.slice(5))))
  if (seen.size >= goal) return seen.size
  const entries = await download(goal - seen.size, seen)

  return transaction(pool, async (db) => {
    let count = seen.size
    for (const entry of entries) {
      if (count >= goal) break
      const parsed = imported.safeParse(entry)
      if (!parsed.success) continue
      const { glass, items: ingredients, ...fields } = parsed.data
      const collision = await db.query(
        "SELECT id FROM cocktails WHERE catalog_key(name)=catalog_key($1) OR source_id=$2 OR wiki=$3",
        [fields.name, entry.id, entry.wiki],
      )
      if (collision.rowCount) continue
      const claimed = await db.query(
        "INSERT INTO imports(name) VALUES($1) ON CONFLICT DO NOTHING RETURNING name",
        ["tcdb-" + entry.id],
      )
      if (!claimed.rowCount) continue
      const glassId = await ensureReference(db, "glasses", glass)
      const items = []
      for (const item of ingredients) {
        const ingredientId = await ensureReference(db, "ingredients", item.name)
        items.push({ ingredientId, measure: item.measure })
      }
      const data = cocktail.parse({ ...fields, glassId, items })
      await writeCocktail(db, data, null, entry)
      count++
    }
    return count
  })
}

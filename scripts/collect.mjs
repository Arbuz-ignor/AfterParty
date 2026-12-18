import { setTimeout as wait } from "node:timers/promises"
import { loadOrigins, lookup, normalize, searchLetter } from "./sources.mjs"
import { storyFor } from "./stories.mjs"

async function processQueue(list, run, signal) {
  const queue = [...list]
  let errors = 0
  async function worker() {
    while (queue.length && !signal.aborted && errors < 4) {
      const item = queue.shift()
      try {
        await run(item)
      } catch (error) {
        if (!errors) console.warn("Ошибка внешнего API:", error.message)
        errors++
        if (error.message.includes("429")) queue.length = 0
      }
    }
  }
  await Promise.all([worker(), worker()])
  return errors === 0
}

export async function fetchDrinks(ids, needed, signal) {
  const matches = new Map()
  function add(drink) {
    const id = Number(drink?.idDrink)
    if (ids.has(id)) matches.set(id, drink)
  }
  if (ids.size > 26) {
    const completed = await processQueue(
      "abcdefghijklmnopqrstuvwxyz",
      async (letter) => {
        const drinks = await searchLetter(letter, signal)
        for (const drink of drinks) add(drink)
      },
      signal,
    )
    if (!completed) return matches
  }
  if (matches.size < needed) {
    const missing = [...ids].filter((id) => !matches.has(id))
    await processQueue(
      missing,
      async (id) => {
        if (matches.size < needed) add(await lookup(id, signal))
      },
      signal,
    )
  }
  return matches
}

export async function collect(needed, seen) {
  const signal = AbortSignal.timeout(60000)
  console.log("Получаю связи из Wikidata…")
  const origins = (await loadOrigins(signal)).filter((row) => !seen.has(row.id))
  console.log("Загружаю рецепты из TheCocktailDB…")
  const ids = new Set(origins.map((row) => row.id))
  const matches = await fetchDrinks(ids, needed, signal)
  if (!matches.size) throw Error("Нет доступных рецептов в обоих источниках")
  const names = new Set()
  const items = new Set()
  const selected = []
  for (const origin of origins) {
    const drink = matches.get(origin.id)
    if (!drink) continue
    const row = normalize(drink, origin)
    if (!row) continue
    const key = row.name.toLowerCase()
    if (names.has(key) || items.has(row.wiki)) continue
    names.add(key)
    items.add(row.wiki)
    selected.push(row)
    if (selected.length === needed) break
  }
  if (!selected.length) throw Error("Нет полных рецептов для импорта")
  console.log("Найдено рецептов:", selected.length)
  return selected
}

export async function addStories(pool, signal) {
  const { rows } = await pool.query(
    "SELECT id,article,summary FROM cocktails WHERE article<>'' AND history IS NULL AND version=1 ORDER BY id",
  )
  if (!rows.length) return
  console.log("Загружаю дополнительные тексты Википедии в фоне:", rows.length)
  for (const row of rows) {
    if (signal.aborted) return
    try {
      await storyFor(row, signal)
    } catch (error) {
      if (!error.message.includes("429")) throw error
      console.warn("Википедия попросила паузу. Продолжу через минуту.")
      await wait(65000, undefined, { signal })
      await storyFor(row, signal)
    }
    if (signal.aborted) return
    await pool.query(
      `UPDATE cocktails SET summary=$1,history=$2,
       version=version+CASE WHEN summary IS DISTINCT FROM $1 OR $2<>'' THEN 1 ELSE 0 END
       WHERE id=$3 AND version=1 AND history IS NULL`,
      [row.summary || "", row.history || "", row.id],
    )
    await wait(1100, undefined, { signal })
  }
  console.log("Загрузка дополнительных текстов завершена.")
}

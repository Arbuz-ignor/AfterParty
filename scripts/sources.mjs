import { setTimeout as wait } from "node:timers/promises"

const query = `
  SELECT ?id ?item ?itemLabel ?countryLabel ?year ?article ?description WHERE {
    ?item wdt:P9056 ?id.
    OPTIONAL { ?item wdt:P495 ?country }
    OPTIONAL { ?item wdt:P571 ?year }
    OPTIONAL { ?article schema:about ?item ; schema:isPartOf <https://ru.wikipedia.org/> . }
    OPTIONAL { ?item schema:description ?description FILTER(LANG(?description)="ru") }
    SERVICE wikibase:label { bd:serviceParam wikibase:language "ru,en". }
  }
`
  .trim()
  .replace(/\s+/g, " ")

export async function fetchJson(url, signal) {
  for (let attempt = 0; ; attempt++) {
    const timeout = AbortSignal.timeout(url.hostname === "query.wikidata.org" ? 30000 : 10000)
    try {
      const response = await fetch(url, {
        headers: { "User-Agent": "AfterPartyStudent/1.0 (educational cocktail catalog)" },
        signal: signal ? AbortSignal.any([timeout, signal]) : timeout,
      })
      if (response.ok) return await response.json()
      await response.body?.cancel()
      if (response.status === 429) throw Error(url.hostname + " ограничил частоту запросов (429)")
      throw Error(url.hostname + " HTTP " + response.status)
    } catch (error) {
      if (attempt || signal?.aborted || /429|HTTP 4/.test(error.message)) throw error
      await wait(600, undefined, { signal })
    }
  }
}

export async function loadOrigins(signal) {
  const url = new URL("https://query.wikidata.org/sparql")
  url.search = new URLSearchParams({ query, format: "json" })
  const rows = (await fetchJson(url, signal)).results.bindings
  const byId = new Map()
  for (const row of rows) {
    const id = Number(row.id.value)
    const qid = row.item.value.split("/").pop()
    if (!Number.isSafeInteger(id) || id < 1 || id > 2147483647 || !/^Q\d+$/.test(qid)) continue
    const year = Number(row.year?.value.slice(0, 4))
    const article = row.article?.value || ""
    const origin = byId.get(id) || {
      id,
      wiki: "https://www.wikidata.org/wiki/" + qid,
      article: article.startsWith("https://ru.wikipedia.org/wiki/") ? article : "",
      label: row.itemLabel?.["xml:lang"] === "ru" ? row.itemLabel.value : "",
      country: row.countryLabel?.value || "",
      year: year > 0 && year <= new Date().getFullYear() ? year : null,
      summary: row.description?.value || "",
    }
    if (origin.country !== (row.countryLabel?.value || "")) origin.country = ""
    byId.set(id, origin)
  }
  if (!byId.size) throw Error("Wikidata не вернула связей P9056")
  return [...byId.values()].sort((a, b) => a.id - b.id)
}

export async function lookup(id, signal) {
  const url = new URL("https://www.thecocktaildb.com/api/json/v1/1/lookup.php")
  url.searchParams.set("i", id)
  const drink = (await fetchJson(url, signal)).drinks?.[0]
  if (Number(drink?.idDrink) !== id) return null
  return drink
}

export function imageInfo(drink) {
  const photo = drink.strDrinkThumb?.trim()
  if (!photo || !/^https:\/\/www\.thecocktaildb\.com\/images\//i.test(photo)) return null
  const link = drink.strImageSource || ""
  return {
    photo,
    credit: drink.strImageAttribution?.trim() || "",
    imageSource: link.startsWith("https://") ? link : "",
  }
}

function title(text) {
  return text.charAt(0).toUpperCase() + text.slice(1)
}

export function normalize(drink, origin) {
  const original = drink.strDrink?.trim()
  const instructions = (drink.strInstructionsRU || drink.strInstructions)?.trim()
  const glass = drink.strGlass?.trim()
  const image = imageInfo(drink)
  if (Number(drink.idDrink) !== origin.id || !original || !glass || !instructions || !image)
    return null
  const items = []
  for (let n = 1; n <= 15; n++) {
    const name = drink["strIngredient" + n]?.trim()
    if (!name) continue
    const measure = drink["strMeasure" + n]?.trim() || "Не указано"
    const found = items.find((row) => row.name.toLowerCase() === name.toLowerCase())
    if (found) found.measure += ", " + measure
    else items.push({ name, measure })
  }
  if (!items.length) return null
  const label = origin.label?.replace(/\s*\(коктейль\)$/i, "").trim()
  return {
    ...origin,
    ...image,
    original,
    name: title(label || original),
    glass,
    items,
    instructions,
    alcoholic: drink.strAlcoholic !== "Non alcoholic",
    summary: title(origin.summary || ""),
    history: "",
  }
}

export async function searchLetter(letter, signal) {
  const url = new URL("https://www.thecocktaildb.com/api/json/v1/1/search.php")
  url.searchParams.set("f", letter)
  const data = await fetchJson(url, signal)
  return Array.isArray(data.drinks) ? data.drinks : []
}

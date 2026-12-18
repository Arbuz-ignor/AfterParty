import test from "node:test"
import assert from "node:assert/strict"
import { matchRecipes, paginate } from "../lib/catalog.mjs"
import { collect, fetchDrinks } from "../scripts/collect.mjs"

test("Импорт учитывает пересечение по ID и отбрасывает дубли ссылок и неполные записи", async (t) => {
  const calls = []
  t.mock.method(globalThis, "fetch", async (url) => {
    calls.push(url.hostname)
    if (url.hostname === "query.wikidata.org") {
      assert.match(url.searchParams.get("query"), /P9056/)
      const bindings = Array.from({ length: 105 }, (_, index) => ({
        id: { value: String(index + 1) },
        item: { value: "http://www.wikidata.org/entity/Q" + (index || 1) },
        itemLabel: { value: "Запись " + index, "xml:lang": "ru" },
      }))
      return Response.json({ results: { bindings } })
    }
    assert.equal(url.hostname, "www.thecocktaildb.com")
    const first = url.searchParams.get("f") === "a"
    const drinks = first
      ? Array.from({ length: 106 }, (_, index) => ({
          idDrink: String(index + 1),
          strDrink: "Item " + index,
          strGlass: "Glass",
          strDrinkThumb: "https://www.thecocktaildb.com/images/" + index + ".jpg",
          strIngredient1: "A",
          strInstructions: index === 2 ? null : "Test",
        }))
      : null
    return Response.json({ drinks })
  })
  const result = await collect(100, new Set([5]))
  assert.equal(result.length, 100)
  assert.equal(new Set(result.map((row) => row.wiki)).size, 100)
  assert.ok(result.every((row) => ![2, 3, 5, 106].includes(row.id)))
  assert.equal(result[0].name, "Запись 0")
  assert.equal(calls.length, 27)
})

test("Небольшой остаток запрашивается по ID, несовпадение ID отбрасывается", async (t) => {
  t.mock.method(globalThis, "fetch", async (url) => {
    assert.ok(url.pathname.endsWith("/lookup.php"))
    return Response.json({ drinks: [{ idDrink: "22" }] })
  })
  const result = await fetchDrinks(new Set([21, 22]), 2, AbortSignal.timeout(2000))
  assert.deepEqual([...result.keys()], [22])
})

test("Пять страниц без повторов и поиск до разбивки", () => {
  const list = Array.from({ length: 100 }, (_, id) => ({
    id,
    name: "Пример " + id,
    original: "",
    items: [],
  }))
  assert.deepEqual(
    [1, 2, 3, 4, 5].flatMap((page) => paginate(list, page).rows),
    list,
  )
  assert.equal(paginate(list, 6).page, 1)
  assert.equal(paginate([], 1).rows.length, 0)
  assert.equal(paginate(matchRecipes(list, { query: "99" }), 1).rows[0].id, 99)
})

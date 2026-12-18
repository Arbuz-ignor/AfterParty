import test from "node:test"
import assert from "node:assert/strict"
import { matchRecipes, searchKey, filterSuffix, readFilters } from "../lib/catalog.mjs"
import { normalize } from "../scripts/sources.mjs"

test("Один лимон в списке сохраняет обе меры", () => {
  const record = normalize(
    {
      idDrink: "9876",
      strDrink: "Test",
      strInstructions: "Test",
      strDrinkThumb: "https://www.thecocktaildb.com/images/1.jpg",
      strGlass: "Рокс",
      strIngredient1: "Lemon",
      strMeasure1: "Juice of 1/2",
      strIngredient2: "Lemon",
      strMeasure2: "1/2 slice",
    },
    { id: 9876 },
  )
  assert.deepEqual(record.items, [{ name: "Lemon", measure: "Juice of 1/2, 1/2 slice" }])
})
test("Поиск в каталоге и подборе не зависит от ё, регистра и дефисов", () => {
  assert.equal(searchKey(" ЛИКЁР "), searchKey("ликер"))
  assert.equal(searchKey("Джин-тоник"), searchKey("Джин   тоник"))
})

test("Подбор по составу и поиск по оригинальному названию", () => {
  const drinks = [
    {
      name: "Пример",
      original: "Example",
      alcoholic: true,
      items: [1, 2, 3].map((ingredientId) => ({ ingredientId, name: "Продукт" })),
    },
  ]
  assert.equal(
    matchRecipes(drinks, { query: "EXAMPLE", selected: [1, 2] })[0].missing[0].ingredientId,
    3,
  )
  assert.equal(matchRecipes(drinks, { selected: [1, 2, 3] })[0].missing.length, 0)
  assert.equal(matchRecipes(drinks, { selected: [4] }).length, 0)
  assert.equal(matchRecipes(drinks, { mode: "soft" }).length, 0)
})

import { fromArticle } from "../scripts/stories.mjs"

test("Импорт берёт историю отдельно от описания и рецепта", () => {
  const intro = "Короткое вступление с описанием вкуса и состава напитка."
  const origin = "Текст об истории напитка и первых записях о нём."
  const result = fromArticle(
    [intro, "== Состав ==", "Сахар", "== Происхождение ==", origin, "== Ссылки =="].join("\n"),
  )
  assert.deepEqual(result, { summary: intro, history: origin })
  assert.equal(fromArticle(intro).history, "")
})

test("Рецепт возвращает к тем же фильтрам и странице каталога", () => {
  const state = {
    query: "Джин & тоник", mode: "alcohol", selected: [12, 4], page: 2, glass: 3, ingredient: 4,
  }
  const params = new URLSearchParams(filterSuffix(state))
  assert.deepEqual(readFilters(Object.fromEntries(params)), state)
  assert.equal(filterSuffix(readFilters({})), "")
  assert.deepEqual(readFilters({ have: "3,-1,foo,3,7" }).selected, [3, 7])
})

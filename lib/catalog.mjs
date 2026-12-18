export function searchKey(value) {
  return value
    .trim()
    .toLowerCase()
    .replaceAll("ё", "е")
    .replace(/[\s\-‐‑–]+/g, " ")
}

export const pageSize = 20

export function paginate(results, requested) {
  const count = Math.ceil(results.length / pageSize)
  const page =
    Number.isSafeInteger(requested) && requested >= 1 && requested <= count ? requested : 1
  const offset = (page - 1) * pageSize
  return { page, count, rows: results.slice(offset, offset + pageSize) }
}

export function matchRecipes(
  drinks,
  { query = "", mode = "all", selected = [], ingredient = 0, glass = 0 },
) {
  const wanted = searchKey(query)
  const available = new Set(selected)
  return drinks
    .filter((drink) => {
      if (mode === "soft" && drink.alcoholic) return false
      if (mode === "alcohol" && !drink.alcoholic) return false
      if (glass && glass !== drink.glassId) return false
      if (ingredient && !drink.items.some((item) => item.ingredientId === ingredient)) return false
      return [drink.name, drink.original, ...drink.items.map((item) => item.name)].some((text) =>
        searchKey(text).includes(wanted),
      )
    })
    .map((drink) => ({
      ...drink,
      missing: drink.items.filter((item) => !available.has(item.ingredientId)),
    }))
    .filter((drink) => !selected.length || drink.missing.length < drink.items.length)
    .sort((a, b) => (selected.length ? a.missing.length - b.missing.length : 0))
}
export function alphabetical(list) {
  return [...list].sort((a, b) => a.name.localeCompare(b.name, "ru"))
}


export function readFilters(params) {
  const available = typeof params.have === "string" ? params.have.split(",").map(Number) : []
  return {
    query: typeof params.q === "string" ? params.q : "",
    selected: [...new Set(available.filter((id) => Number.isSafeInteger(id) && id > 0))],
    mode: ["alcohol", "soft"].includes(params.mode) ? params.mode : "all",
    ingredient: Number(params.ingredient) || 0,
    glass: Number(params.glass) || 0,
    page: Number(params.page) || 1,
  }
}

export function filterSuffix({ query, selected, mode, ingredient, glass, page }) {
  const params = new URLSearchParams()
  if (query) params.set("q", query)
  if (selected.length) params.set("have", selected.join(","))
  if (mode !== "all") params.set("mode", mode)
  if (ingredient) params.set("ingredient", ingredient)
  if (glass) params.set("glass", glass)
  if (page > 1) params.set("page", page)
  return params.size ? "?" + params : ""
}

export function tone(drink) {
  const tones = ["apricot", "rose", "mint", "lilac", "butter"]
  return tones[drink.id % tones.length]
}

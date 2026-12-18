import { readFilters } from "../lib/catalog.mjs"
import { load } from "../lib/read"
import Catalog from "../components/Catalog"
export const metadata = { title: "Коктейли | After Party" }
export default async function Page({ searchParams }) {
  const [{ drinks, ingredients, glasses }, query] = await Promise.all([
    load("catalog"),
    searchParams,
  ])
  return (
    <Catalog
      drinks={drinks}
      ingredients={ingredients}
      glasses={glasses}
      initial={readFilters(query)}
    />
  )
}

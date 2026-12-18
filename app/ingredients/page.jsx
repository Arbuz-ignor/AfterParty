import { load } from "../../lib/read"
import { alphabetical } from "../../lib/catalog.mjs"
import Directory from "../../components/Directory"
export const metadata = { title: "Ингредиенты" }
export default async function Page() {
  const items = alphabetical(await load("ingredients"))
  return <Directory items={items} type="ingredients" title="Ингредиенты" />
}

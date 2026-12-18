import { notFound } from "next/navigation"
import { cache } from "react"
import { load } from "../../../lib/read"
import { filterSuffix, readFilters, tone } from "../../../lib/catalog.mjs"
import { Photo } from "../../../components/Photo"

function Credits({ drink }) {
  if (!drink.sourceId) return null
  const credit = drink.credit?.trim()
  return (
    <details className="credits">
      <summary>
        <span>Показать источники</span>
        <span>Скрыть источники</span>
      </summary>
      <a href={"https://www.thecocktaildb.com/drink/" + drink.sourceId}>TheCocktailDB</a>
      {credit && credit !== "TheCocktailDB.com" && (
        <span>
          Фото{" "}
          {drink.imageSource?.startsWith("https://") ? (
            <a href={drink.imageSource}>{credit}</a>
          ) : (
            credit
          )}
        </span>
      )}
      {drink.wiki && <a href={drink.wiki}>Wikidata</a>}
      {drink.article && (
        <a href={drink.article}>
          Википедия, авторы статьи «
          {decodeURIComponent(drink.article.split("/").pop()).replaceAll("_", " ")}»
        </a>
      )}
      {drink.article && (
        <a href="https://creativecommons.org/licenses/by-sa/4.0/">
          Лицензия текста Википедии, CC BY-SA 4.0
        </a>
      )}
    </details>
  )
}
const getDrink = cache(async (id) => {
  if (!/^\d+$/.test(id) || Number(id) > 2147483647 || Number(id) < 1) notFound()
  return load("cocktails/" + id)
})

export async function generateMetadata({ params }) {
  const drink = await getDrink((await params).id)
  return { title: drink.name }
}

export default async function Drink({ params, searchParams }) {
  const filters = readFilters(await searchParams)
  const suffix = filterSuffix(filters)
  const related = { selected: filters.selected, mode: filters.mode }
  const have = new Set(filters.selected)
  const drink = await getDrink((await params).id)
  const facts = [drink.country, drink.year].filter(Boolean).join(", ")
  return (
    <>
      <article className="recipe" data-tone={tone(drink)}>
        <div className="portrait">
          <Photo eager name={drink.name} src={drink.photo} />
        </div>
        <div className="intro">
          <h1>{drink.name}</h1>
          {drink.original && drink.original !== drink.name && (
            <p className="original">{drink.original}</p>
          )}
          {drink.summary && <p className="summary">{drink.summary}</p>}
          <div className="facts">
            <span>{drink.alcoholic ? "С алкоголем" : "Без алкоголя"}</span>
            <a href={"/" + filterSuffix({ ...related, glass: drink.glassId })}>{drink.glass}</a>
          </div>
        </div>
        <section className="method">
          <h2>Состав</h2>
          {drink.items.map((item) => (
            <a
              className="measure"
              key={item.ingredientId}
              href={"/" + filterSuffix({ ...related, ingredient: item.ingredientId })}
            >
              <span>
                <span className="ingredientName">{item.name}</span>
                {have.size > 0 && !have.has(item.ingredientId) && <small>Не хватает</small>}
              </span>
              <span>{item.measure}</span>
            </a>
          ))}
          <h2>Приготовление</h2>
          <p>{drink.instructions}</p>
        </section>
        <div className="background">
          {(drink.history || facts) && (
            <section className="story">
              <h2>{drink.history ? "История напитка" : "Происхождение"}</h2>
              {drink.history && <p>{drink.history}</p>}
              {facts && <p className="origin">{facts}</p>}
            </section>
          )}
          <Credits drink={drink} />
        </div>
      </article>
      <a className="back" href={"/" + suffix + "#drink-" + drink.id}>
        {suffix ? "Вернуться к результатам" : "Вернуться в каталог"}
      </a>
    </>
  )
}

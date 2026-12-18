"use client"
import { useEffect, useRef, useState } from "react"
import { filterSuffix, matchRecipes, paginate, tone } from "../lib/catalog.mjs"
import Pantry from "./Pantry"
import { SearchBox } from "./SearchBox"
import { Photo } from "./Photo"

function Pagination({ page, count, onPage, linkFor }) {
  if (count < 2) return null
  return (
    <div role="navigation" aria-label="Страницы каталога" className="pagination">
      {Array.from({ length: count }, (_, i) => {
        const number = i + 1
        const props = {
          "aria-label": "Страница " + number,
          "aria-current": number === page ? "page" : undefined,
        }
        return linkFor ? (
          <a key={number} {...props} href={linkFor(number)}>
            {number}
          </a>
        ) : (
          <button key={number} {...props} onClick={() => onPage(number)}>
            {number}
          </button>
        )
      })}
    </div>
  )
}

function DrinkCard({ drink, matching, eager, suffix }) {
  const status = drink.missing.length
    ? "Не хватает: " + drink.missing.map((item) => item.name.toLowerCase()).join(", ")
    : "Можно приготовить"
  return (
    <a
      className="card"
      id={"drink-" + drink.id}
      data-tone={tone(drink)}
      href={"/cocktails/" + drink.id + suffix}
    >
      <Photo
        src={drink.photo}
        name=""
        eager={eager}
        sizes="(max-width: 560px) 91vw, (max-width: 840px) 44vw, (max-width: 1100px) 29vw, 306px"
      />
      <div className="caption">
        <h2>{drink.name}</h2>
        {matching && (
          <strong className={drink.missing.length ? "missing" : "ready"}>
            {!drink.missing.length && <img src="/icons/check.svg" width="21" height="21" alt="" />}
            {status}
          </strong>
        )}
        <p>{drink.summary || drink.items.map((item) => item.name).join(", ")}</p>
      </div>
    </a>
  )
}

export default function Catalog({ drinks, ingredients, glasses, initial }) {
  const [requested, setRequested] = useState(initial.page)
  const [query, setQuery] = useState(initial.query)
  const [mode, setMode] = useState(initial.mode)
  const [selected, setSelected] = useState(() =>
    initial.selected.filter((id) => ingredients.some((item) => item.id === id)),
  )
  const [open, setOpen] = useState(false)
  const [ingredientId, setIngredientId] = useState(initial.ingredient)
  const [glassId, setGlassId] = useState(initial.glass)
  const summary = useRef(null)
  const pantryButton = useRef(null)
  const ingredient = ingredients.find((row) => row.id === ingredientId)
  const glass = glasses.find((row) => row.id === glassId)
  const filters = {
    query,
    mode,
    selected,
    ingredient: ingredient?.id,
    glass: glass?.id,
  }
  const results = matchRecipes(drinks, filters)
  const { page, count, rows } = paginate(results, requested)
  const readyCount = results.filter((drink) => !drink.missing.length).length
  const filtered = Boolean(query || selected.length || mode !== "all")
  const hasChips = Boolean(selected.length || ingredient || glass)
  const showResults = filtered || hasChips
  const emptyMessage = drinks.length ? "Подходящих рецептов нет" : "Коктейлей пока нет"
  let resultMessage = `Найдено рецептов: ${results.length}`
  if (selected.length) {
    resultMessage = readyCount
      ? `Можно приготовить ${readyCount} из ${results.length}`
      : `Частичных совпадений: ${results.length}`
  }

  const statusClass = selected.length || !results.length
    ? "matchSummary"
    : showResults ? "resultCount" : "srOnly"

  const suffix = filterSuffix({ ...filters, page })
  useEffect(() => {
    if (location.search !== suffix) history.replaceState(history.state, "", "/" + suffix)
  }, [suffix])

  function finishPantry(ids) {
    setOpen(false)
    if (ids) choose(ids)
    requestAnimationFrame(() => {
      if (ids?.length) {
        summary.current?.focus({ preventScroll: true })
        summary.current?.scrollIntoView({ block: "nearest" })
      } else {
        pantryButton.current?.focus()
      }
    })
  }

  function changePage(number) {
    setRequested(number)
    document.querySelector(".heading").scrollIntoView()
    document.querySelector(".heading h1").focus({ preventScroll: true })
  }

  function choose(ids) {
    setRequested(1)
    setSelected(ids)
  }

  function focusAfterRemoval(event) {
    const button = event.currentTarget
    const next = button.previousElementSibling || button.nextElementSibling
    if (next && !next.classList.contains("clear")) next.focus()
    else pantryButton.current?.focus({ preventScroll: true })
  }

  function removeFilter(event, key) {
    focusAfterRemoval(event)
    setRequested(1)
    if (key === "ingredient") setIngredientId(0)
    if (key === "glass") setGlassId(0)
  }

  function reset() {
    pantryButton.current?.focus({ preventScroll: true })
    setRequested(1)
    setIngredientId(0)
    setGlassId(0)
    setQuery("")
    setMode("all")
    setSelected([])
  }
  return (
    <>
      <div className="heading">
        <h1 tabIndex={-1}>Коктейли</h1>
        <button ref={pantryButton} className="primary" onClick={() => setOpen(true)}>
          <img src="/icons/martini.svg" width="22" height="22" alt="" />
          Что есть дома?
        </button>
      </div>
      <div className="tools catalogTools">
        <div className="tabs">
          {[
            ["all", "Все"],
            ["alcohol", "С алкоголем"],
            ["soft", "Без алкоголя"],
          ].map(([value, label]) => (
            <button
              key={value}
              aria-pressed={value === mode}
              onClick={() => {
                setRequested(1)
                setMode(value)
              }}
            >
              {label}
            </button>
          ))}
        </div>
        <SearchBox
          value={query}
          onChange={(text) => {
            setRequested(1)
            setQuery(text)
          }}
          placeholder="Коктейль или ингредиент"
        />
      </div>
      {hasChips && (
        <div className="chips">
          {ingredient && (
            <button
              aria-label={"В составе: " + ingredient.name + ". Убрать фильтр"}
              onClick={(event) => removeFilter(event, "ingredient")}
            >
              В составе: {ingredient.name}
              <img src="/icons/x.svg" width="19" height="19" alt="" />
            </button>
          )}
          {glass && (
            <button
              aria-label={"Бокал: " + glass.name + ". Убрать фильтр"}
              onClick={(event) => removeFilter(event, "glass")}
            >
              Бокал: {glass.name}
              <img src="/icons/x.svg" width="19" height="19" alt="" />
            </button>
          )}
          {selected.map((id) => {
            const name = ingredients.find((item) => item.id === id)?.name
            return (
              <button
                key={id}
                aria-label={"Убрать из запасов: " + name}
                onClick={(event) => {
                  focusAfterRemoval(event)
                  choose(selected.filter((other) => other !== id))
                }}
              >
                {name}
                <img src="/icons/x.svg" width="19" height="19" alt="" />
              </button>
            )
          })}
          <button className="clear" onClick={reset}>
            Сбросить всё
          </button>
        </div>
      )}
      <p
        ref={summary}
        role="status"
        tabIndex={-1}
        className={statusClass}
      >
        {results.length ? resultMessage : emptyMessage}
      </p>
      {results.length ? (
        <>
          <div className={selected.length ? "grid matching" : "grid"}>
            {rows.map((drink, index) => (
              <DrinkCard
                key={drink.id}
                drink={drink}
                matching={selected.length > 0}
                eager={index < 4}
                suffix={suffix}
              />
            ))}
          </div>
          <Pagination
            page={page}
            count={count}
            linkFor={filtered ? null : (number) => "/" + filterSuffix({ ...filters, page: number })}
            onPage={changePage}
          />
        </>
      ) : (
        <div>
          {drinks.length > 0 && (hasChips ? (
            <p>Снимите один из фильтров, чтобы расширить поиск.</p>
          ) : (
            <button className="primary" onClick={reset}>
              Сбросить фильтры
            </button>
          ))}
        </div>
      )}
      {open && (
        <Pantry
          ingredients={ingredients}
          selected={selected}
          close={finishPantry}
        />
      )}
    </>
  )
}

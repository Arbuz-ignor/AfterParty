import { useEffect, useRef, useState } from "react"
import { alphabetical, searchKey } from "../lib/catalog.mjs"
import { SearchBox } from "./SearchBox"
export default function Pantry({ ingredients, selected, close }) {
  const dialog = useRef(null)
  const apply = useRef(null)
  const [query, setQuery] = useState("")
  const [draft, setDraft] = useState(selected)
  useEffect(() => {
    dialog.current.showModal()
  }, [])
  const wanted = searchKey(query)
  const choices = alphabetical(ingredients).filter((row) => searchKey(row.name).includes(wanted))
  const chosenNames = ingredients.filter((item) => draft.includes(item.id)).map((item) => item.name)
  function toggle(id) {
    setDraft(draft.includes(id) ? draft.filter((value) => value !== id) : [...draft, id])
  }
  return (
    <dialog
      ref={dialog}
      onClose={() => close()}
      aria-labelledby="pantryTitle"
      onClick={(e) => {
        if (e.target === dialog.current) close()
      }}
    >
      <div className="panel">
        <div className="row">
          <h2 id="pantryTitle">Что есть дома?</h2>
          <button aria-label="Закрыть" onClick={() => close()}>
            <img src="/icons/x.svg" width="19" height="19" alt="" />
          </button>
        </div>
        <p>Сначала покажем, что можно приготовить сразу, затем — чего не хватает для других рецептов.</p>
        <SearchBox value={query} onChange={setQuery} placeholder="Найти ингредиент" />
        <details className="chosen">
          <summary>Выбрано: {draft.length} из {ingredients.length}</summary>
          <p>{chosenNames.join(", ") || "Пока ничего не выбрано"}</p>
        </details>
        <span className="srOnly" role="status">
          {choices.length ? `Найдено: ${choices.length}. Выбрано: ${draft.length}` : "Ингредиенты не найдены"}
        </span>
        <button className="skipChoices" onClick={() => apply.current.focus()}>
          Перейти к кнопке «Показать рецепты»
        </button>
        <div className="choices">
          {choices.map((item) => (
            <button
              key={item.id}
              aria-pressed={draft.includes(item.id)}
              onClick={() => toggle(item.id)}
            >
              {item.name}
              {draft.includes(item.id) ? (
                <img src="/icons/check.svg" width="18" height="18" alt="" />
              ) : (
                <img src="/icons/add.svg" width="18" height="18" alt="" />
              )}
            </button>
          ))}
          {!choices.length && <p>Ингредиенты не найдены</p>}
        </div>
        <div className="row bottom">
          <button disabled={!draft.length} onClick={() => setDraft([])}>Сбросить</button>
          <button ref={apply} className="primary" onClick={() => close(draft)}>
            Показать рецепты
          </button>
        </div>
      </div>
    </dialog>
  )
}

"use client"
import { useEffect, useRef, useState } from "react"
import { Photo } from "./Photo"
import { SearchBox } from "./SearchBox"
import { alphabetical, searchKey } from "../lib/catalog.mjs"
import { Logout } from "./Access"
import RecordForm from "./RecordForm"
const types = { cocktails: "Коктейли", ingredients: "Ингредиенты", glasses: "Бокалы" }
export default function Editor({ initial }) {
  const [data, setData] = useState(initial)
  const [type, setType] = useState("cocktails")
  const [editing, setEditing] = useState(null)
  const [query, setQuery] = useState("")
  const [saved, setSaved] = useState(null)
  const opener = useRef(null)
  const notice = useRef(null)
  const wanted = searchKey(query)
  function matches(row) {
    return [row.name, row.original || ""].some((text) => searchKey(text).includes(wanted))
  }
  function open(event, record) {
    opener.current = event.currentTarget
    setEditing(record)
  }
  function cancel() {
    setEditing(null)
    requestAnimationFrame(() => opener.current?.focus())
  }
  useEffect(() => {
    if (saved) notice.current?.focus()
  }, [saved])
  function changeType(key) {
    setType(key)
    setQuery("")
    setSaved(null)
  }
  function finish(record, deleted = false) {
    const remaining = data[type].filter((row) => row.id !== record.id)
    const next = { ...data, [type]: deleted ? remaining : [record, ...remaining] }
    setData(next)
    setSaved({ record, deleted })
    if (!deleted && !matches(record)) setQuery("")
    setEditing(null)
  }
  const rows = data[type].filter(matches)
  const isDrink = type === "cocktails"
  return (
    <>
      <div className="heading">
        <h1>Бэкофис</h1>
        <Logout />
        <button className="primary" onClick={(event) => open(event, {})}>
          <img src="/icons/plus.svg" width="18" height="18" alt="" />
          Добавить
        </button>
      </div>
      <div className="tools">
        <div className="tabs">
          {Object.entries(types).map(([key, title]) => (
            <button key={key} aria-pressed={type === key} onClick={() => changeType(key)}>
              {title}
            </button>
          ))}
        </div>
        <SearchBox value={query} onChange={(value) => { setQuery(value); setSaved(null) }} placeholder="Поиск по названию" />
      </div>
      {saved && (
        <p role="status" className="saved" ref={notice} tabIndex={-1}>
          {saved.deleted ? "Удалено" : "Сохранено"} «{saved.record.name}»
          {isDrink && !saved.deleted && (
            <a href={"/cocktails/" + saved.record.id} target="_blank" rel="noreferrer">
              Открыть на сайте
            </a>
          )}
        </p>
      )}
      <div className="adminList">
        {rows.map((row) => (
          <div key={row.id}>
            <button onClick={(event) => open(event, row)}>
              {isDrink && <Photo src={row.photo} name="" sizes="50px" />}
              {row.name}
            </button>
            {isDrink && (
              <a
                href={"/cocktails/" + row.id}
                target="_blank"
                rel="noreferrer"
                aria-label={"На сайте: " + row.name + " (в новой вкладке)"}
                title="Открыть рецепт в новой вкладке"
              >
                <img src="/icons/arrow-up-right.svg" width="22" height="22" alt="" />
                <span>На сайте</span>
              </a>
            )}
            <button aria-label={"Изменить " + row.name} onClick={(event) => open(event, row)}>
              <img src="/icons/pencil-simple.svg" width="18" height="18" alt="" />
              <span>Изменить</span>
            </button>
          </div>
        ))}
      </div>
      {!rows.length && (
        <div className="empty" role="status">{query ? "Записи не найдены" : "Здесь пока нет записей"}</div>
      )}
      {editing && (
        <RecordForm
          type={type}
          record={editing}
          glasses={alphabetical(data.glasses)}
          ingredients={alphabetical(data.ingredients)}
          close={cancel}
          finish={finish}
        />
      )}
    </>
  )
}

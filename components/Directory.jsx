"use client"
import { useState } from "react"
import { searchKey } from "../lib/catalog.mjs"
import { SearchBox } from "./SearchBox"
import { Photo } from "./Photo"

export default function Directory({ type, title, items }) {
  const glass = type === "glasses"
  const [query, setQuery] = useState("")
  const wanted = searchKey(query)
  const rows = wanted ? items.filter((item) => searchKey(item.name).includes(wanted)) : items
  return (
    <>
      <div className="heading">
        <h1>{title}</h1>
        {!glass && items.length > 0 && (
          <SearchBox value={query} onChange={setQuery} placeholder="Найти ингредиент" />
        )}
      </div>
      <p role="status" className={!rows.length ? "empty" : wanted ? "resultCount" : "srOnly"}>
        {!items.length ? "Список пока пуст" : rows.length ? "Найдено ингредиентов: " + rows.length : "Ингредиенты не найдены"}
      </p>
      <div className={"directory " + (glass ? "glassList" : "")}>
        {rows.map((item) => (
          <a key={item.id} href={"/?" + (glass ? "glass" : "ingredient") + "=" + item.id}>
            {glass && <Photo src={item.photo} name="" sizes="(max-width: 840px) 40vw, 220px" />}
            <div>
              <h2>{item.name}</h2>
              {item.description && <p>{item.description}</p>}
            </div>
          </a>
        ))}
      </div>

    </>
  )
}

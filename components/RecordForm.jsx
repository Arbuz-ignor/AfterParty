"use client"
import { useState, useRef, useEffect } from "react"
const titles = {
  cocktails: ["Новый коктейль", "Изменить коктейль"],
  ingredients: ["Новый ингредиент", "Изменить ингредиент"],
  glasses: ["Новый бокал", "Изменить бокал"],
}
function draftValues(dialog) {
  const fields = dialog.querySelectorAll("input, select, textarea")
  return JSON.stringify(Array.from(fields, (field) => field.value))
}

function IngredientRows({ items, setItems, ingredients }) {
  function update(index, patch) {
    setItems(items.map((item, n) => (n === index ? { ...item, ...patch } : item)))
  }
  return (
    <fieldset>
      <legend>Состав и количество *</legend>
      {items.map((item, index) => (
        <div className="ingredientRow" key={index}>
          <select
            required
            data-field={"items." + index + ".ingredientId"}
            aria-label={"Ингредиент " + (index + 1)}
            value={item.ingredientId}
            onChange={(event) => update(index, { ingredientId: Number(event.target.value) || "" })}
          >
            <option value="">Ингредиент</option>
            {ingredients.map((row) => (
              <option
                disabled={items.some((other) => other !== item && other.ingredientId === row.id)}
                key={row.id}
                value={row.id}
              >
                {row.name}
              </option>
            ))}
          </select>
          <input
            required
            maxLength={80}
            data-field={"items." + index + ".measure"}
            aria-label={"Количество " + (index + 1)}
            placeholder="30 мл"
            value={item.measure}
            onChange={(event) => update(index, { measure: event.target.value })}
          />
          <button
            type="button"
            aria-label={"Убрать ингредиент " + (index + 1)}
            disabled={items.length === 1}
            onClick={() => setItems(items.filter((_, n) => n !== index))}
          >
            <img src="/icons/trash.svg" width="18" height="18" alt="" />
          </button>
        </div>
      ))}
      <button
        type="button"
        disabled={items.length >= Math.min(40, ingredients.length)}
        onClick={() => setItems([...items, { ingredientId: "", measure: "" }])}
      >
        <img src="/icons/add.svg" width="18" height="18" alt="" />
        Добавить ингредиент
      </button>
    </fieldset>
  )
}
export default function RecordForm({ type, record, glasses, ingredients, close, finish }) {
  const dialog = useRef(null)
  const original = useRef("")
  const [error, setError] = useState(null)
  const [stale, setStale] = useState(false)
  const [saving, setSaving] = useState(false)
  const [items, setItems] = useState(record.items || [{ ingredientId: "", measure: "" }])
  const drink = type === "cocktails"
  const blocked = drink && (!ingredients.length || !glasses.length)
  useEffect(() => {
    original.current = draftValues(dialog.current)
    dialog.current.showModal()
  }, [])

  function discard() {
    return draftValues(dialog.current) === original.current ||
      window.confirm("Закрыть без сохранения изменений?")
  }
  function cancel() {
    if (!saving && discard()) {
      dialog.current.close()
      close()
    }
  }

  useEffect(() => {
    if (!error?.field) return
    const controls = dialog.current.querySelectorAll("input, select, textarea")
    const field = Array.from(controls).find((el) =>
      el.name === error.field || el.dataset.field === error.field ||
      (error.field === "items" && el.dataset.field?.startsWith("items."))
    )
    if (!field) return
    field.setAttribute("aria-invalid", "true")
    field.setAttribute("aria-describedby", "recordError")
    field.focus()
    field.scrollIntoView({ block: "center" })
    return () => {
      field.removeAttribute("aria-invalid")
      field.removeAttribute("aria-describedby")
    }
  }, [error])
  function message(name) {
    if (error?.field?.split(".")[0] !== name) return null
    return <span id="recordError" role="alert" className="alert">{error.error}</span>
  }

  async function submit(event) {
    event.preventDefault()
    const data = Object.fromEntries(new FormData(event.currentTarget))
    if (drink) {
      data.items = items.map(({ ingredientId, measure }) => ({ ingredientId, measure }))
      data.glassId = Number(data.glassId)
      data.alcoholic = data.alcoholic === "true"
      data.year = data.year ? Number(data.year) : null
    }
    if (record.id) data.version = record.version
    await send(record.id ? "PUT" : "POST", data)
  }

  function remove() {
    if (window.confirm("Удалить «" + record.name + "»? Отменить удаление будет нельзя.")) {
      send("DELETE", { version: record.version })
    }
  }

  async function send(method, data) {
    setSaving(true)
    setError(null)
    try {
      const response = await fetch("/api/" + type + (record.id ? "/" + record.id : ""), {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
      })
      const saved = await response.json()
      if (!response.ok) {
        setError(saved)
        setStale(saved.code === "stale" || [401, 404].includes(response.status))
        return
      }
      if (method === "DELETE") finish(record, true)
      else finish(saved)
    } catch {
      setError({ error: "Нет связи с сервером. Проверьте соединение и повторите попытку." })
    } finally {
      setSaving(false)
    }
  }
  return (
    <dialog
      className="editor"
      ref={dialog}
      onCancel={(event) => {
        event.preventDefault()
        cancel()
      }}
      aria-labelledby="formTitle"
    >
      <form
        onSubmit={submit}
        className="panel"
        onInput={() => {
          if (error?.field && !stale) setError(null)
        }}
      >
        <div className="row">
          <h2 id="formTitle">{titles[type][record.id ? 1 : 0]}</h2>
          <button disabled={saving} type="button" aria-label="Закрыть" onClick={cancel}>
            <img src="/icons/x.svg" width="19" height="19" alt="" />
          </button>
        </div>
        <div className="fields">
          <p className="requiredNote">* Обязательные поля</p>
          <label>
            Название *
            <input name="name" required maxLength={100} defaultValue={record.name} />
            {message("name")}
          </label>
          {drink ? (
            <>
              <label>
                Оригинальное название
                <input name="original" maxLength={100} defaultValue={record.original} />
                {message("original")}
              </label>
              <label>
                Описание
                <textarea
                  name="summary"
                  maxLength={600}
                  rows={3}
                  defaultValue={record.summary || ""}
                />
                {message("summary")}
              </label>
              <div className="pair">
                <label>
                  Бокал *
                  <select required name="glassId" defaultValue={record.glassId || ""}>
                    <option value="">Выберите бокал</option>
                    {glasses.map((row) => (
                      <option key={row.id} value={row.id}>
                        {row.name}
                      </option>
                    ))}
                  </select>
                  {message("glassId")}
                </label>
                <label>
                  Тип *
                  <select required name="alcoholic" defaultValue={String(record.alcoholic ?? true)}>
                    <option value="true">С алкоголем</option>
                    <option value="false">Без алкоголя</option>
                  </select>
                  {message("alcoholic")}
                </label>
              </div>
              <IngredientRows items={items} setItems={setItems} ingredients={ingredients} />
              {message("items")}
              <label>
                Приготовление *
                <textarea
                  required
                  name="instructions"
                  rows={4}
                  maxLength={3000}
                  defaultValue={record.instructions}
                />
                {message("instructions")}
              </label>
              <label>
                История напитка
                <textarea
                  name="history"
                  maxLength={3000}
                  rows={5}
                  defaultValue={record.history || ""}
                />
                {message("history")}
              </label>
              <label>
                Ссылка на фото (HTTPS)
                <input
                  name="photo"
                  maxLength={1500}
                  type="url"
                  inputMode="url"
                  autoComplete="off"
                  defaultValue={record.photo}
                />
                {message("photo")}
              </label>
              <div className="pair">
                <label>
                  Место происхождения
                  <input name="country" maxLength={100} defaultValue={record.country} />
                  {message("country")}
                </label>
                <label>
                  Год
                  <input
                    type="number"
                    min="1"
                    max={new Date().getFullYear()}
                    name="year"
                    defaultValue={record.year ?? ""}
                  />
                  {message("year")}
                </label>
              </div>
            </>
          ) : (
            <label>
              Описание
              <textarea
                name="description"
                rows={4}
                maxLength={1000}
                defaultValue={record.description}
              />
              {message("description")}
            </label>
          )}
        </div>
        {blocked && <p>Сначала добавьте ингредиент и бокал.</p>}
        {error && !error.field && (
          <p className="alert" role="alert">
            {error.error}{" "}
            {stale && (
              <button className="refresh" type="button" onClick={() => { if (discard()) location.reload() }}>
                Обновить бэкофис
              </button>
            )}
          </p>
        )}
        <div className="row bottom">
          {record.id && (
            <button className="delete" type="button" disabled={saving || stale} onClick={remove}>
              <img src="/icons/trash.svg" width="17" height="17" alt="" />
              Удалить
            </button>
          )}
          <button disabled={saving} type="button" onClick={cancel}>
            Отмена
          </button>
          <button className="primary" disabled={blocked || saving || stale}>
            {saving ? "Сохранение..." : "Сохранить"}
          </button>
        </div>
      </form>
    </dialog>
  )
}

import express from "express"
import { cocktail, reference, id } from "./validation.mjs"
import { catalog, glassDirectory, read, save, remove, exists } from "./records.mjs"
import { editorAccess } from "./session.mjs"

export function api(pool, password) {
  const router = express.Router()
  router.use((req, res, next) => {
    res.set("Cache-Control", "no-store")
    if (
      req.method !== "GET" &&
      req.headers.origin &&
      req.headers.origin !== "http://" + req.headers.host
    )
      return res.status(403).json({ error: "Запрос с другого сайта отклонён" })
    next()
  })
  router.use(express.json({ limit: "64kb" }))
  editorAccess(router, password)
  router.param("id", (req, res, next, value) => {
    if (!/^\d+$/.test(value) || !id.safeParse(Number(value)).success)
      return res.status(400).json({ error: "Некорректный номер записи" })
    next()
  })
  router.get("/catalog", async (req, res) => res.json(await catalog(pool)))
  for (const table of ["cocktails", "ingredients", "glasses"]) {
    const route = "/" + table
    const schema = table === "cocktails" ? cocktail : reference
    router.get(route, async (req, res) => {
      if (table === "glasses" && req.query.view === "directory")
        return res.json(await glassDirectory(pool))
      res.json(await read(pool, table))
    })
    router.get(route + "/:id", async (req, res) => {
      const record = await read(pool, table, Number(req.params.id))
      if (!record) return res.status(404).json({ error: "Запись не найдена" })
      res.json(record)
    })

    async function submit(req, res) {
      const recordId = Number(req.params.id) || null
      const version = req.body?.version
      if (recordId && !id.safeParse(version).success)
        return res.status(428).json({ error: "Укажите версию редактируемой записи" })
      let record
      if (req.method === "DELETE") {
        record = await remove(pool, table, recordId, version)
      } else {
        const input = { ...req.body }
        if (recordId) delete input.version
        const parsed = schema.safeParse(input)
        if (!parsed.success) {
          const path = parsed.error.issues[0].path
          const field = path[0]
          const errors = {
            name: "Введите название длиной до 100 символов.",
            photo: "Укажите ссылку https:// на фото или оставьте поле пустым.",
            year: "Проверьте год появления коктейля.",
            glassId: "Выберите бокал.",
            instructions: "Заполните способ приготовления.",
            items: "Проверьте ингредиенты и их количество.",
          }
          return res
            .status(400)
            .json({
              error: errors[field] || "Проверьте поля формы и повторы в составе.",
              field: path.join("."),
            })
        }
        record = await save(pool, table, { ...parsed.data, version }, recordId)
      }
      if (!record) {
        if (await exists(pool, table, recordId))
          return res.status(409).json({
            code: "stale",
            error: "Запись уже изменили. Скопируйте свои правки и откройте свежую версию.",
          })
        return res.status(404).json({ error: "Запись больше не существует." })
      }
      res.status(req.method === "POST" ? 201 : 200).json(record)
    }
    router.post(route, submit)
    router.put(route + "/:id", submit)
    router.delete(route + "/:id", submit)
  }
  router.use((req, res) => res.status(404).json({ error: "Маршрут не найден" }))
  router.use((err, req, res, next) => {
    if (err.code === "23505") return res.status(409).json({ error: "Такое название уже есть", field: "name" })
    if (err.code === "23503") {
      if (req.method === "DELETE")
        return res.status(409).json({
          error:
            "Эта запись используется в рецептах. Сначала замените её в составе или смените бокал.",
        })
      const glass = err.constraint === "cocktails_glass_id_fkey"
      return res.status(400).json({
        error: glass ? "Выберите существующий бокал." : "Проверьте выбранные ингредиенты.",
        field: glass ? "glassId" : "items",
      })
    }
    if ([400, 413, 415].includes(err.status))
      return res.status(err.status).json({ error: "Проверьте формат и размер запроса" })
    console.error(err.message)
    res.status(500).json({ error: "Не удалось выполнить запрос" })
  })
  return router
}

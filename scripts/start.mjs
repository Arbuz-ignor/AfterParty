import { randomBytes } from "node:crypto"
import express from "express"
import next from "next"
import { connect } from "../server/database.mjs"
import { api } from "../server/api.mjs"
import { addStories } from "./collect.mjs"
import { seed } from "../server/seed.mjs"

const dev = process.argv[2] === "dev"
const port = Number(process.env.PORT || 3001)
const hostname = "127.0.0.1"
process.env.NODE_ENV = dev ? "development" : "production"
const frontend = next({ dev, hostname, port, webpack: true })
const database = await connect()
try {
  try {
    const count = await seed(database.pool)
    console.log("Импортировано за всё время:", count)
    if (count < 100) console.warn("При следующем запуске импорт продолжится.")
  } catch (error) {
    console.error("Импорт не завершён:", error.message)
    console.warn("Открываю сохранённые записи. Для повтора перезапустите приложение.")
  }
  await frontend.prepare()
  const app = express()
  app.disable("x-powered-by")
  const password = process.env.EDITOR_PASSWORD || randomBytes(12).toString("base64url")
  app.use("/api", api(database.pool, password))
  const handle = frontend.getRequestHandler()
  app.use((req, res) => handle(req, res))
  const server = app.listen(port, hostname, () => {
    console.log("After Party   http://localhost:" + port)
    if (!process.env.EDITOR_PASSWORD) console.log("Пароль редактора на этот запуск", password)
  })
  const controller = new AbortController()
  const stories = addStories(database.pool, controller.signal).catch((error) => {
    if (!controller.signal.aborted)
      console.warn("Загрузка статей отложена до следующего запуска:", error.message)
  })
  let closing = false
  async function stop() {
    if (closing) return
    closing = true
    controller.abort()
    server.close()
    await stories
    await frontend.close()
    await database.close()
  }
  process.once("SIGINT", stop)
  process.once("SIGTERM", stop)
  server.on("error", async (error) => {
    console.error(error)
    await stop()
    process.exitCode = 1
  })
} catch (error) {
  console.error(error)
  await database.close()
  process.exitCode = 1
}

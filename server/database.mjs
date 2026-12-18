import pg from "pg"
import EmbeddedPostgres from "embedded-postgres"
import { randomBytes } from "node:crypto"
import { existsSync } from "node:fs"
import { mkdir, readFile, writeFile } from "node:fs/promises"
import path from "node:path"

export async function connect(directory = ".local", port = 55439) {
  let instance
  let settings = { connectionString: process.env.DATABASE_URL }
  if (!process.env.DATABASE_URL) {
    await mkdir(directory, { recursive: true })
    const secret = path.join(directory, "password")
    if (!existsSync(secret))
      await writeFile(secret, randomBytes(24).toString("hex"), { mode: 0o600, flag: "wx" })
    const password = await readFile(secret, "utf8")
    const databaseDir = path.resolve(directory, "postgres")
    settings = { user: "postgres", password, host: "127.0.0.1", port, database: "postgres" }
    instance = new EmbeddedPostgres({
      user: "postgres",
      password,
      port,
      databaseDir,
      persistent: true,
      autoRehydrateSymlinks: true,
      initdbFlags: ["--encoding=UTF8", "--locale=C"],
      postgresFlags: ["-h", "127.0.0.1", "-c", "unix_socket_directories="],
      onLog: (message) => {
        if (message.includes("FATAL") && !message.includes("administrator command"))
          console.error(message)
      },
    })
    if (!existsSync(path.join(databaseDir, "PG_VERSION"))) await instance.initialise()
    await instance.start().catch(() => {
      throw Error(
        "Не удалось запустить PostgreSQL. Проверьте порт " +
          port +
          " и права доступа к " +
          databaseDir,
      )
    })
  }
  const pool = new pg.Pool(settings)
  pool.on("error", (error) => {
    if (error.code !== "57P01") console.error(error.message)
  })
  async function close() {
    await pool.end()
    await instance?.stop()
  }
  try {
    await pool.query(await readFile(new URL("./schema.sql", import.meta.url), "utf8"))
    return { pool, close }
  } catch (error) {
    await close()
    if (error.code === "23505") {
      throw Error(
        "В старой базе найдены названия, совпадающие без учёта регистра. Переименуйте дубликаты в прежнем бэкофисе перед обновлением. " +
          (error.detail || ""),
        { cause: error },
      )
    }
    throw error
  }
}

export async function transaction(pool, operation) {
  const client = await pool.connect()
  try {
    await client.query("BEGIN")
    const result = await operation(client)
    await client.query("COMMIT")
    return result
  } catch (error) {
    await client.query("ROLLBACK")
    throw error
  } finally {
    client.release()
  }
}

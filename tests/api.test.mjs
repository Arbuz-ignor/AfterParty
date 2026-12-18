import test from "node:test"
import assert from "node:assert/strict"
import { mkdtemp, rm } from "node:fs/promises"
import { tmpdir } from "node:os"
import path from "node:path"
import { once } from "node:events"
import express from "express"
import { api } from "../server/api.mjs"
import { connect } from "../server/database.mjs"
import { seed } from "../server/seed.mjs"

test("API, транзакции и повторный импорт в изолированной базе", async (t) => {
  delete process.env.DATABASE_URL
  const folder = await mkdtemp(path.join(tmpdir(), "bar-test-"))
  const db = await connect(folder, 55440)
  const server = express().use("/api", api(db.pool, "demo-test")).listen(0, "127.0.0.1")
  t.after(async () => {
    server.close()
    await db.close()
    await rm(folder, { recursive: true, force: true })
  })
  await once(server, "listening")
  let cookie = ""
  async function request(resource, method = "GET", body, status = 200) {
    const response = await fetch("http://127.0.0.1:" + server.address().port + "/api/" + resource, {
      method,
      headers: { cookie, "Content-Type": "application/json" },
      body: JSON.stringify(body),
    })
    assert.equal(response.status, status, method + " " + resource)
    if (response.headers.has("set-cookie")) {
      assert.match(response.headers.get("set-cookie"), /HttpOnly/i)
      cookie = response.headers.get("set-cookie").split(";")[0]
    }
    if (status !== 204) return response.json()
  }
  assert.deepEqual(await request("cocktails"), [])
  for (const table of ["cocktails", "ingredients", "glasses"]) {
    await request(table, "POST", {}, 401)
    await request(table + "/1", "PUT", {}, 401)
    await request(table + "/1", "DELETE", {}, 401)
  }
  await request("session", "POST", { password: "wrong" }, 401)
  await request("session", "POST", { password: "demo-test" })
  assert.equal((await request("session")).editor, true)
  await assert.rejects(
    seed(db.pool, async () => {
      throw Error("offline")
    }),
    /offline/,
  )
  assert.deepEqual(await request("cocktails"), [])
  const fetchRows = async (needed, seen) => {
    assert.equal(needed, 100 - seen.size)
    return Array.from({ length: needed }, (_, i) => ({
      id: i + 1,
      name: "Позиция " + i,
      glass: "Тестовый бокал",
      items: [{ name: "A", measure: "1" }],
      instructions: "Test",
      alcoholic: true,
      photo: "https://example.org/" + i + ".jpg",
      wiki: "https://www.wikidata.org/wiki/Q" + (i + 1),
      credit: "Автор",
    }))
  }
  assert.equal(await seed(db.pool, async (...args) => (await fetchRows(...args)).slice(0, 1)), 1)
  assert.equal(
    await seed(db.pool, async (needed, seen) => {
      assert.deepEqual([...seen], [1])
      return (await fetchRows(100, new Set())).slice(1)
    }),
    100,
  )
  const initial = await request("cocktails")
  assert.equal(initial.length, 100)
  const upgraded = initial[0]
  assert.equal(upgraded.credit, "Автор")
  const noNetwork = () => seed(db.pool, () => assert.fail("Повторный сетевой импорт"))
  await noNetwork()
  const ids = {}
  for (const table of ["ingredients", "glasses"]) {
    const created = await request(table, "POST", { name: "Тест" }, 201)
    ids[table] = created.id
    assert.equal((await request(table, "POST", { name: "Тест" }, 409)).field, "name")
    await request(table, "POST", { name: "тЕСт" }, 409)
    await request(table + "/" + created.id, "PUT", { name: "Проверка" }, 428)
    await request(table + "/" + created.id, "PUT", { name: "Проверка", version: 1 })
    await request(table + "/" + created.id, "PUT", { name: "Старая", version: 1 }, 409)
    assert.equal((await request(table + "/" + created.id)).name, "Проверка")
  }
  const data = {
    name: "Новый рецепт",
    glassId: ids.glasses,
    items: [{ ingredientId: ids.ingredients, measure: "10 мл" }],
    instructions: "Смешать",
    alcoholic: false,
  }
  const created = await request("cocktails", "POST", data, 201)
  const url = "cocktails/" + created.id
  const changed = await request(url, "PUT", {
    ...data,
    version: created.version,
    name: "Изменённый рецепт",
  })
  assert.equal(changed.version, 2)
  await request(url, "PUT", { ...data, version: 1 }, 409)
  await request(url, "DELETE", { version: 1 }, 409)
  data.version = changed.version
  await request(url, "PUT", { ...data, items: [{ ingredientId: 999999, measure: "5 мл" }] }, 400)
  const saved = await request(url)
  assert.equal(saved.name, "Изменённый рецепт")
  assert.equal(saved.items[0].name, "Проверка")
  await request(url, "PUT", { ...data, items: [] }, 400)
  await request(url, "PUT", { ...data, items: [...data.items, ...data.items] }, 400)
  await request(url, "PUT", { ...data, name: " " }, 400)
  await request(url, "PUT", { ...data, photo: "javascript:alert(1)" }, 400)
  const wrongPhoto = await request(url, "PUT", { ...data, photo: "/drinks/1.jpg" }, 400)
  assert.equal(wrongPhoto.field, "photo")
  const wrongMeasure = await request(url, "PUT", {
    ...data, items: [{ ingredientId: ids.ingredients, measure: " " }],
  }, 400)
  assert.equal(wrongMeasure.field, "items.0.measure")
  await request("cocktails/999999", "GET", undefined, 404)
  assert.equal(saved.version, 2)
  for (const [table, id] of Object.entries(ids)) {
    await request(table + "/" + id, "DELETE", { version: 2 }, 409)
  }
  const { drinks: short, ingredients, glasses } = await request("catalog")
  assert.equal(short[0].history, undefined)
  assert.equal(short[0].glassId, upgraded.glassId)
  assert.ok(ingredients.some((item) => item.id === ids.ingredients))
  assert.ok(glasses.some((item) => item.id === ids.glasses))
  const directory = await request("glasses?view=directory")
  assert.equal(directory.find((item) => item.id === upgraded.glassId).photo, upgraded.photo)
  assert.equal(directory.find((item) => item.id === ids.glasses).photo, null)
  await request("cocktails/" + initial[0].id, "PUT", {
    ...data,
    version: upgraded.version,
    name: "Редакция",
  })
  await noNetwork()
  assert.equal((await request("cocktails")).length, initial.length + 1)
  assert.equal((await request("cocktails/" + initial[0].id)).name, "Редакция")

  await request(url, "DELETE", { version: 2 })
  await request(url, "GET", undefined, 404)
  await noNetwork()
  assert.equal((await request("cocktails")).length, initial.length)
  await request("cocktails/" + initial[0].id, "DELETE", { version: 2 })
  await noNetwork()
  await request("cocktails/" + initial[0].id, "GET", undefined, 404)
  for (const [table, id] of Object.entries(ids)) {
    await request(table + "/" + id, "DELETE", { version: 2 })
    await request(table + "/" + id, "GET", undefined, 404)
  }
  await t.test("При одновременной правке одной версии сохраняется только один запрос", async () => {
    const target = await request("ingredients", "POST", { name: "Сироп" }, 201)
    const endpoint = "ingredients/" + target.id
    const address = "http://127.0.0.1:" + server.address().port + "/api/" + endpoint
    const responses = await Promise.all(
      ["Вишнёвый сироп", "Миндальный сироп"].map((name) =>
        fetch(address, {
          method: "PUT",
          headers: { cookie, "Content-Type": "application/json" },
          body: JSON.stringify({ name, version: target.version }),
        }),
      ),
    )
    assert.deepEqual(responses.map((r) => r.status).sort(), [200, 409])
    const winner = await responses.find((r) => r.ok).json()
    assert.equal(winner.version, 2)
    assert.equal((await request(endpoint)).name, winner.name)
  })

  const previous = cookie
  await request("session", "DELETE", undefined, 204)
  cookie = previous
  assert.equal((await request("session")).editor, false)
  await request("ingredients", "POST", { name: "Тест" }, 401)
})

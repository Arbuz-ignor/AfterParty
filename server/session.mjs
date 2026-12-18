import { randomBytes, timingSafeEqual } from "node:crypto"

const lifetime = 8 * 60 * 60 * 1000
const cookie = "afterparty_editor"
const options = { httpOnly: true, sameSite: "strict", path: "/" }

export function editorAccess(router, password) {
  if (!password) throw Error("Не задан пароль редактора")
  const expected = Buffer.from(password)
  const sessions = new Map()
  function token(req) {
    return req.headers.cookie
      ?.split(/;\s*/)
      .find((pair) => pair.startsWith(cookie + "="))
      ?.slice(cookie.length + 1)
  }
  function authenticated(req) {
    return sessions.get(token(req)) > Date.now()
  }

  router.get("/session", (req, res) => res.json({ editor: authenticated(req) }))
  router.post("/session", (req, res) => {
    const input = req.body?.password
    const supplied = Buffer.from(typeof input === "string" ? input : "")
    if (expected.length !== supplied.length || !timingSafeEqual(expected, supplied))
      return res.status(401).json({ error: "Неверный пароль редактора" })
    for (const [key, expires] of sessions) {
      if (expires <= Date.now()) sessions.delete(key)
    }
    sessions.delete(token(req))
    const key = randomBytes(32).toString("hex")
    sessions.set(key, Date.now() + lifetime)
    res.cookie(cookie, key, { ...options, maxAge: lifetime }).json({ editor: true })
  })
  router.delete("/session", (req, res) => {
    sessions.delete(token(req))
    res.clearCookie(cookie, options).sendStatus(204)
  })

  router.use((req, res, next) => {
    if (["GET", "HEAD"].includes(req.method) || authenticated(req)) return next()
    res.status(401).json({ error: "Войдите в бэкофис, чтобы изменить данные." })
  })
}

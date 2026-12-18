"use client"
import { useState } from "react"

export function Login() {
  const [error, setError] = useState("")
  const [pending, setPending] = useState(false)
  async function login(event) {
    event.preventDefault()
    const password = new FormData(event.currentTarget).get("password")
    setPending(true)
    setError("")
    try {
      const response = await fetch("/api/session", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ password }),
      })
      if (response.ok) return location.reload()
      setError((await response.json()).error)
    } catch {
      setError("Сервер недоступен. Попробуйте ещё раз.")
    }
    setPending(false)
  }
  return (
    <form className="login fields" onSubmit={login}>
      <h1>Бэкофис</h1>
      <label>
        Пароль редактора
        <input
          id="password"
          required
          name="password"
          type="password"
          autoComplete="current-password"
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? "loginError" : undefined}
          onChange={() => setError("")}
        />
      </label>
      {error && <p id="loginError" role="alert">{error}</p>}
      <button className="primary" disabled={pending}>
        {pending ? "Входим…" : "Войти"}
      </button>
    </form>
  )
}

export function Logout() {
  const [error, setError] = useState(false)
  async function logout() {
    try {
      const response = await fetch("/api/session", { method: "DELETE" })
      if (response.ok) return location.reload()
    } catch {}
    setError(true)
  }
  return (
    <button className="logout" onClick={logout}>
      {error ? "Повторить выход" : "Выйти"}
    </button>
  )
}

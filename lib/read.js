import { notFound } from "next/navigation"
export async function load(resource, headers) {
  const response = await fetch(
    "http://127.0.0.1:" + (process.env.PORT || 3001) + "/api/" + resource,
    { headers, cache: "no-store", signal: AbortSignal.timeout(8000) },
  )
  if (response.status === 404) notFound()
  if (!response.ok) throw Error("Не удалось загрузить данные")
  return response.json()
}

import { fetchJson } from "./sources.mjs"

function paragraph(section, limit) {
  const text = section
    .split("\n")
    .map((line) => line.trim())
    .find((line) => line.length > 35 && !line.startsWith("="))
  if (!text) return ""
  const plain = text
    .replaceAll("—", ",")
    .replaceAll("·", ",")
    .replace(/\s+,/g, ",")
    .replace(/\s+/g, " ")
  if (plain.length <= limit) return plain
  const end = plain.lastIndexOf(". ", limit - 1)
  return end > 35 ? plain.slice(0, end + 1) : ""
}
export function fromArticle(text) {
  const sections = text.split(/^==\s*([^=\n]+?)\s*==\s*$/m)
  const heading = sections.findIndex(
    (part, i) => i % 2 === 1 && /^(История|Происхождение)/i.test(part.trim()),
  )
  return {
    summary: paragraph(sections[0], 600),
    history: heading < 0 ? "" : paragraph(sections[heading + 1], 1200),
  }
}

export async function storyFor(row, signal) {
  if (!row.article) return
  const url = new URL("https://ru.wikipedia.org/w/api.php")
  url.search = new URLSearchParams({
    action: "query",
    titles: decodeURIComponent(new URL(row.article).pathname.slice(6)),
    prop: "extracts",
    explaintext: "1",
    format: "json",
    redirects: "1",
    formatversion: "2",
  })
  const result = await fetchJson(url, signal)
  const text = result.query?.pages?.[0]?.extract
  if (!text) return
  const story = fromArticle(text)
  row.summary = row.summary || story.summary
  row.history = story.history
}

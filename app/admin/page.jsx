import { cookies } from "next/headers"
import { Login } from "../../components/Access"
import { load } from "../../lib/read"
import Editor from "../../components/Editor"
export const metadata = { title: "Бэкофис" }
export default async function Page() {
  const token = (await cookies()).get("afterparty_editor")?.value
  if (!token || !/^[0-9a-f]{64}$/.test(token)) return <Login />
  const session = await load("session", { cookie: "afterparty_editor=" + token })
  if (!session.editor) return <Login />
  const [cocktails, ingredients, glasses] = await Promise.all([
    load("cocktails"),
    load("ingredients"),
    load("glasses"),
  ])
  return <Editor initial={{ cocktails, ingredients, glasses }} />
}

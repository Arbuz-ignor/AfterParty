import { load } from "../../lib/read"
import { alphabetical } from "../../lib/catalog.mjs"
import Directory from "../../components/Directory"
export const metadata = { title: "Бокалы" }
const examples = new Map([
  ["Бокал «Маргарита»", "tqyrpw1439905311"],
  ["Бокал для мартини", "71t8581504353095"],
  ["Бокал для сауэра", "tsssur1439907622"],
  ["Кружка для ирландского кофе", "sywsqw1439906999"],
  ["Харрикейн", "2en3jk1509557725"],
  ["Флюте", "hrxfbl1606773109"],
  ["Хайбол", "jntghf1606771886"],
  ["Коллинз", "8xnyke1504352207"],
  ["Рокс", "qgdu971561574065"],
  ["Коктейльная рюмка", "0clus51606772388"],
  ["Медная кружка", "3pylqc1504370988"],
  ["Бокал для виски", "e5zgao1582582378"],
  ["Стопка", "5a3vg61504372070"],
  ["Винный бокал", "apneom1504370294"],
])

export default async function Page() {
  const items = alphabetical(await load("glasses?view=directory"))
  for (const item of items) {
    const photo = examples.get(item.name)
    if (photo) item.photo = "https://www.thecocktaildb.com/images/media/drink/" + photo + ".jpg"
  }
  return <Directory items={items} type="glasses" title="Бокалы" />
}

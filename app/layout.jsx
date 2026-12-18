import "@fontsource-variable/lora"
import "@fontsource-variable/cormorant-garamond"
import "@fontsource-variable/cormorant-garamond/wght-italic.css"
import "./style.css"
import { EditorLink, Header } from "../components/Header"
export const metadata = {
  title: { default: "After Party", template: "%s | After Party" },
  description: "Рецепты коктейлей и подбор по ингредиентам",
}
export default function Layout({ children }) {
  return (
    <html lang="ru">
      <body>
        <a className="skipContent" href="#content">Перейти к содержанию</a>
        <Header />
        <main id="content" tabIndex={-1}>{children}</main>
        <footer>
          <a className="brand" href="/">
            After Party
          </a>
          <div>
            Рецепты и фото <a href="https://www.thecocktaildb.com/">TheCocktailDB</a>
          </div>
          <div>
            Данные <a href="https://www.wikidata.org/">Wikidata</a>
          </div>
          <EditorLink />
        </footer>
      </body>
    </html>
  )
}

"use client"
import { usePathname } from "next/navigation"
export function Header() {
  const path = usePathname()
  const active = path.startsWith("/cocktails") ? "/" : path
  return (
    <header>
      <div className="top">
        <a href="/" className="brand">
          <img src="/icons/cherries.svg" width="36" height="36" alt="" />
          After Party
        </a>
        <nav>
          {[
            ["/", "Каталог"],
            ["/ingredients", "Ингредиенты"],
            ["/glasses", "Бокалы"],
          ].map(([href, name]) => (
            <a key={href} href={href} aria-current={active === href ? "page" : undefined}>
              {name}
            </a>
          ))}
        </nav>
      </div>
    </header>
  )
}

export function EditorLink() {
  const inAdmin = usePathname() === "/admin"
  return <a href={inAdmin ? "/" : "/admin"}>{inAdmin ? "На сайт" : "Для редакторов"}</a>
}

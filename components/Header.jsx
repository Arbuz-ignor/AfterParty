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
        <a className="editLink" href={path === "/admin" ? "/" : "/admin"}>
          {path === "/admin" ? "На сайт" : "Бэкофис"}
        </a>
      </div>
    </header>
  )
}

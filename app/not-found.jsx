export const metadata = { title: "Страница не найдена" }

export default function NotFound() {
  return (
    <div className="empty">
      <h1>Страница не найдена</h1>
      <a className="back" href="/">Вернуться в каталог</a>
    </div>
  )
}

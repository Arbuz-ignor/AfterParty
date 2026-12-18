"use client"
export default function ErrorPage() {
  return (
    <div className="empty" role="alert">
      <h1>Не удалось загрузить данные</h1>
      <p>Проверьте соединение и попробуйте ещё раз.</p>
      <button className="primary" onClick={() => location.reload()}>
        Повторить
      </button>
    </div>
  )
}

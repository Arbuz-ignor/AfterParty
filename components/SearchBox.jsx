import { useEffect, useRef } from "react"

export function SearchBox({ value, onChange, placeholder }) {
  const input = useRef(null)
  useEffect(() => {
    if (input.current.value !== value) onChange(input.current.value)
  }, [])

  function clear() {
    onChange("")
    input.current.focus()
  }

  return (
    <div className="search">
      <img src="/icons/magnifying-glass.svg" width="21" height="21" alt="" />
      <input
        ref={input}
        aria-label={placeholder}
        placeholder={placeholder}
        value={value}
        onChange={(event) => onChange(event.target.value)}
      />
      {value && (
        <button aria-label="Очистить поиск" onClick={clear}>
          <img src="/icons/x.svg" width="19" height="19" alt="" />
        </button>
      )}
    </div>
  )
}

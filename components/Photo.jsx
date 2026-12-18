"use client"
import { useState } from "react"

export function Photo({ src, name, eager = false, sizes }) {
  const [failedUrl, setFailedUrl] = useState(null)
  const [failedPreview, setFailedPreview] = useState(null)
  const preview = sizes && src !== failedPreview &&
    /^https:\/\/www\.thecocktaildb\.com\/images\/media\/drink\/[\w.-]+\.jpg$/.test(src)
  const showPhoto = src && src !== failedUrl
  function handleError() {
    if (preview) setFailedPreview(src)
    else setFailedUrl(src)
  }
  return (
    <div className="photo">
      {showPhoto ? (
        <img
          key={preview ? "preview" : "original"}
          ref={(image) => {
            if (image?.complete && !image.naturalWidth) handleError()
          }}
          loading={eager ? "eager" : "lazy"}
          decoding="async"
          src={src}
          srcSet={preview ? `${src}/small 200w, ${src}/medium 350w, ${src} 700w` : undefined}
          sizes={preview ? sizes : undefined}
          alt={name}
          onError={handleError}
        />
      ) : (
        <img className="placeholder" src="/icons/image.svg" alt="" />
      )}
    </div>
  )
}

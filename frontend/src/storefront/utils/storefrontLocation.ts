/** Acepta el iframe de Google solo para extraer su URL; nunca inserta su HTML. */
export function mapaInsertable(value: string | null | undefined): string | null {
  if (!value?.trim()) return null
  const text = value.trim()
  const source = text.startsWith("<")
    ? new DOMParser().parseFromString(text, "text/html").querySelector("iframe")?.getAttribute("src")
    : text
  if (!source || source.length > 6000) return null
  try {
    const url = new URL(source)
    if (url.protocol !== "https:" || !["google.com", "www.google.com"].includes(url.hostname)
      || url.username || url.password || url.port || url.hash || url.pathname !== "/maps/embed" || !url.searchParams.get("pb")) return null
    return url.toString()
  } catch { return null }
}

export const enlaceUbicacion = (address: string) => `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(address)}`

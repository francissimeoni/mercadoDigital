import { useState } from "react"
import { enlaceUbicacion, mapaInsertable } from "../utils/storefrontLocation"

export default function StorefrontLocation({ address, mapUrl }: { address?: string | null; mapUrl?: string | null }) {
  const [open, setOpen] = useState(false)
  const src = mapaInsertable(mapUrl)
  if (!address?.trim() || !src) return null
  return <details className="sf-delivery sf-location" onToggle={e => setOpen(e.currentTarget.open)}>
    <summary><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true"><path d="M20 10c0 6-8 12-8 12S4 16 4 10a8 8 0 1 1 16 0Z"/><circle cx="12" cy="10" r="3"/></svg><span>¿Dónde estamos?</span><span className="sf-delivery-more" aria-hidden="true">+</span></summary>
    {open && <div className="sf-location-content"><p>{address}</p><iframe src={src} title={`Ubicación del negocio: ${address}`} loading="lazy" referrerPolicy="no-referrer-when-downgrade" allowFullScreen /><a href={enlaceUbicacion(address)} target="_blank" rel="noopener noreferrer">Cómo llegar ↗</a></div>}
  </details>
}

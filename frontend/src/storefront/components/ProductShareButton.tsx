import { useRef, useState } from "react"
import { getStorefrontProductoDetalle } from "../api/storefrontCatalogoApi"
import { getFinanciacionPublica } from "../api/financiacionApi"
import { enlaceDifusion, mensajeDifusion } from "../utils/difusion"
import { enlaceWhatsAppCompartir } from "../utils/whatsappShare"
import { WhatsAppIcon } from "./StorefrontWhatsAppFab"

export default function ProductShareButton({ host, revendedorId, productoId, asesorId }: {
  host: string; revendedorId: string; productoId: string; asesorId?: string
}) {
  const lock = useRef(false)
  const [busy, setBusy] = useState(false), [notice, setNotice] = useState("")
  const [prepared, setPrepared] = useState("")
  const share = async () => {
    if (lock.current || !host) return
    lock.current = true; setBusy(true); setNotice(""); setPrepared("")
    const popup = window.open("about:blank", "_blank")
    if (popup) popup.opener = null
    try {
      const [detail, financiacion] = await Promise.all([
        getStorefrontProductoDetalle(productoId, { tipo: "REVENDEDOR", revendedorId, host }),
        getFinanciacionPublica(host, productoId),
      ])
      if (!detail.precioPublicoArs || financiacion.precioContadoArs !== detail.precioPublicoArs) throw new Error("El precio cambió mientras preparábamos el mensaje. Volvé a compartir.")
      const message = mensajeDifusion([{ nombre: detail.nombrePublico, descripcion: detail.descripcion,
        precioPublicoArs: detail.precioPublicoArs, precioFinalIncluyeEnvio: detail.precioFinalIncluyeEnvio, financiacion }],
        enlaceDifusion(host, [productoId], asesorId), undefined, undefined, "visitante")
      if (popup) popup.location.href = enlaceWhatsAppCompartir(message)
      else { setPrepared(message); setNotice("El navegador bloqueó la ventana de WhatsApp. Podés copiar el mensaje.") }
    } catch (error) { popup?.close(); setNotice(error instanceof Error ? error.message : "No se pudo preparar el mensaje. Reintentá.") }
    finally { lock.current = false; setBusy(false) }
  }
  return <div className="sf-product-share"><button type="button" className="sf-share-button" disabled={busy || !host} onClick={() => void share()}><WhatsAppIcon className="h-4 w-4" />{busy ? "Preparando…" : "Compartir"}</button>
    {notice && <p role="status">{notice}</p>}
    {prepared && <button type="button" className="sf-text-button" onClick={async () => {
      try { await navigator.clipboard.writeText(prepared); setNotice("Mensaje copiado.") }
      catch { setNotice("No pudimos copiarlo automáticamente. Seleccioná y copiá el mensaje de abajo.") }
    }}>Copiar mensaje</button>}
    {prepared && <textarea aria-label="Mensaje para compartir" readOnly value={prepared} rows={7} />}
  </div>
}

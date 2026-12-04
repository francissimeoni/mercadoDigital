import type { FinanciacionPublica } from "../types/financiacion"
import { formatPrecioArs } from "./catalogoPublico"
import { nombreFinanciacion } from "./financiacion"

export type ProductoDifusion = {
  nombre: string; descripcion: string | null; precioPublicoArs: string
  precioFinalIncluyeEnvio?: boolean; financiacion?: FinanciacionPublica
}

function textoPlano(value: string) {
  const doc = new DOMParser().parseFromString(value, "text/html")
  doc.querySelectorAll("script, style, template, noscript").forEach(node => node.remove())
  doc.querySelectorAll("br, p, div, li, h1, h2, h3").forEach(node => node.append(doc.createTextNode("\n")))
  return (doc.body.textContent ?? "").replace(/[*_~`]/g, "").replace(/\p{Extended_Pictographic}|\p{Regional_Indicator}|\uFE0F|\u200D|\u20E3/gu, "").replace(/\s+/g, " ").trim()
}

export function descripcionDifusion(value: string | null) {
  const text = textoPlano(value ?? "")
  if (text.length <= 160) return text
  const first = text.match(/^.{20,159}?[.!?](?:\s|$)/)?.[0]?.trim()
  return first ?? text.slice(0, 157).replace(/\s+\S*$/, "") + "…"
}

export function mensajeDifusion(items: ProductoDifusion[], url: string, storeName?: string, asesor?: string, contexto: "tienda" | "visitante" = "tienda") {
  const blocks = items.map(item => {
    const financiacion = item.financiacion?.precioContadoArs === item.precioPublicoArs ? item.financiacion : undefined
    const cuotas = financiacion?.planes.map(plan => {
      const nombre = textoPlano(nombreFinanciacion(plan))
      return `${nombre ? nombre + " · " : ""}${plan.cuotas} ${plan.cuotas === 1 ? "cuota" : "cuotas"} de ${formatPrecioArs(plan.valorCuotaArs)}`
    }) ?? []
    return [`*${textoPlano(item.nombre)}*`, descripcionDifusion(item.descripcion),
      `Contado o transferencia: *${formatPrecioArs(item.precioPublicoArs)}*`,
      cuotas.length ? "💳 Financiación disponible:\n" + cuotas.join("\n") : "",
      item.precioFinalIncluyeEnvio ? "🚚 ¡Envío incluido!" : ""].filter(Boolean).join("\n\n")
  })
  return [items.length > 1 && storeName ? `*${textoPlano(storeName)}*` : "", ...blocks,
    asesor ? `Te asesora: ${textoPlano(asesor)}.` : "", contexto === "visitante" ? "Consultá disponibilidad y coordiná tu compra con el negocio." : "Escribinos y coordinamos tu compra.", url].filter(Boolean).join("\n\n")
}

export function enlaceDifusion(host: string, ids: string[], asesorId?: string) {
  const url = new URL(ids.length === 1 ? `/api/public/share/producto/${encodeURIComponent(ids[0])}` : "/catalogo", `https://${host}`)
  if (ids.length !== 1) url.searchParams.set("lista", ids.join(","))
  if (asesorId) url.searchParams.set("asesorId", asesorId)
  return url.toString()
}

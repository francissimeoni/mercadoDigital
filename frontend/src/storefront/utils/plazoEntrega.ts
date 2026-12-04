/** Un solo campo acepta días fijos o un rango, sin cálculos de fechas. */
export function parsePlazoEntrega(value: string) {
  if (!value.trim()) return { plazoEntregaDias: null, plazoEntregaHastaDias: null }
  const match = value.trim().match(/^(\d{1,3})(?:\s*(?:-|–|a)\s*(\d{1,3}))?$/i)
  if (!match) return null
  const desde = Number(match[1]), hasta = match[2] ? Number(match[2]) : desde
  if (desde < 1 || hasta > 365 || hasta < desde) return null
  return { plazoEntregaDias: desde, plazoEntregaHastaDias: hasta === desde ? null : hasta }
}

export function formatPlazoEntrega(desde?: number | null, hasta?: number | null) {
  if (!desde) return ""
  if (hasta && hasta > desde) return `${desde} a ${hasta} días hábiles`
  return `${desde} ${desde === 1 ? "día hábil" : "días hábiles"}`
}

export function inputPlazoEntrega(desde?: number | null, hasta?: number | null) {
  if (!desde) return ""
  return hasta && hasta > desde ? `${desde} a ${hasta}` : String(desde)
}

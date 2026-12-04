import type { StorefrontSession } from "./storefrontSession"

export function teamHome(session: StorefrontSession | null) {
  if (session?.roles.some(r => r === "REVENDEDOR" || r === "ADMIN_MD")) return "/mi-tienda"
  if (session?.roles.includes("ASESOR_VENTA") && session.asesorId) return "/mi-panel"
  return null
}

export function teamDestination(session: StorefrontSession, requested: string | null) {
  const home = teamHome(session)
  if (!home) return "/catalogo"
  if (!requested || /[\\\r\n]/.test(requested)) return home
  try {
    const url = new URL(requested, "https://equipo.local")
    if (!requested.startsWith("/") || url.origin !== "https://equipo.local" || url.pathname !== home) return home
    return url.pathname + url.search
  } catch { return home }
}

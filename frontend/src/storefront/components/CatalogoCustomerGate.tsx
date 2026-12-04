import { useEffect, type ReactNode } from "react"
import { Navigate, useLocation } from "react-router-dom"
import { useTenant } from "../../tenant/useTenant"
import { useStorefrontAuth } from "../auth/useStorefrontAuth"
import { teamHome } from "../auth/teamAccess"

export default function CatalogoCustomerGate({ children }: { children: ReactNode }) {
  const tenant = useTenant(), location = useLocation()
  const { session, logout } = useStorefrontAuth()
  const catalogo = tenant.storefront?.modoCatalogo
  useEffect(() => { if (catalogo && session && !teamHome(session)) logout() }, [catalogo, session, logout])
  if (tenant.status === "idle" || tenant.isLoading) return <p role="status">Cargando…</p>
  if (tenant.status !== "resolved") return <p role="alert">No se pudo cargar la tienda.</p>
  if (catalogo) {
    const search = new URLSearchParams()
    const current = new URLSearchParams(location.search)
    for (const key of ["storefrontHost", "lista", "asesorId", "asesor"]) {
      const value = current.get(key)
      if (value) search.set(key, value)
    }
    return <Navigate replace to={{ pathname: "/catalogo", search: search.toString() }} />
  }
  return children
}

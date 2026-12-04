import type { ReactNode } from "react"
import { useQuery } from "@tanstack/react-query"
import { Navigate, useLocation } from "react-router-dom"
import { useTenant } from "../../tenant/useTenant"
import { useStorefrontAuth } from "../auth/useStorefrontAuth"
import { teamHome } from "../auth/teamAccess"
import { getEquipoSesion } from "../api/equipoApi"
import { DashboardState } from "../dashboard/ui"

export default function StorefrontTeamGate({ children, advisor = false }: { children: ReactNode; advisor?: boolean }) {
  const tenant = useTenant(), auth = useStorefrontAuth(), location = useLocation()
  const home = teamHome(auth.session)
  const ready = tenant.status === "resolved" && !!tenant.host && !!auth.session && !!home
  const access = useQuery({ queryKey: ["equipo-sesion", tenant.host, auth.session?.email], queryFn: () => getEquipoSesion(tenant.host!),
    enabled: ready, retry: false, staleTime: 0, refetchOnMount: "always", refetchInterval: 60_000 })
  if (tenant.isLoading || tenant.status === "idle") return <DashboardState>Cargando…</DashboardState>
  if (tenant.status !== "resolved") return <DashboardState error retry={() => void tenant.refresh()}>No se pudo cargar la tienda.</DashboardState>
  if (!auth.session) return <Navigate replace to={`/ingresar?redirect=${encodeURIComponent(location.pathname + location.search)}`} />
  if (!home || auth.session.revendedorId !== tenant.revendedorId) return <Navigate replace to="/catalogo" />
  if (!tenant.storefront?.modoCatalogo) return <Navigate replace to="/catalogo" />
  if (access.isPending) return <DashboardState>Cargando…</DashboardState>
  if (access.isError) return <DashboardState error retry={() => void access.refetch()}>No se pudo abrir el panel.</DashboardState>
  if (advisor && !access.data.asesorId) return <Navigate replace to="/mi-tienda" />
  if (!advisor && access.data.asesorId) return <Navigate replace to="/mi-panel" />
  return children
}

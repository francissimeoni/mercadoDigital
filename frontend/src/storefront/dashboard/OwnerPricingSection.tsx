import { useState } from "react"
import { useQuery, useQueryClient } from "@tanstack/react-query"
import { useSearchParams } from "react-router-dom"
import * as api from "../api/catalogoAdminApi"
import { ConfigEditor, CategoryManager } from "../components/CatalogoAdminSection"
import OwnerFinanciacionSection from "./OwnerFinanciacionSection"
import { DashboardState } from "./ui"

const sections = [{ id: "cotizacion", label: "Cotización" }, { id: "envios", label: "Envíos" }, { id: "financiacion", label: "Financiación" }] as const
type Section = typeof sections[number]["id"]

export default function OwnerPricingSection({ id, notify }: { id: string; notify: (message: string) => void }) {
  const [params, setParams] = useSearchParams()
  const section: Section = sections.find(s => s.id === params.get("apartado"))?.id ?? (window.location.hash === "#catalogo-envios" ? "envios" : "cotizacion")
  // Mantener montados los formularios visitados conserva sus borradores al cambiar de apartado.
  const [visited, setVisited] = useState<Section[]>([section])
  const client = useQueryClient()
  const options = { staleTime: Infinity, refetchOnWindowFocus: false, refetchOnReconnect: false }
  const config = useQuery({ ...options, queryKey: ["catalogo-config", id], queryFn: () => api.getConfigCatalogo(id) })
  const categories = useQuery({ ...options, queryKey: ["catalogo-envios", id], queryFn: () => api.getCategoriasEnvio(id) })
  const products = useQuery({ ...options, queryKey: ["catalogo-productos", id], queryFn: () => api.getProductosCatalogo(id) })
  const refresh = async () => {
    await Promise.all(["catalogo-config", "catalogo-envios", "catalogo-productos", "catalogo-ficha", "storefront-catalogo", "storefront-producto-detalle", "storefront-financiacion"].map(key =>
      client.invalidateQueries({ queryKey: key.startsWith("storefront-") ? [key] : [key, id] })))
  }
  if (config.isPending || categories.isPending || products.isPending) return <DashboardState>Cargando precios y condiciones...</DashboardState>
  if (!config.data || !categories.data || !products.data) return <DashboardState error retry={() => { void config.refetch(); void categories.refetch(); void products.refetch() }}>No se pudieron cargar los precios y condiciones.</DashboardState>
  return <div className="space-y-5">
    <nav aria-label="Condiciones comerciales" className="pricing-navigation">{sections.map(s => <button key={s.id} type="button" aria-pressed={section === s.id} onClick={() => {
      setVisited(current => current.includes(s.id) ? current : [...current, s.id])
      setParams(current => { const next = new URLSearchParams(current); next.set("apartado", s.id); return next })
    }}>{s.label}</button>)}</nav>
    <div hidden={section !== "cotizacion"}><ConfigEditor id={id} initial={config.data} view="currency" refresh={refresh} notify={notify} /></div>
    <div hidden={section !== "envios"} className="space-y-5"><CategoryManager id={id} categories={categories.data} products={products.data} refresh={refresh} notify={notify} /><ConfigEditor id={id} initial={config.data} view="delivery" refresh={refresh} notify={notify} /></div>
    {(visited.includes("financiacion") || section === "financiacion") && <div hidden={section !== "financiacion"}><OwnerFinanciacionSection id={id} products={products.data} notify={notify} /></div>}
  </div>
}

import { useState } from "react"
import { Link, useSearchParams } from "react-router-dom"
import { useQuery } from "@tanstack/react-query"
import { useTenant } from "../../tenant/useTenant"
import { useStorefrontAuth } from "../auth/useStorefrontAuth"
import { getEquipoSesion } from "../api/equipoApi"
import { getStorefrontCatalogo } from "../api/storefrontCatalogoApi"
import StorefrontTeamGate from "../components/StorefrontTeamGate"
import StorefrontDocumentBranding from "../components/StorefrontDocumentBranding"
import ProductThumbnail from "../components/ProductThumbnail"
import FinanciacionCard from "../components/FinanciacionCard"
import OwnerDiffusionSection from "../dashboard/OwnerDiffusionSection"
import { DashboardHeading, DashboardState, Pagination, field, secondary } from "../dashboard/ui"
import { formatPrecioArs } from "../utils/catalogoPublico"

export default function StorefrontAdvisorPage() {
  return <StorefrontTeamGate advisor><AdvisorPanel /></StorefrontTeamGate>
}

function AdvisorPanel() {
  const tenant = useTenant(), auth = useStorefrontAuth()
  const [params, setParams] = useSearchParams()
  const [search, setSearch] = useState(""), [page, setPage] = useState(0), [notice, setNotice] = useState("")
  const section = params.get("tab") === "difusion" ? "difusion" : "productos"
  const access = useQuery({ queryKey: ["equipo-sesion", tenant.host, auth.session?.email], queryFn: () => getEquipoSesion(tenant.host!), staleTime: 60_000 })
  const catalog = useQuery({ queryKey: ["storefront-catalogo", { host: tenant.host }], queryFn: () => getStorefrontCatalogo({ tipo: "REVENDEDOR", revendedorId: tenant.revendedorId!, host: tenant.host }), refetchInterval: 60_000 })
  const products = (catalog.data ?? []).filter(p => p.precioPublicoArs && p.nombrePublico.toLocaleLowerCase("es").includes(search.toLocaleLowerCase("es")))
  const pages = Math.max(1, Math.ceil(products.length / 12)), current = Math.min(page, pages - 1)
  function navigate(tab: string, product?: string) {
    setNotice("")
    setParams(product ? { tab, producto: product } : { tab })
  }
  return <div className="dashboard-shell min-h-screen bg-slate-50 text-slate-950">
    <StorefrontDocumentBranding branding={tenant.branding} isReady />
    <a className="sf-skip" href="#advisor-main">Saltar al contenido</a>
    <header className="border-b border-slate-200 bg-white"><div className="mx-auto flex max-w-[1600px] flex-wrap items-center justify-between gap-3 px-5 py-4">
      <div><p className="text-sm font-semibold">{tenant.branding?.nombreComercial}</p><p className="mt-1 text-xs text-slate-500">{access.data?.nombre}</p></div>
      <div className="flex items-center gap-5 text-sm"><Link to="/catalogo">Ver catálogo</Link><button type="button" onClick={() => { auth.logout(); window.location.assign("/catalogo") }}>Cerrar sesión</button></div>
    </div></header>
    <div className="mx-auto grid max-w-[1600px] items-start gap-5 px-4 py-5 sm:px-6 lg:grid-cols-[224px_minmax(0,1fr)] lg:gap-7 lg:py-7">
      <nav aria-label="Secciones del panel" className="flex gap-2 lg:block lg:space-y-1">{["productos", "difusion"].map(tab => <button key={tab} type="button" aria-current={section === tab ? "page" : undefined} className="dashboard-nav-item w-full text-left" onClick={() => navigate(tab)}>{tab === "productos" ? "Productos" : "Difusión"}</button>)}</nav>
      <main id="advisor-main" tabIndex={-1} className="min-w-0 space-y-5">
        {notice && <p role="status" className="rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-sm">{notice}</p>}
        {section === "difusion" ? access.data && <OwnerDiffusionSection key={params.get("producto") ?? "lista"} id={tenant.revendedorId!} host={tenant.host!} storeName={tenant.branding?.nombreComercial ?? ""} slogan="" notify={setNotice} equipo={access.data} initialSelection={params.get("producto") ?? undefined} /> : <>
          <DashboardHeading title="Productos" />
          <label className="block text-sm">Buscar producto<input type="search" className={field} value={search} onChange={e => { setSearch(e.target.value); setPage(0) }} /></label>
          {catalog.isPending ? <DashboardState>Cargando productos…</DashboardState> : catalog.isError ? <DashboardState error retry={() => void catalog.refetch()}>No se pudieron cargar los productos.</DashboardState> : <>
            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">{products.slice(current * 12, (current + 1) * 12).map(product => <article key={product.productoId} className="flex min-w-0 flex-col gap-3 rounded-xl border border-slate-200 bg-white p-4">
              <ProductThumbnail src={product.imagenPrincipal} />
              <Link className="break-words font-medium" to={`/producto/${encodeURIComponent(product.productoId)}?asesorId=${encodeURIComponent(access.data?.asesorId ?? "")}`}>{product.nombrePublico}</Link>
              <p className="font-semibold">{formatPrecioArs(product.precioPublicoArs!)}</p>
              <FinanciacionCard plan={product.financiacionDestacada} />
              <button className={`${secondary} mt-auto`} type="button" onClick={() => navigate("difusion", product.productoId)}>Compartir</button>
            </article>)}</div>
            {!products.length && <DashboardState>No hay productos con esta búsqueda.</DashboardState>}
            <Pagination page={current} pages={pages} change={setPage} />
          </>}
        </>}
      </main>
    </div>
  </div>
}

import { useState, type FormEvent } from "react"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { getFinanciacion, previewFinanciacion, saveFinanciacion } from "../api/financiacionApi"
import type { ConfigFinanciacion, InputFinanciacion, PreviewFinanciacion } from "../types/financiacion"
import type { ProductoCatalogo } from "../api/catalogoAdminApi"
import { catalogoError, useCatalogoDraft } from "../hooks/useCatalogoDraft"
import { decimalCatalogo } from "../utils/catalogoDecimal"
import { formatPrecioArs } from "../utils/catalogoPublico"
import FinanciacionPlans from "../components/FinanciacionPlans"
import { button, field, secondary, DashboardState } from "./ui"

function porcentajeValido(value: string) {
  const decimal = decimalCatalogo(value, 2)
  return decimal !== null && BigInt(decimal.replace(".", "")) <= 1000000n
}

export default function OwnerFinanciacionSection({ id, products, notify }: {
  id: string; products: ProductoCatalogo[]; notify: (text: string) => void
}) {
  const query = useQuery({ queryKey: ["owner-financiacion", id], queryFn: () => getFinanciacion(id),
    staleTime: Infinity, refetchOnWindowFocus: false, refetchOnReconnect: false })
  const [generation, setGeneration] = useState(0)
  if (query.isPending) return <DashboardState>Cargando financiación...</DashboardState>
  if (!query.data) return <DashboardState error retry={() => void query.refetch()}>No se pudo cargar la financiación.</DashboardState>
  return <FinanciacionEditor key={`${id}-${generation}`} id={id} initial={query.data} products={products} notify={notify}
    reload={async () => { const result = await query.refetch(); if (result.isSuccess) setGeneration(value => value + 1) }} />
}

export function FinanciacionEditor({ id, initial, products, notify, reload }: {
  id: string; initial: ConfigFinanciacion; products: ProductoCatalogo[]; notify: (text: string) => void; reload: () => Promise<unknown>
}) {
  const client = useQueryClient()
  const [snapshot, setSnapshot] = useState(initial)
  const [form, setForm] = useState(initial)
  const disponibles = products.filter(p => p.activo && p.calculo.estado === "LISTO")
  const [productoId, setProductoId] = useState(disponibles[0]?.productoId ?? "")
  const [review, setReview] = useState<{ key: string; data: PreviewFinanciacion } | null>(null)
  const [validation, setValidation] = useState<string | null>(null)
  const dirty = JSON.stringify(form) !== JSON.stringify(snapshot)
  useCatalogoDraft(dirty)
  // Un cambio de precio invalida la revisión aunque el borrador no se haya modificado.
  const producto = disponibles.find(p => p.productoId === productoId)
  const key = JSON.stringify([form, productoId, producto?.calculo.precioPublicoArs])
  const reviewed = review?.key === key
  const input = (): InputFinanciacion => ({ ...form, productoId: producto?.productoId ?? null, planes: form.planes.map(p => {
    const porcentaje = decimalCatalogo(p.recargoPorcentaje, 2)
    if (porcentaje === null) throw new Error("Revisá los porcentajes: usá coma o punto decimal y hasta dos decimales.")
    return { ...p, recargoPorcentaje: porcentaje }
  }) })
  const preview = useMutation({ mutationFn: (request: { key: string; input: InputFinanciacion }) => previewFinanciacion(id, request.input),
    onSuccess: (data, request) => setReview({ key: request.key, data }) })
  const save = useMutation({ mutationFn: () => saveFinanciacion(id, { ...input(), previewToken: review?.data.token }),
    onError: () => setReview(null), onSuccess: async data => {
      setSnapshot(data); setForm(data); setReview(null)
      client.setQueryData(["owner-financiacion", id], data)
      await client.invalidateQueries({ queryKey: ["storefront-financiacion"] })
      notify(data.habilitada && data.planes.some(p => p.activo) ? "Financiación guardada. Los planes activos se muestran en tus productos." : "Configuración guardada. La financiación está oculta en tus productos.")
    } })
  const busy = preview.isPending || save.isPending
  const updatePlan = (index: number, changes: Partial<ConfigFinanciacion["planes"][number]>) => {
    setForm(current => ({ ...current, planes: current.planes.map((p, i) => i === index ? { ...p, ...changes } : changes.destacado ? { ...p, destacado: false } : p) }))
  }
  const submit = (event: FormEvent) => {
    event.preventDefault(); if (busy) return
    setValidation(null)
    if (form.planes.some(p => !Number.isInteger(p.cuotas) || p.cuotas < 1 || p.cuotas > 120)) { setValidation("Ingresá entre 1 y 120 cuotas por plan."); return }
    if (form.planes.some(p => !porcentajeValido(p.recargoPorcentaje))) { setValidation("Revisá los porcentajes indicados en cada plan."); return }
    if (reviewed) save.mutate()
    else {
      try { preview.mutate({ key, input: input() }) }
      catch (error) { setValidation(catalogoError(error)) }
    }
  }
  return <form className="dashboard-panel space-y-5" onSubmit={submit}>
    <div><h2 className="text-lg font-semibold">Financiación con tarjeta</h2><p className="dashboard-help mt-2">Configurá los planes de tu negocio. Se calculan sobre el precio público de contado, con dólar y envío ya incorporados. La compra y el pago se coordinan directamente con el negocio.</p></div>
    <fieldset disabled={busy} className="min-w-0 space-y-5">
      <label className="dashboard-check"><input type="checkbox" role="switch" checked={form.habilitada} onChange={e => setForm({ ...form, habilitada: e.target.checked })} />Ofrecer financiación con tarjeta</label>
      {!form.habilitada && <p className="dashboard-help">La financiación está desactivada. Podés preparar y conservar tus planes sin mostrarlos en el catálogo.</p>}
      {form.habilitada && !form.planes.some(p => p.activo) && <p role="status" className="rounded-xl bg-amber-50 p-3 text-sm text-amber-900">Activá al menos un plan para mostrar financiación en las fichas.</p>}
      {form.planes.map((plan, index) => <fieldset key={plan.id} className="financing-plan min-w-0">
        <legend className="font-semibold">Plan {index + 1}</legend>
        <div className="financing-plan-fields">
          <label>Nombre del plan <span className="dashboard-help">(opcional)</span><input className={field} maxLength={80} placeholder="Ej.: Zeta o Cuotas Mega 3" value={plan.nombre ?? ""} onChange={e => updatePlan(index, { nombre: e.target.value })} /></label>
          <label>Cantidad de cuotas<input className={field} type="number" required min={1} max={120} step={1} value={plan.cuotas || ""} onChange={e => updatePlan(index, { cuotas: Number(e.target.value) })} /></label>
          <label>Recargo total sobre contado (%)<input className={field} required inputMode="decimal" aria-invalid={!porcentajeValido(plan.recargoPorcentaje)} aria-describedby={`porcentaje-${plan.id}`} value={plan.recargoPorcentaje} onChange={e => updatePlan(index, { recargoPorcentaje: e.target.value })} /><span id={`porcentaje-${plan.id}`} className={porcentajeValido(plan.recargoPorcentaje) ? "dashboard-help" : "dashboard-error"}>{porcentajeValido(plan.recargoPorcentaje) ? "Solo visible en tu panel." : "Ingresá de 0 a 10000, con hasta dos decimales."}</span></label>
        </div>
        <div className="financing-plan-actions">
          <label className="dashboard-check"><input type="checkbox" checked={plan.activo} onChange={e => updatePlan(index, { activo: e.target.checked, destacado: e.target.checked && plan.destacado })} />Activo</label>
          <label className="dashboard-check"><input type="checkbox" checked={plan.destacado} disabled={!plan.activo} onChange={e => updatePlan(index, { destacado: e.target.checked })} />Destacar en la ficha</label>
          <button type="button" className="dashboard-link text-red-800" onClick={() => setForm({ ...form, planes: form.planes.filter(p => p.id !== plan.id) })}>Eliminar plan {index + 1}</button>
        </div>
      </fieldset>)}
      <button type="button" className={secondary} disabled={form.planes.length >= 30} onClick={() => setForm({ ...form, planes: [...form.planes, { id: crypto.randomUUID(), nombre: "", cuotas: 3, recargoPorcentaje: "0.00", activo: true, destacado: false }] })}>Agregar plan</button>
      <p className="dashboard-help">Si no elegís un destacado, se muestra el plan activo con más cuotas. Podés ofrecer varios planes con la misma cantidad de cuotas.</p>
      <label className="block text-sm">Tarjetas y condiciones <span className="dashboard-help">(opcional)</span><textarea className={field} maxLength={1000} rows={3} value={form.condiciones ?? ""} onChange={e => setForm({ ...form, condiciones: e.target.value })} placeholder="Ej.: Visa y Mastercard. Consultá disponibilidad con el negocio." /></label>
      <label className="block text-sm">Producto para la vista previa<select className={field} value={producto?.productoId ?? ""} onChange={e => setProductoId(e.target.value)}><option value="">Sin producto</option>{disponibles.map(p => <option key={p.productoId} value={p.productoId}>{p.nombre}</option>)}</select></label>
      {!producto && <p className="dashboard-help">Podés guardar la configuración. Elegí un producto publicado para revisar los importes de las cuotas.</p>}
    </fieldset>
    {reviewed && review && <section className="min-w-0 rounded-xl border border-emerald-200 bg-emerald-50 p-4" aria-label="Vista previa de financiación" aria-live="polite">
      <h3 className="font-semibold">Así se verá en el catálogo</h3>
      {review.data.precioContadoArs && <><p className="mt-2 break-words">{review.data.nombreProducto}</p><p className="text-sm">Contado o transferencia: <strong>{formatPrecioArs(review.data.precioContadoArs)}</strong></p></>}
      {review.data.financiacion.planes.length > 0 ? <FinanciacionPlans data={review.data.financiacion} /> : <p className="dashboard-help mt-2">{!form.habilitada ? "El bloque de financiación estará oculto." : !form.planes.some(p => p.activo) ? "El bloque estará oculto hasta que actives un plan." : "Configuración revisada. Seleccioná un producto para ver los importes."}</p>}
    </section>}
    {(validation || preview.isError || save.isError) && <p role="alert" className="dashboard-error">{validation ?? catalogoError(save.error ?? preview.error)}</p>}
    <div className="flex flex-wrap items-center gap-3"><button className={button} disabled={busy}>{busy ? "Procesando..." : reviewed ? "Confirmar y guardar financiación" : "Revisar financiación"}</button><button type="button" className={secondary} disabled={busy} onClick={() => { if (!dirty || window.confirm("¿Descartar el borrador y recargar la financiación guardada?")) void reload() }}>Recargar configuración</button></div>
  </form>
}

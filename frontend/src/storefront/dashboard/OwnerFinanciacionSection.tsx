import { useRef, useState, type FormEvent } from "react"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { getFinanciacion, saveFinanciacion } from "../api/financiacionApi"
import type { ConfigFinanciacion, InputFinanciacion } from "../types/financiacion"
import { catalogoError, useCatalogoDraft } from "../hooks/useCatalogoDraft"
import { decimalCatalogo } from "../utils/catalogoDecimal"
import { button, field, secondary, DashboardState } from "./ui"

function porcentajeValido(value: string) {
  const decimal = decimalCatalogo(value, 2)
  return decimal !== null && BigInt(decimal.replace(".", "")) <= 1000000n
}

export default function OwnerFinanciacionSection({ id, notify }: {
  id: string; notify: (text: string) => void
}) {
  const query = useQuery({ queryKey: ["owner-financiacion", id], queryFn: () => getFinanciacion(id),
    staleTime: Infinity, refetchOnWindowFocus: false, refetchOnReconnect: false })
  const [generation, setGeneration] = useState(0)
  if (query.isPending) return <DashboardState>Cargando financiación...</DashboardState>
  if (!query.data) return <DashboardState error retry={() => void query.refetch()}>No se pudo cargar la financiación.</DashboardState>
  return <FinanciacionEditor key={`${id}-${generation}`} id={id} initial={query.data} notify={notify}
    reload={async () => { const result = await query.refetch(); if (result.isSuccess) setGeneration(value => value + 1) }} />
}

export function FinanciacionEditor({ id, initial, notify, reload }: {
  id: string; initial: ConfigFinanciacion; notify: (text: string) => void; reload: () => Promise<unknown>
}) {
  const client = useQueryClient()
  const [snapshot, setSnapshot] = useState(initial)
  const [form, setForm] = useState(initial)
  const [submitted, setSubmitted] = useState(false)
  const [saved, setSaved] = useState(false)
  const lock = useRef(false)
  const dirty = JSON.stringify(form) !== JSON.stringify(snapshot)
  useCatalogoDraft(dirty)
  const save = useMutation({ mutationFn: (input: InputFinanciacion) => saveFinanciacion(id, input),
    onSuccess: async data => {
      setSnapshot(data); setForm(data); setSubmitted(false); setSaved(true)
      client.setQueryData(["owner-financiacion", id], data)
      await Promise.all(["storefront-financiacion", "diffusion-details"].map(key => client.invalidateQueries({ queryKey: [key] })))
      notify("Cambios guardados")
    },
    onSettled: () => { lock.current = false },
  })
  const updatePlan = (index: number, changes: Partial<ConfigFinanciacion["planes"][number]>) => {
    setSaved(false)
    setForm(current => ({ ...current, planes: current.planes.map((p, i) => i === index ? { ...p, ...changes } : changes.destacado ? { ...p, destacado: false } : p) }))
  }
  const submit = (event: FormEvent) => {
    event.preventDefault()
    if (lock.current) return
    setSubmitted(true); setSaved(false)
    if (form.planes.some(p => !Number.isInteger(p.cuotas) || p.cuotas < 1 || p.cuotas > 120 || !porcentajeValido(p.recargoPorcentaje))) return
    lock.current = true
    save.mutate({ ...form, planes: form.planes.map(p => ({ ...p, recargoPorcentaje: decimalCatalogo(p.recargoPorcentaje, 2)! })) })
  }
  return <form className="dashboard-panel financing-editor" onSubmit={submit} noValidate>
    <h2 className="text-lg font-semibold">Financiación con tarjeta</h2>
    <fieldset disabled={save.isPending} className="min-w-0">
      <label className="dashboard-check financing-toggle"><input type="checkbox" role="switch" checked={form.habilitada} onChange={e => { setForm({ ...form, habilitada: e.target.checked }); setSaved(false) }} />Ofrecer financiación</label>
      <p className="dashboard-help">El recargo solo se muestra en tu panel.</p>
      {form.habilitada && !form.planes.some(p => p.activo) && <p role="status" className="dashboard-help mt-2">Activá un plan para mostrar financiación en tus productos.</p>}
      <div className="financing-table">
        <div className="financing-table-head" aria-hidden="true"><span>Nombre opcional</span><span>Cuotas</span><span>Recargo %</span><span>Activo</span><span>Destacado</span><span /></div>
        {form.planes.map((plan, index) => {
          const cuotasError = submitted && (!Number.isInteger(plan.cuotas) || plan.cuotas < 1 || plan.cuotas > 120)
          const porcentajeError = submitted && !porcentajeValido(plan.recargoPorcentaje)
          return <fieldset key={plan.id} className="financing-plan" aria-label={`Plan ${index + 1}`}>
            <label className="financing-name-field"><span className="sr-only">Nombre del plan {index + 1} (opcional)</span><input className={field} maxLength={80} placeholder="Nombre opcional" value={plan.nombre ?? ""} onChange={e => updatePlan(index, { nombre: e.target.value })} /></label>
            <label className="financing-cuotas-field"><span className="financing-mobile-label">Cuotas</span><input className={field} aria-label={`Cuotas del plan ${index + 1}`} type="number" min={1} max={120} step={1} aria-invalid={cuotasError} aria-describedby={cuotasError ? `cuotas-${plan.id}` : undefined} value={plan.cuotas || ""} onChange={e => updatePlan(index, { cuotas: Number(e.target.value) })} />
              {cuotasError && <span id={`cuotas-${plan.id}`} className="dashboard-error">Entre 1 y 120 cuotas.</span>}</label>
            <label className="financing-recargo-field"><span className="financing-mobile-label">Recargo %</span><input className={field} aria-label={`Recargo del plan ${index + 1}`} inputMode="decimal" aria-invalid={porcentajeError} aria-describedby={porcentajeError ? `porcentaje-${plan.id}` : undefined} value={plan.recargoPorcentaje} onChange={e => updatePlan(index, { recargoPorcentaje: e.target.value })} />
              {porcentajeError && <span id={`porcentaje-${plan.id}`} className="dashboard-error">De 0 a 10000; hasta dos decimales.</span>}</label>
            <label className="dashboard-check financing-active"><input type="checkbox" aria-label={`Plan ${index + 1} activo`} checked={plan.activo} onChange={e => updatePlan(index, { activo: e.target.checked, destacado: e.target.checked && plan.destacado })} /><span className="financing-mobile-label">Activo</span></label>
            <label className="dashboard-check financing-featured"><input type="radio" name="plan-destacado" aria-label={`Destacar plan ${index + 1}`} checked={plan.destacado} disabled={!plan.activo} onChange={() => updatePlan(index, { destacado: true })} /><span className="financing-mobile-label">Destacar</span></label>
            <button type="button" className="financing-delete" aria-label={`Eliminar plan ${index + 1}`} onClick={() => { setForm({ ...form, planes: form.planes.filter(p => p.id !== plan.id) }); setSaved(false) }}>
              <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6"><path d="M3 6h18M9 6V3h6v3M5 6l1 15h12l1-15M10 10v7m4-7v7" /></svg>
            </button>
          </fieldset>
        })}
      </div>
      <button type="button" className="dashboard-link financing-add" disabled={form.planes.length >= 30} onClick={() => { setForm({ ...form, planes: [...form.planes, { id: crypto.randomUUID(), nombre: "", cuotas: 0, recargoPorcentaje: "", activo: true, destacado: false }] }); setSaved(false) }}>+ Agregar plan</button>
      <details className="financing-extra"><summary>Condiciones opcionales</summary><label className="block text-sm"><span className="sr-only">Tarjetas y condiciones</span><textarea className={field} maxLength={1000} rows={2} value={form.condiciones ?? ""} onChange={e => { setForm({ ...form, condiciones: e.target.value }); setSaved(false) }} placeholder="Ej.: Visa y Mastercard." /></label></details>
    </fieldset>
    {save.isError && <p role="alert" className="dashboard-error">{catalogoError(save.error)}</p>}
    {submitted && form.planes.some(p => !Number.isInteger(p.cuotas) || p.cuotas < 1 || p.cuotas > 120 || !porcentajeValido(p.recargoPorcentaje)) && <p role="alert" className="dashboard-error">Revisá los campos marcados.</p>}
    <div className="financing-savebar">
      <span role="status" className="dashboard-help">{saved ? "Cambios guardados" : dirty ? "Cambios sin guardar" : ""}</span>
      <button type="button" className={secondary} disabled={save.isPending} onClick={() => { if (!dirty || window.confirm("¿Descartar el borrador y recargar la financiación guardada?")) void reload() }}>Recargar</button>
      <button className={button} disabled={save.isPending}>{save.isPending ? "Guardando..." : "Guardar cambios"}</button>
    </div>
  </form>
}

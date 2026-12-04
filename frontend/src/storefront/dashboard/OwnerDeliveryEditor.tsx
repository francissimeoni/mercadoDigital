import { useState } from "react"
import { useMutation } from "@tanstack/react-query"
import { saveEntrega, type ConfigCatalogo } from "../api/catalogoAdminApi"
import { catalogoError, useCatalogoDraft } from "../hooks/useCatalogoDraft"
import { button, field } from "./ui"
import { inputPlazoEntrega, parsePlazoEntrega } from "../utils/plazoEntrega"

const values = (config: ConfigCatalogo) => ({ condicionesEntrega: config.condicionesEntrega ?? "",
  plazo: inputPlazoEntrega(config.plazoEntregaDias, config.plazoEntregaHastaDias), mostrarPlazoEntrega: config.mostrarPlazoEntrega ?? false })

export default function OwnerDeliveryEditor({ id, initial, refresh, notify }: {
  id: string; initial: ConfigCatalogo; refresh: () => Promise<unknown>; notify: (message: string) => void
}) {
  const [form, setForm] = useState(() => values(initial))
  const [baseline, setBaseline] = useState(() => JSON.stringify(form))
  const [invalid, setInvalid] = useState(false)
  useCatalogoDraft(JSON.stringify(form) !== baseline)
  const save = useMutation({ mutationFn: () => saveEntrega(id, { condicionesEntrega: form.condicionesEntrega,
    ...parsePlazoEntrega(form.plazo)!, mostrarPlazoEntrega: form.mostrarPlazoEntrega, version: initial.version }),
    onSuccess: async saved => { const next = values(saved); setForm(next); setBaseline(JSON.stringify(next)); await refresh(); notify("Condiciones de entrega guardadas.") } })
  return <form className="dashboard-panel space-y-4" onSubmit={e => {
    e.preventDefault()
    const days = parsePlazoEntrega(form.plazo)
    const error = !days || (form.mostrarPlazoEntrega && days.plazoEntregaDias === null)
    setInvalid(error)
    if (!error && !save.isPending) save.mutate()
  }}>
    <h2 id="catalogo-condiciones-entrega" className="font-semibold">Condiciones y plazo de entrega</h2>
    <fieldset disabled={save.isPending} className="grid gap-4">
      <label className="text-sm">Condiciones y cobertura de entrega<textarea className={`${field} mt-1`} rows={3} maxLength={2000} value={form.condicionesEntrega} onChange={e => setForm({ ...form, condicionesEntrega: e.target.value })} /></label>
      <div className="grid items-start gap-3 sm:grid-cols-2"><label className="text-sm">Plazo de entrega (días hábiles)<input className={`${field} mt-1`} type="text" maxLength={20} placeholder="Ej.: 5 o 3 a 5" value={form.plazo} aria-invalid={invalid} aria-describedby={`delivery-days-help${invalid ? " delivery-days-error" : ""}`} onChange={e => { setInvalid(false); setForm({ ...form, plazo: e.target.value }) }} /><span id="delivery-days-help" className="mt-1 block text-xs text-slate-500">Indicá un plazo fijo (5) o un rango (3 a 5). Desde la confirmación de la compra.</span></label>
      <label className="flex items-start gap-2 text-sm sm:pt-8"><input type="checkbox" checked={form.mostrarPlazoEntrega} onChange={e => setForm({ ...form, mostrarPlazoEntrega: e.target.checked })} /><span>Mostrar plazo en las publicaciones</span></label></div>
      {invalid && <p id="delivery-days-error" role="alert" className="text-sm text-red-700">Ingresá un plazo como 5 o 3 a 5, entre 1 y 365 días. El máximo debe ser igual o mayor al mínimo.</p>}
    </fieldset>
    {save.isError && <p role="alert" className="text-sm text-red-700">{catalogoError(save.error)}</p>}
    <button className={button} disabled={save.isPending}>{save.isPending ? "Guardando…" : "Guardar cambios"}</button>
  </form>
}

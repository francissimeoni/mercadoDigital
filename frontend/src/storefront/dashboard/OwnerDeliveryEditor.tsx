import { useState } from "react"
import { useMutation } from "@tanstack/react-query"
import { saveEntrega, type ConfigCatalogo } from "../api/catalogoAdminApi"
import { catalogoError, useCatalogoDraft } from "../hooks/useCatalogoDraft"
import { button, field } from "./ui"

const values = (config: ConfigCatalogo) => ({ condicionesEntrega: config.condicionesEntrega ?? "",
  plazo: config.plazoEntregaDias?.toString() ?? "", mostrarPlazoEntrega: config.mostrarPlazoEntrega ?? false })

export default function OwnerDeliveryEditor({ id, initial, refresh, notify }: {
  id: string; initial: ConfigCatalogo; refresh: () => Promise<unknown>; notify: (message: string) => void
}) {
  const [form, setForm] = useState(() => values(initial))
  const [baseline, setBaseline] = useState(() => JSON.stringify(form))
  const [invalid, setInvalid] = useState(false)
  useCatalogoDraft(JSON.stringify(form) !== baseline)
  const save = useMutation({ mutationFn: () => saveEntrega(id, { condicionesEntrega: form.condicionesEntrega,
    plazoEntregaDias: form.plazo ? Number(form.plazo) : null, mostrarPlazoEntrega: form.mostrarPlazoEntrega, version: initial.version }),
    onSuccess: async saved => { const next = values(saved); setForm(next); setBaseline(JSON.stringify(next)); await refresh(); notify("Condiciones de entrega guardadas.") } })
  return <form className="dashboard-panel space-y-4" onSubmit={e => {
    e.preventDefault()
    const days = Number(form.plazo)
    const error = (form.plazo !== "" && (!Number.isInteger(days) || days < 1 || days > 365)) || (form.mostrarPlazoEntrega && !form.plazo)
    setInvalid(error)
    if (!error && !save.isPending) save.mutate()
  }}>
    <h2 id="catalogo-condiciones-entrega" className="font-semibold">Condiciones y plazo de entrega</h2>
    <fieldset disabled={save.isPending} className="grid gap-4">
      <label className="text-sm">Condiciones y cobertura de entrega<textarea className={`${field} mt-1`} rows={3} maxLength={2000} value={form.condicionesEntrega} onChange={e => setForm({ ...form, condicionesEntrega: e.target.value })} /></label>
      <div className="grid items-start gap-3 sm:grid-cols-2"><label className="text-sm">Plazo de entrega (días hábiles)<input className={`${field} mt-1`} type="number" min={1} max={365} step={1} value={form.plazo} aria-invalid={invalid} aria-describedby={`delivery-days-help${invalid ? " delivery-days-error" : ""}`} onChange={e => { setInvalid(false); setForm({ ...form, plazo: e.target.value }) }} /><span id="delivery-days-help" className="mt-1 block text-xs text-slate-500">Desde la confirmación de la compra. Se aplica a todos tus productos.</span></label>
      <label className="flex items-start gap-2 text-sm sm:pt-8"><input type="checkbox" checked={form.mostrarPlazoEntrega} onChange={e => setForm({ ...form, mostrarPlazoEntrega: e.target.checked })} /><span>Mostrar plazo en las publicaciones</span></label></div>
      {invalid && <p id="delivery-days-error" role="alert" className="text-sm text-red-700">Indicá un plazo entero de 1 a 365 días hábiles.</p>}
    </fieldset>
    {save.isError && <p role="alert" className="text-sm text-red-700">{catalogoError(save.error)}</p>}
    <button className={button} disabled={save.isPending}>{save.isPending ? "Guardando…" : "Guardar cambios"}</button>
  </form>
}

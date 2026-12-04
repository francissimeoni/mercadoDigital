import type { StorefrontContent } from "../api/storefrontOwnerApi"
import { mapaInsertable, enlaceUbicacion } from "../utils/storefrontLocation"
import { field } from "./ui"

export default function OwnerLocationFields({ form, change, submitted }: {
  form: StorefrontContent; change: (value: Partial<StorefrontContent>) => void; submitted: boolean
}) {
  const map = mapaInsertable(form.mapaEmbedUrl)
  const missingAddress = submitted && form.publicarUbicacion && !form.direccionComercial?.trim()
  const invalidMap = submitted && ((form.mapaEmbedUrl?.trim() && !map) || (form.publicarUbicacion && !map))
  return <fieldset className="grid gap-3 rounded-2xl border border-slate-200 bg-slate-50 p-4">
    <legend className="px-1 font-semibold">Ubicación del negocio</legend>
    <label className="text-sm">Dirección comercial<input className={`${field} mt-1`} maxLength={500} placeholder="Calle, número, localidad, provincia y país" value={form.direccionComercial ?? ""} aria-invalid={Boolean(missingAddress)} aria-describedby={missingAddress ? "location-address-error" : undefined} onChange={e => change({ direccionComercial: e.target.value })} /></label>
    {missingAddress && <p id="location-address-error" role="alert" className="text-sm text-red-700">Completá la dirección que querés publicar.</p>}
    <label className="text-sm">Mapa de Google Maps<textarea className={`${field} mt-1`} rows={2} placeholder="Pegá el código de inserción o su enlace de mapa" value={form.mapaEmbedUrl ?? ""} aria-invalid={Boolean(invalidMap)} aria-describedby={`location-map-help${invalidMap ? " location-map-error" : ""}`} onChange={e => change({ mapaEmbedUrl: e.target.value })} /></label>
    <p id="location-map-help" className="text-xs leading-5 text-slate-500">En Google Maps, buscá tu negocio y elegí Compartir → Insertar un mapa → Copiar HTML. Pegalo aquí y verificá la vista previa.</p>
    {invalidMap && <p id="location-map-error" role="alert" className="text-sm text-red-700">Pegá un mapa válido desde la opción “Insertar un mapa” de Google Maps.</p>}
    {map && <div className="sf-owner-location-preview"><iframe src={map} title="Vista previa de la ubicación del negocio" loading="lazy" referrerPolicy="no-referrer-when-downgrade" />{form.direccionComercial?.trim() && <a className="text-sm underline" href={enlaceUbicacion(form.direccionComercial)} target="_blank" rel="noopener noreferrer">Ver dirección en Google Maps ↗</a>}</div>}
    <label className="flex items-start gap-2 text-sm"><input type="checkbox" className="mt-1" checked={form.publicarUbicacion ?? false} onChange={e => change({ publicarUbicacion: e.target.checked })} /><span>Mostrar públicamente la dirección y ubicación de mi negocio</span></label>
    <p className="text-xs text-slate-500">Podés ocultar la ubicación cuando quieras. Tus datos quedan guardados en el panel.</p>
  </fieldset>
}
